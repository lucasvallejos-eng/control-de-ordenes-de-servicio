from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from django.utils import timezone
from database.models import Empresa, PerfilUsuario, Product, Order


class Command(BaseCommand):
    help = "Carga datos ficticios de demostración de forma idempotente."

    def handle(self, *args, **options):
        empresas = []
        for nombre in ("Empresa X Norte", "Empresa X Sur"):
            empresa, _ = Empresa.objects.get_or_create(nombre=nombre)
            empresas.append(empresa)

        # Quita la única cuenta de seed usada por la versión demo anterior.
        User.objects.filter(username="demo").delete()

        usuarios_demo = (
            ("superadmin", "SuperDemo2026!", "Super", "Administrador", "superadmin", True, True),
            ("admin", "AdminDemo2026!", "Admin", "Demostración", "admin", False, False),
            ("tecnico", "TecnicoDemo2026!", "Técnico", "Demostración", "tecnico", False, False),
        )
        for username, password, nombres, apellidos, rol, is_staff, is_superuser in usuarios_demo:
            usuario, _ = User.objects.get_or_create(username=username)
            usuario.first_name = nombres
            usuario.last_name = apellidos
            usuario.is_active = True
            usuario.is_staff = is_staff
            usuario.is_superuser = is_superuser
            usuario.set_password(password)
            usuario.save()
            perfil, _ = PerfilUsuario.objects.get_or_create(
                usuario=usuario,
                defaults={"nombres": nombres, "apellidos": apellidos, "rol": rol},
            )
            perfil.nombres = nombres
            perfil.apellidos = apellidos
            perfil.rol = rol
            perfil.save(update_fields=["nombres", "apellidos", "rol"])
            perfil.empresas.set(empresas)

        modelos = ("Televisor Demo 43", "Monitor Demo 24")
        productos = []
        for empresa, nombre in zip(empresas, modelos):
            producto, _ = Product.objects.get_or_create(
                empresa=empresa,
                nombre_equipo=nombre,
                defaults={"costo_verificacion": 50000, "costo_reparacion": 120000,
                          "costo_reparacion_presupuesto": 95000, "costo_limpieza": 25000,
                          "descripcion": "Producto ficticio para demostración."},
            )
            productos.append(producto)

        for empresa, producto, numero, estado in (
            (empresas[0], productos[0], "DEMO-001", "en_proceso"),
            (empresas[1], productos[1], "DEMO-002", "finalizado"),
        ):
            orden, creada = Order.objects.get_or_create(
                nro_empresa=numero,
                defaults={"cliente": empresa.nombre, "empresa": empresa,
                          "nombre_producto": producto.nombre_equipo, "producto": producto,
                          "defecto": "Falla de ejemplo", "tipo": "presupuesto", "estado": estado,
                          "serie": "SERIE-DEMO", "condicion": "con uso", "accesorios": "Sin accesorios",
                          "informe": "Orden ficticia de demostración.", "costo_verificacion": 50000,
                          "costo_reparacion": 95000 if estado == "finalizado" else 0},
            )
            if creada and estado == "finalizado":
                orden.fecha_finalizacion = timezone.now()
                orden.save(update_fields=["fecha_finalizacion"])
            if estado == "finalizado":
                from database.models import FinalizadoOrden
                FinalizadoOrden.objects.update_or_create(
                    orden=orden,
                    defaults={"nro_otv": orden.nro_otv, "nro_empresa": orden.nro_empresa or "",
                              "cliente": orden.cliente, "telefono": "", "nombre_producto": orden.nombre_producto,
                              "serie": orden.serie, "condicion": orden.condicion, "accesorios": orden.accesorios,
                              "defecto": orden.defecto, "tipo": orden.tipo, "estado": "finalizado",
                              "informe": orden.informe or "", "costo_verificacion": orden.costo_verificacion,
                              "costo_reparacion": orden.costo_reparacion, "costo_limpieza": orden.costo_limpieza,
                              "fecha_finalizacion": timezone.now()},
                )

        self.stdout.write(self.style.SUCCESS("Datos de demostración listos (sin duplicados)."))
