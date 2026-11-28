from django.db import models
from django.contrib.auth.models import User


class Empresa(models.Model):
    nombre = models.CharField(max_length=150, unique=True)
    activa = models.BooleanField(default=True)
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "empresa"
        ordering = ["nombre"]
        verbose_name = "Empresa"
        verbose_name_plural = "Empresas"

    def __str__(self):
        return self.nombre


class PerfilUsuario(models.Model):
    ROLES = [
        ("superadmin", "Superadmin"),
        ("admin", "Admin"),
        ("tecnico", "Técnico"),
        ("visitante", "Visitante"),
    ]

    usuario = models.OneToOneField(User, on_delete=models.CASCADE, related_name="perfil")
    nombres = models.CharField(max_length=100)
    apellidos = models.CharField(max_length=100)
    rol = models.CharField(max_length=20, choices=ROLES, default="visitante")
    empresas = models.ManyToManyField(Empresa, blank=True, related_name="perfiles")

    class Meta:
        db_table = "perfil_usuario"
        verbose_name = "Perfil de usuario"
        verbose_name_plural = "Perfiles de usuario"

    @property
    def nombre_completo(self):
        return f"{self.nombres} {self.apellidos}".strip()


class Product(models.Model):
    """
    Modelo de Producto para el Catálogo de Empresa X.
    Define los costos y especificaciones de servicio por tipo de equipo.
    """
    empresa = models.ForeignKey(
        Empresa,
        on_delete=models.PROTECT,
        related_name="productos",
        verbose_name="Empresa",
    )
    nombre_equipo = models.CharField(
        max_length=150,
        verbose_name="Nombre del equipo",
        help_text="Nombre descriptivo del equipo o modelo (ej. Smart TV 43\", Monitor LED...)"
    )
    costo_verificacion = models.IntegerField(
        verbose_name="Costo verificación",
        help_text="Costo base de revisión y diagnóstico inicial (obligatorio)"
    )
    costo_reparacion = models.IntegerField(
        verbose_name="Costo reparación",
        help_text="Costo de reparación para garantía (obligatorio)"
    )
    costo_reparacion_presupuesto = models.IntegerField(
        default=0,
        verbose_name="Costo reparación presupuesto",
        help_text="Costo de reparación para presupuesto (obligatorio)"
    )
    costo_limpieza = models.IntegerField(
        blank=True,
        null=True,
        default=0,
        verbose_name="Costo limpieza",
        help_text="Costo de limpieza técnica y mantenimiento (opcional)"
    )
    descripcion = models.TextField(
        blank=True,
        null=True,
        verbose_name="Descripción adicional",
        help_text="Detalles técnicos, notas o aclaraciones de servicio (opcional)"
    )
    fecha_creacion = models.DateTimeField(auto_now_add=True, verbose_name="Fecha de creación")
    fecha_actualizacion = models.DateTimeField(auto_now=True, verbose_name="Última actualización")

    class Meta:
        verbose_name = "Producto"
        verbose_name_plural = "Productos"
        ordering = ["nombre_equipo"]
        constraints = [
            models.UniqueConstraint(
                fields=["empresa", "nombre_equipo"],
                name="unique_product_name_per_company",
            ),
        ]

    def __str__(self):
        return self.nombre_equipo


class Order(models.Model):
    """
    Modelo de Órdenes de Trabajo (OTV) para Empresa X.
    """
    TIPOS = [
        ('presupuesto', 'Presupuesto'),
        ('garantia', 'Garantía'),
        ('reingreso', 'Reingreso'),
    ]
    ESTADOS = [
        ('finalizado', 'Finalizado'),
        ('en_proceso', 'En proceso'),
    ]

    nro_otv = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
        verbose_name="Nro. OTV",
        help_text="Se asigna automáticamente al crear la orden",
    )
    nro_empresa = models.CharField(max_length=50, blank=True, null=True, verbose_name="Nro. Empresa")
    fecha = models.DateField(auto_now_add=True, verbose_name="Fecha de ingreso")
    fecha_carga = models.DateTimeField(
        auto_now_add=True,
        verbose_name="Fecha y hora de carga",
    )
    fecha_finalizacion = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Fecha y hora de finalización",
    )
    cliente = models.CharField(max_length=150, default='Empresa X Norte', verbose_name="Empresa / Cliente")
    empresa = models.ForeignKey(
        Empresa,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ordenes",
        verbose_name="Empresa",
    )
    cliente_particular = models.CharField(max_length=150, blank=True, null=True, verbose_name="Cliente Particular")
    producto = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True, related_name="ordenes")
    nombre_producto = models.CharField(max_length=150, verbose_name="Nombre del Producto")
    defecto = models.TextField(default="No Funciona", verbose_name="Defecto reportado")
    tipo = models.CharField(max_length=20, choices=TIPOS, default='presupuesto', verbose_name="Tipo de servicio")
    estado = models.CharField(max_length=20, choices=ESTADOS, default='en_proceso', verbose_name="Estado")
    serie = models.CharField(max_length=50, default="no tiene", verbose_name="Número de serie")
    condicion = models.CharField(max_length=100, default="con uso", verbose_name="Condición física")
    accesorios = models.CharField(max_length=200, default="Sin accesorios", verbose_name="Accesorios")
    costo_verificacion = models.IntegerField(default=0, verbose_name="Costo verificación")
    costo_reparacion = models.IntegerField(default=0, verbose_name="Costo reparación")
    costo_limpieza = models.IntegerField(default=0, verbose_name="Costo limpieza")
    informe = models.TextField(blank=True, null=True, verbose_name="Informe técnico")
    telefono = models.CharField(
        max_length=30,
        blank=True,
        null=True,
        verbose_name="Número de teléfono",
        help_text="Obligatorio para clientes particulares"
    )
    eliminada = models.BooleanField(default=False, db_index=True, verbose_name="Orden eliminada")
    fecha_eliminacion = models.DateTimeField(null=True, blank=True, verbose_name="Fecha de eliminación")

    def save(self, *args, **kwargs):
        creating = self.pk is None
        super().save(*args, **kwargs)
        if creating and not self.nro_otv:
            self.nro_otv = f"OTV-{self.pk:05d}"
            super().save(update_fields=["nro_otv"])

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.estado not in dict(self.ESTADOS):
            raise ValidationError({"estado": "El estado debe ser Finalizado o En proceso."})
        if self.empresa_id and not (self.nro_empresa or "").strip():
            raise ValidationError({"nro_empresa": "El número de OT de empresa es obligatorio."})
        if self.cliente == "Particular" and not (self.telefono or "").strip():
            raise ValidationError({"telefono": "El número de teléfono es obligatorio para particulares."})
        if self.telefono and not self.telefono.isdigit():
            raise ValidationError({"telefono": "El número de teléfono solo puede contener números."})

    class Meta:
        db_table = "orden_servicio"
        verbose_name = "Orden de Servicio"
        verbose_name_plural = "Órdenes de Servicio"
        ordering = ["-id"]
        indexes = [
            models.Index(fields=["fecha"], name="order_fecha_idx"),
        ]

    def __str__(self):
        return f"{self.nro_otv} - {self.nombre_producto}"


class FinalizadoOrden(models.Model):
    """Snapshot persistente de cada orden Empresa marcada como finalizada."""
    orden = models.OneToOneField(
        Order,
        on_delete=models.CASCADE,
        related_name="finalizado_orden",
        verbose_name="Orden de Servicio",
    )
    nro_otv = models.CharField(max_length=20)
    nro_empresa = models.CharField(max_length=50, blank=True)
    fecha_finalizacion = models.DateTimeField(auto_now_add=True)
    cliente = models.CharField(max_length=50, default="Empresa X Norte")
    telefono = models.CharField(max_length=30, blank=True)
    nombre_producto = models.CharField(max_length=150)
    serie = models.CharField(max_length=50)
    condicion = models.CharField(max_length=100)
    accesorios = models.CharField(max_length=200)
    defecto = models.TextField()
    tipo = models.CharField(max_length=20)
    estado = models.CharField(max_length=20, default="finalizado")
    informe = models.TextField(blank=True)
    costo_verificacion = models.IntegerField(default=0)
    costo_reparacion = models.IntegerField(default=0)
    costo_limpieza = models.IntegerField(default=0)

    @property
    def costo_total(self):
        return self.costo_verificacion + self.costo_reparacion + self.costo_limpieza

    class Meta:
        db_table = "finalizado_orden"
        verbose_name = "Orden finalizada"
        verbose_name_plural = "Órdenes finalizadas"
        ordering = ["-fecha_finalizacion"]
        indexes = [
            models.Index(fields=["fecha_finalizacion"], name="finalizado_fecha_idx"),
        ]

    def __str__(self):
        return f"{self.nro_otv} - Empresa X Norte"


class AuditLog(models.Model):
    actor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_events",
    )
    action = models.CharField(max_length=30)
    entity = models.CharField(max_length=50)
    entity_id = models.CharField(max_length=50, blank=True)
    description = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "audit_log"
        ordering = ["-created_at"]
        verbose_name = "Registro de auditoría"
        verbose_name_plural = "Registros de auditoría"
        indexes = [
            models.Index(fields=["created_at"], name="audit_created_idx"),
        ]
