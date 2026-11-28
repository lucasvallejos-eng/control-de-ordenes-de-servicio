from django.conf import settings
from django.db import migrations, models
from django.contrib.auth.hashers import make_password
import django.db.models.deletion


def crear_datos_iniciales(apps, schema_editor):
    Empresa = apps.get_model("database", "Empresa")
    Order = apps.get_model("database", "Order")
    User = apps.get_model("auth", "User")
    PerfilUsuario = apps.get_model("database", "PerfilUsuario")

    empresas = {}
    for nombre in ("Empresa X Norte", "Empresa X Sur"):
        empresa, _ = Empresa.objects.get_or_create(nombre=nombre)
        empresas[nombre] = empresa

    for order in Order.objects.all():
        empresa = empresas.get(order.cliente)
        if empresa:
            order.empresa_id = empresa.id
            order.save(update_fields=["empresa"])

    usuario, creado = User.objects.get_or_create(
        username="superadmin",
        defaults={"first_name": "Super", "last_name": "Admin", "is_staff": True, "is_active": True},
    )
    if creado:
        # No incluir contraseñas iniciales conocidas en el código fuente.
        # El acceso debe habilitarse explícitamente con createsuperuser/change_password.
        usuario.password = make_password(None)
        usuario.save(update_fields=["password"])
    PerfilUsuario.objects.get_or_create(
        usuario=usuario,
        defaults={"nombres": "Super", "apellidos": "Admin", "rol": "superadmin"},
    )


class Migration(migrations.Migration):
    dependencies = [
        ("database", "0010_product_costo_reparacion_presupuesto_and_more"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Empresa",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("nombre", models.CharField(max_length=150, unique=True)),
                ("activa", models.BooleanField(default=True)),
                ("fecha_creacion", models.DateTimeField(auto_now_add=True)),
            ],
            options={
                "db_table": "empresa",
                "ordering": ["nombre"],
                "verbose_name": "Empresa",
                "verbose_name_plural": "Empresas",
            },
        ),
        migrations.CreateModel(
            name="PerfilUsuario",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("nombres", models.CharField(max_length=100)),
                ("apellidos", models.CharField(max_length=100)),
                ("rol", models.CharField(choices=[("superadmin", "Superadmin"), ("admin", "Admin"), ("tecnico", "Técnico"), ("visitante", "Visitante")], default="visitante", max_length=20)),
                ("empresas", models.ManyToManyField(blank=True, related_name="perfiles", to="database.empresa")),
                ("usuario", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="perfil", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "db_table": "perfil_usuario",
                "verbose_name": "Perfil de usuario",
                "verbose_name_plural": "Perfiles de usuario",
            },
        ),
        migrations.AddField(
            model_name="order",
            name="empresa",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="ordenes", to="database.empresa", verbose_name="Empresa"),
        ),
        migrations.RunPython(crear_datos_iniciales, migrations.RunPython.noop),
    ]
