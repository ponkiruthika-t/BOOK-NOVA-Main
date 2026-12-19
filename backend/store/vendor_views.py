from datetime import timedelta
from decimal import Decimal
import json
import re
import secrets
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import F, Sum
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import (
    Book,
    MobileOTP,
    Order,
    OrderItem,
    OrderTrackingEvent,
    PlatformNotification,
    PlatformSettings,
    PromotionalOffer,
    Review,
    Vendor,
    VendorPayout,
)
from .serializers import (
    BookSummarySerializer,
    OrderSerializer,
    PlatformNotificationSerializer,
    PromotionalOfferSerializer,
    ReviewSerializer,
    VendorPayoutSerializer,
    VendorSerializer,
)

User = get_user_model()


def _normalize_mobile(raw):
    digits = re.sub(r'\D', '', str(raw or ''))
    if len(digits) > 10 and digits.startswith('91'):
        digits = digits[-10:]
    return digits


class IsApprovedVendor(permissions.BasePermission):
    """Ensure authenticated user owns an Active / Approved Vendor profile."""

    message = 'Approved Vendor Dashboard access required.'

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated or user.role != User.ROLE_VENDOR:
            return False
        vendor = getattr(user, 'vendor_profile', None)
        return bool(vendor and vendor.status in (Vendor.STATUS_ACTIVE, Vendor.STATUS_APPROVED))


class SendVendorOTPView(APIView):
    """Send 6-digit verification OTP to the bookstore owner's mobile number."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        raw_mobile = (request.data.get('mobile_number') or '').strip()
        normalized = _normalize_mobile(raw_mobile)
        if len(normalized) < 8:
            return Response(
                {'detail': 'Please enter a valid 10-digit mobile number.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp_code = f'{secrets.randbelow(900000) + 100000}'
        MobileOTP.objects.filter(
            mobile_number=normalized,
            purpose='vendor_registration',
            verified=False,
        ).delete()

        MobileOTP.objects.create(
            mobile_number=normalized,
            otp_code=otp_code,
            purpose='vendor_registration',
            expires_at=timezone.now() + timedelta(minutes=10),
        )

        payload = {
            'sent': True,
            'mobile_number': raw_mobile,
            'expires_in_seconds': 600,
            'message': f'Verification OTP sent to {raw_mobile}.',
        }
        if settings.DEBUG:
            payload['dev_otp'] = otp_code
        return Response(payload, status=status.HTTP_200_OK)


class VerifyVendorOTPView(APIView):
    """Verify submitted mobile OTP and issue a short-lived verified_token for vendor application."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        raw_mobile = (request.data.get('mobile_number') or '').strip()
        otp_code = (request.data.get('otp_code') or '').strip()
        normalized = _normalize_mobile(raw_mobile)

        if len(normalized) < 8 or not re.match(r'^\d{6}$', otp_code):
            return Response(
                {'detail': 'Valid mobile number and 6-digit OTP code are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        record = (
            MobileOTP.objects.filter(
                mobile_number=normalized,
                purpose='vendor_registration',
                otp_code=otp_code,
                expires_at__gt=timezone.now(),
            )
            .order_by('-created_at')
            .first()
        )
        if not record:
            return Response(
                {'detail': 'Invalid or expired OTP code. Request a new OTP and try again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token = secrets.token_urlsafe(32)
        record.verified = True
        record.verified_token = token
        record.save(update_fields=['verified', 'verified_token'])

        return Response(
            {
                'verified': True,
                'verified_token': token,
                'message': 'Mobile number verified successfully.',
            },
            status=status.HTTP_200_OK,
        )


class RegisterVendorView(APIView):
    """
    Create a pending Vendor application & inactive Vendor user account once
    mobile OTP verification and business details are completed.
    """

    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        data = request.data
        bookstore_name = str(data.get('bookstore_name') or '').strip()
        owner_name = str(data.get('owner_name') or '').strip()
        email = str(data.get('email') or '').strip().lower()
        password = str(data.get('password') or '')
        mobile_number = str(data.get('mobile_number') or '').strip()
        verified_token = str(data.get('verified_token') or '').strip()
        business_address = str(data.get('business_address') or '').strip()
        city = str(data.get('city') or '').strip()
        state = str(data.get('state') or '').strip()
        pincode = str(data.get('pincode') or '').strip()
        business_type = str(data.get('business_type') or Vendor.BUSINESS_BOTH).strip()
        gstin = str(data.get('gstin') or '').strip().upper()
        doc_file = request.FILES.get('business_document')

        raw_categories = data.get('categories', [])
        if isinstance(raw_categories, str):
            try:
                categories = json.loads(raw_categories)
            except ValueError:
                categories = [c.strip() for c in raw_categories.split(',') if c.strip()]
        elif isinstance(raw_categories, list):
            categories = [str(c).strip() for c in raw_categories if str(c).strip()]
        else:
            categories = []

        field_errors = {}
        if len(bookstore_name) < 2:
            field_errors['bookstore_name'] = 'Bookstore name is required.'
        if len(owner_name) < 2:
            field_errors['owner_name'] = 'Owner / authorized person name is required.'
        if not email or '@' not in email:
            field_errors['email'] = 'Valid business email address is required.'
        elif User.objects.filter(email__iexact=email).exists():
            field_errors['email'] = 'An account with this email address already exists.'
        if len(password) < 8:
            field_errors['password'] = 'Password must be at least 8 characters.'
        else:
            try:
                validate_password(password)
            except DjangoValidationError as exc:
                field_errors['password'] = list(exc.messages)[0]

        if not business_address:
            field_errors['business_address'] = 'Business address is required.'
        if not city:
            field_errors['city'] = 'City is required.'
        if not state:
            field_errors['state'] = 'State is required.'
        if len(pincode) < 4:
            field_errors['pincode'] = 'Valid pincode is required.'
        if business_type not in (Vendor.BUSINESS_PHYSICAL, Vendor.BUSINESS_ONLINE, Vendor.BUSINESS_BOTH):
            field_errors['business_type'] = 'Select Physical Store, Online Store, or Both.'
        if not categories:
            field_errors['categories'] = 'Select at least one category of books sold.'

        normalized_mobile = _normalize_mobile(mobile_number)
        otp_verified = (
            MobileOTP.objects.filter(
                mobile_number=normalized_mobile,
                purpose='vendor_registration',
                verified=True,
                verified_token=verified_token,
            ).exists()
            if verified_token and len(normalized_mobile) >= 8
            else False
        )
        if not otp_verified:
            field_errors['mobile_number'] = 'Please verify your mobile number via OTP before submitting.'

        if field_errors:
            return Response(field_errors, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            user = User.objects.create_user(
                email=email,
                full_name=owner_name,
                password=password,
                role=User.ROLE_VENDOR,
                phone=mobile_number,
                is_active=False,
            )
            vendor = Vendor.objects.create(
                user=user,
                bookstore_name=bookstore_name,
                owner_name=owner_name,
                email=email,
                mobile_number=mobile_number,
                mobile_verified=True,
                business_address=business_address,
                city=city,
                state=state,
                pincode=pincode,
                business_type=business_type,
                categories=categories,
                gstin=gstin,
                business_document=doc_file,
                business_document_name=doc_file.name if doc_file else str(data.get('business_document_name') or ''),
                status=Vendor.STATUS_PENDING,
            )

            PlatformNotification.objects.create(
                audience=PlatformNotification.AUDIENCE_SUPER_ADMIN,
                vendor=vendor,
                category='vendor_application',
                title=f'New Vendor Application: {bookstore_name}',
                message=(
                    f'{owner_name} ({email}, {mobile_number}) applied as a '
                    f'{vendor.get_business_type_display()} vendor in {city}, {state}.'
                ),
            )

        return Response(
            {
                'vendor': VendorSerializer(vendor, context={'request': request}).data,
                'message': (
                    'Your vendor application has been submitted and is Pending Approval '
                    'from the BookNova Super Admin.'
                ),
            },
            status=status.HTTP_201_CREATED,
        )


def _compute_vendor_financials(vendor):
    """Aggregate gross sales, commission deductions, net payables, received payouts & pending balance."""
    verified_items = (
        OrderItem.objects.filter(
            vendor=vendor,
            order__payment_status='verified',
        )
        .exclude(order__status=Order.STATUS_CANCELLED)
        .select_related('book', 'order')
    )

    settings_obj = PlatformSettings.get_solo()
    default_rate = (
        vendor.commission_rate
        if vendor.commission_rate is not None
        else settings_obj.default_commission_rate
    ) / Decimal('100')

    total_sales = Decimal('0.00')
    total_commission = Decimal('0.00')
    total_net = Decimal('0.00')
    by_book = {}

    for item in verified_items:
        gross = Decimal(item.line_total or 0)
        comm = Decimal(item.platform_commission_amount or 0)
        net = Decimal(item.vendor_earning_amount or 0)
        if gross > 0 and comm == 0 and net == 0:
            comm = (gross * default_rate).quantize(Decimal('0.01'))
            net = gross - comm

        total_sales += gross
        total_commission += comm
        total_net += net

        b_entry = by_book.setdefault(
            item.book.slug,
            {
                'book_slug': item.book.slug,
                'book_title': item.book_title,
                'units_sold': 0,
                'gross_sales': Decimal('0.00'),
                'commission_deduction': Decimal('0.00'),
                'net_payable': Decimal('0.00'),
            },
        )
        b_entry['units_sold'] += item.quantity
        b_entry['gross_sales'] += gross
        b_entry['commission_deduction'] += comm
        b_entry['net_payable'] += net

    payouts = VendorPayout.objects.filter(vendor=vendor)
    paid_sum = payouts.filter(status=VendorPayout.STATUS_PAID).aggregate(
        total=Sum('amount_paid')
    )['total'] or Decimal('0.00')
    pending_balance = max(Decimal('0.00'), total_net - paid_sum)

    book_rows = [
        {
            'book_slug': v['book_slug'],
            'book_title': v['book_title'],
            'units_sold': v['units_sold'],
            'gross_sales': float(v['gross_sales']),
            'commission_deduction': float(v['commission_deduction']),
            'net_payable': float(v['net_payable']),
        }
        for v in by_book.values()
    ]

    return {
        'total_sales': float(total_sales),
        'commission_deduction': float(total_commission),
        'net_payable': float(total_net),
        'amount_received': float(paid_sum),
        'pending_payments': float(pending_balance),
        'commission_rate': float(
            vendor.commission_rate
            if vendor.commission_rate is not None
            else settings_obj.default_commission_rate
        ),
        'book_wise_sales': book_rows,
        'payout_history': VendorPayoutSerializer(payouts, many=True).data,
    }


class VendorOverviewView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        books_qs = Book.objects.filter(vendor=vendor)
        total_books = books_qs.count()
        available_books = books_qs.filter(
            stock_quantity__gt=0,
            listing_status=Book.LISTING_APPROVED,
            is_physical_available=True,
        ).count()
        low_stock_books = books_qs.filter(
            stock_quantity__gt=0,
            stock_quantity__lte=F('low_stock_threshold'),
        ).count()
        out_of_stock_books = books_qs.filter(stock_quantity=0).count()

        vendor_order_ids = (
            OrderItem.objects.filter(vendor=vendor)
            .values_list('order_id', flat=True)
            .distinct()
        )
        orders_qs = Order.objects.filter(id__in=vendor_order_ids)
        total_orders = orders_qs.count()
        completed_orders = orders_qs.filter(status=Order.STATUS_DELIVERED).count()
        pending_orders = orders_qs.exclude(
            status__in=[Order.STATUS_DELIVERED, Order.STATUS_CANCELLED]
        ).count()

        fin = _compute_vendor_financials(vendor)
        recent_activities = []

        for oi in OrderItem.objects.filter(vendor=vendor).select_related('order')[:4]:
            recent_activities.append(
                {
                    'type': 'order',
                    'title': f'Order {oi.order.order_number} · {oi.book_title} (x{oi.quantity})',
                    'meta': oi.order.get_status_display(),
                    'timestamp': oi.order.created_at.isoformat(),
                }
            )
        for notif in PlatformNotification.objects.filter(vendor=vendor)[:4]:
            recent_activities.append(
                {
                    'type': notif.category,
                    'title': notif.title,
                    'meta': notif.message,
                    'timestamp': notif.created_at.isoformat(),
                }
            )
        recent_activities.sort(key=lambda x: x['timestamp'], reverse=True)

        return Response(
            {
                'vendor': VendorSerializer(vendor, context={'request': request}).data,
                'stats': {
                    'total_books': total_books,
                    'available_books': available_books,
                    'low_stock_books': low_stock_books,
                    'out_of_stock_books': out_of_stock_books,
                    'total_orders': total_orders,
                    'pending_orders': pending_orders,
                    'completed_orders': completed_orders,
                    'total_sales': fin['total_sales'],
                    'net_payable': fin['net_payable'],
                    'amount_received': fin['amount_received'],
                    'pending_payments': fin['pending_payments'],
                },
                'recent_activities': recent_activities[:8],
            },
            status=status.HTTP_200_OK,
        )


class VendorBooksView(APIView):
    permission_classes = [IsApprovedVendor]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        vendor = request.user.vendor_profile
        books = Book.objects.filter(vendor=vendor).order_by('-id')
        return Response(
            {
                'books': BookSummarySerializer(
                    books,
                    many=True,
                    context={'request': request},
                ).data
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        vendor = request.user.vendor_profile
        data = request.data
        title = str(data.get('title') or '').strip()
        author = str(data.get('author') or '').strip()
        if not title or not author:
            return Response(
                {'detail': 'Book title and author are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        base_slug = slugify(f'{title}-{vendor.id}')[:90] or f'vendor-book-{vendor.id}'
        slug = base_slug
        counter = 1
        while Book.objects.filter(slug=slug).exists():
            counter += 1
            slug = f'{base_slug}-{counter}'

        try:
            price = max(1, int(float(data.get('price') or 399)))
            original_price = max(price, int(float(data.get('original_price') or price)))
            stock_quantity = max(0, int(data.get('stock_quantity') or 25))
            pages = max(20, int(data.get('pages') or 260))
            year = max(1950, int(data.get('year') or 2026))
        except (TypeError, ValueError):
            return Response(
                {'detail': 'Price, pages, year, and stock quantity must be numeric.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        description = str(data.get('description') or '').strip()
        raw_chapters = data.get('content_chapters')
        chapters = []
        if isinstance(raw_chapters, str) and raw_chapters.strip():
            try:
                chapters = json.loads(raw_chapters)
            except ValueError:
                chapters = []
        elif isinstance(raw_chapters, list):
            chapters = raw_chapters

        if not chapters:
            sample_text = str(data.get('preview_text') or description or '').strip()
            chapters = [
                {
                    'title': 'Chapter 1 · Opening',
                    'paragraphs': [
                        sample_text or f'{title} by {author} — curated printed edition.',
                        f'Published by {data.get("publisher") or vendor.bookstore_name}, prepared with crisp typography.',
                    ],
                },
                {
                    'title': 'Chapter 2 · Continuing Forward',
                    'paragraphs': [
                        f'Continuing deeper into {title}, exploring its central themes and craft.',
                        'Every purchased hardcover edition unlocks full uninterrupted chapter access inside My Library.',
                    ],
                },
            ]

        settings_obj = PlatformSettings.get_solo()
        listing_status = (
            Book.LISTING_APPROVED
            if settings_obj.auto_approve_vendor_books
            else Book.LISTING_PENDING
        )

        cover_file = request.FILES.get('cover_upload')
        book = Book.objects.create(
            slug=slug,
            vendor=vendor,
            title=title,
            author=author,
            category=str(data.get('category') or 'Literary Fiction').strip(),
            edition=str(data.get('edition') or 'Paperback / Hardcover').strip(),
            year=year,
            pages=pages,
            read_time=str(data.get('read_time') or '5h 30m').strip(),
            price=price,
            original_price=original_price,
            cover_image=str(data.get('cover_image') or '').strip(),
            cover_upload=cover_file,
            description=description,
            publisher=str(data.get('publisher') or vendor.bookstore_name).strip(),
            isbn=str(data.get('isbn') or '').strip(),
            language=str(data.get('language') or 'English').strip(),
            stock_quantity=stock_quantity,
            low_stock_threshold=max(1, int(data.get('low_stock_threshold') or 5)),
            is_physical_available=True,
            listing_status=listing_status,
            content_chapters=chapters,
        )

        if listing_status == Book.LISTING_PENDING:
            PlatformNotification.objects.create(
                audience=PlatformNotification.AUDIENCE_SUPER_ADMIN,
                vendor=vendor,
                category='book_listing',
                title=f'New Vendor Book Listing: {book.title}',
                message=f'{vendor.bookstore_name} submitted “{book.title}” for catalog approval.',
            )

        return Response(
            {
                'book': BookSummarySerializer(book, context={'request': request}).data,
                'message': (
                    'Book published live on BookNova.'
                    if listing_status == Book.LISTING_APPROVED
                    else 'Book added and submitted for Super Admin catalog approval.'
                ),
            },
            status=status.HTTP_201_CREATED,
        )


class VendorBookDetailView(APIView):
    permission_classes = [IsApprovedVendor]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def patch(self, request, slug):
        vendor = request.user.vendor_profile
        book = get_object_or_404(Book, slug=slug, vendor=vendor)
        data = request.data

        for field in ('title', 'author', 'category', 'edition', 'description', 'publisher', 'isbn', 'language', 'cover_image'):
            if field in data:
                setattr(book, field, str(data.get(field) or '').strip())

        for int_field in ('price', 'original_price', 'stock_quantity', 'pages', 'year', 'low_stock_threshold'):
            if int_field in data and str(data.get(int_field)).strip() != '':
                try:
                    setattr(book, int_field, max(0, int(float(data.get(int_field)))))
                except (TypeError, ValueError):
                    pass

        if 'is_physical_available' in data:
            val = data.get('is_physical_available')
            book.is_physical_available = str(val).lower() in ('true', '1', 'yes')

        if 'cover_upload' in request.FILES:
            book.cover_upload = request.FILES['cover_upload']

        book.save()
        return Response(
            {'book': BookSummarySerializer(book, context={'request': request}).data},
            status=status.HTTP_200_OK,
        )

    def delete(self, request, slug):
        vendor = request.user.vendor_profile
        book = get_object_or_404(Book, slug=slug, vendor=vendor)
        if book.order_items.exists():
            book.is_physical_available = False
            book.listing_status = Book.LISTING_REJECTED
            book.save(update_fields=['is_physical_available', 'listing_status'])
            return Response(
                {'deleted': True, 'archived': True, 'message': 'Book archived because existing customer orders reference it.'},
                status=status.HTTP_200_OK,
            )
        book.delete()
        return Response({'deleted': True}, status=status.HTTP_200_OK)


class VendorInventoryView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        books = Book.objects.filter(vendor=vendor).order_by('stock_quantity', 'title')
        return Response(
            {
                'inventory': BookSummarySerializer(
                    books,
                    many=True,
                    context={'request': request},
                ).data
            },
            status=status.HTTP_200_OK,
        )

    def patch(self, request, slug):
        vendor = request.user.vendor_profile
        book = get_object_or_404(Book, slug=slug, vendor=vendor)
        try:
            qty = max(0, int(request.data.get('stock_quantity', book.stock_quantity)))
        except (TypeError, ValueError):
            return Response(
                {'detail': 'Invalid stock quantity.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        book.stock_quantity = qty
        book.is_physical_available = qty > 0
        book.save(update_fields=['stock_quantity', 'is_physical_available'])
        return Response(
            {'book': BookSummarySerializer(book, context={'request': request}).data},
            status=status.HTTP_200_OK,
        )


class VendorOrdersView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        vendor_items = (
            OrderItem.objects.filter(vendor=vendor)
            .select_related('order', 'book')
            .order_by('-order__created_at', '-id')
        )
        rows = []
        for item in vendor_items:
            o = item.order
            rows.append(
                {
                    'item_id': item.id,
                    'order_number': o.order_number,
                    'order_date': o.created_at.strftime('%d %b %Y'),
                    'book_slug': item.book.slug,
                    'book_name': item.book_title,
                    'quantity': item.quantity,
                    'book_price': float(item.unit_price),
                    'total_amount': float(item.line_total),
                    'customer_name': o.customer_name,
                    'delivery_address': o.formatted_delivery_address,
                    'order_status': o.status,
                    'order_status_label': o.get_status_display(),
                    'payment_status': o.payment_status,
                    'shipping_status': item.vendor_shipping_status,
                    'shipping_status_label': dict(Order.ORDER_STATUS_CHOICES).get(
                        item.vendor_shipping_status, item.vendor_shipping_status
                    ),
                }
            )
        return Response({'orders': rows}, status=status.HTTP_200_OK)

    def patch(self, request, order_number, item_id):
        vendor = request.user.vendor_profile
        order_item = get_object_or_404(
            OrderItem.objects.select_related('order'),
            id=item_id,
            order__order_number=order_number,
            vendor=vendor,
        )
        next_status = str(request.data.get('shipping_status') or '').strip()
        valid = dict(Order.ORDER_STATUS_CHOICES)
        if next_status not in valid:
            return Response(
                {'detail': 'Invalid shipping status.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order_item.vendor_shipping_status = next_status
        order_item.save(update_fields=['vendor_shipping_status'])

        order = order_item.order
        if order.status != Order.STATUS_CANCELLED:
            order.status = next_status
            order.save(update_fields=['status'])
            OrderTrackingEvent.objects.create(
                order=order,
                status=next_status,
                title=valid[next_status],
                description=f'{vendor.bookstore_name} updated shipment for “{order_item.book_title}”.',
            )

        return Response({'updated': True, 'shipping_status': next_status}, status=status.HTTP_200_OK)


class VendorPaymentsView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        return Response(_compute_vendor_financials(vendor), status=status.HTTP_200_OK)


class VendorReportsView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        monthly = (
            OrderItem.objects.filter(vendor=vendor, order__payment_status='verified')
            .exclude(order__status=Order.STATUS_CANCELLED)
            .annotate(month=TruncMonth('order__created_at'))
            .values('month')
            .annotate(
                gross_sales=Sum('line_total'),
                units=Sum('quantity'),
                net_earnings=Sum('vendor_earning_amount'),
            )
            .order_by('month')
        )
        series = [
            {
                'month': m['month'].strftime('%b %Y') if m['month'] else 'Current',
                'gross_sales': float(m['gross_sales'] or 0),
                'net_earnings': float(m['net_earnings'] or 0),
                'units': int(m['units'] or 0),
            }
            for m in monthly
        ]
        fin = _compute_vendor_financials(vendor)
        return Response(
            {'monthly_series': series, 'book_wise_sales': fin['book_wise_sales']},
            status=status.HTTP_200_OK,
        )


class VendorReviewsView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        reviews = Review.objects.filter(book__vendor=vendor).select_related('book', 'user')
        return Response(
            {'reviews': ReviewSerializer(reviews, many=True).data},
            status=status.HTTP_200_OK,
        )


class VendorOffersView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        offers = PromotionalOffer.objects.filter(vendor=vendor)
        return Response(
            {'offers': PromotionalOfferSerializer(offers, many=True).data},
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        vendor = request.user.vendor_profile
        data = request.data
        code = str(data.get('code') or '').strip().upper()
        title = str(data.get('title') or '').strip()
        if not code or not title:
            return Response(
                {'detail': 'Offer code and title are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if PromotionalOffer.objects.filter(code__iexact=code).exists():
            return Response(
                {'detail': 'Coupon code already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        offer = PromotionalOffer.objects.create(
            code=code,
            title=title,
            offer_type=PromotionalOffer.OFFER_VENDOR,
            discount_kind=data.get('discount_kind') or PromotionalOffer.KIND_PERCENT,
            discount_value=Decimal(str(data.get('discount_value') or '10')),
            vendor=vendor,
            min_order_value=Decimal(str(data.get('min_order_value') or '0')),
            start_date=timezone.now(),
            expiry_date=data.get('expiry_date') or (timezone.now() + timedelta(days=30)),
            usage_limit=max(1, int(data.get('usage_limit') or 100)),
            is_active=True,
            created_by=request.user,
        )
        return Response(
            {'offer': PromotionalOfferSerializer(offer).data},
            status=status.HTTP_201_CREATED,
        )


class VendorProfileView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        return Response(
            {'vendor': VendorSerializer(vendor, context={'request': request}).data},
            status=status.HTTP_200_OK,
        )

    def patch(self, request):
        vendor = request.user.vendor_profile
        data = request.data
        for field in ('bookstore_name', 'owner_name', 'business_address', 'city', 'state', 'pincode', 'gstin', 'business_type'):
            if field in data:
                setattr(vendor, field, str(data.get(field) or '').strip())
        if 'categories' in data and isinstance(data.get('categories'), list):
            vendor.categories = data['categories']
        vendor.save()
        return Response(
            {'vendor': VendorSerializer(vendor, context={'request': request}).data},
            status=status.HTTP_200_OK,
        )


class VendorNotificationsView(APIView):
    permission_classes = [IsApprovedVendor]

    def get(self, request):
        vendor = request.user.vendor_profile
        notes = PlatformNotification.objects.filter(vendor=vendor)
        return Response(
            {'notifications': PlatformNotificationSerializer(notes, many=True).data},
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        vendor = request.user.vendor_profile
        notif_id = request.data.get('notification_id')
        qs = PlatformNotification.objects.filter(vendor=vendor)
        if notif_id:
            qs = qs.filter(id=notif_id)
        qs.update(is_read=True)
        return Response({'marked_read': True}, status=status.HTTP_200_OK)


class VendorPasswordUpdateView(APIView):
    permission_classes = [IsApprovedVendor]

    def post(self, request):
        current_password = str(request.data.get('current_password') or '')
        new_password = str(request.data.get('new_password') or '')
        if not request.user.check_password(current_password):
            return Response(
                {'detail': 'Current password is incorrect.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(new_password, user=request.user)
        except DjangoValidationError as exc:
            return Response({'detail': list(exc.messages)[0]}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(new_password)
        request.user.save(update_fields=['password'])
        return Response({'detail': 'Account password updated cleanly.'}, status=status.HTTP_200_OK)
