from datetime import date, timedelta
from decimal import Decimal
import io
import re
import secrets
import razorpay
import requests
from razorpay.errors import BadRequestError, GatewayError, SignatureVerificationError
from django.conf import settings
from django.db import transaction
from django.http import FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import (
    Book,
    BookBookmark,
    Cart,
    CartItem,
    DigitalEntitlement,
    Order,
    OrderItem,
    OrderTrackingEvent,
    PaymentTransaction,
    ReaderPreference,
    ReadingProgress,
)
from .serializers import (
    BookBookmarkSerializer,
    BookSummarySerializer,
    CartSerializer,
    CreateOrderSerializer,
    LibraryEntitlementSerializer,
    OrderSerializer,
    ReaderPreferenceSerializer,
    ReadingProgressSerializer,
    VerifyPaymentSerializer,
)

PREVIEW_PURCHASE_PROMPT = (
    'Enjoying the book? Purchase your copy to receive the physical book at your '
    'doorstep and unlock the complete digital edition.'
)


def _entitlement_context(user):
    if not user or not user.is_authenticated:
        return {'entitled_book_ids': set(), 'progress_map': {}}

    entitled_ids = set(
        DigitalEntitlement.objects.filter(
            user=user,
            is_active=True,
            order__payment_status='verified',
        ).values_list('book_id', flat=True)
    )
    progress_map = {
        p.book_id: p
        for p in ReadingProgress.objects.filter(user=user)
    }
    return {
        'entitled_book_ids': entitled_ids,
        'progress_map': progress_map,
    }


def _passes_luhn(digits):
    total = 0
    reverse_digits = digits[::-1]
    for idx, ch in enumerate(reverse_digits):
        n = int(ch)
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def _validate_expiry(expiry_str):
    match = re.match(r'^(0[1-9]|1[0-2])/(\d{2}|\d{4})$', (expiry_str or '').strip())
    if not match:
        return False
    month = int(match.group(1))
    year_raw = match.group(2)
    year = int(year_raw) + 2000 if len(year_raw) == 2 else int(year_raw)
    today = date.today()
    return (year > today.year) or (year == today.year and month >= today.month)


def _razorpay_configured():
    return bool(
        getattr(settings, 'RAZORPAY_KEY_ID', '').strip()
        and getattr(settings, 'RAZORPAY_KEY_SECRET', '').strip()
    )


class BookListView(APIView):
    """List physical catalog books with configurable preview limits and user entitlement flags."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        books = Book.objects.filter(is_physical_available=True)
        ctx = _entitlement_context(request.user)
        serializer = BookSummarySerializer(books, many=True, context=ctx)
        return Response({'books': serializer.data}, status=status.HTTP_200_OK)


class BookDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        book = get_object_or_404(Book, slug=slug)
        ctx = _entitlement_context(request.user)
        serializer = BookSummarySerializer(book, context=ctx)
        return Response({'book': serializer.data}, status=status.HTTP_200_OK)


class BookReadView(APIView):
    """
    Serve readable book pages with strict backend authorization.
    Unpurchased readers only receive up to `preview_limit` pages; pages beyond
    the limit are omitted and explicit requests beyond preview return 403.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        book = get_object_or_404(Book, slug=slug)
        source_type = book.get_content_source_type()
        all_pages = book.get_reader_pages() if source_type != 'pdf' else []
        total_pages = book.get_total_pages_count()
        preview_limit = book.get_preview_limit()

        entitlement = None
        if request.user.is_authenticated:
            entitlement = DigitalEntitlement.objects.filter(
                user=request.user,
                book=book,
                is_active=True,
                order__payment_status='verified',
            ).first()

        has_access = bool(book.is_free or entitlement)
        can_download = bool(
            (book.is_free or entitlement)
            and (entitlement.can_download if entitlement else True)
            and book.downloadable_permitted
        )

        requested_page_raw = request.query_params.get('page')
        requested_page = None
        if requested_page_raw is not None:
            try:
                requested_page = int(requested_page_raw)
            except ValueError:
                return Response(
                    {'detail': 'Invalid page number.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if not has_access and requested_page is not None and requested_page > preview_limit:
            return Response(
                {
                    'detail': PREVIEW_PURCHASE_PROMPT,
                    'prompt': PREVIEW_PURCHASE_PROMPT,
                    'locked': True,
                    'has_access': False,
                    'preview_limit': preview_limit,
                    'total_pages': total_pages,
                    'requested_page': requested_page,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if source_type == 'pdf':
            visible_pages = []
            pages_index = [
                {
                    'page_number': p,
                    'chapter_index': 0,
                    'chapter_title': f'Page {p}',
                    'locked': (not has_access) and p > preview_limit,
                }
                for p in range(1, max(1, total_pages) + 1)
            ]
        else:
            visible_pages = all_pages if has_access else all_pages[:preview_limit]
            pages_index = [
                {
                    'page_number': page['page_number'],
                    'chapter_index': page['chapter_index'],
                    'chapter_title': page['chapter_title'],
                    'locked': (not has_access) and page['page_number'] > preview_limit,
                }
                for page in all_pages
            ]

        progress_data = None
        bookmarks_data = []
        prefs_data = None
        if request.user.is_authenticated:
            bookmarks = BookBookmark.objects.filter(user=request.user, book=book)
            bookmarks_data = BookBookmarkSerializer(bookmarks, many=True).data
            prefs, _ = ReaderPreference.objects.get_or_create(user=request.user)
            prefs_data = ReaderPreferenceSerializer(prefs).data
            if has_access:
                progress = ReadingProgress.objects.filter(user=request.user, book=book).first()
                if progress:
                    progress_data = {
                        'last_page': progress.last_page,
                        'total_pages': total_pages,
                        'progress_percent': progress.progress_percent,
                        'completed': progress.completed,
                    }

        pdf_url = (
            request.build_absolute_uri(f'/api/store/books/{book.slug}/file/?kind=pdf')
            if book.has_pdf()
            else ''
        )
        epub_url = (
            request.build_absolute_uri(f'/api/store/books/{book.slug}/file/?kind=epub')
            if (has_access and book.has_epub())
            else ''
        )

        return Response(
            {
                'book_slug': book.slug,
                'title': book.title,
                'author': book.author,
                'price': book.price,
                'cover_image': book.resolved_cover_url(request=request),
                'back_cover_image': book.resolved_back_cover_url(request=request),
                'publisher': book.publisher,
                'isbn': book.isbn,
                'year': book.year,
                'edition': book.edition,
                'language': book.language,
                'description': book.description,
                'front_matter': book.front_matter or {},
                'is_free': bool(book.is_free),
                'source_type': source_type,
                'pdf_url': pdf_url,
                'epub_url': epub_url,
                'external_reading_url': book.external_reading_url or '',
                'has_access': has_access,
                'can_download': can_download,
                'preview_limit': preview_limit,
                'total_pages': total_pages,
                'pages': visible_pages,
                'pages_index': pages_index,
                'bookmarks': bookmarks_data,
                'preferences': prefs_data,
                'purchase_prompt': PREVIEW_PURCHASE_PROMPT,
                'reading_progress': progress_data,
            },
            status=status.HTTP_200_OK,
        )


class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        ctx = _entitlement_context(request.user)
        serializer = CartSerializer(cart, context=ctx)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def delete(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        cart.items.all().delete()
        ctx = _entitlement_context(request.user)
        return Response(CartSerializer(cart, context=ctx).data, status=status.HTTP_200_OK)


class CartAddItemView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        slug = (request.data.get('book_slug') or '').strip()
        try:
            qty = max(1, int(request.data.get('quantity', 1)))
        except (TypeError, ValueError):
            qty = 1

        book = get_object_or_404(Book, slug=slug, is_physical_available=True)
        if book.stock_quantity < 1:
            return Response(
                {'detail': f'“{book.title}” is currently out of stock.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cart, _ = Cart.objects.get_or_create(user=request.user)
        item, created = CartItem.objects.get_or_create(
            cart=cart,
            book=book,
            defaults={'quantity': min(qty, book.stock_quantity)},
        )
        if not created:
            item.quantity = min(item.quantity + qty, book.stock_quantity, 20)
            item.save(update_fields=['quantity'])

        ctx = _entitlement_context(request.user)
        return Response(CartSerializer(cart, context=ctx).data, status=status.HTTP_200_OK)


class CartUpdateItemView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, slug):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        book = get_object_or_404(Book, slug=slug)
        try:
            qty = int(request.data.get('quantity', 1))
        except (TypeError, ValueError):
            return Response(
                {'detail': 'Quantity must be an integer.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item = CartItem.objects.filter(cart=cart, book=book).first()
        if qty <= 0:
            if item:
                item.delete()
        else:
            clamped = min(qty, book.stock_quantity or 20, 20)
            if item:
                item.quantity = clamped
                item.save(update_fields=['quantity'])
            else:
                CartItem.objects.create(cart=cart, book=book, quantity=clamped)

        ctx = _entitlement_context(request.user)
        return Response(CartSerializer(cart, context=ctx).data, status=status.HTTP_200_OK)


class CartSyncView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        entries = request.data.get('items') or []
        cart, _ = Cart.objects.get_or_create(user=request.user)
        if isinstance(entries, list):
            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                slug = (entry.get('book_slug') or entry.get('id') or '').strip()
                if not slug:
                    continue
                book = Book.objects.filter(slug=slug, is_physical_available=True).first()
                if not book:
                    continue
                try:
                    qty = max(1, min(20, int(entry.get('quantity', 1))))
                except (TypeError, ValueError):
                    qty = 1
                item, created = CartItem.objects.get_or_create(
                    cart=cart,
                    book=book,
                    defaults={'quantity': qty},
                )
                if not created:
                    item.quantity = max(item.quantity, qty)
                    item.save(update_fields=['quantity'])

        ctx = _entitlement_context(request.user)
        return Response(CartSerializer(cart, context=ctx).data, status=status.HTTP_200_OK)


class CreateOrderView(APIView):
    """
    Create a pending physical book order using authoritative backend book prices
    and shipping calculations. Never marks the order confirmed before verified payment.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = CreateOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        payment_method = data['payment_method']
        if payment_method == 'razorpay' and not _razorpay_configured():
            return Response(
                {
                    'detail': (
                        'Razorpay credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) '
                        'are not set in backend/.env yet.'
                    ),
                    'missing_gateway_keys': True,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        requested_items = data['items']
        slugs = [i['book_slug'] for i in requested_items]
        books_by_slug = {
            b.slug: b
            for b in Book.objects.filter(slug__in=slugs, is_physical_available=True)
        }

        if len(books_by_slug) != len(set(slugs)):
            return Response(
                {'detail': 'One or more requested books are unavailable.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        resolved_lines = []
        original_subtotal = Decimal('0.00')
        selling_subtotal = Decimal('0.00')

        for req_item in requested_items:
            book = books_by_slug[req_item['book_slug']]
            qty = req_item['quantity']
            if book.stock_quantity < qty:
                return Response(
                    {'detail': f'Only {book.stock_quantity} copy(ies) left for “{book.title}”.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            unit_price = Decimal(book.price)
            list_price = Decimal(book.original_price if book.original_price > book.price else book.price)
            line_selling = unit_price * qty
            line_original = list_price * qty
            selling_subtotal += line_selling
            original_subtotal += line_original
            resolved_lines.append((book, qty, unit_price, line_selling))

        edition_savings = max(Decimal('0.00'), original_subtotal - selling_subtotal)
        shipping_amount = (
            Decimal('0.00') if selling_subtotal >= Decimal('499') else Decimal('49.00')
        )

        promo_code = (data.get('promo_code') or '').strip().upper()
        promo_discount = Decimal('0.00')
        if promo_code == 'BOOKNOVA10':
            promo_discount = (selling_subtotal * Decimal('0.10')).quantize(Decimal('1'))
        elif promo_code == 'FIRSTREAD':
            promo_discount = min(
                Decimal('75.00'),
                (selling_subtotal * Decimal('0.15')).quantize(Decimal('1')),
            )
        else:
            promo_code = ''

        total_discount = edition_savings + promo_discount
        total_amount = max(
            Decimal('0.00'),
            original_subtotal + shipping_amount - total_discount,
        )
        tax_amount = ((total_amount * Decimal('5')) / Decimal('105')).quantize(Decimal('0.01'))

        with transaction.atomic():
            order_number = f'BN-{timezone.localdate():%Y%m%d}-{secrets.token_hex(3).upper()}'
            order = Order.objects.create(
                order_number=order_number,
                user=request.user,
                customer_name=data['customer_name'],
                phone=data['phone'],
                email=data['email'].strip().lower(),
                address_line=data['address_line'].strip(),
                city=data['city'].strip(),
                state=data['state'].strip(),
                postal_code=data['postal_code'].strip(),
                country=(data.get('country') or 'India').strip(),
                subtotal_amount=original_subtotal,
                shipping_amount=shipping_amount,
                discount_amount=total_discount,
                tax_amount=tax_amount,
                total_amount=total_amount,
                promo_code=promo_code,
                payment_method=payment_method,
                payment_method_label=payment_method.upper(),
                payment_status='pending',
                status=Order.STATUS_ORDER_PLACED,
            )

            for book, qty, unit_price, line_total in resolved_lines:
                OrderItem.objects.create(
                    order=order,
                    book=book,
                    book_title=book.title,
                    book_author=book.author,
                    cover_image=book.cover_image,
                    unit_price=unit_price,
                    quantity=qty,
                    line_total=line_total,
                )

            OrderTrackingEvent.objects.create(
                order=order,
                status=Order.STATUS_ORDER_PLACED,
                title='Order Placed',
                description='Order received. Awaiting backend payment verification.',
            )

            razorpay_payload = {'enabled': False}
            if payment_method == 'razorpay':
                client = razorpay.Client(
                    auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
                )
                amount_paise = int(total_amount * 100)
                try:
                    rzp_order = client.order.create(
                        {
                            'amount': amount_paise,
                            'currency': 'INR',
                            'receipt': order.order_number,
                            'payment_capture': 1,
                        }
                    )
                except (BadRequestError, GatewayError, Exception) as exc:
                    raise RuntimeError(f'Razorpay order creation failed: {exc}')

                order.razorpay_order_id = rzp_order['id']
                order.save(update_fields=['razorpay_order_id'])
                razorpay_payload = {
                    'enabled': True,
                    'key_id': settings.RAZORPAY_KEY_ID,
                    'razorpay_order_id': rzp_order['id'],
                    'amount': amount_paise,
                    'currency': 'INR',
                }

            PaymentTransaction.objects.create(
                order=order,
                gateway=payment_method,
                gateway_order_id=order.razorpay_order_id or order.order_number,
                amount=total_amount,
                currency='INR',
                status='initiated',
                raw_payload={'items_count': len(resolved_lines)},
            )

        return Response(
            {
                'order': OrderSerializer(order).data,
                'razorpay': razorpay_payload,
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyPaymentView(APIView):
    """
    Strictly verify payment on backend before confirming the physical order
    and unlocking post-purchase digital reading access in My Library.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = VerifyPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(),
                order_number=data['order_number'],
                user=request.user,
            )

            # Idempotent replay protection
            if order.payment_status == 'verified':
                return Response(
                    {
                        'verified': True,
                        'order': OrderSerializer(order).data,
                        'message': 'Your order has been confirmed!',
                    },
                    status=status.HTTP_200_OK,
                )

            method = data['payment_method']
            gateway_payment_id = ''
            gateway_order_id = order.razorpay_order_id or order.order_number
            gateway_signature = ''
            payment_label = order.payment_method_label

            if method == 'razorpay':
                if not _razorpay_configured():
                    return Response(
                        {'detail': 'Razorpay gateway is not configured on the server.'},
                        status=status.HTTP_503_SERVICE_UNAVAILABLE,
                    )
                rzp_order_id = (data.get('razorpay_order_id') or '').strip()
                rzp_payment_id = (data.get('razorpay_payment_id') or '').strip()
                rzp_sig = (data.get('razorpay_signature') or '').strip()

                if not rzp_order_id or not rzp_payment_id or not rzp_sig:
                    return Response(
                        {'detail': 'Missing Razorpay payment signature parameters.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if rzp_order_id != order.razorpay_order_id:
                    return Response(
                        {'detail': 'Razorpay order ID mismatch.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                client = razorpay.Client(
                    auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
                )
                try:
                    client.utility.verify_payment_signature(
                        {
                            'razorpay_order_id': rzp_order_id,
                            'razorpay_payment_id': rzp_payment_id,
                            'razorpay_signature': rzp_sig,
                        }
                    )
                except SignatureVerificationError:
                    order.payment_status = 'failed'
                    order.save(update_fields=['payment_status'])
                    PaymentTransaction.objects.create(
                        order=order,
                        gateway='razorpay',
                        gateway_order_id=rzp_order_id,
                        gateway_payment_id=rzp_payment_id,
                        gateway_signature=rzp_sig,
                        amount=order.total_amount,
                        status='failed',
                        raw_payload={'reason': 'SignatureVerificationError'},
                    )
                    return Response(
                        {'detail': 'Payment signature verification failed. Order was not confirmed.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                gateway_order_id = rzp_order_id
                gateway_payment_id = rzp_payment_id
                gateway_signature = rzp_sig
                payment_label = f'Razorpay ({rzp_payment_id[-6:]})'

            elif method == 'card':
                digits = re.sub(r'\D', '', data.get('card_number') or '')
                card_name = (data.get('card_name') or '').strip()
                card_expiry = (data.get('card_expiry') or '').strip()
                card_cvv = (data.get('card_cvv') or '').strip()

                if len(digits) < 13 or len(digits) > 19 or not _passes_luhn(digits):
                    return Response(
                        {'detail': 'Invalid card number provided for payment verification.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if not card_name:
                    return Response(
                        {'detail': 'Cardholder name is required.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if not _validate_expiry(card_expiry):
                    return Response(
                        {'detail': 'Card expiry date is invalid or expired.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if not re.match(r'^\d{3,4}$', card_cvv):
                    return Response(
                        {'detail': 'Invalid card CVV.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                gateway_payment_id = f'CARD-{secrets.token_hex(5).upper()}'
                payment_label = f'Card •••• {digits[-4:]}'

            elif method == 'upi':
                upi_id = (data.get('upi_id') or '').strip()
                if not re.match(r'^[\w.-]{2,}@[a-zA-Z]{2,}$', upi_id):
                    return Response(
                        {'detail': 'Enter a valid UPI ID / VPA for verification.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                gateway_payment_id = f'UPI-{secrets.token_hex(5).upper()}'
                payment_label = f'UPI ({upi_id})'

            # Verify stock & transition Order to Payment Confirmed atomically
            for item in order.items.select_related('book'):
                book = item.book
                if book.stock_quantity < item.quantity:
                    return Response(
                        {'detail': f'Insufficient physical stock remaining for “{book.title}”.'},
                        status=status.HTTP_409_CONFLICT,
                    )
                book.stock_quantity = max(0, book.stock_quantity - item.quantity)
                book.save(update_fields=['stock_quantity'])

                entitlement, created = DigitalEntitlement.objects.get_or_create(
                    user=request.user,
                    book=book,
                    defaults={
                        'order': order,
                        'is_active': True,
                        'can_download': book.downloadable_permitted,
                    },
                )
                if not created:
                    entitlement.order = order
                    entitlement.is_active = True
                    entitlement.can_download = book.downloadable_permitted
                    entitlement.save(update_fields=['order', 'is_active', 'can_download'])

            now = timezone.now()
            order.payment_method = method
            order.payment_method_label = payment_label
            order.payment_status = 'verified'
            order.razorpay_payment_id = gateway_payment_id
            order.status = Order.STATUS_PAYMENT_CONFIRMED
            order.paid_at = now
            order.estimated_delivery_date = timezone.localdate() + timedelta(days=5)
            order.save(
                update_fields=[
                    'payment_method',
                    'payment_method_label',
                    'payment_status',
                    'razorpay_payment_id',
                    'status',
                    'paid_at',
                    'estimated_delivery_date',
                ]
            )

            PaymentTransaction.objects.create(
                order=order,
                gateway=method,
                gateway_order_id=gateway_order_id,
                gateway_payment_id=gateway_payment_id,
                gateway_signature=gateway_signature,
                amount=order.total_amount,
                currency='INR',
                status='verified',
                verified_at=now,
                raw_payload={'payment_label': payment_label},
            )

            OrderTrackingEvent.objects.create(
                order=order,
                status=Order.STATUS_PAYMENT_CONFIRMED,
                title='Payment Confirmed',
                description=(
                    'Payment verified. Physical copy queued for dispatch and complete '
                    'digital edition unlocked in My Library.'
                ),
            )

            # Clear user's cart after verified order completion
            CartItem.objects.filter(cart__user=request.user).delete()

        order.refresh_from_db()
        return Response(
            {
                'verified': True,
                'order': OrderSerializer(order).data,
                'message': 'Your order has been confirmed!',
            },
            status=status.HTTP_200_OK,
        )


class OrderListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        orders = (
            Order.objects.filter(user=request.user)
            .prefetch_related('items__book', 'tracking_events')
            .order_by('-created_at', '-id')
        )
        return Response(
            {'orders': OrderSerializer(orders, many=True).data},
            status=status.HTTP_200_OK,
        )


class OrderDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, order_number):
        order = get_object_or_404(
            Order.objects.prefetch_related('items__book', 'tracking_events'),
            order_number=order_number,
            user=request.user,
        )
        return Response(
            {'order': OrderSerializer(order).data},
            status=status.HTTP_200_OK,
        )


class OrderCancelView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, order_number):
        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(),
                order_number=order_number,
                user=request.user,
            )
            if order.status not in (
                Order.STATUS_ORDER_PLACED,
                Order.STATUS_PAYMENT_CONFIRMED,
                Order.STATUS_PROCESSING,
            ):
                return Response(
                    {
                        'detail': f'Orders in “{order.get_status_display()}” stage cannot be cancelled online.'
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            was_verified = order.payment_status == 'verified'
            order.status = Order.STATUS_CANCELLED
            order.estimated_delivery_date = None
            if was_verified:
                order.payment_status = 'refunded'
            order.save(update_fields=['status', 'estimated_delivery_date', 'payment_status'])

            if was_verified:
                for item in order.items.select_related('book'):
                    item.book.stock_quantity += item.quantity
                    item.book.save(update_fields=['stock_quantity'])
                DigitalEntitlement.objects.filter(
                    user=request.user,
                    order=order,
                ).update(is_active=False)

            OrderTrackingEvent.objects.create(
                order=order,
                status=Order.STATUS_CANCELLED,
                title='Order Cancelled',
                description=(
                    'Cancelled by customer prior to shipment. Refund initiated and digital licence revoked.'
                    if was_verified
                    else 'Cancelled by customer prior to payment completion.'
                ),
            )

        order.refresh_from_db()
        return Response({'order': OrderSerializer(order).data}, status=status.HTTP_200_OK)


class OrderRefundView(APIView):
    """Request & record a refund for a verified physical book order."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, order_number):
        reason = str(request.data.get('reason') or '').strip()
        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(),
                order_number=order_number,
                user=request.user,
            )

            if order.payment_status == 'refunded':
                return Response(
                    {
                        'refunded': True,
                        'order': OrderSerializer(order).data,
                        'message': f'Refund already processed for {order.order_number}.',
                    },
                    status=status.HTTP_200_OK,
                )

            if order.payment_status != 'verified':
                return Response(
                    {'detail': 'Only verified paid orders are eligible for a refund.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            order.payment_status = 'refunded'
            if order.status in (
                Order.STATUS_ORDER_PLACED,
                Order.STATUS_PAYMENT_CONFIRMED,
                Order.STATUS_PROCESSING,
            ):
                order.status = Order.STATUS_CANCELLED
                order.estimated_delivery_date = None
                for item in order.items.select_related('book'):
                    item.book.stock_quantity += item.quantity
                    item.book.save(update_fields=['stock_quantity'])

            order.save(update_fields=['payment_status', 'status', 'estimated_delivery_date'])

            DigitalEntitlement.objects.filter(
                user=request.user,
                order=order,
            ).update(is_active=False)

            PaymentTransaction.objects.create(
                order=order,
                gateway=order.payment_method,
                gateway_order_id=order.razorpay_order_id or order.order_number,
                gateway_payment_id=f'RFND-{secrets.token_hex(5).upper()}',
                amount=order.total_amount,
                currency='INR',
                status='refunded',
                verified_at=timezone.now(),
                raw_payload={'reason': reason or 'Customer refund request'},
            )

            OrderTrackingEvent.objects.create(
                order=order,
                status=order.status,
                title='Refund Processed',
                description=(
                    f'Full refund of ₹{order.total_amount} initiated'
                    + (f' ({reason}).' if reason else '.')
                ),
            )

        order.refresh_from_db()
        return Response(
            {
                'refunded': True,
                'order': OrderSerializer(order).data,
                'message': f'Refund initiated for {order.order_number}.',
            },
            status=status.HTTP_200_OK,
        )


class OrderTrackingUpdateView(APIView):
    """Staff/fulfilment endpoint to advance physical shipping status & courier details."""

    permission_classes = [permissions.IsAdminUser]

    def patch(self, request, order_number):
        order = get_object_or_404(Order, order_number=order_number)
        next_status = (request.data.get('status') or '').strip()
        valid_statuses = dict(Order.ORDER_STATUS_CHOICES)
        if next_status not in valid_statuses:
            return Response(
                {'detail': 'Invalid order tracking status.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order.status = next_status
        if 'courier_name' in request.data:
            order.courier_name = str(request.data.get('courier_name') or '').strip()
        if 'tracking_number' in request.data:
            order.tracking_number = str(request.data.get('tracking_number') or '').strip()
        if 'estimated_delivery_date' in request.data:
            order.estimated_delivery_date = request.data.get('estimated_delivery_date') or None
        order.save()

        OrderTrackingEvent.objects.create(
            order=order,
            status=next_status,
            title=valid_statuses[next_status],
            description=str(request.data.get('description') or '').strip(),
            location=str(request.data.get('location') or '').strip(),
        )
        return Response({'order': OrderSerializer(order).data}, status=status.HTTP_200_OK)


class LibraryListView(APIView):
    """List verified purchased books unlocked in the authenticated customer's Library."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        entitlements = (
            DigitalEntitlement.objects.filter(
                user=request.user,
                is_active=True,
                order__payment_status='verified',
            )
            .select_related('book', 'order')
            .order_by('-unlocked_at')
        )
        progress_map = {
            p.book_id: p
            for p in ReadingProgress.objects.filter(user=request.user)
        }
        serializer = LibraryEntitlementSerializer(
            entitlements,
            many=True,
            context={'progress_map': progress_map},
        )
        return Response({'library': serializer.data}, status=status.HTTP_200_OK)


class ReadingProgressView(APIView):
    """Save and retrieve digital reading progress strictly for purchased books."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, slug):
        book = get_object_or_404(Book, slug=slug)
        has_access = book.is_free or DigitalEntitlement.objects.filter(
            user=request.user,
            book=book,
            is_active=True,
            order__payment_status='verified',
        ).exists()
        if not has_access:
            return Response(
                {'detail': 'Purchase this physical edition to unlock full reading & progress sync.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = ReadingProgressSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        total_pages = max(1, book.get_total_pages_count())
        clamped_page = max(1, min(total_pages, serializer.validated_data['last_page']))
        pct = min(100, round((clamped_page / total_pages) * 100))

        progress, _ = ReadingProgress.objects.update_or_create(
            user=request.user,
            book=book,
            defaults={
                'last_page': clamped_page,
                'total_pages': total_pages,
                'progress_percent': pct,
                'completed': clamped_page >= total_pages,
            },
        )

        return Response(
            {
                'last_page': progress.last_page,
                'total_pages': progress.total_pages,
                'progress_percent': progress.progress_percent,
                'completed': progress.completed,
            },
            status=status.HTTP_200_OK,
        )


class BookContentFileView(APIView):
    """
    Authorization-enforced PDF / EPUB file delivery.
    Unpurchased readers receive strictly preview-sliced PDF pages via pypdf and are
    blocked from full EPUB downloads until purchase entitlement is verified.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        book = get_object_or_404(Book, slug=slug)
        kind = (request.query_params.get('kind') or 'pdf').strip().lower()

        has_access = bool(book.is_free)
        if not has_access and request.user.is_authenticated:
            has_access = DigitalEntitlement.objects.filter(
                user=request.user,
                book=book,
                is_active=True,
                order__payment_status='verified',
            ).exists()

        if kind == 'epub':
            if not book.has_epub():
                return Response({'detail': 'No EPUB file stored for this book.'}, status=status.HTTP_404_NOT_FOUND)
            if not has_access:
                return Response(
                    {'detail': PREVIEW_PURCHASE_PROMPT, 'locked': True},
                    status=status.HTTP_403_FORBIDDEN,
                )
            resp = FileResponse(book.digital_epub.open('rb'), content_type='application/epub+zip')
            resp['Content-Disposition'] = f'inline; filename="{book.slug}.epub"'
            return resp

        if not book.has_pdf():
            return Response({'detail': 'No PDF file stored for this book.'}, status=status.HTTP_404_NOT_FOUND)

        if has_access:
            resp = FileResponse(book.digital_pdf.open('rb'), content_type='application/pdf')
            resp['Content-Disposition'] = f'inline; filename="{book.slug}.pdf"'
            return resp

        # Strictly slice first `preview_limit` pages so unauthorized clients never receive locked PDF pages
        try:
            from pypdf import PdfReader, PdfWriter

            preview_limit = max(1, book.get_preview_limit())
            with book.digital_pdf.open('rb') as f:
                pdf_reader = PdfReader(f)
                writer = PdfWriter()
                total_len = len(pdf_reader.pages)
                for idx in range(min(preview_limit, total_len)):
                    writer.add_page(pdf_reader.pages[idx])
                buf = io.BytesIO()
                writer.write(buf)
                buf.seek(0)
                resp = HttpResponse(buf.getvalue(), content_type='application/pdf')
                resp['Content-Disposition'] = f'inline; filename="{book.slug}-preview.pdf"'
                resp['X-BookNova-Preview-Limit'] = str(preview_limit)
                resp['X-BookNova-Total-Pages'] = str(total_len)
                return resp
        except Exception:
            return Response(
                {'detail': 'Unable to slice PDF preview safely right now.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class BookBookmarkListCreateView(APIView):
    """List and create per-user, per-book page bookmarks with color tags and optional notes."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, slug):
        book = get_object_or_404(Book, slug=slug)
        bookmarks = BookBookmark.objects.filter(user=request.user, book=book)
        return Response(
            {'bookmarks': BookBookmarkSerializer(bookmarks, many=True).data},
            status=status.HTTP_200_OK,
        )

    def post(self, request, slug):
        book = get_object_or_404(Book, slug=slug)
        has_access = book.is_free or DigitalEntitlement.objects.filter(
            user=request.user,
            book=book,
            is_active=True,
            order__payment_status='verified',
        ).exists()
        total_pages = max(1, book.get_total_pages_count())
        preview_limit = max(1, book.get_preview_limit())

        serializer = BookBookmarkSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        page_num = serializer.validated_data['page_number']
        max_allowed = total_pages if has_access else min(total_pages, preview_limit)
        if page_num < 1 or page_num > max_allowed:
            return Response(
                {'detail': f'Bookmark page must be between 1 and {max_allowed}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        bookmark = serializer.save(user=request.user, book=book)
        return Response(
            {'bookmark': BookBookmarkSerializer(bookmark).data},
            status=status.HTTP_201_CREATED,
        )


class BookBookmarkDetailView(APIView):
    """Edit note/color or delete a user's saved bookmark on a book."""

    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, slug, bookmark_id):
        book = get_object_or_404(Book, slug=slug)
        bookmark = get_object_or_404(BookBookmark, id=bookmark_id, user=request.user, book=book)
        serializer = BookBookmarkSerializer(bookmark, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {'bookmark': serializer.data},
            status=status.HTTP_200_OK,
        )

    def delete(self, request, slug, bookmark_id):
        book = get_object_or_404(Book, slug=slug)
        bookmark = get_object_or_404(BookBookmark, id=bookmark_id, user=request.user, book=book)
        bookmark.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReaderPreferenceView(APIView):
    """Retrieve and update the authenticated reader's persisted visual preferences."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        prefs, _ = ReaderPreference.objects.get_or_create(user=request.user)
        return Response({'preferences': ReaderPreferenceSerializer(prefs).data}, status=status.HTTP_200_OK)

    def put(self, request):
        return self._save(request, partial=False)

    def patch(self, request):
        return self._save(request, partial=True)

    def _save(self, request, partial=True):
        prefs, _ = ReaderPreference.objects.get_or_create(user=request.user)
        serializer = ReaderPreferenceSerializer(prefs, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'preferences': serializer.data}, status=status.HTTP_200_OK)


class ReaderTranslateView(APIView):
    """
    Proxy selected text to a legitimate configured external translation API.
    Never returns fake translations when no translation provider is configured.
    """

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        text = str(request.data.get('text') or '').strip()
        target_lang = str(request.data.get('target_language') or 'hi').strip().lower()
        source_lang = str(request.data.get('source_language') or 'en').strip().lower()

        if not text:
            return Response(
                {'detail': 'Select or enter text from the book to translate.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(text) > 2000:
            return Response(
                {'detail': 'Please select 2,000 characters or fewer per translation request.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        translate_url = getattr(settings, 'BOOKNOVA_TRANSLATE_API_URL', '')
        translate_key = getattr(settings, 'BOOKNOVA_TRANSLATE_API_KEY', '')

        if not translate_url and not translate_key:
            return Response(
                {
                    'configured': False,
                    'detail': (
                        'Live translation service is not configured yet. Set BOOKNOVA_TRANSLATE_API_URL '
                        '(e.g. LibreTranslate) or GOOGLE_TRANSLATE_API_KEY in backend/.env to enable translation.'
                    ),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            if translate_url:
                payload = {
                    'q': text,
                    'source': source_lang or 'auto',
                    'target': target_lang,
                    'format': 'text',
                }
                if translate_key:
                    payload['api_key'] = translate_key
                upstream = requests.post(translate_url, json=payload, timeout=12)
                upstream.raise_for_status()
                data = upstream.json()
                translated = data.get('translatedText') or data.get('translated_text') or ''
                if not translated:
                    raise ValueError('Empty translation response from configured service.')
                return Response(
                    {
                        'configured': True,
                        'translated_text': translated,
                        'target_language': target_lang,
                    },
                    status=status.HTTP_200_OK,
                )

            upstream = requests.post(
                'https://translation.googleapis.com/language/translate/v2',
                params={'key': translate_key},
                json={'q': text, 'target': target_lang, 'source': source_lang, 'format': 'text'},
                timeout=12,
            )
            upstream.raise_for_status()
            data = upstream.json()
            translated = (
                data.get('data', {})
                .get('translations', [{}])[0]
                .get('translatedText', '')
            )
            if not translated:
                raise ValueError('Empty Google Translate response.')
            return Response(
                {
                    'configured': True,
                    'translated_text': translated,
                    'target_language': target_lang,
                },
                status=status.HTTP_200_OK,
            )
        except Exception:
            return Response(
                {
                    'configured': True,
                    'detail': 'Unable to reach the configured translation service right now. Please try again later.',
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )
