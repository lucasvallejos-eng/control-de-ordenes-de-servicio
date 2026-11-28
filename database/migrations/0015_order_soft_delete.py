from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("database", "0014_auditlog"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="eliminada",
            field=models.BooleanField(db_index=True, default=False, verbose_name="Orden eliminada"),
        ),
        migrations.AddField(
            model_name="order",
            name="fecha_eliminacion",
            field=models.DateTimeField(blank=True, null=True, verbose_name="Fecha de eliminación"),
        ),
    ]
