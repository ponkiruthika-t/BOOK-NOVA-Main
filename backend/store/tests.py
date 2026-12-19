from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase
from store.models import Book, DigitalEntitlement, Order

User = get_user_model()


class PhysicalStoreFlowTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='reader@booknova.in',
            full_name='Pooja Sharma',
            password='ReaderPassword123!',
        )
        self.book = Book.objects.first()

    @override_settings(BOOKNOVA_FREE_PREVIEW_PAGES=2)
    def test_unpurchased_preview_is_strictly_restricted_by_backend(self):
        # Anonymous user reads preview -> receives ONLY first 2 pages
        res = self.client.get(f'/api/store/books/{self.book.slug}/read/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['has_access'])
        self.assertEqual(res.data['preview_limit'], 2)
        self.assertEqual(len(res.data['pages']), 2)
        self.assertGreater(res.data['total_pages'], 2)

        # Explicitly requesting page beyond free preview returns 403 locked
        locked_res = self.client.get(f'/api/store/books/{self.book.slug}/read/?page=3')
        self.assertEqual(locked_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(locked_res.data['locked'])

        # Progress saving fails before purchase
        self.client.force_authenticate(self.user)
        prog_res = self.client.post(
            f'/api/store/library/{self.book.slug}/progress/',
            {'last_page': 2},
            format='json',
        )
        self.assertEqual(prog_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_order_verification_unlocks_library_and_saves_progress(self):
        self.client.force_authenticate(self.user)

        # Create pending physical order
        create_res = self.client.post(
            '/api/store/orders/create/',
            {
                'customer_name': 'Pooja Sharma',
                'phone': '+91 98765 43210',
                'email': 'reader@booknova.in',
                'address_line': '14 Museum Road',
                'city': 'Bengaluru',
                'state': 'Karnataka',
                'postal_code': '560001',
                'country': 'India',
                'payment_method': 'upi',
                'items': [{'book_slug': self.book.slug, 'quantity': 2}],
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        order_number = create_res.data['order']['order_number']
        self.assertEqual(create_res.data['order']['status'], Order.STATUS_ORDER_PLACED)
        self.assertEqual(create_res.data['order']['payment_status'], 'pending')

        # Before payment verification, book is NOT in Library
        lib_before = self.client.get('/api/store/library/')
        self.assertEqual(lib_before.status_code, status.HTTP_200_OK)
        self.assertEqual(len(lib_before.data['library']), 0)

        # Verify payment on backend
        verify_res = self.client.post(
            '/api/store/payments/verify/',
            {
                'order_number': order_number,
                'payment_method': 'upi',
                'upi_id': 'pooja@okaxis',
            },
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_res.data['verified'])
        self.assertEqual(verify_res.data['order']['status'], Order.STATUS_PAYMENT_CONFIRMED)
        self.assertEqual(verify_res.data['order']['payment_status'], 'verified')

        # Digital entitlement & full reading access now unlocked
        self.assertTrue(
            DigitalEntitlement.objects.filter(
                user=self.user, book=self.book, is_active=True
            ).exists()
        )
        read_after = self.client.get(f'/api/store/books/{self.book.slug}/read/')
        self.assertEqual(read_after.status_code, status.HTTP_200_OK)
        self.assertTrue(read_after.data['has_access'])
        self.assertEqual(len(read_after.data['pages']), read_after.data['total_pages'])

        # Reading progress saves cleanly and appears in My Library
        prog_res = self.client.post(
            f'/api/store/library/{self.book.slug}/progress/',
            {'last_page': 3},
            format='json',
        )
        self.assertEqual(prog_res.status_code, status.HTTP_200_OK)

        lib_after = self.client.get('/api/store/library/')
        self.assertEqual(len(lib_after.data['library']), 1)
        self.assertEqual(lib_after.data['library'][0]['last_page'], 3)
        self.assertGreater(lib_after.data['library'][0]['progress_percent'], 0)


    def test_order_cancellation_revokes_entitlement_and_missing_razorpay_keys_fail_explicitly(self):
        self.client.force_authenticate(self.user)

        # Missing Razorpay keys must not fake success
        rzp_res = self.client.post(
            '/api/store/orders/create/',
            {
                'customer_name': 'Pooja Sharma',
                'phone': '+91 98765 43210',
                'email': 'reader@booknova.in',
                'address_line': '14 Museum Road',
                'city': 'Bengaluru',
                'state': 'Karnataka',
                'postal_code': '560001',
                'country': 'India',
                'payment_method': 'razorpay',
                'items': [{'book_slug': self.book.slug, 'quantity': 1}],
            },
            format='json',
        )
        self.assertEqual(rzp_res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

        # Complete Card order, then cancel prior to shipment
        initial_stock = self.book.stock_quantity
        order_res = self.client.post(
            '/api/store/orders/create/',
            {
                'customer_name': 'Pooja Sharma',
                'phone': '+91 98765 43210',
                'email': 'reader@booknova.in',
                'address_line': '14 Museum Road',
                'city': 'Bengaluru',
                'state': 'Karnataka',
                'postal_code': '560001',
                'country': 'India',
                'payment_method': 'card',
                'items': [{'book_slug': self.book.slug, 'quantity': 1}],
            },
            format='json',
        )
        order_num = order_res.data['order']['order_number']
        self.client.post(
            '/api/store/payments/verify/',
            {
                'order_number': order_num,
                'payment_method': 'card',
                'card_number': '4242424242424242',
                'card_name': 'Pooja Sharma',
                'card_expiry': '12/2029',
                'card_cvv': '424',
            },
            format='json',
        )

        cancel_res = self.client.post(f'/api/store/orders/{order_num}/cancel/')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cancel_res.data['order']['status'], Order.STATUS_CANCELLED)
        self.book.refresh_from_db()
        self.assertEqual(self.book.stock_quantity, initial_stock)

        # Preview lock re-engages after cancellation
        read_after_cancel = self.client.get(f'/api/store/books/{self.book.slug}/read/')
        self.assertFalse(read_after_cancel.data['has_access'])


    def test_order_refund_endpoint_updates_payment_status_and_revokes_access(self):
        self.client.force_authenticate(self.user)
        order_res = self.client.post(
            '/api/store/orders/create/',
            {
                'customer_name': 'Pooja Sharma',
                'phone': '+91 98765 43210',
                'email': 'reader@booknova.in',
                'address_line': '14 Museum Road',
                'city': 'Bengaluru',
                'state': 'Karnataka',
                'postal_code': '560001',
                'country': 'India',
                'payment_method': 'upi',
                'items': [{'book_slug': self.book.slug, 'quantity': 1}],
            },
            format='json',
        )
        order_num = order_res.data['order']['order_number']
        self.client.post(
            '/api/store/payments/verify/',
            {
                'order_number': order_num,
                'payment_method': 'upi',
                'upi_id': 'pooja@okaxis',
            },
            format='json',
        )

        refund_res = self.client.post(
            f'/api/store/orders/{order_num}/refund/',
            {'reason': 'Ordered wrong edition'},
            format='json',
        )
        self.assertEqual(refund_res.status_code, status.HTTP_200_OK)
        self.assertTrue(refund_res.data['refunded'])
        self.assertEqual(refund_res.data['order']['payment_status'], 'refunded')
        self.assertFalse(refund_res.data['order']['can_refund'])

        read_after_refund = self.client.get(f'/api/store/books/{self.book.slug}/read/')
        self.assertFalse(read_after_refund.data['has_access'])


class DigitalReaderBackendTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='reader2@booknova.in',
            full_name='Meera Nair',
            password='ReaderPassword123!',
        )
        self.other_user = User.objects.create_user(
            email='other@booknova.in',
            full_name='Rohan Verma',
            password='ReaderPassword123!',
        )
        self.book = Book.objects.first()

    def test_bookmarks_and_preferences_persist_per_user_and_book(self):
        self.client.force_authenticate(self.user)

        # Create bookmark on free preview page 1
        create_res = self.client.post(
            f'/api/store/books/{self.book.slug}/bookmarks/',
            {'page_number': 1, 'color': 'blue', 'note': 'Favorite opening passage'},
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        bm_id = create_res.data['bookmark']['id']
        self.assertEqual(create_res.data['bookmark']['color'], 'blue')

        # Unpurchased user cannot bookmark beyond preview limit
        locked_bm = self.client.post(
            f'/api/store/books/{self.book.slug}/bookmarks/',
            {'page_number': 4, 'color': 'red'},
            format='json',
        )
        self.assertEqual(locked_bm.status_code, status.HTTP_400_BAD_REQUEST)

        # Update note
        patch_res = self.client.patch(
            f'/api/store/books/{self.book.slug}/bookmarks/{bm_id}/',
            {'note': 'Updated margin note', 'color': 'green'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['bookmark']['note'], 'Updated margin note')

        # Other user cannot delete or view first user's bookmarks
        self.client.force_authenticate(self.other_user)
        other_list = self.client.get(f'/api/store/books/{self.book.slug}/bookmarks/')
        self.assertEqual(len(other_list.data['bookmarks']), 0)
        other_del = self.client.delete(
            f'/api/store/books/{self.book.slug}/bookmarks/{bm_id}/'
        )
        self.assertEqual(other_del.status_code, status.HTTP_404_NOT_FOUND)

        # Preferences sync cleanly
        self.client.force_authenticate(self.user)
        pref_res = self.client.patch(
            '/api/store/reader/preferences/',
            {
                'brightness_enabled': True,
                'brightness_level': 115,
                'invert_colors': True,
                'grayscale': True,
                'zoom_scale': 120,
                'view_mode': 'single',
            },
            format='json',
        )
        self.assertEqual(pref_res.status_code, status.HTTP_200_OK)
        self.assertTrue(pref_res.data['preferences']['invert_colors'])
        self.assertEqual(pref_res.data['preferences']['zoom_scale'], 120)

        # Delete bookmark
        del_res = self.client.delete(
            f'/api/store/books/{self.book.slug}/bookmarks/{bm_id}/'
        )
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)

    @override_settings(BOOKNOVA_FREE_PREVIEW_PAGES=2)
    def test_pdf_preview_slicing_and_unconfigured_translation_behavior(self):
        import io
        from django.core.files.base import ContentFile
        from pypdf import PdfReader, PdfWriter

        # Create real 4-page PDF file in memory
        writer = PdfWriter()
        for _ in range(4):
            writer.add_blank_page(width=400, height=600)
        buf = io.BytesIO()
        writer.write(buf)
        pdf_book = Book.objects.create(
            slug='pdf-manuscript-test',
            title='PDF Manuscript Test',
            author='Archival Press',
            price=399,
            original_price=499,
        )
        pdf_book.digital_pdf.save('test-book.pdf', ContentFile(buf.getvalue()), save=True)

        # Anonymous user receives strictly 2 sliced preview pages
        file_res = self.client.get(f'/api/store/books/{pdf_book.slug}/file/?kind=pdf')
        self.assertEqual(file_res.status_code, status.HTTP_200_OK)
        sliced_reader = PdfReader(io.BytesIO(file_res.content))
        self.assertEqual(len(sliced_reader.pages), 2)

        # Reader endpoint reports source_type='pdf' and total_pages=4
        read_res = self.client.get(f'/api/store/books/{pdf_book.slug}/read/')
        self.assertEqual(read_res.status_code, status.HTTP_200_OK)
        self.assertEqual(read_res.data['source_type'], 'pdf')
        self.assertEqual(read_res.data['total_pages'], 4)
        self.assertEqual(read_res.data['preview_limit'], 2)

        # Grant verified purchase entitlement -> receives all 4 PDF pages
        order = Order.objects.create(
            order_number='BN-TEST-PDF',
            user=self.user,
            customer_name='Meera Nair',
            phone='9876543210',
            email='reader2@booknova.in',
            address_line='10 Church Street',
            city='Bengaluru',
            state='Karnataka',
            postal_code='560001',
            subtotal_amount=399,
            total_amount=399,
            payment_method='upi',
            payment_status='verified',
            status=Order.STATUS_PAYMENT_CONFIRMED,
        )
        DigitalEntitlement.objects.create(
            user=self.user,
            book=pdf_book,
            order=order,
            is_active=True,
        )
        self.client.force_authenticate(self.user)
        full_file_res = self.client.get(f'/api/store/books/{pdf_book.slug}/file/?kind=pdf')
        self.assertEqual(full_file_res.status_code, status.HTTP_200_OK)
        full_bytes = b''.join(full_file_res.streaming_content)
        full_reader = PdfReader(io.BytesIO(full_bytes))
        self.assertEqual(len(full_reader.pages), 4)

        # Translation endpoint without API configuration fails explicitly with 503 instead of faking text
        with override_settings(BOOKNOVA_TRANSLATE_API_URL='', BOOKNOVA_TRANSLATE_API_KEY=''):
            tr_res = self.client.post(
                '/api/store/reader/translate/',
                {'text': 'Lanterns along the courtyard.', 'target_language': 'hi'},
                format='json',
            )
            self.assertEqual(tr_res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
            self.assertFalse(tr_res.data['configured'])

    @override_settings(BOOKNOVA_FREE_PREVIEW_PAGES=2)
    def test_free_book_and_front_back_cover_metadata(self):
        free_book = Book.objects.create(
            slug='open-commons-folio',
            title='Open Commons Folio',
            author='Neha Rao',
            publisher='Commons Press',
            isbn='978-93-90001-22-4',
            year=2025,
            edition='Open Edition',
            back_cover_image='https://example.com/back-cover.jpg',
            front_matter={
                'inside_note': 'Typeset for open digital readership.',
                'copyright_text': 'Copyright 2025 Commons Press',
            },
            is_free=True,
            price=0,
            original_price=0,
            content_chapters=[
                {'title': 'Chapter One', 'paragraphs': ['First paragraph.']},
                {'title': 'Chapter Two', 'paragraphs': ['Second paragraph.']},
                {'title': 'Chapter Three', 'paragraphs': ['Third paragraph.']},
            ],
        )
        # Anonymous user has full access to all chapters of a free book plus metadata
        res = self.client.get(f'/api/store/books/{free_book.slug}/read/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['is_free'])
        self.assertTrue(res.data['has_access'])
        self.assertEqual(res.data['back_cover_image'], 'https://example.com/back-cover.jpg')
        self.assertEqual(
            res.data['front_matter']['copyright_text'],
            'Copyright 2025 Commons Press',
        )
        self.assertEqual(len(res.data['pages']), 3)
