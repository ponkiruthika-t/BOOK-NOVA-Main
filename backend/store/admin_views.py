from datetime import timedelta
from decimal import Decimal
import secrets
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Sum
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import (
    Book,
    DigitalEntitlement,
    OperationalExpense,
    Order,
    OrderItem,
    OrderTrackingEvent,
    PaymentTransaction,
    PlatformNotification,
    PlatformSettings,
    PromotionalOffer,
    RefundRequest,
    Review,
    Vendor,
    VendorPayout,
)
from .serializers import (
    BookSummarySerializer,
    OperationalExpenseSerializer,
    OrderSerializer,
    PlatformNotificationSerializer,
    PlatformSettingsSerializer,
    PromotionalOfferSerializer,
    RefundRequestSerializer,
    ReviewSerializer,
    StaffUserSerializer,
    VendorPayoutSerializer,
    VendorSerializer,
)
from .vendor_views import _compute_vendor_financials

User = get_user_model()


class IsSuperAdminOrStaff(permissions.BasePermission):
    """Authorize Super Admin and permitted internal staff accounts."""

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == User.ROLE_SUPER_ADMIN:
            return True
        if user.role == User.ROLE_STAFF and user.is_staff:
            req_perm = getattr(view, 'required_permission', None)
            if not req_perm:
                return True
            return req_perm in (user.staff_permissions or [])
        return False


def _compute_platform_finance(period='monthly'):
    now = timezone.now()
    if period == 'yearly':
        since = now - timedelta(days=365)
    elif period == 'quarterly':
        since = now - timedelta(days=90)
    else:
        since = now - timedelta(days=30)

    paid_orders = Order.objects.filter(payment_status='verified').exclude(status=Order.STATUS_CANCELLED)
    period_orders = paid_orders.filter(created_at__gte=since)

    total_gross_sales = paid_orders.aggregate(s=Sum('total_amount'))['s'] or Decimal('0.00')
    total_customer_payments = (
        PaymentTransaction.objects.filter(status='verified').aggregate(s=Sum('amount'))['s']
        or total_gross_sales
    )
    period_income = period_orders.aggregate(s=Sum('total_amount'))['s'] or Decimal('0.00')

    verified_items = OrderItem.objects.filter(
        order__payment_status='verified',
    ).exclude(order__status=Order.STATUS_CANCELLED).select_related('vendor', 'order')

    settings_obj = PlatformSettings.get_solo()
    default_rate = settings_obj.default_commission_rate / Decimal('100')

    commission_revenue = Decimal('0.00')
    vendor_earnings = Decimal('0.00')
    for item in verified_items:
        line = Decimal(item.line_total or 0)
        comm = Decimal(item.platform_commission_amount or 0)
        earn = Decimal(item.vendor_earning_amount or 0)
        if line > 0 and comm == 0 and earn == 0:
            rate = (
                (item.vendor.commission_rate / Decimal('100'))
                if (item.vendor and item.vendor.commission_rate is not None)
                else default_rate
            )
            comm = (line * rate).quantize(Decimal('0.01'))
            earn = line - comm
        commission_revenue += comm
        if item.vendor_id:
            vendor_earnings += earn

    paid_to_vendors = (
        VendorPayout.objects.filter(status=VendorPayout.STATUS_PAID).aggregate(s=Sum('amount_paid'))['s']
        or Decimal('0.00')
    )
    pending_vendor_payments = max(Decimal('0.00'), vendor_earnings - paid_to_vendors)

    total_refund_amount = (
        RefundRequest.objects.filter(
            status__in=[RefundRequest.STATUS_APPROVED, RefundRequest.STATUS_PROCESSED]
        ).aggregate(s=Sum('amount'))['s']
        or Decimal('0.00')
    )

    total_expenses = OperationalExpense.objects.aggregate(s=Sum('amount'))['s'] or Decimal('0.00')
    period_expenses = (
        OperationalExpense.objects.filter(expense_date__gte=since.date()).aggregate(s=Sum('amount'))['s']
        or Decimal('0.00')
    )

    # BookNova revenue = Commission revenue + direct BookNova Press sales (where vendor is None)
    direct_press_sales = (
        OrderItem.objects.filter(
            vendor__isnull=True,
            order__payment_status='verified',
        )
        .exclude(order__status=Order.STATUS_CANCELLED)
        .aggregate(s=Sum('line_total'))['s']
        or Decimal('0.00')
    )
    platform_total_revenue = commission_revenue + direct_press_sales
    net_profit = platform_total_revenue - total_refund_amount - total_expenses

    monthly_series_qs = (
        paid_orders.annotate(month=TruncMonth('created_at'))
        .values('month')
        .annotate(gross_sales=Sum('total_amount'))
        .order_by('month')
    )
    monthly_series = [
        {
            'label': m['month'].strftime('%b %Y') if m['month'] else 'Current',
            'gross_sales': float(m['gross_sales'] or 0),
        }
        for m in monthly_series_qs
    ]

    return {
        'period': period,
        'total_gross_sales': float(total_gross_sales),
        'total_customer_payments': float(total_customer_payments),
        'platform_commission_revenue': float(commission_revenue),
        'direct_press_revenue': float(direct_press_sales),
        'total_revenue': float(platform_total_revenue),
        'total_vendor_earnings': float(vendor_earnings),
        'total_paid_to_vendors': float(paid_to_vendors),
        'pending_vendor_payments': float(pending_vendor_payments),
        'total_refund_amount': float(total_refund_amount),
        'operational_expenses': float(total_expenses),
        'monthly_income': float(period_income),
        'monthly_expenses': float(period_expenses),
        'net_profit_or_loss': float(net_profit),
        'monthly_series': monthly_series,
    }


class AdminOverviewView(APIView):
    permission_classes = [IsSuperAdminOrStaff]

    def get(self, request):
        fin = _compute_platform_finance('monthly')
        recent = []
        for n in PlatformNotification.objects.filter(
            audience=PlatformNotification.AUDIENCE_SUPER_ADMIN
        )[:6]:
            recent.append(
                {
                    'id': n.id,
                    'category': n.category,
                    'title': n.title,
                    'message': n.message,
                    'created_at': n.created_at.isoformat(),
                }
            )

        return Response(
            {
                'stats': {
                    'total_orders': Order.objects.count(),
                    'total_registered_vendors': Vendor.objects.count(),
                    'active_vendors': Vendor.objects.filter(
                        status__in=[Vendor.STATUS_ACTIVE, Vendor.STATUS_APPROVED]
                    ).count(),
                    'pending_vendor_applications': Vendor.objects.filter(
                        status__in=[Vendor.STATUS_NEW, Vendor.STATUS_PENDING]
                    ).count(),
                    'total_books': Book.objects.count(),
                    'total_sales': fin['total_gross_sales'],
                    'total_revenue': fin['total_revenue'],
                    'net_profit_or_loss': fin['net_profit_or_loss'],
                    'pending_refund_requests': RefundRequest.objects.filter(
                        status=RefundRequest.STATUS_PENDING
                    ).count(),
                    'pending_vendor_payments': fin['pending_vendor_payments'],
                },
                'finance_summary': fin,
                'recent_activities': recent,
            },
            status=status.HTTP_200_OK,
        )


class AdminOrdersView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'orders'

    def get(self, request):
        status_filter = (request.query_params.get('status') or '').strip()
        qs = Order.objects.prefetch_related('items__book', 'items__vendor', 'tracking_events', 'refund_requests')
        if status_filter and status_filter != 'all':
            qs = qs.filter(status=status_filter)
        return Response(
            {'orders': OrderSerializer(qs, many=True).data},
            status=status.HTTP_200_OK,
        )


class AdminOrderDetailActionView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'orders'

    def patch(self, request, order_number):
        order = get_object_or_404(Order, order_number=order_number)
        next_status = (request.data.get('status') or '').strip()
        valid = dict(Order.ORDER_STATUS_CHOICES)
        if next_status not in valid:
            return Response({'detail': 'Invalid order status.'}, status=status.HTTP_400_BAD_REQUEST)

        order.status = next_status
        if 'courier_name' in request.data:
            order.courier_name = str(request.data.get('courier_name') or '').strip()
        if 'tracking_number' in request.data:
            order.tracking_number = str(request.data.get('tracking_number') or '').strip()
        if 'estimated_delivery_date' in request.data:
            order.estimated_delivery_date = request.data.get('estimated_delivery_date') or None
        if next_status == Order.STATUS_CANCELLED and not order.cancelled_at:
            order.cancelled_at = timezone.now()
            order.cancellation_reason = str(request.data.get('cancellation_reason') or 'Cancelled by Super Admin').strip()
        order.save()

        order.items.update(vendor_shipping_status=next_status)
        OrderTrackingEvent.objects.create(
            order=order,
            status=next_status,
            title=valid[next_status],
            description=str(request.data.get('description') or f'Updated to {valid[next_status]} by BookNova Operations.').strip(),
            location=str(request.data.get('location') or '').strip(),
        )
        return Response({'order': OrderSerializer(order).data}, status=status.HTTP_200_OK)


class AdminVendorsView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'vendors'

    def get(self, request):
        bucket = (request.query_params.get('status') or '').strip()
        qs = Vendor.objects.select_related('user').all()
        if bucket and bucket != 'all':
            qs = qs.filter(status=bucket)
        return Response(
            {
                'vendors': VendorSerializer(
                    qs,
                    many=True,
                    context={'request': request},
                ).data
            },
            status=status.HTTP_200_OK,
        )


class AdminVendorDetailView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'vendors'

    def get(self, request, pk):
        vendor = get_object_or_404(Vendor.objects.select_related('user'), pk=pk)
        books = Book.objects.filter(vendor=vendor)
        order_ids = (
            OrderItem.objects.filter(vendor=vendor).values_list('order_id', flat=True).distinct()
        )
        orders = Order.objects.filter(id__in=order_ids).prefetch_related('items', 'tracking_events')
        fin = _compute_vendor_financials(vendor)

        return Response(
            {
                'vendor': VendorSerializer(vendor, context={'request': request}).data,
                'books': BookSummarySerializer(books, many=True, context={'request': request}).data,
                'orders': OrderSerializer(orders, many=True).data,
                'financials': fin,
            },
            status=status.HTTP_200_OK,
        )


class AdminVendorActionView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'vendors'

    def post(self, request, pk):
        vendor = get_object_or_404(Vendor.objects.select_related('user'), pk=pk)
        action = str(request.data.get('action') or '').strip().lower()
        reason = str(request.data.get('rejection_reason') or '').strip()

        with transaction.atomic():
            if 'commission_rate' in request.data and request.data.get('commission_rate') not in (None, ''):
                vendor.commission_rate = Decimal(str(request.data['commission_rate']))

            if action in ('approve', 'activate'):
                vendor.status = Vendor.STATUS_ACTIVE
                vendor.rejection_reason = ''
                if not vendor.approved_at:
                    vendor.approved_at = timezone.now()
                vendor.user.is_active = True
                vendor.user.role = User.ROLE_VENDOR
                vendor.user.save(update_fields=['is_active', 'role'])
                PlatformNotification.objects.create(
                    audience=PlatformNotification.AUDIENCE_VENDOR,
                    vendor=vendor,
                    user=vendor.user,
                    category='vendor_approved',
                    title='Vendor Account Approved!',
                    message=(
                        f'Congratulations {vendor.owner_name}! “{vendor.bookstore_name}” '
                        'is now Active on BookNova. You can now add books and manage orders.'
                    ),
                )
            elif action == 'reject':
                vendor.status = Vendor.STATUS_REJECTED
                vendor.rejection_reason = reason or 'Business verification requirements not met.'
                vendor.user.is_active = False
                vendor.user.save(update_fields=['is_active'])
            elif action == 'suspend':
                vendor.status = Vendor.STATUS_SUSPENDED
                vendor.rejection_reason = reason or vendor.rejection_reason
                vendor.user.is_active = False
                vendor.user.save(update_fields=['is_active'])
                PlatformNotification.objects.create(
                    audience=PlatformNotification.AUDIENCE_VENDOR,
                    vendor=vendor,
                    user=vendor.user,
                    category='vendor_suspended',
                    title='Vendor Account Suspended',
                    message=reason or 'Your vendor account has been paused pending compliance review.',
                )
            elif action != 'update_commission':
                return Response({'detail': 'Invalid vendor action.'}, status=status.HTTP_400_BAD_REQUEST)

            vendor.save()

        return Response(
            {
                'vendor': VendorSerializer(vendor, context={'request': request}).data,
                'message': f'Vendor “{vendor.bookstore_name}” updated ({vendor.get_status_display()}).',
            },
            status=status.HTTP_200_OK,
        )


class AdminCatalogView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'catalog'

    def get(self, request):
        books = Book.objects.select_related('vendor').all().order_by('-id')
        return Response(
            {'books': BookSummarySerializer(books, many=True, context={'request': request}).data},
            status=status.HTTP_200_OK,
        )


class AdminCatalogActionView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'catalog'

    def patch(self, request, slug):
        book = get_object_or_404(Book.objects.select_related('vendor'), slug=slug)
        next_listing = request.data.get('listing_status')
        if next_listing in (Book.LISTING_PENDING, Book.LISTING_APPROVED, Book.LISTING_REJECTED):
            book.listing_status = next_listing
            if next_listing == Book.LISTING_APPROVED:
                book.is_physical_available = True
            if book.vendor:
                PlatformNotification.objects.create(
                    audience=PlatformNotification.AUDIENCE_VENDOR,
                    vendor=book.vendor,
                    category='catalog_review',
                    title=f'Book Listing {next_listing.title()}: {book.title}',
                    message=f'BookNova Admin marked “{book.title}” as {next_listing}.',
                )
        if 'price' in request.data:
            book.price = max(1, int(float(request.data['price'])))
        if 'stock_quantity' in request.data:
            book.stock_quantity = max(0, int(request.data['stock_quantity']))
        book.save()
        return Response(
            {'book': BookSummarySerializer(book, context={'request': request}).data},
            status=status.HTTP_200_OK,
        )


class AdminFinanceView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'finance'

    def get(self, request):
        period = (request.query_params.get('period') or 'monthly').strip().lower()
        fin = _compute_platform_finance(period)
        expenses = OperationalExpense.objects.all()
        transactions = PaymentTransaction.objects.select_related('order').order_by('-created_at')[:30]
        tx_rows = [
            {
                'id': t.id,
                'order_number': t.order.order_number,
                'gateway': t.gateway,
                'gateway_payment_id': t.gateway_payment_id or t.gateway_order_id,
                'amount': float(t.amount),
                'status': t.status,
                'created_at': t.created_at.isoformat(),
            }
            for t in transactions
        ]
        return Response(
            {
                'summary': fin,
                'expenses': OperationalExpenseSerializer(expenses, many=True).data,
                'transactions': tx_rows,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        title = str(request.data.get('title') or '').strip()
        if not title:
            return Response({'detail': 'Expense title is required.'}, status=status.HTTP_400_BAD_REQUEST)
        expense = OperationalExpense.objects.create(
            title=title,
            category=str(request.data.get('category') or 'Logistics & Operations').strip(),
            amount=Decimal(str(request.data.get('amount') or '0')),
            expense_date=request.data.get('expense_date') or timezone.localdate(),
            notes=str(request.data.get('notes') or '').strip(),
        )
        return Response(
            {'expense': OperationalExpenseSerializer(expense).data},
            status=status.HTTP_201_CREATED,
        )


class AdminPayoutsView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'payouts'

    def get(self, request):
        vendors = Vendor.objects.filter(
            status__in=[Vendor.STATUS_ACTIVE, Vendor.STATUS_APPROVED, Vendor.STATUS_SUSPENDED]
        )
        ledgers = []
        for v in vendors:
            fin = _compute_vendor_financials(v)
            ledgers.append(
                {
                    'vendor_id': v.id,
                    'vendor_name': v.bookstore_name,
                    'owner_name': v.owner_name,
                    **fin,
                }
            )
        payouts = VendorPayout.objects.select_related('vendor').all()
        return Response(
            {
                'vendor_ledgers': ledgers,
                'payout_history': VendorPayoutSerializer(payouts, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminSettlePayoutView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'payouts'

    def post(self, request):
        vendor_id = request.data.get('vendor_id')
        vendor = get_object_or_404(Vendor, pk=vendor_id)
        fin = _compute_vendor_financials(vendor)
        amount = Decimal(str(request.data.get('amount_paid') or fin['pending_payments'] or '0'))
        if amount <= 0:
            return Response(
                {'detail': 'Payout amount must be greater than zero.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        tx_id = str(request.data.get('transaction_id') or f'PAYOUT-{secrets.token_hex(4).upper()}').strip()

        payout = VendorPayout.objects.create(
            vendor=vendor,
            gross_sales_amount=Decimal(str(fin['total_sales'])),
            commission_amount=Decimal(str(fin['commission_deduction'])),
            net_payable_amount=Decimal(str(fin['net_payable'])),
            amount_paid=amount,
            transaction_id=tx_id,
            payment_date=timezone.now(),
            status=VendorPayout.STATUS_PAID,
            notes=str(request.data.get('notes') or 'Vendor settlement transfer').strip(),
        )

        PlatformNotification.objects.create(
            audience=PlatformNotification.AUDIENCE_VENDOR,
            vendor=vendor,
            category='payout',
            title=f'Payout Settled: ₹{amount}',
            message=f'BookNova transferred ₹{amount} via Transaction #{tx_id}.',
        )

        return Response(
            {
                'payout': VendorPayoutSerializer(payout).data,
                'message': f'Settled ₹{amount} to {vendor.bookstore_name}.',
            },
            status=status.HTTP_201_CREATED,
        )


class AdminRefundsView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'refunds'

    def get(self, request):
        refunds = RefundRequest.objects.select_related('order', 'user', 'vendor', 'book').prefetch_related('order__items__vendor')
        return Response(
            {'refunds': RefundRequestSerializer(refunds, many=True).data},
            status=status.HTTP_200_OK,
        )


class AdminRefundDecisionView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'refunds'

    def post(self, request, pk):
        decision = str(request.data.get('decision') or '').strip().lower()
        admin_note = str(request.data.get('admin_note') or '').strip()
        if decision not in ('approve', 'reject'):
            return Response({'detail': 'Decision must be approve or reject.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            refund_req = get_object_or_404(
                RefundRequest.objects.select_for_update().select_related('order'),
                pk=pk,
            )
            order = refund_req.order

            if decision == 'approve':
                refund_req.status = RefundRequest.STATUS_PROCESSED
                refund_req.admin_note = admin_note or 'Approved and refunded by Super Admin.'
                refund_req.resolved_at = timezone.now()
                refund_req.save(update_fields=['status', 'admin_note', 'resolved_at'])

                order.payment_status = 'refunded'
                if order.status in (
                    Order.STATUS_ORDER_PLACED,
                    Order.STATUS_PAYMENT_CONFIRMED,
                    Order.STATUS_PROCESSING,
                ):
                    order.status = Order.STATUS_CANCELLED
                    order.estimated_delivery_date = None
                    order.cancelled_at = order.cancelled_at or timezone.now()
                    for item in order.items.select_related('book'):
                        item.book.stock_quantity += item.quantity
                        item.book.save(update_fields=['stock_quantity'])
                order.save()

                DigitalEntitlement.objects.filter(
                    user=refund_req.user,
                    order=order,
                ).update(is_active=False)

                PaymentTransaction.objects.create(
                    order=order,
                    gateway=order.payment_method,
                    gateway_order_id=order.razorpay_order_id or order.order_number,
                    gateway_payment_id=f'RFND-{secrets.token_hex(5).upper()}',
                    amount=refund_req.amount,
                    currency='INR',
                    status='refunded',
                    verified_at=timezone.now(),
                    raw_payload={'refund_request_id': refund_req.id, 'reason': refund_req.reason},
                )

                OrderTrackingEvent.objects.create(
                    order=order,
                    status=order.status,
                    title='Refund Approved & Processed',
                    description=f'Refund of ₹{refund_req.amount} approved by BookNova Super Admin.',
                )
            else:
                refund_req.status = RefundRequest.STATUS_REJECTED
                refund_req.admin_note = admin_note or 'Refund request declined after review.'
                refund_req.resolved_at = timezone.now()
                refund_req.save(update_fields=['status', 'admin_note', 'resolved_at'])
                OrderTrackingEvent.objects.create(
                    order=order,
                    status=order.status,
                    title='Refund Declined',
                    description=refund_req.admin_note,
                )

        return Response(
            {'refund': RefundRequestSerializer(refund_req).data},
            status=status.HTTP_200_OK,
        )


class AdminReviewsView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'reviews'

    def get(self, request):
        website_reviews = Review.objects.filter(review_type=Review.TYPE_WEBSITE).select_related('user')
        book_reviews = Review.objects.filter(review_type=Review.TYPE_BOOK).select_related('book', 'vendor', 'user')
        return Response(
            {
                'website_reviews': ReviewSerializer(website_reviews, many=True).data,
                'book_reviews': ReviewSerializer(book_reviews, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminReviewActionView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'reviews'

    def patch(self, request, pk):
        rev = get_object_or_404(Review, pk=pk)
        if 'is_approved' in request.data:
            rev.is_approved = bool(request.data['is_approved'])
            rev.save(update_fields=['is_approved'])
        return Response({'review': ReviewSerializer(rev).data}, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        rev = get_object_or_404(Review, pk=pk)
        rev.delete()
        return Response({'deleted': True}, status=status.HTTP_200_OK)


class AdminOffersView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'offers'

    def get(self, request):
        offers = PromotionalOffer.objects.select_related('vendor').all()
        return Response(
            {'offers': PromotionalOfferSerializer(offers, many=True).data},
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        data = request.data
        code = str(data.get('code') or '').strip().upper()
        title = str(data.get('title') or '').strip()
        if not code or not title:
            return Response({'detail': 'Coupon code and offer title are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if PromotionalOffer.objects.filter(code__iexact=code).exists():
            return Response({'detail': 'Offer code already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        vendor = None
        if data.get('vendor_id'):
            vendor = Vendor.objects.filter(pk=data['vendor_id']).first()

        offer = PromotionalOffer.objects.create(
            code=code,
            title=title,
            offer_type=data.get('offer_type') or PromotionalOffer.OFFER_COUPON,
            discount_kind=data.get('discount_kind') or PromotionalOffer.KIND_PERCENT,
            discount_value=Decimal(str(data.get('discount_value') or '10')),
            category_target=str(data.get('category_target') or '').strip(),
            vendor=vendor,
            min_order_value=Decimal(str(data.get('min_order_value') or '0')),
            start_date=data.get('start_date') or timezone.now(),
            expiry_date=data.get('expiry_date') or (timezone.now() + timedelta(days=30)),
            usage_limit=max(1, int(data.get('usage_limit') or 100)),
            is_active=bool(data.get('is_active', True)),
            created_by=request.user,
        )
        return Response({'offer': PromotionalOfferSerializer(offer).data}, status=status.HTTP_201_CREATED)


class AdminOfferDetailView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'offers'

    def patch(self, request, pk):
        offer = get_object_or_404(PromotionalOffer, pk=pk)
        if 'is_active' in request.data:
            offer.is_active = bool(request.data['is_active'])
        if 'usage_limit' in request.data:
            offer.usage_limit = max(1, int(request.data['usage_limit']))
        offer.save()
        return Response({'offer': PromotionalOfferSerializer(offer).data}, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        offer = get_object_or_404(PromotionalOffer, pk=pk)
        offer.delete()
        return Response({'deleted': True}, status=status.HTTP_200_OK)


class AdminNotificationsView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'notifications'

    def get(self, request):
        notes = PlatformNotification.objects.filter(
            audience=PlatformNotification.AUDIENCE_SUPER_ADMIN
        )
        return Response(
            {'notifications': PlatformNotificationSerializer(notes, many=True).data},
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        nid = request.data.get('notification_id')
        qs = PlatformNotification.objects.filter(
            audience=PlatformNotification.AUDIENCE_SUPER_ADMIN
        )
        if nid:
            qs = qs.filter(id=nid)
        qs.update(is_read=True)
        return Response({'marked_read': True}, status=status.HTTP_200_OK)


class AdminStaffView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'staff'

    def get(self, request):
        staff_qs = User.objects.filter(
            role__in=[User.ROLE_SUPER_ADMIN, User.ROLE_STAFF]
        )
        return Response(
            {'staff': StaffUserSerializer(staff_qs, many=True).data},
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        data = request.data
        full_name = str(data.get('full_name') or '').strip()
        email = str(data.get('email') or '').strip().lower()
        password = str(data.get('password') or '')
        perms = data.get('staff_permissions') or []
        role = data.get('role') or User.ROLE_STAFF

        if not full_name or not email or len(password) < 8:
            return Response(
                {'detail': 'Full name, valid email, and 8+ char password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {'detail': 'Email address already belongs to a BookNova account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(password)
        except DjangoValidationError as exc:
            return Response({'detail': list(exc.messages)[0]}, status=status.HTTP_400_BAD_REQUEST)

        staff_user = User.objects.create_user(
            email=email,
            full_name=full_name,
            password=password,
            role=role,
            staff_permissions=perms if isinstance(perms, list) else [],
            is_staff=True,
            is_superuser=(role == User.ROLE_SUPER_ADMIN),
            is_active=True,
        )
        return Response({'staff': StaffUserSerializer(staff_user).data}, status=status.HTTP_201_CREATED)


class AdminStaffDetailView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'staff'

    def patch(self, request, pk):
        member = get_object_or_404(User, pk=pk)
        if 'staff_permissions' in request.data and isinstance(request.data['staff_permissions'], list):
            member.staff_permissions = request.data['staff_permissions']
        if 'is_active' in request.data and member.id != request.user.id:
            member.is_active = bool(request.data['is_active'])
        member.save()
        return Response({'staff': StaffUserSerializer(member).data}, status=status.HTTP_200_OK)


class AdminPlatformSettingsView(APIView):
    permission_classes = [IsSuperAdminOrStaff]
    required_permission = 'settings'

    def get(self, request):
        cfg = PlatformSettings.get_solo()
        return Response({'settings': PlatformSettingsSerializer(cfg).data}, status=status.HTTP_200_OK)

    def patch(self, request):
        cfg = PlatformSettings.get_solo()
        data = request.data
        if 'platform_name' in data:
            cfg.platform_name = str(data['platform_name']).strip() or cfg.platform_name
        if 'support_email' in data:
            cfg.support_email = str(data['support_email']).strip() or cfg.support_email
        if 'default_commission_rate' in data:
            cfg.default_commission_rate = Decimal(str(data['default_commission_rate']))
        if 'shipping_fee' in data:
            cfg.shipping_fee = Decimal(str(data['shipping_fee']))
        if 'free_shipping_threshold' in data:
            cfg.free_shipping_threshold = Decimal(str(data['free_shipping_threshold']))
        if 'free_preview_pages' in data:
            cfg.free_preview_pages = max(1, int(data['free_preview_pages']))
        if 'auto_approve_vendor_books' in data:
            cfg.auto_approve_vendor_books = bool(data['auto_approve_vendor_books'])
        if 'maintenance_mode' in data:
            cfg.maintenance_mode = bool(data['maintenance_mode'])
        cfg.save()
        return Response({'settings': PlatformSettingsSerializer(cfg).data}, status=status.HTTP_200_OK)
