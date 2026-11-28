from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("database", "0016_shared_security_cache"),
    ]

    operations = [
        migrations.AddIndex(
            model_name="order",
            index=models.Index(fields=["fecha"], name="order_fecha_idx"),
        ),
        migrations.AddIndex(
            model_name="finalizadoglobo",
            index=models.Index(fields=["fecha_finalizacion"], name="finalizado_fecha_idx"),
        ),
        migrations.AddIndex(
            model_name="auditlog",
            index=models.Index(fields=["created_at"], name="audit_created_idx"),
        ),
    ]
