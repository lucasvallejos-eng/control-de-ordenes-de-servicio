from django.db import migrations, models
import django.db.models.deletion


def assign_products_to_demo_company(apps, schema_editor):
    Empresa = apps.get_model("database", "Empresa")
    Product = apps.get_model("database", "Product")
    empresa, _ = Empresa.objects.get_or_create(nombre="Empresa X Norte")
    Product.objects.filter(empresa__isnull=True).update(empresa=empresa)


class Migration(migrations.Migration):
    dependencies = [
        ("database", "0017_performance_indexes"),
    ]

    operations = [
        migrations.AddField(
            model_name="product",
            name="empresa",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="productos",
                to="database.empresa",
                verbose_name="Empresa",
            ),
        ),
        migrations.RunPython(assign_products_to_demo_company, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="product",
            name="empresa",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="productos",
                to="database.empresa",
                verbose_name="Empresa",
            ),
        ),
        migrations.AlterField(
            model_name="product",
            name="nombre_equipo",
            field=models.CharField(
                help_text='Nombre descriptivo del equipo o modelo (ej. Smart TV 43", Monitor LED...)',
                max_length=150,
                verbose_name="Nombre del equipo",
            ),
        ),
        migrations.AddConstraint(
            model_name="product",
            constraint=models.UniqueConstraint(
                fields=("empresa", "nombre_equipo"),
                name="unique_product_name_per_company",
            ),
        ),
    ]
