from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("database", "0015_order_soft_delete"),
    ]

    operations = [
        migrations.RunSQL(
            sql=[
                """
                CREATE TABLE IF NOT EXISTS django_cache (
                    cache_key varchar(255) PRIMARY KEY,
                    value text NOT NULL,
                    expires timestamp with time zone NOT NULL
                )
                """,
                "CREATE INDEX IF NOT EXISTS django_cache_expires ON django_cache (expires)",
            ],
            reverse_sql=[
                "DROP INDEX IF EXISTS django_cache_expires",
                "DROP TABLE IF EXISTS django_cache",
            ],
        ),
    ]
