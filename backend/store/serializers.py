import re
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers
from .models import (
    Book,
    BookBookmark,
    Cart,
    CartItem,
    DigitalEntitlement,
    OperationalExpense,
    Order,
    OrderItem,
    OrderTrackingEvent,
    PlatformNotification,
    PlatformSettings,
    PromotionalOffer,
    ReaderPreference,
    ReadingProgress,
    RefundRequest,
    Review,
    Vendor,
    VendorPayout,
)

User = get_user_model()


def _format_inr_num(value):
    return float(value or 0)


class BookSummarySerializer(serializers.ModelSerializer):
    """Catalog & vendor listing representation exposing preview limits and stock/entitlement status."""

    id = serializers.CharField(source='slug', read_only=True)
    vendor_id = serializers.IntegerField(source='vendor.id', read_only=True, allow_null=True)
    vendor_name = serializers.SerializerMethodField()
    cover_image = serializers.SerializerMethodField()
    coverImage = serializers.SerializerMethodField()
    originalPrice = serializers.IntegerField(source='original_price', read_only=True)
    preview_limit = serializers.SerializerMethodField()
    total_reader_pages = serializers.SerializerMethodField()
    has_access = serializers.SerializerMethodField()
    reading_progress = serializers.SerializerMethodField()
    source_type = serializers.SerializerMethodField()
    has_pdf = serializers.SerializerMethodField()
    has_epub = serializers.SerializerMethodField()
    back_cover_image = serializers.SerializerMethodField()

    class Meta:
        model = Book
        fields = (
            'id',
            'slug',
            'vendor_id',
            'vendor_name',
            'title',
            'author',
            'category',
            'edition',
            'year',
            'pages',
            'read_time',
            'rating',
            'price',
            'original_price',
            'originalPrice',
            'cover_image',
            'coverImage',
            'back_cover_image',
            'description',
            'publisher',
            'isbn',
            'language',
            'listing_status',
            'is_free',
            'preview_limit',
            'total_reader_pages',
            'downloadable_permitted',
            'is_physical_available',
            'stock_quantity',
            'low_stock_threshold',
            'has_access',
            'reading_progress',
            'source_type',
            'has_pdf',
            'has_epub',
            'external_reading_url',
            'front_matter',
        )

    def get_vendor_name(self, obj):
        return obj.vendor.bookstore_name if obj.vendor else 'BookNova Press'

    def get_cover_image(self, obj):
        return obj.resolved_cover_url(request=self.context.get('request'))

    def get_coverImage(self, obj):
        return self.get_cover_image(obj)

    def get_back_cover_image(self, obj):
        return obj.resolved_back_cover_url(request=self.context.get('request'))

    def get_preview_limit(self, obj):
        return obj.get_preview_limit()

    def get_total_reader_pages(self, obj):
        return obj.get_total_pages_count()

    def get_source_type(self, obj):
        return obj.get_content_source_type()

    def get_has_pdf(self, obj):
        return obj.has_pdf()

    def get_has_epub(self, obj):
        return obj.has_epub()

    def get_has_access(self, obj):
        if obj.is_free:
            return True
        entitled_ids = self.context.get('entitled_book_ids') or set()
        return obj.id in entitled_ids

    def get_reading_progress(self, obj):
        progress_map = self.context.get('progress_map') or {}
        entry = progress_map.get(obj.id)
        if not entry:
            return None
        return {
            'last_page': entry.last_page,
            'total_pages': entry.total_pages,
            'progress_percent': entry.progress_percent,
            'completed': entry.completed,
            'updated_at': entry.updated_at.isoformat(),
        }


class VendorSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    business_type_label = serializers.CharField(source='get_business_type_display', read_only=True)
    business_document_url = serializers.SerializerMethodField()
    books_count = serializers.SerializerMethodField()
    orders_count = serializers.SerializerMethodField()

    class Meta:
        model = Vendor
        fields = (
            'id',
            'bookstore_name',
            'owner_name',
            'email',
            'mobile_number',
            'mobile_verified',
            'business_address',
            'city',
            'state',
            'pincode',
            'business_type',
            'business_type_label',
            'categories',
            'gstin',
            'business_document_name',
            'business_document_url',
            'status',
            'status_label',
            'rejection_reason',
            'commission_rate',
            'books_count',
            'orders_count',
            'created_at',
            'approved_at',
        )

    def get_business_document_url(self, obj):
        if obj.business_document:
            req = self.context.get('request')
            url = obj.business_document.url
            return req.build_absolute_uri(url) if req else url
        return ''

    def get_books_count(self, obj):
        return obj.books.count()

    def get_orders_count(self, obj):
        return (
            obj.order_items.filter(order__payment_status='verified')
            .values('order_id')
            .distinct()
            .count()
        )


class CartItemSerializer(serializers.ModelSerializer):
    book = BookSummarySerializer(read_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = ('id', 'book', 'quantity', 'line_total')

    def get_line_total(self, obj):
        return obj.book.price * obj.quantity


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_items = serializers.SerializerMethodField()
    selling_subtotal = serializers.SerializerMethodField()
    original_subtotal = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ('items', 'total_items', 'selling_subtotal', 'original_subtotal', 'updated_at')

    def get_total_items(self, obj):
        return sum(i.quantity for i in obj.items.all())

    def get_selling_subtotal(self, obj):
        return sum(i.book.price * i.quantity for i in obj.items.all())

    def get_original_subtotal(self, obj):
        total = 0
        for item in obj.items.all():
            orig = item.book.original_price if item.book.original_price > item.book.price else item.book.price
            total += orig * item.quantity
        return total


class OrderTrackingEventSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = OrderTrackingEvent
        fields = ('id', 'status', 'status_label', 'title', 'description', 'location', 'occurred_at')


class OrderItemSerializer(serializers.ModelSerializer):
    book_slug = serializers.CharField(source='book.slug', read_only=True)
    id = serializers.CharField(source='book.slug', read_only=True)
    vendor_id = serializers.IntegerField(source='vendor.id', read_only=True, allow_null=True)
    vendor_name = serializers.SerializerMethodField()
    title = serializers.CharField(source='book_title', read_only=True)
    author = serializers.CharField(source='book_author', read_only=True)
    price = serializers.SerializerMethodField()
    unit_price = serializers.SerializerMethodField()
    line_total = serializers.SerializerMethodField()
    platform_commission_amount = serializers.SerializerMethodField()
    vendor_earning_amount = serializers.SerializerMethodField()
    can_download = serializers.BooleanField(source='book.downloadable_permitted', read_only=True)

    class Meta:
        model = OrderItem
        fields = (
            'id',
            'book_slug',
            'vendor_id',
            'vendor_name',
            'title',
            'author',
            'book_title',
            'book_author',
            'cover_image',
            'price',
            'unit_price',
            'quantity',
            'line_total',
            'vendor_shipping_status',
            'platform_commission_amount',
            'vendor_earning_amount',
            'can_download',
        )

    def get_vendor_name(self, obj):
        return obj.vendor.bookstore_name if obj.vendor else 'BookNova Press'

    def get_price(self, obj):
        return _format_inr_num(obj.unit_price)

    def get_unit_price(self, obj):
        return _format_inr_num(obj.unit_price)

    def get_line_total(self, obj):
        return _format_inr_num(obj.line_total)

    def get_platform_commission_amount(self, obj):
        return _format_inr_num(obj.platform_commission_amount)

    def get_vendor_earning_amount(self, obj):
        return _format_inr_num(obj.vendor_earning_amount)


class OrderSerializer(serializers.ModelSerializer):
    id = serializers.CharField(source='order_number', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    delivery_address = serializers.CharField(source='formatted_delivery_address', read_only=True)
    placed_at = serializers.SerializerMethodField()
    total = serializers.SerializerMethodField()
    subtotal_amount = serializers.SerializerMethodField()
    shipping_amount = serializers.SerializerMethodField()
    discount_amount = serializers.SerializerMethodField()
    tax_amount = serializers.SerializerMethodField()
    total_amount = serializers.SerializerMethodField()
    items = OrderItemSerializer(many=True, read_only=True)
    tracking_events = OrderTrackingEventSerializer(many=True, read_only=True)
    can_cancel = serializers.SerializerMethodField()
    can_refund = serializers.SerializerMethodField()
    refund_status = serializers.SerializerMethodField()
    vendor_names = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            'id',
            'order_number',
            'placed_at',
            'created_at',
            'paid_at',
            'customer_name',
            'phone',
            'email',
            'address_line',
            'city',
            'state',
            'postal_code',
            'country',
            'delivery_address',
            'subtotal_amount',
            'shipping_amount',
            'discount_amount',
            'tax_amount',
            'total_amount',
            'total',
            'promo_code',
            'payment_method',
            'payment_method_label',
            'payment_status',
            'razorpay_order_id',
            'status',
            'status_label',
            'estimated_delivery_date',
            'courier_name',
            'tracking_number',
            'cancellation_reason',
            'cancelled_at',
            'can_cancel',
            'can_refund',
            'refund_status',
            'vendor_names',
            'items',
            'tracking_events',
        )

    def get_placed_at(self, obj):
        return obj.created_at.strftime('%d %b %Y')

    def get_subtotal_amount(self, obj):
        return _format_inr_num(obj.subtotal_amount)

    def get_shipping_amount(self, obj):
        return _format_inr_num(obj.shipping_amount)

    def get_discount_amount(self, obj):
        return _format_inr_num(obj.discount_amount)

    def get_tax_amount(self, obj):
        return _format_inr_num(obj.tax_amount)

    def get_total_amount(self, obj):
        return _format_inr_num(obj.total_amount)

    def get_total(self, obj):
        return _format_inr_num(obj.total_amount)

    def get_can_cancel(self, obj):
        return obj.status in (
            Order.STATUS_ORDER_PLACED,
            Order.STATUS_PAYMENT_CONFIRMED,
            Order.STATUS_PROCESSING,
        )

    def get_can_refund(self, obj):
        has_open_or_done = obj.refund_requests.exclude(status=RefundRequest.STATUS_REJECTED).exists()
        return obj.payment_status == 'verified' and not has_open_or_done

    def get_refund_status(self, obj):
        req = obj.refund_requests.first()
        if req:
            return req.status
        return 'processed' if obj.payment_status == 'refunded' else None

    def get_vendor_names(self, obj):
        names = []
        for item in obj.items.all():
            label = item.vendor.bookstore_name if item.vendor else 'BookNova Press'
            if label not in names:
                names.append(label)
        return names


class CreateOrderItemInputSerializer(serializers.Serializer):
    book_slug = serializers.SlugField(max_length=120)
    quantity = serializers.IntegerField(min_value=1, max_value=20)


class CreateOrderSerializer(serializers.Serializer):
    customer_name = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=30)
    email = serializers.EmailField(max_length=254)
    address_line = serializers.CharField(max_length=255)
    city = serializers.CharField(max_length=120)
    state = serializers.CharField(max_length=120)
    postal_code = serializers.CharField(max_length=24)
    country = serializers.CharField(max_length=100, default='India')
    promo_code = serializers.CharField(max_length=40, required=False, allow_blank=True, default='')
    payment_method = serializers.ChoiceField(choices=['razorpay', 'card', 'upi'])
    items = CreateOrderItemInputSerializer(many=True, allow_empty=False)

    def validate_customer_name(self, val):
        cleaned = val.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Customer name is required.')
        return cleaned

    def validate_phone(self, val):
        digits = re.sub(r'\D', '', val or '')
        if len(digits) < 8 or len(digits) > 15:
            raise serializers.ValidationError('Enter a valid delivery phone number.')
        return val.strip()

    def validate_postal_code(self, val):
        cleaned = (val or '').strip()
        if len(cleaned) < 4:
            raise serializers.ValidationError('Enter a valid Postal / PIN code.')
        return cleaned


class VerifyPaymentSerializer(serializers.Serializer):
    order_number = serializers.CharField(max_length=32)
    payment_method = serializers.ChoiceField(choices=['razorpay', 'card', 'upi'])
    razorpay_order_id = serializers.CharField(required=False, allow_blank=True)
    razorpay_payment_id = serializers.CharField(required=False, allow_blank=True)
    razorpay_signature = serializers.CharField(required=False, allow_blank=True)
    card_number = serializers.CharField(required=False, allow_blank=True)
    card_name = serializers.CharField(required=False, allow_blank=True)
    card_expiry = serializers.CharField(required=False, allow_blank=True)
    card_cvv = serializers.CharField(required=False, allow_blank=True)
    upi_id = serializers.CharField(required=False, allow_blank=True)


class ReadingProgressSerializer(serializers.Serializer):
    last_page = serializers.IntegerField(min_value=1)


class BookBookmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookBookmark
        fields = (
            'id',
            'page_number',
            'color',
            'note',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class ReaderPreferenceSerializer(serializers.ModelSerializer):
    brightness_level = serializers.IntegerField(min_value=50, max_value=160, default=100)
    contrast_level = serializers.IntegerField(min_value=50, max_value=180, default=100)
    zoom_scale = serializers.IntegerField(min_value=60, max_value=180, default=100)

    class Meta:
        model = ReaderPreference
        fields = (
            'brightness_enabled',
            'brightness_level',
            'contrast_enabled',
            'contrast_level',
            'invert_colors',
            'grayscale',
            'zoom_scale',
            'view_mode',
            'translation_enabled',
            'target_language',
            'updated_at',
        )
        read_only_fields = ('updated_at',)


class LibraryEntitlementSerializer(serializers.ModelSerializer):
    """Purchased physical books unlocked in My Library alongside saved digital progress."""

    id = serializers.CharField(source='book.slug', read_only=True)
    slug = serializers.CharField(source='book.slug', read_only=True)
    title = serializers.CharField(source='book.title', read_only=True)
    author = serializers.CharField(source='book.author', read_only=True)
    category = serializers.CharField(source='book.category', read_only=True)
    edition = serializers.CharField(source='book.edition', read_only=True)
    cover_image = serializers.SerializerMethodField()
    coverImage = serializers.SerializerMethodField()
    pages = serializers.IntegerField(source='book.pages', read_only=True)
    price = serializers.IntegerField(source='book.price', read_only=True)
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    order_status = serializers.CharField(source='order.get_status_display', read_only=True)
    total_reader_pages = serializers.SerializerMethodField()
    last_page = serializers.SerializerMethodField()
    progress_percent = serializers.SerializerMethodField()
    completed = serializers.SerializerMethodField()

    class Meta:
        model = DigitalEntitlement
        fields = (
            'id',
            'slug',
            'title',
            'author',
            'category',
            'edition',
            'cover_image',
            'coverImage',
            'pages',
            'price',
            'order_number',
            'order_status',
            'can_download',
            'unlocked_at',
            'total_reader_pages',
            'last_page',
            'progress_percent',
            'completed',
        )

    def get_cover_image(self, obj):
        return obj.book.resolved_cover_url(request=self.context.get('request'))

    def get_coverImage(self, obj):
        return self.get_cover_image(obj)

    def get_back_cover_image(self, obj):
        return obj.resolved_back_cover_url(request=self.context.get('request'))

    def _get_progress(self, obj):
        progress_map = self.context.get('progress_map') or {}
        return progress_map.get(obj.book_id)

    def get_total_reader_pages(self, obj):
        return obj.book.get_total_pages_count()

    def get_last_page(self, obj):
        p = self._get_progress(obj)
        return p.last_page if p else 1

    def get_progress_percent(self, obj):
        p = self._get_progress(obj)
        return p.progress_percent if p else 0

    def get_completed(self, obj):
        p = self._get_progress(obj)
        return bool(p.completed) if p else False


class VendorPayoutSerializer(serializers.ModelSerializer):
    vendor_id = serializers.IntegerField(source='vendor.id', read_only=True)
    vendor_name = serializers.CharField(source='vendor.bookstore_name', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    gross_sales_amount = serializers.SerializerMethodField()
    commission_amount = serializers.SerializerMethodField()
    net_payable_amount = serializers.SerializerMethodField()
    amount_paid = serializers.SerializerMethodField()

    class Meta:
        model = VendorPayout
        fields = (
            'id',
            'vendor_id',
            'vendor_name',
            'gross_sales_amount',
            'commission_amount',
            'net_payable_amount',
            'amount_paid',
            'transaction_id',
            'payment_date',
            'status',
            'status_label',
            'notes',
        )

    def get_gross_sales_amount(self, obj):
        return _format_inr_num(obj.gross_sales_amount)

    def get_commission_amount(self, obj):
        return _format_inr_num(obj.commission_amount)

    def get_net_payable_amount(self, obj):
        return _format_inr_num(obj.net_payable_amount)

    def get_amount_paid(self, obj):
        return _format_inr_num(obj.amount_paid)


class RefundRequestSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    customer_name = serializers.CharField(source='order.customer_name', read_only=True)
    customer_email = serializers.CharField(source='order.email', read_only=True)
    customer_phone = serializers.CharField(source='order.phone', read_only=True)
    book_details = serializers.SerializerMethodField()
    vendor_name = serializers.SerializerMethodField()
    amount = serializers.SerializerMethodField()
    status_label = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = RefundRequest
        fields = (
            'id',
            'order_number',
            'customer_name',
            'customer_email',
            'customer_phone',
            'book_details',
            'vendor_name',
            'reason',
            'amount',
            'status',
            'status_label',
            'admin_note',
            'requested_at',
            'resolved_at',
        )

    def get_book_details(self, obj):
        if obj.book:
            return obj.book.title
        titles = [i.book_title for i in obj.order.items.all()]
        return ', '.join(titles) or 'BookNova Order'

    def get_vendor_name(self, obj):
        if obj.vendor:
            return obj.vendor.bookstore_name
        vendors = {
            (i.vendor.bookstore_name if i.vendor else 'BookNova Press')
            for i in obj.order.items.all()
        }
        return ', '.join(sorted(vendors)) or 'BookNova Press'

    def get_amount(self, obj):
        return _format_inr_num(obj.amount)


class ReviewSerializer(serializers.ModelSerializer):
    book_slug = serializers.CharField(source='book.slug', read_only=True, allow_null=True)
    book_title = serializers.CharField(source='book.title', read_only=True, allow_null=True)
    vendor_name = serializers.SerializerMethodField()
    author_display = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = (
            'id',
            'review_type',
            'author_display',
            'book_slug',
            'book_title',
            'vendor_name',
            'rating',
            'title',
            'comment',
            'is_approved',
            'created_at',
        )

    def get_vendor_name(self, obj):
        return obj.vendor.bookstore_name if obj.vendor else 'BookNova Press'

    def get_author_display(self, obj):
        if obj.user and obj.user.full_name:
            return obj.user.full_name
        return obj.author_name or 'BookNova Reader'


class PromotionalOfferSerializer(serializers.ModelSerializer):
    vendor_id = serializers.IntegerField(source='vendor.id', read_only=True, allow_null=True)
    vendor_name = serializers.SerializerMethodField()
    discount_value = serializers.SerializerMethodField()
    min_order_value = serializers.SerializerMethodField()
    lifecycle_status = serializers.SerializerMethodField()

    class Meta:
        model = PromotionalOffer
        fields = (
            'id',
            'code',
            'title',
            'offer_type',
            'discount_kind',
            'discount_value',
            'category_target',
            'vendor_id',
            'vendor_name',
            'min_order_value',
            'start_date',
            'expiry_date',
            'usage_limit',
            'used_count',
            'is_active',
            'lifecycle_status',
            'created_at',
        )

    def get_vendor_name(self, obj):
        return obj.vendor.bookstore_name if obj.vendor else 'All Vendors'

    def get_discount_value(self, obj):
        return _format_inr_num(obj.discount_value)

    def get_min_order_value(self, obj):
        return _format_inr_num(obj.min_order_value)

    def get_lifecycle_status(self, obj):
        now = timezone.now()
        if not obj.is_active:
            return 'inactive'
        if obj.start_date > now:
            return 'upcoming'
        if obj.expiry_date < now or obj.used_count >= obj.usage_limit:
            return 'expired'
        return 'active'


class PlatformNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformNotification
        fields = (
            'id',
            'audience',
            'category',
            'title',
            'message',
            'is_read',
            'created_at',
        )


class OperationalExpenseSerializer(serializers.ModelSerializer):
    amount = serializers.SerializerMethodField()

    class Meta:
        model = OperationalExpense
        fields = ('id', 'title', 'category', 'amount', 'expense_date', 'notes')

    def get_amount(self, obj):
        return _format_inr_num(obj.amount)


class PlatformSettingsSerializer(serializers.ModelSerializer):
    default_commission_rate = serializers.SerializerMethodField()
    shipping_fee = serializers.SerializerMethodField()
    free_shipping_threshold = serializers.SerializerMethodField()

    class Meta:
        model = PlatformSettings
        fields = (
            'platform_name',
            'support_email',
            'default_commission_rate',
            'shipping_fee',
            'free_shipping_threshold',
            'free_preview_pages',
            'auto_approve_vendor_books',
            'maintenance_mode',
            'updated_at',
        )

    def get_default_commission_rate(self, obj):
        return _format_inr_num(obj.default_commission_rate)

    def get_shipping_fee(self, obj):
        return _format_inr_num(obj.shipping_fee)

    def get_free_shipping_threshold(self, obj):
        return _format_inr_num(obj.free_shipping_threshold)


class StaffUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            'id',
            'full_name',
            'email',
            'phone',
            'role',
            'staff_permissions',
            'is_active',
            'is_superuser',
            'date_joined',
        )
        read_only_fields = ('id', 'date_joined', 'is_superuser')
