from django.urls import path
from .views import (
    BookBookmarkDetailView,
    BookBookmarkListCreateView,
    BookContentFileView,
    BookDetailView,
    BookListView,
    BookReadView,
    CartAddItemView,
    CartSyncView,
    CartUpdateItemView,
    CartView,
    CreateOrderView,
    LibraryListView,
    OrderCancelView,
    OrderDetailView,
    OrderListView,
    OrderRefundView,
    OrderTrackingUpdateView,
    ReaderPreferenceView,
    ReaderTranslateView,
    ReadingProgressView,
    VerifyPaymentView,
)

urlpatterns = [
    path('books/', BookListView.as_view(), name='store-book-list'),
    path('books/<slug:slug>/', BookDetailView.as_view(), name='store-book-detail'),
    path('books/<slug:slug>/read/', BookReadView.as_view(), name='store-book-read'),
    path('books/<slug:slug>/file/', BookContentFileView.as_view(), name='store-book-file'),
    path('books/<slug:slug>/bookmarks/', BookBookmarkListCreateView.as_view(), name='store-book-bookmarks'),
    path('books/<slug:slug>/bookmarks/<int:bookmark_id>/', BookBookmarkDetailView.as_view(), name='store-book-bookmark-detail'),

    path('reader/preferences/', ReaderPreferenceView.as_view(), name='store-reader-preferences'),
    path('reader/translate/', ReaderTranslateView.as_view(), name='store-reader-translate'),

    path('cart/', CartView.as_view(), name='store-cart'),
    path('cart/items/', CartAddItemView.as_view(), name='store-cart-add'),
    path('cart/items/<slug:slug>/', CartUpdateItemView.as_view(), name='store-cart-update'),
    path('cart/sync/', CartSyncView.as_view(), name='store-cart-sync'),

    path('orders/', OrderListView.as_view(), name='store-order-list'),
    path('orders/create/', CreateOrderView.as_view(), name='store-order-create'),
    path('orders/<str:order_number>/', OrderDetailView.as_view(), name='store-order-detail'),
    path('orders/<str:order_number>/cancel/', OrderCancelView.as_view(), name='store-order-cancel'),
    path('orders/<str:order_number>/refund/', OrderRefundView.as_view(), name='store-order-refund'),
    path('orders/<str:order_number>/tracking/', OrderTrackingUpdateView.as_view(), name='store-order-tracking'),

    path('payments/verify/', VerifyPaymentView.as_view(), name='store-payment-verify'),

    path('library/', LibraryListView.as_view(), name='store-library-list'),
    path('library/<slug:slug>/progress/', ReadingProgressView.as_view(), name='store-reading-progress'),
]
