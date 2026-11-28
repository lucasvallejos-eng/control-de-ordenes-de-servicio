from django.contrib import admin
from .models import AuditLog, Empresa, FinalizadoOrden, Order, PerfilUsuario, Product


@admin.register(Empresa)
class EmpresaAdmin(admin.ModelAdmin):
    list_display = ("nombre", "activa", "fecha_creacion")
    search_fields = ("nombre",)
    list_filter = ("activa",)


@admin.register(PerfilUsuario)
class PerfilUsuarioAdmin(admin.ModelAdmin):
    list_display = ("usuario", "nombres", "apellidos", "rol")
    search_fields = ("usuario__username", "nombres", "apellidos")
    list_filter = ("rol",)
    filter_horizontal = ("empresas",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        'empresa',
        'nombre_equipo',
        'costo_verificacion',
        'costo_reparacion',
        'costo_limpieza',
        'fecha_actualizacion',
    )
    search_fields = ('nombre_equipo', 'descripcion')
    list_filter = ('empresa', 'fecha_creacion')
    ordering = ('nombre_equipo',)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "nro_otv",
        "fecha_carga",
        "cliente",
        "nro_empresa",
        "telefono",
        "nombre_producto",
        "serie",
        "condicion",
        "accesorios",
        "defecto",
        "tipo",
        "estado",
    )
    search_fields = (
        "nro_otv",
        "nro_empresa",
        "cliente_particular",
        "telefono",
        "nombre_producto",
        "defecto",
    )
    list_filter = ("cliente", "tipo", "estado", "fecha_carga")
    readonly_fields = ("nro_otv", "fecha", "fecha_carga")
    ordering = ("-fecha_carga",)


@admin.register(FinalizadoOrden)
class FinalizadoOrdenAdmin(admin.ModelAdmin):
    list_display = (
        "nro_otv",
        "fecha_finalizacion",
        "nro_empresa",
        "nombre_producto",
        "costo_verificacion",
        "costo_reparacion",
        "costo_limpieza",
        "costo_total",
        "estado",
    )
    search_fields = ("nro_otv", "nro_empresa", "nombre_producto", "defecto")
    list_filter = ("fecha_finalizacion", "estado")
    readonly_fields = ("fecha_finalizacion",)


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "actor", "action", "entity", "entity_id")
    search_fields = ("description", "entity", "entity_id", "actor__username")
    list_filter = ("action", "entity", "created_at")
    readonly_fields = ("created_at",)
