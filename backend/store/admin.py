from django.contrib import admin
from .models import (
    Book,
    BookBookmark,
    Cart,
    CartItem,
    DigitalEntitlement,
    MobileOTP,
    OperationalExpense,
    Order,
    OrderItem,
    OrderTrackingEvent,
    PaymentTransaction,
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


@admin.register(Vendor)
class VendorAdmin(admin.ModelAdmin):
    list_display = (
        'bookstore_name',
        'owner_name',
        'email',
        'mobile_number',
        'mobile_verified',
        'business_type',
        'status',
        'created_at',
    )
    list_filter = ('status', 'business_type', 'mobile_verified')
    search_fields = ('bookstore_name', 'owner_name', 'email', 'mobile_number', 'gstin')


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'author',
        'vendor',
        'listing_status',
        'price',
        'original_price',
        'stock_quantity',
        'free_preview_pages',
        'downloadable_permitted',
        'is_physical_available',
    )
    search_fields = ('title', 'author', 'slug', 'isbn')
    list_filter = ('category', 'listing_status', 'is_physical_available', 'downloadable_permitted')


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ('book_title', 'vendor', 'unit_price', 'quantity', 'line_total')


class OrderTrackingInline(admin.TabularInline):
    model = OrderTrackingEvent
    extra = 1


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        'order_number',
        'customer_name',
        'status',
        'payment_status',
        'total_amount',
        'estimated_delivery_date',
        'created_at',
    )
    list_filter = ('status', 'payment_status', 'payment_method')
    search_fields = ('order_number', 'customer_name', 'email', 'phone')
    inlines = [OrderItemInline, OrderTrackingInline]


admin.site.register(MobileOTP)
admin.site.register(Cart)
admin.site.register(CartItem)
admin.site.register(PaymentTransaction)
admin.site.register(DigitalEntitlement)
admin.site.register(ReadingProgress)
admin.site.register(BookBookmark)
admin.site.register(ReaderPreference)
admin.site.register(VendorPayout)
admin.site.register(RefundRequest)
admin.site.register(Review)
admin.site.register(PromotionalOffer)
admin.site.register(PlatformNotification)
admin.site.register(OperationalExpense)
admin.site.register(PlatformSettings)
