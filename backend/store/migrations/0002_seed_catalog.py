from django.db import migrations
from store.management.commands.seed_books import sync_catalog_from_json


def seed_books_forward(apps, _schema_editor):
    Book = apps.get_model('store', 'Book')
    sync_catalog_from_json(Book)


class Migration(migrations.Migration):
    dependencies = [
        ('store', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(seed_books_forward, migrations.RunPython.noop),
    ]
