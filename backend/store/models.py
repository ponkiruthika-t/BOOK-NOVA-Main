from decimal import Decimal
import io
import math
import os
import posixpath
import xml.etree.ElementTree as ET
import zipfile
from django.conf import settings
from django.db import models
from django.utils import timezone


class Vendor(models.Model):
    """Registered bookstore partner awaiting verification or operating actively on BookNova."""

    BUSINESS_PHYSICAL = 'physical'
    BUSINESS_ONLINE = 'online'
    BUSINESS_BOTH = 'both'
    BUSINESS_TYPE_CHOICES = [
        (BUSINESS_PHYSICAL, 'Physical Store'),
        (BUSINESS_ONLINE, 'Online Store'),
        (BUSINESS_BOTH, 'Both'),
    ]

    STATUS_NEW = 'new_application'
    STATUS_PENDING = 'pending_approval'
    STATUS_APPROVED = 'approved'
    STATUS_ACTIVE = 'active'
    STATUS_REJECTED = 'rejected'
    STATUS_SUSPENDED = 'suspended'
    STATUS_CHOICES = [
        (STATUS_NEW, 'New Application'),
        (STATUS_PENDING, 'Pending Approval'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_ACTIVE, 'Active'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_SUSPENDED, 'Suspended'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='vendor_profile',
    )
    bookstore_name = models.CharField(max_length=200)
    owner_name = models.CharField(max_length=160)
    email = models.EmailField(max_length=254)
    email_verified = models.BooleanField(default=False)
    email_verified_at = models.DateTimeField(null=True, blank=True)
    mobile_number = models.CharField(max_length=30)
    mobile_verified = models.BooleanField(default=False)

    business_address = models.CharField(max_length=300)
    city = models.CharField(max_length=120)
    state = models.CharField(max_length=120)
    pincode = models.CharField(max_length=24)

    business_type = models.CharField(
        max_length=20,
        choices=BUSINESS_TYPE_CHOICES,
        default=BUSINESS_BOTH,
    )
    categories = models.JSONField(default=list, blank=True)
    gstin = models.CharField(max_length=40, blank=True)
    business_document = models.FileField(
        upload_to='vendor_docs/',
        blank=True,
        null=True,
    )
    business_document_name = models.CharField(max_length=255, blank=True)

    status = models.CharField(
        max_length=30,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
    )
    rejection_reason = models.TextField(blank=True)
    commission_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        help_text='Optional custom commission percentage overriding platform default.',
    )

    created_at = models.DateTimeField(auto_now_add=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'{self.bookstore_name} ({self.get_status_display()})'


class MobileOTP(models.Model):
    """Short-lived 6-digit OTP verification record for vendor mobile registration."""

    mobile_number = models.CharField(max_length=30, db_index=True)
    otp_code = models.CharField(max_length=10)
    purpose = models.CharField(max_length=40, default='vendor_registration')
    verified = models.BooleanField(default=False)
    verified_token = models.CharField(max_length=96, blank=True)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class Book(models.Model):
    """Physical edition catalog entry with configurable online preview & post-purchase reader unlock."""

    LISTING_PENDING = 'pending'
    LISTING_APPROVED = 'approved'
    LISTING_REJECTED = 'rejected'
    LISTING_STATUS_CHOICES = [
        (LISTING_PENDING, 'Pending Review'),
        (LISTING_APPROVED, 'Approved'),
        (LISTING_REJECTED, 'Rejected'),
    ]

    slug = models.SlugField(max_length=120, unique=True)
    vendor = models.ForeignKey(
        Vendor,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='books',
    )
    title = models.CharField(max_length=255)
    author = models.CharField(max_length=255)
    category = models.CharField(max_length=120, default='Literary Fiction')
    edition = models.CharField(max_length=120, default='Collector Hardcover Edition')
    year = models.PositiveIntegerField(default=2026)
    pages = models.PositiveIntegerField(default=280)
    read_time = models.CharField(max_length=40, default='6h 00m')
    rating = models.DecimalField(max_digits=3, decimal_places=1, default=4.8)

    price = models.PositiveIntegerField()
    original_price = models.PositiveIntegerField(default=0)
    cover_image = models.URLField(max_length=500, blank=True)
    cover_upload = models.FileField(
        upload_to='book_covers/',
        blank=True,
        null=True,
    )
    back_cover_image = models.URLField(max_length=500, blank=True)
    back_cover_upload = models.FileField(
        upload_to='book_covers/',
        blank=True,
        null=True,
    )
    description = models.TextField(blank=True)
    publisher = models.CharField(max_length=150, default='BookNova Press')
    isbn = models.CharField(max_length=40, blank=True)
    language = models.CharField(max_length=50, default='English')

    # Preview, Listing & Licensing Rules
    listing_status = models.CharField(
        max_length=20,
        choices=LISTING_STATUS_CHOICES,
        default=LISTING_APPROVED,
    )
    is_free = models.BooleanField(
        default=False,
        help_text='Free public/promotional edition unlocked for full reading without checkout.',
    )
    free_preview_pages = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text='Override global BOOKNOVA_FREE_PREVIEW_PAGES limit for this book.',
    )
    downloadable_permitted = models.BooleanField(
        default=False,
        help_text='Explicit licence toggle allowing downloadable offline copy after purchase.',
    )

    # Physical Inventory
    stock_quantity = models.PositiveIntegerField(default=50)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    is_physical_available = models.BooleanField(default=True)

    # Authoritative digital book sources (Uploaded PDF, EPUB, external source, or structured chapters)
    digital_pdf = models.FileField(
        upload_to='book_pdfs/',
        blank=True,
        null=True,
        help_text='Optional full PDF manuscript file for page-accurate BookNova reader.',
    )
    digital_epub = models.FileField(
        upload_to='book_epubs/',
        blank=True,
        null=True,
        help_text='Optional EPUB book file parsed into formatted open-book chapters.',
    )
    external_reading_url = models.URLField(
        max_length=500,
        blank=True,
        help_text='Optional external full-text URL (e.g. Project Gutenberg or Internet Archive).',
    )
    front_matter = models.JSONField(
        default=dict,
        blank=True,
        help_text='Optional publisher copyright, dedication, inside cover or back-cover blurb metadata.',
    )
    content_chapters = models.JSONField(default=list)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['id']

    def __str__(self):
        return f'{self.title} ({self.slug})'

    def resolved_cover_url(self, request=None):
        if self.cover_upload:
            url = self.cover_upload.url
            return request.build_absolute_uri(url) if request else url
        return self.cover_image or ''

    def resolved_back_cover_url(self, request=None):
        if self.back_cover_upload:
            url = self.back_cover_upload.url
            return request.build_absolute_uri(url) if request else url
        return self.back_cover_image or ''

    def has_pdf(self):
        return bool(self.digital_pdf and getattr(self.digital_pdf, 'name', ''))

    def has_epub(self):
        return bool(self.digital_epub and getattr(self.digital_epub, 'name', ''))

    def get_content_source_type(self):
        if self.has_pdf():
            return 'pdf'
        if self.has_epub():
            return 'epub'
        if self.content_chapters:
            return 'chapters'
        if (self.external_reading_url or '').strip():
            return 'external'
        return 'none'

    def get_pdf_total_pages(self):
        if not self.has_pdf():
            return 0
        try:
            from pypdf import PdfReader
            with self.digital_pdf.open('rb') as f:
                reader = PdfReader(f)
                return max(1, len(reader.pages))
        except Exception:
            return 0

    def get_epub_chapters(self):
        """Extract actual chapters & paragraphs sequentially from an uploaded EPUB archive."""
        if not self.has_epub():
            return []
        try:
            from bs4 import BeautifulSoup
            with self.digital_epub.open('rb') as f:
                raw = io.BytesIO(f.read())
            with zipfile.ZipFile(raw, 'r') as zf:
                opf_path = ''
                if 'META-INF/container.xml' in zf.namelist():
                    cont_root = ET.fromstring(zf.read('META-INF/container.xml'))
                    rf = cont_root.find('.//{*}rootfile')
                    if rf is not None:
                        opf_path = rf.attrib.get('full-path', '')
                if not opf_path or opf_path not in zf.namelist():
                    opf_candidates = [n for n in zf.namelist() if n.lower().endswith('.opf')]
                    opf_path = opf_candidates[0] if opf_candidates else ''

                spine_files = []
                if opf_path:
                    opf_root = ET.fromstring(zf.read(opf_path))
                    opf_dir = posixpath.dirname(opf_path)
                    manifest = {}
                    for item in opf_root.findall('.//{*}manifest/{*}item'):
                        item_id = item.attrib.get('id')
                        href = item.attrib.get('href', '')
                        media_type = item.attrib.get('media-type', '')
                        if item_id and href:
                            resolved = posixpath.normpath(posixpath.join(opf_dir, href)) if opf_dir else href
                            manifest[item_id] = (resolved, media_type)
                    for itemref in opf_root.findall('.//{*}spine/{*}itemref'):
                        ref = itemref.attrib.get('idref')
                        if ref in manifest:
                            path, mtype = manifest[ref]
                            if 'html' in mtype or path.lower().endswith(('.xhtml', '.html', '.htm')):
                                spine_files.append(path)

                if not spine_files:
                    spine_files = sorted(
                        n for n in zf.namelist()
                        if n.lower().endswith(('.xhtml', '.html', '.htm')) and '__MACOSX' not in n
                    )

                extracted_chapters = []
                for idx, entry_name in enumerate(spine_files):
                    if entry_name not in zf.namelist():
                        continue
                    soup = BeautifulSoup(zf.read(entry_name), 'html.parser')
                    heading_el = soup.find(['h1', 'h2', 'h3', 'title'])
                    heading = heading_el.get_text(' ', strip=True) if heading_el else ''
                    title = heading or f'Section {idx + 1}'
                    paras = [
                        p.get_text(' ', strip=True)
                        for p in soup.find_all(['p', 'blockquote'])
                        if p.get_text(' ', strip=True)
                    ]
                    if not paras:
                        body_txt = soup.body.get_text('\n', strip=True) if soup.body else ''
                        paras = [line.strip() for line in body_txt.split('\n') if len(line.strip()) > 20]
                    if paras:
                        extracted_chapters.append({'title': title, 'paragraphs': paras})
                return extracted_chapters
        except Exception:
            return []

    def get_reader_pages(self):
        """
        Deterministically paginate DB chapters or extracted EPUB chapters into sequential pages.
        Short chapter editions split 1 paragraph per page so preview & unlocked pages separate cleanly.
        """
        chapters = self.content_chapters or []
        if not chapters and self.has_epub():
            chapters = self.get_epub_chapters()

        total_paragraphs = sum(len(ch.get('paragraphs') or []) for ch in chapters)
        chunk_size = 1 if total_paragraphs <= 5 else 2

        pages = []
        page_num = 1
        for c_idx, ch in enumerate(chapters):
            title = ch.get('title') or f'Chapter {c_idx + 1}'
            paragraphs = [p for p in (ch.get('paragraphs') or []) if str(p).strip()]
            for i in range(0, len(paragraphs), chunk_size):
                pages.append(
                    {
                        'page_number': page_num,
                        'chapter_index': c_idx,
                        'chapter_title': title,
                        'paragraphs': paragraphs[i : i + chunk_size],
                    }
                )
                page_num += 1
        return pages

    def get_total_pages_count(self):
        if self.has_pdf():
            pdf_count = self.get_pdf_total_pages()
            if pdf_count > 0:
                return pdf_count
        return len(self.get_reader_pages())

    def get_preview_limit(self):
        total = self.get_total_pages_count()
        solo = PlatformSettings.objects.first()
        default_limit = (
            solo.free_preview_pages
            if solo and solo.free_preview_pages
            else getattr(settings, 'BOOKNOVA_FREE_PREVIEW_PAGES', 2)
        )
        configured = (
            self.free_preview_pages
            if self.free_preview_pages is not None
            else default_limit
        )
        configured = max(1, int(configured or 2))
        if total <= 1:
            return total
        return min(configured, max(1, math.floor(total - 1)))


class Cart(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='cart',
    )
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Cart<{self.user.email}>'


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name='cart_items')
    quantity = models.PositiveIntegerField(default=1)
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['cart', 'book'], name='uniq_cart_book'),
        ]

    def __str__(self):
        return f'{self.book.title} x {self.quantity}'


class Order(models.Model):
    """Physical printed book order linked to verified payment & post-purchase digital unlock."""

    STATUS_ORDER_PLACED = 'order_placed'
    STATUS_PAYMENT_CONFIRMED = 'payment_confirmed'
    STATUS_PROCESSING = 'processing'
    STATUS_PACKED = 'packed'
    STATUS_SHIPPED = 'shipped'
    STATUS_OUT_FOR_DELIVERY = 'out_for_delivery'
    STATUS_DELIVERED = 'delivered'
    STATUS_CANCELLED = 'cancelled'

    ORDER_STATUS_CHOICES = [
        (STATUS_ORDER_PLACED, 'Order Placed'),
        (STATUS_PAYMENT_CONFIRMED, 'Payment Confirmed'),
        (STATUS_PROCESSING, 'Processing'),
        (STATUS_PACKED, 'Packed'),
        (STATUS_SHIPPED, 'Shipped'),
        (STATUS_OUT_FOR_DELIVERY, 'Out for Delivery'),
        (STATUS_DELIVERED, 'Delivered'),
        (STATUS_CANCELLED, 'Cancelled'),
    ]

    PAYMENT_STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('verified', 'Verified'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]

    order_number = models.CharField(max_length=32, unique=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='orders',
    )

    # Physical Delivery Details
    customer_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30)
    email = models.EmailField(max_length=254)
    address_line = models.CharField(max_length=255)
    city = models.CharField(max_length=120)
    state = models.CharField(max_length=120)
    postal_code = models.CharField(max_length=24)
    country = models.CharField(max_length=100, default='India')

    # Authoritative Pricing Snapshot (INR)
    subtotal_amount = models.DecimalField(max_digits=10, decimal_places=2)
    shipping_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    promo_code = models.CharField(max_length=40, blank=True)

    # Payment & Verification
    payment_method = models.CharField(max_length=30, default='card')
    payment_method_label = models.CharField(max_length=120, blank=True)
    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default='pending',
    )
    razorpay_order_id = models.CharField(max_length=120, blank=True)
    razorpay_payment_id = models.CharField(max_length=120, blank=True)

    # Fulfilment, Tracking & Cancellation
    status = models.CharField(
        max_length=30,
        choices=ORDER_STATUS_CHOICES,
        default=STATUS_ORDER_PLACED,
    )
    estimated_delivery_date = models.DateField(null=True, blank=True)
    courier_name = models.CharField(max_length=120, blank=True)
    tracking_number = models.CharField(max_length=120, blank=True)
    cancellation_reason = models.TextField(blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'{self.order_number} ({self.get_status_display()})'

    @property
    def formatted_delivery_address(self):
        parts = [self.address_line, self.city, self.state, self.postal_code, self.country]
        return ', '.join(str(p).strip() for p in parts if str(p or '').strip())


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    book = models.ForeignKey(Book, on_delete=models.PROTECT, related_name='order_items')
    vendor = models.ForeignKey(
        Vendor,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='order_items',
    )
    book_title = models.CharField(max_length=255)
    book_author = models.CharField(max_length=255)
    cover_image = models.URLField(max_length=500, blank=True)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)
    line_total = models.DecimalField(max_digits=10, decimal_places=2)
    vendor_shipping_status = models.CharField(
        max_length=30,
        choices=Order.ORDER_STATUS_CHOICES,
        default=Order.STATUS_ORDER_PLACED,
    )
    platform_commission_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
    )
    vendor_earning_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
    )

    def __str__(self):
        return f'{self.order.order_number} · {self.book_title} x{self.quantity}'


class OrderTrackingEvent(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='tracking_events')
    status = models.CharField(max_length=30, choices=Order.ORDER_STATUS_CHOICES)
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    location = models.CharField(max_length=150, blank=True)
    occurred_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['occurred_at', 'id']

    def __str__(self):
        return f'{self.order.order_number} · {self.title}'


class PaymentTransaction(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='transactions')
    gateway = models.CharField(max_length=30)
    gateway_order_id = models.CharField(max_length=120, blank=True)
    gateway_payment_id = models.CharField(max_length=120, blank=True)
    gateway_signature = models.CharField(max_length=255, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=10, default='INR')
    status = models.CharField(max_length=20, default='initiated')
    raw_payload = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']


class DigitalEntitlement(models.Model):
    """Full digital reading licence permanently granted when physical order payment is verified."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='digital_entitlements',
    )
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name='entitlements')
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='entitlements',
    )
    is_active = models.BooleanField(default=True)
    can_download = models.BooleanField(default=False)
    unlocked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'book'],
                name='uniq_entitlement_user_book',
            ),
        ]

    def __str__(self):
        return f'{self.user.email} -> {self.book.slug} (active={self.is_active})'


class ReadingProgress(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reading_progress',
    )
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name='reading_progress')
    last_page = models.PositiveIntegerField(default=1)
    total_pages = models.PositiveIntegerField(default=1)
    progress_percent = models.PositiveIntegerField(default=0)
    completed = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'book'],
                name='uniq_progress_user_book',
            ),
        ]

    def __str__(self):
        return f'{self.user.email} · {self.book.slug} ({self.progress_percent}%)'


class BookBookmark(models.Model):
    """Per-user, per-book page bookmark with customizable ribbon color and optional notes."""

    COLOR_RED = 'red'
    COLOR_BLUE = 'blue'
    COLOR_GREEN = 'green'
    COLOR_CHOICES = [
        (COLOR_RED, 'Red'),
        (COLOR_BLUE, 'Blue'),
        (COLOR_GREEN, 'Green'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='book_bookmarks',
    )
    book = models.ForeignKey(
        Book,
        on_delete=models.CASCADE,
        related_name='bookmarks',
    )
    page_number = models.PositiveIntegerField()
    color = models.CharField(max_length=16, choices=COLOR_CHOICES, default=COLOR_RED)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['page_number', '-created_at']

    def __str__(self):
        return f'{self.user.email} · {self.book.slug} p.{self.page_number} ({self.color})'


class ReaderPreference(models.Model):
    """Saved per-user visual adjustments and reading preferences synchronized across sessions."""

    VIEW_SINGLE = 'single'
    VIEW_DOUBLE = 'double'
    VIEW_MODE_CHOICES = [
        (VIEW_SINGLE, 'Single Page'),
        (VIEW_DOUBLE, 'Double Page'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reader_preferences',
    )
    brightness_enabled = models.BooleanField(default=False)
    brightness_level = models.PositiveIntegerField(default=100)
    contrast_enabled = models.BooleanField(default=False)
    contrast_level = models.PositiveIntegerField(default=100)
    invert_colors = models.BooleanField(default=False)
    grayscale = models.BooleanField(default=False)
    zoom_scale = models.PositiveIntegerField(default=100)
    view_mode = models.CharField(
        max_length=16,
        choices=VIEW_MODE_CHOICES,
        default=VIEW_DOUBLE,
    )
    translation_enabled = models.BooleanField(default=False)
    target_language = models.CharField(max_length=16, default='hi')
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'ReaderPrefs<{self.user.email}>'


class VendorPayout(models.Model):
    """Recorded settlement transfer made from BookNova Super Admin to a Vendor."""

    STATUS_PENDING = 'pending'
    STATUS_PAID = 'paid'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_PAID, 'Paid'),
    ]

    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='payouts')
    gross_sales_amount = models.DecimalField(max_digits=12, decimal_places=2)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2)
    net_payable_amount = models.DecimalField(max_digits=12, decimal_places=2)
    amount_paid = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    transaction_id = models.CharField(max_length=120, blank=True)
    payment_date = models.DateTimeField(default=timezone.now)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PAID)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-payment_date', '-id']


class RefundRequest(models.Model):
    """Customer refund request reviewed and approved/rejected by BookNova Super Admin."""

    STATUS_PENDING = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'
    STATUS_PROCESSED = 'processed'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending Review'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_PROCESSED, 'Processed'),
    ]

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='refund_requests')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='refund_requests',
    )
    vendor = models.ForeignKey(
        Vendor,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='refund_requests',
    )
    book = models.ForeignKey(
        Book,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='refund_requests',
    )
    reason = models.TextField()
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    admin_note = models.TextField(blank=True)
    requested_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-requested_at', '-id']


class Review(models.Model):
    """Customer reviews separated into Book Reviews and overall Website Reviews."""

    TYPE_BOOK = 'book'
    TYPE_WEBSITE = 'website'
    TYPE_CHOICES = [
        (TYPE_BOOK, 'Book Review'),
        (TYPE_WEBSITE, 'Website Review'),
    ]

    review_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_BOOK)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='reviews',
    )
    author_name = models.CharField(max_length=140, blank=True)
    book = models.ForeignKey(
        Book,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='reviews',
    )
    vendor = models.ForeignKey(
        Vendor,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='reviews',
    )
    rating = models.PositiveIntegerField(default=5)
    title = models.CharField(max_length=160, blank=True)
    comment = models.TextField()
    is_approved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']


class PromotionalOffer(models.Model):
    """Marketplace coupons, category discounts, seasonal offers, and vendor promotions."""

    OFFER_COUPON = 'coupon'
    OFFER_SEASONAL = 'seasonal'
    OFFER_CATEGORY = 'category'
    OFFER_VENDOR = 'vendor'
    OFFER_TYPE_CHOICES = [
        (OFFER_COUPON, 'Discount Coupon'),
        (OFFER_SEASONAL, 'Seasonal Promotion'),
        (OFFER_CATEGORY, 'Category-Based Offer'),
        (OFFER_VENDOR, 'Vendor-Specific Offer'),
    ]

    KIND_PERCENT = 'percentage'
    KIND_FIXED = 'fixed'
    DISCOUNT_KIND_CHOICES = [
        (KIND_PERCENT, 'Percentage (%)'),
        (KIND_FIXED, 'Fixed Amount (INR)'),
    ]

    code = models.CharField(max_length=40, unique=True)
    title = models.CharField(max_length=150)
    offer_type = models.CharField(max_length=24, choices=OFFER_TYPE_CHOICES, default=OFFER_COUPON)
    discount_kind = models.CharField(max_length=20, choices=DISCOUNT_KIND_CHOICES, default=KIND_PERCENT)
    discount_value = models.DecimalField(max_digits=10, decimal_places=2)
    category_target = models.CharField(max_length=120, blank=True)
    vendor = models.ForeignKey(
        Vendor,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='offers',
    )
    min_order_value = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    start_date = models.DateTimeField(default=timezone.now)
    expiry_date = models.DateTimeField()
    usage_limit = models.PositiveIntegerField(default=100)
    used_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']


class PlatformNotification(models.Model):
    """Targeted notifications for Super Admin, Vendors, and Customers."""

    AUDIENCE_SUPER_ADMIN = 'super_admin'
    AUDIENCE_VENDOR = 'vendor'
    AUDIENCE_CUSTOMER = 'customer'
    AUDIENCE_CHOICES = [
        (AUDIENCE_SUPER_ADMIN, 'Super Admin'),
        (AUDIENCE_VENDOR, 'Vendor'),
        (AUDIENCE_CUSTOMER, 'Customer'),
    ]

    audience = models.CharField(max_length=24, choices=AUDIENCE_CHOICES, default=AUDIENCE_SUPER_ADMIN)
    vendor = models.ForeignKey(
        Vendor,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    category = models.CharField(max_length=40, default='general')
    title = models.CharField(max_length=180)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']


class OperationalExpense(models.Model):
    """BookNova operational costs tracked by Super Admin for Profit & Loss computation."""

    title = models.CharField(max_length=160)
    category = models.CharField(max_length=80, default='Logistics & Operations')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    expense_date = models.DateField(default=timezone.localdate)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-expense_date', '-id']


class PlatformSettings(models.Model):
    """Singleton platform configuration editable from Super Admin Settings."""

    platform_name = models.CharField(max_length=120, default='BOOKNOVA')
    support_email = models.EmailField(default='support@booknova.in')
    default_commission_rate = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('15.00'),
    )
    shipping_fee = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=Decimal('49.00'),
    )
    free_shipping_threshold = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=Decimal('499.00'),
    )
    free_preview_pages = models.PositiveIntegerField(default=2)
    auto_approve_vendor_books = models.BooleanField(default=False)
    maintenance_mode = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
