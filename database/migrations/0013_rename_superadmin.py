from django.conf import settings
from django.db import migrations


def keep_demo_admin_name(apps, schema_editor):
    # Las bases nuevas solo necesitan usuarios ficticios de demostración.
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("database", "0012_alter_order_cliente"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RunPython(keep_demo_admin_name, migrations.RunPython.noop),
    ]
