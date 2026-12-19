import json
from pathlib import Path
from django.core.management.base import BaseCommand
from store.models import Book


def sync_catalog_from_json(book_model=Book):
    seed_path = Path(__file__).resolve().parents[2] / 'catalog_seed.json'
    if not seed_path.exists():
        return 0

    with seed_path.open('r', encoding='utf-8') as f:
        items = json.load(f)

    count = 0
    for item in items:
        slug = item.get('id')
        if not slug:
            continue
        book_model.objects.update_or_create(
            slug=slug,
            defaults={
                'title': item.get('title', slug),
                'author': item.get('author', 'BookNova Author'),
                'category': item.get('category', 'Literary Fiction'),
                'edition': item.get('edition', 'Collector Hardcover Edition'),
                'year': int(item.get('year') or 2026),
                'pages': int(item.get('pages') or 280),
                'read_time': item.get('readTime', '6h 00m'),
                'rating': item.get('rating', 4.8),
                'price': int(item.get('price') or 399),
                'original_price': int(item.get('originalPrice') or item.get('price') or 399),
                'cover_image': item.get('coverImage', '') or '',
                'description': item.get('description', '') or '',
                'publisher': item.get('publisher', 'BookNova Press'),
                'isbn': item.get('isbn', ''),
                'language': item.get('language', 'English'),
                'content_chapters': item.get('chapters') or [],
                'is_physical_available': True,
            },
        )
        count += 1
    return count


class Command(BaseCommand):
    help = 'Seed or update BOOKNOVA physical & preview catalog from catalog_seed.json.'

    def handle(self, *args, **options):
        count = sync_catalog_from_json(Book)
        self.stdout.write(self.style.SUCCESS(f'Synced {count} BOOKNOVA books.'))
