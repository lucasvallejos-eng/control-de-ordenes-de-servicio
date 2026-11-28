from django.shortcuts import render, redirect, get_object_or_404
from django.contrib import messages
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.http import JsonResponse, HttpResponse
from django.views.decorators.http import require_POST, require_http_methods
from django.views.decorators.csrf import ensure_csrf_cookie
from django.core.cache import cache
from django.core.paginator import Paginator
from django.db.models import Count, Q
from django.db.models.deletion import ProtectedError
import json
import hashlib
import logging
from functools import wraps
from datetime import datetime, time
from io import BytesIO
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from .models import AuditLog, Empresa, FinalizadoOrden, Order, PerfilUsuario, Product
from .forms import OrderForm, ProductForm

logger = logging.getLogger("database")

PRODUCTS_CACHE_KEY = "api:products:all:v2"
COMPANIES_CACHE_KEY = "api:companies:active:v1"
DASHBOARD_CACHE_KEY = "api:dashboard:global:v1"


def _invalidate_catalog_cache():
    cache.delete(PRODUCTS_CACHE_KEY)


def _invalidate_company_cache():
    cache.delete(COMPANIES_CACHE_KEY)


def _invalidate_order_cache():
    cache.delete(DASHBOARD_CACHE_KEY)


def _catalog_admin_required(view_func):
    """Protege las vistas HTML heredadas que no pasan por el middleware de API."""
    @wraps(view_func)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return HttpResponse("Autenticación requerida.", status=401, content_type="text/plain")
        try:
            role = request.user.perfil.rol
        except PerfilUsuario.DoesNotExist:
            return HttpResponse("Acceso denegado.", status=403, content_type="text/plain")
        if role not in {"superadmin", "admin", "admin_empresa_x"}:
            logger.warning("Acceso denegado a catálogo heredado actor=%s", request.user.pk)
            return HttpResponse("Acceso denegado.", status=403, content_type="text/plain")
        return view_func(request, *args, **kwargs)
    return wrapped


@_catalog_admin_required
def lista_productos(request):
    """
    Vista principal del Catálogo de Productos para la interfaz Django.
    Consulta única y exclusivamente la base de datos persistida.
    """
    query = request.GET.get('q', '').strip()
    productos = Product.objects.all()

    if query:
        productos = productos.filter(nombre_equipo__icontains=query)

    form = ProductForm()

    if request.method == 'POST':
        form = ProductForm(request.POST)
        if form.is_valid():
            form.save()
            messages.success(request, 'Producto agregado correctamente.')
            return redirect('database:lista_productos')
        else:
            messages.error(request, 'Por favor, revise los errores en el formulario.')

    context = {
        'productos': productos,
        'form': form,
        'query': query,
        'total_productos': Product.objects.count(),
    }
    return render(request, 'database/lista_productos.html', context)


@require_POST
@_catalog_admin_required
def editar_producto(request, pk):
    producto = get_object_or_404(Product, pk=pk)
    form = ProductForm(request.POST, instance=producto)
    if form.is_valid():
        form.save()
        messages.success(request, 'Producto actualizado correctamente.')
    else:
        messages.error(request, 'Hubo un error al actualizar el producto.')
    return redirect('database:lista_productos')


@require_http_methods(["POST", "DELETE"])
@_catalog_admin_required
def eliminar_producto(request, pk):
    if request.path.startswith("/database/api/"):
        error = _requiere_roles(request, {"superadmin", "admin", "admin_empresa_x"})
        if error:
            return error
    producto = get_object_or_404(Product, pk=pk)
    nombre = producto.nombre_equipo
    producto.delete()
    _invalidate_catalog_cache()
    if request.path.startswith("/database/api/"):
        _registrar_auditoria(request, "eliminar", "producto", pk, nombre)
    if (
        request.headers.get('accept') == 'application/json'
        or request.content_type == 'application/json'
        or request.path.startswith('/database/api/')
        or '/api/' in request.path
    ):
        return JsonResponse({'success': True, 'mensaje': f'Producto "{nombre}" eliminado'})
    messages.success(request, f'Producto "{nombre}" eliminado correctamente.')
    return redirect('database:lista_productos')


# =====================================================================
# API Endpoints consumidos por el Frontend React
# =====================================================================
@require_http_methods(["GET"])
def api_health(request):
    return JsonResponse({"status": "ok"})


def _perfil(request):
    if not request.user.is_authenticated:
        return None
    try:
        return request.user.perfil
    except PerfilUsuario.DoesNotExist:
        return None


def _requiere_superadmin(request):
    perfil = _perfil(request)
    if perfil is None or perfil.rol != "superadmin":
        return JsonResponse({"error": "Solo el Superadmin puede realizar esta acción."}, status=403)
    return None


def _requiere_roles(request, roles):
    perfil = _perfil(request)
    if perfil is None or perfil.rol not in roles:
        return JsonResponse({"error": "No tiene permisos para realizar esta acción."}, status=403)
    return None


def _registrar_auditoria(request, action, entity, entity_id="", description=""):
    AuditLog.objects.create(
        actor=request.user if request.user.is_authenticated else None,
        action=action,
        entity=entity,
        entity_id=str(entity_id),
        description=description,
    )


def _validar_password(password):
    password = str(password)
    if len(password) < 8:
        return "La contraseña debe tener al menos 8 caracteres."
    if not any(character.isdigit() for character in password):
        return "La contraseña debe incluir al menos un número."
    if not any(not character.isalnum() for character in password):
        return "La contraseña debe incluir al menos un carácter especial."
    try:
        validate_password(password)
    except ValidationError as error:
        return " ".join(error.messages)
    return None


def _entero_no_negativo(value, field_name, maximum=2_147_483_647):
    """Convierte importes no negativos sin permitir valores ambiguos o fuera de rango."""
    try:
        parsed = int(str(value).strip())
    except (TypeError, ValueError):
        raise ValueError(f"{field_name} debe ser un número entero.")
    if parsed < 0 or parsed > maximum:
        raise ValueError(f"{field_name} debe estar entre 0 y {maximum}.")
    return parsed


def _perfil_json(perfil):
    return {
        "id": perfil.usuario_id,
        "username": perfil.usuario.username,
        "name": perfil.nombre_completo,
        "nombres": perfil.nombres,
        "apellidos": perfil.apellidos,
        "role": perfil.rol,
        "empresas": [
            {"id": empresa.id, "nombre": empresa.nombre}
            for empresa in perfil.empresas.filter(activa=True)
        ],
    }


@require_http_methods(["POST"])
def api_login(request):
    try:
        body = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST
    username = str(body.get("username", "")).strip()
    login_identity = f"{request.META.get('REMOTE_ADDR', '')}:{username.lower()}"
    login_key = f"login-attempts:{hashlib.sha256(login_identity.encode('utf-8')).hexdigest()}"
    attempts = cache.get(login_key, 0)
    if attempts >= 3:
        logger.warning("Login bloqueado temporalmente para usuario %s", username)
        response = JsonResponse({"error": "Demasiados intentos fallidos. Intente nuevamente en 5 minutos."}, status=429)
        response["Retry-After"] = "300"
        return response
    usuario = authenticate(
        request,
        username=username,
        password=str(body.get("password", "")),
    )
    if usuario is None or not usuario.is_active:
        cache.set(login_key, attempts + 1, 300)
        logger.warning("Intento de login fallido para usuario %s", username)
        return JsonResponse({
            "error": "Usuario o contraseña incorrectos.",
            "remaining": max(0, 2 - attempts),
        }, status=401)
    try:
        perfil = usuario.perfil
    except PerfilUsuario.DoesNotExist:
        logger.warning("Usuario autenticado sin perfil id=%s", usuario.pk)
        return JsonResponse({"error": "No fue posible iniciar sesión."}, status=403)
    login(request, usuario)
    cache.delete(login_key)
    _registrar_auditoria(request, "inicio_sesion", "usuario", usuario.id, usuario.username)
    return JsonResponse(_perfil_json(perfil))


@require_http_methods(["POST"])
def api_logout(request):
    if request.user.is_authenticated:
        _registrar_auditoria(request, "cierre_sesion", "usuario", request.user.id, request.user.username)
    logout(request)
    return JsonResponse({"success": True})


@ensure_csrf_cookie
@require_http_methods(["GET"])
def api_sesion(request):
    perfil = _perfil(request)
    if perfil is None:
        return JsonResponse({"authenticated": False}, status=401)
    return JsonResponse({"authenticated": True, "user": _perfil_json(perfil)})


@require_http_methods(["GET"])
def api_empresas(request):
    perfil = _perfil(request)
    if perfil and perfil.rol == "visitante":
        data = list(perfil.empresas.filter(activa=True).values("id", "nombre"))
    else:
        data = cache.get(COMPANIES_CACHE_KEY)
        if data is None:
            data = list(Empresa.objects.filter(activa=True).values("id", "nombre"))
            cache.set(COMPANIES_CACHE_KEY, data, timeout=120)
    return JsonResponse(data, safe=False)


@require_http_methods(["POST"])
def api_crear_empresa(request):
    error = _requiere_superadmin(request)
    if error:
        return error
    try:
        body = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST
    nombre = str(body.get("nombre", "")).strip()
    if not nombre:
        return JsonResponse({"error": "El nombre de la empresa es obligatorio."}, status=400)
    if len(nombre) > 150:
        return JsonResponse({"error": "El nombre de la empresa no puede superar 150 caracteres."}, status=400)
    empresa, creado = Empresa.objects.get_or_create(nombre=nombre)
    if not creado and not empresa.activa:
        empresa.activa = True
        empresa.save(update_fields=["activa"])
    _invalidate_company_cache()
    _registrar_auditoria(request, "crear" if creado else "reactivar", "empresa", empresa.id, empresa.nombre)
    return JsonResponse({"id": empresa.id, "nombre": empresa.nombre}, status=201 if creado else 200)


@require_http_methods(["PUT", "POST", "DELETE"])
def api_detalle_empresa(request, pk):
    error = _requiere_superadmin(request)
    if error:
        return error
    empresa = get_object_or_404(Empresa, pk=pk)
    if request.method == "DELETE":
        nombre = empresa.nombre
        try:
            empresa.delete()
        except ProtectedError:
            return JsonResponse(
                {"error": "No se puede eliminar una empresa que tiene productos en el catálogo."},
                status=400,
            )
        _invalidate_company_cache()
        _registrar_auditoria(request, "eliminar", "empresa", pk, nombre)
        return JsonResponse({"success": True})
    try:
        body = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST
    nombre = str(body.get("nombre", "")).strip()
    if not nombre:
        return JsonResponse({"error": "El nombre de la empresa es obligatorio."}, status=400)
    if len(nombre) > 150:
        return JsonResponse({"error": "El nombre de la empresa no puede superar 150 caracteres."}, status=400)
    if Empresa.objects.filter(nombre=nombre).exclude(pk=empresa.pk).exists():
        return JsonResponse({"error": "Ya existe una empresa con ese nombre."}, status=400)
    empresa.nombre = nombre
    empresa.save(update_fields=["nombre"])
    _invalidate_company_cache()
    _registrar_auditoria(request, "editar", "empresa", empresa.id, empresa.nombre)
    return JsonResponse({"id": empresa.id, "nombre": empresa.nombre})


@require_http_methods(["GET"])
def api_usuarios(request):
    error = _requiere_superadmin(request)
    if error:
        return error
    perfiles = PerfilUsuario.objects.select_related("usuario").prefetch_related("empresas").order_by("usuario__username")
    return JsonResponse([_perfil_json(perfil) for perfil in perfiles], safe=False)


@require_http_methods(["POST"])
def api_crear_usuario(request):
    error = _requiere_superadmin(request)
    if error:
        return error
    try:
        body = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST
    username = str(body.get("username", "")).strip()
    nombres = str(body.get("nombres", "")).strip()
    apellidos = str(body.get("apellidos", "")).strip()
    password = str(body.get("password", ""))
    rol = str(body.get("role", "visitante")).strip()
    if not username or not nombres or not apellidos or not password:
        return JsonResponse({"error": "Usuario, nombres, apellidos y contraseña son obligatorios."}, status=400)
    if len(username) > 150 or len(nombres) > 100 or len(apellidos) > 100:
        return JsonResponse({"error": "Los datos del usuario superan el tamaño permitido."}, status=400)
    password_error = _validar_password(password)
    if password_error:
        return JsonResponse({"error": password_error}, status=400)
    if rol not in {"admin", "tecnico", "visitante"}:
        return JsonResponse({"error": "El Superadmin solo puede asignar Admin, Técnico o Visitante."}, status=400)
    if User.objects.filter(username=username).exists():
        return JsonResponse({"error": "El nombre de usuario ya existe."}, status=400)
    usuario = User.objects.create_user(username=username, password=password, first_name=nombres, last_name=apellidos)
    perfil = PerfilUsuario.objects.create(usuario=usuario, nombres=nombres, apellidos=apellidos, rol=rol)
    ids = body.get("empresaIds", [])
    if rol == "visitante" and isinstance(ids, list):
        perfil.empresas.set(Empresa.objects.filter(id__in=ids, activa=True))
    _registrar_auditoria(request, "crear", "usuario", usuario.id, username)
    return JsonResponse(_perfil_json(perfil), status=201)


@require_http_methods(["PUT", "POST", "DELETE"])
def api_detalle_usuario(request, pk):
    error = _requiere_superadmin(request)
    if error:
        return error
    perfil = get_object_or_404(PerfilUsuario.objects.select_related("usuario"), usuario_id=pk)
    if request.method == "DELETE":
        if perfil.rol == "superadmin":
            return JsonResponse({"error": "El Superadmin principal no puede eliminarse desde este módulo."}, status=400)
        username = perfil.usuario.username
        perfil.usuario.delete()
        _registrar_auditoria(request, "eliminar", "usuario", pk, username)
        return JsonResponse({"success": True})
    try:
        body = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST
    username = str(body.get("username", perfil.usuario.username)).strip()
    nombres = str(body.get("nombres", perfil.nombres)).strip()
    apellidos = str(body.get("apellidos", perfil.apellidos)).strip()
    rol = str(body.get("role", perfil.rol)).strip()
    if not username or not nombres or not apellidos:
        return JsonResponse({"error": "Usuario, nombres y apellidos son obligatorios."}, status=400)
    if len(username) > 150 or len(nombres) > 100 or len(apellidos) > 100:
        return JsonResponse({"error": "Los datos del usuario superan el tamaño permitido."}, status=400)
    if rol not in {"admin", "tecnico", "visitante"}:
        return JsonResponse({"error": "El rol debe ser Admin, Técnico o Visitante."}, status=400)
    if User.objects.filter(username=username).exclude(pk=perfil.usuario_id).exists():
        return JsonResponse({"error": "El nombre de usuario ya existe."}, status=400)
    perfil.usuario.username = username
    perfil.nombres, perfil.apellidos, perfil.rol = nombres, apellidos, rol
    perfil.save()
    perfil.usuario.first_name, perfil.usuario.last_name = nombres, apellidos
    if body.get("password"):
        password_error = _validar_password(body["password"])
        if password_error:
            return JsonResponse({"error": password_error}, status=400)
        perfil.usuario.set_password(str(body["password"]))
    perfil.usuario.save()
    if rol == "visitante":
        perfil.empresas.set(Empresa.objects.filter(id__in=body.get("empresaIds", []), activa=True))
    else:
        perfil.empresas.clear()
    _registrar_auditoria(request, "editar", "usuario", perfil.usuario_id, username)
    return JsonResponse(_perfil_json(perfil))


def _product_json(producto):
    return {
        'id': producto.id,
        'empresaId': producto.empresa_id,
        'empresaNombre': producto.empresa.nombre,
        'nombre': producto.nombre_equipo,
        'costoVerif': producto.costo_verificacion,
        'costoRep': producto.costo_reparacion,
        'costoRepPresupuesto': producto.costo_reparacion_presupuesto,
        'costoLimp': producto.costo_limpieza or 0,
        'descripcion': producto.descripcion or '',
        'activo': True,
    }


def api_productos(request):
    """
    Endpoint REST para el Frontend:
    - GET: Lista los productos almacenados en la base de datos.
    - POST: Crea y persiste de inmediato un nuevo producto.
    """
    if request.method == 'GET':
        error = _requiere_roles(request, {"superadmin", "admin", "tecnico", "admin_empresa_x"})
        if error:
            return error
        query = request.GET.get('q', '').strip()
        if not query:
            cached = cache.get(PRODUCTS_CACHE_KEY)
            if cached is not None:
                return JsonResponse(cached, safe=False)
        qs = Product.objects.select_related("empresa").all().only(
            "id",
            "empresa_id",
            "empresa__nombre",
            "nombre_equipo",
            "costo_verificacion",
            "costo_reparacion",
            "costo_reparacion_presupuesto",
            "costo_limpieza",
            "descripcion",
        )
        if query:
            qs = qs.filter(nombre_equipo__icontains=query)
        data = [_product_json(p) for p in qs]
        if not query:
            cache.set(PRODUCTS_CACHE_KEY, data, timeout=120)
        return JsonResponse(data, safe=False)

    error = _requiere_roles(request, {"superadmin", "admin", "admin_empresa_x"})
    if error:
        return error

    if request.method == 'POST':
        try:
            body = json.loads(request.body.decode('utf-8'))
        except (json.JSONDecodeError, UnicodeDecodeError):
            body = request.POST

        nombre = body.get('nombre') or body.get('nombre_equipo', '')
        costo_verif = body.get('costoVerif') if body.get('costoVerif') is not None else body.get('costo_verificacion')
        costo_rep = body.get('costoRep') if body.get('costoRep') is not None else body.get('costo_reparacion')
        costo_rep_presupuesto = body.get('costoRepPresupuesto') if body.get('costoRepPresupuesto') is not None else body.get('costo_reparacion_presupuesto')
        costo_limp = body.get('costoLimp') if body.get('costoLimp') is not None else body.get('costo_limpieza', 0)
        desc = body.get('descripcion', '')
        empresa_id = body.get('empresaId')

        # Validaciones de negocio obligatorias
        if not str(nombre).strip():
            return JsonResponse({'error': 'El nombre del equipo es obligatorio.'}, status=400)
        if costo_verif is None or str(costo_verif).strip() == '':
            return JsonResponse({'error': 'El costo de verificación es obligatorio.'}, status=400)
        if costo_rep is None or str(costo_rep).strip() == '':
            return JsonResponse({'error': 'El costo de reparación garantía es obligatorio.'}, status=400)
        if costo_rep_presupuesto is None or str(costo_rep_presupuesto).strip() == '':
            return JsonResponse({'error': 'El costo de reparación presupuesto es obligatorio.'}, status=400)
        if not empresa_id:
            return JsonResponse({'error': 'La empresa es obligatoria.'}, status=400)
        try:
            empresa = Empresa.objects.get(pk=empresa_id, activa=True)
        except (Empresa.DoesNotExist, TypeError, ValueError):
            return JsonResponse({'error': 'Debe seleccionar una empresa válida.'}, status=400)

        # Persistencia directa en base de datos
        try:
            parsed_costs = {
                "costo_verificacion": _entero_no_negativo(costo_verif, "El costo de verificación"),
                "costo_reparacion": _entero_no_negativo(costo_rep, "El costo de garantía"),
                "costo_reparacion_presupuesto": _entero_no_negativo(costo_rep_presupuesto, "El costo de presupuesto"),
                "costo_limpieza": _entero_no_negativo(costo_limp or 0, "El costo de limpieza"),
            }
        except ValueError as error:
            return JsonResponse({"error": str(error)}, status=400)
        if len(str(nombre).strip()) > 150 or len(str(desc or "")) > 5000:
            return JsonResponse({"error": "El nombre o la descripción supera el tamaño permitido."}, status=400)
        if Product.objects.filter(empresa=empresa, nombre_equipo__iexact=str(nombre).strip()).exists():
            return JsonResponse({"error": "Ya existe un producto con ese nombre para la empresa seleccionada."}, status=400)
        p = Product.objects.create(
            empresa=empresa,
            nombre_equipo=str(nombre).strip(),
            descripcion=str(desc).strip() if desc else '',
            **parsed_costs,
        )
        _invalidate_catalog_cache()
        _registrar_auditoria(request, "crear", "producto", p.id, p.nombre_equipo)
        return JsonResponse(_product_json(p), status=201)


@require_http_methods(["PUT", "POST"])
def api_detalle_producto(request, pk):
    """Modifica y persiste un producto existente en la base de datos."""
    error = _requiere_roles(request, {"superadmin", "admin", "admin_empresa_x"})
    if error:
        return error
    producto = get_object_or_404(Product.objects.select_related("empresa"), pk=pk)
    try:
        body = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST

    empresa = producto.empresa
    if body.get('empresaId') is not None:
        try:
            empresa = Empresa.objects.get(pk=body.get('empresaId'), activa=True)
        except (Empresa.DoesNotExist, TypeError, ValueError):
            return JsonResponse({'error': 'Debe seleccionar una empresa válida.'}, status=400)

    nombre = body.get('nombre') or body.get('nombre_equipo')
    if nombre:
        nombre = str(nombre).strip()
        if len(nombre) > 150:
            return JsonResponse({"error": "El nombre del producto no puede superar 150 caracteres."}, status=400)
        if Product.objects.filter(empresa=empresa, nombre_equipo__iexact=nombre).exclude(pk=producto.pk).exists():
            return JsonResponse({"error": "Ya existe un producto con ese nombre para la empresa seleccionada."}, status=400)
        producto.nombre_equipo = nombre
    producto.empresa = empresa

    try:
        costo_verif = body.get('costoVerif') if body.get('costoVerif') is not None else body.get('costo_verificacion')
        if costo_verif is not None and str(costo_verif).strip() != '':
            producto.costo_verificacion = _entero_no_negativo(costo_verif, "El costo de verificación")

        costo_rep = body.get('costoRep') if body.get('costoRep') is not None else body.get('costo_reparacion')
        if costo_rep is not None and str(costo_rep).strip() != '':
            producto.costo_reparacion = _entero_no_negativo(costo_rep, "El costo de garantía")

        costo_rep_presupuesto = body.get('costoRepPresupuesto') if body.get('costoRepPresupuesto') is not None else body.get('costo_reparacion_presupuesto')
        if costo_rep_presupuesto is not None and str(costo_rep_presupuesto).strip() != '':
            producto.costo_reparacion_presupuesto = _entero_no_negativo(costo_rep_presupuesto, "El costo de presupuesto")

        costo_limp = body.get('costoLimp') if body.get('costoLimp') is not None else body.get('costo_limpieza')
        if costo_limp is not None:
            producto.costo_limpieza = _entero_no_negativo(costo_limp or 0, "El costo de limpieza")
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    if 'descripcion' in body:
        descripcion = str(body.get('descripcion') or '').strip()
        if len(descripcion) > 5000:
            return JsonResponse({"error": "La descripción no puede superar 5.000 caracteres."}, status=400)
        producto.descripcion = descripcion

    producto.save()
    _invalidate_catalog_cache()
    _registrar_auditoria(request, "editar", "producto", producto.id, producto.nombre_equipo)
    return JsonResponse(_product_json(producto))


def _order_json(order):
    return {
        "id": order.id,
        "nroOTV": order.nro_otv,
        "nroEmpresa": order.nro_empresa or "",
        "fecha": order.fecha_carga.isoformat(),
        "fechaCarga": order.fecha_carga.isoformat(),
        "fechaFinalizacion": order.fecha_finalizacion.isoformat() if order.fecha_finalizacion else None,
        "cliente": order.cliente,
        "empresaId": order.empresa_id,
        "empresaNombre": order.empresa.nombre if order.empresa else order.cliente,
        "clienteParticular": order.cliente_particular or "",
        "producto": order.producto.nombre_equipo if order.producto else order.nombre_producto,
        "productoId": order.producto_id,
        "defecto": order.defecto,
        "tipo": order.tipo,
        "estado": order.estado,
        "serie": order.serie,
        "condicion": order.condicion,
        "accesorios": order.accesorios,
        "costoVerif": order.costo_verificacion,
        "costoRep": order.costo_reparacion,
        "costoLimp": order.costo_limpieza,
        "informe": order.informe or "",
        "telefono": order.telefono or "",
    }


def _finalizado_json(item):
    return {
        "id": item.orden_id,
        "nroOTV": item.nro_otv,
        "nroEmpresa": item.nro_empresa,
        "fecha": item.fecha_finalizacion.isoformat(),
        "fechaCarga": item.fecha_finalizacion.isoformat(),
        "fechaFinalizacion": item.fecha_finalizacion.isoformat(),
        "cliente": item.cliente,
        "empresaId": item.orden.empresa_id,
        "empresaNombre": item.orden.empresa.nombre if item.orden.empresa else item.cliente,
        "clienteParticular": "",
        "producto": item.nombre_producto,
        "productoId": None,
        "defecto": item.defecto,
        "tipo": item.tipo,
        "estado": "finalizado",
        "serie": item.serie,
        "condicion": item.condicion,
        "accesorios": item.accesorios,
        "costoVerif": 0,
        "costoRep": 0,
        "costoLimp": 0,
        "informe": item.informe,
        "telefono": item.telefono,
        "costoVerif": item.costo_verificacion,
        "costoRep": item.costo_reparacion,
        "costoLimp": item.costo_limpieza,
        "costoTotal": item.costo_total,
    }


def _crear_finalizado_orden(order):
    if order.estado != "finalizado":
        FinalizadoOrden.objects.filter(orden=order).delete()
        return
    from django.utils import timezone
    FinalizadoOrden.objects.update_or_create(
        orden=order,
        defaults={
            "nro_otv": order.nro_otv,
            "nro_empresa": order.nro_empresa or "",
            "cliente": order.cliente,
            "telefono": order.telefono or "",
            "nombre_producto": order.nombre_producto,
            "serie": order.serie,
            "condicion": order.condicion,
            "accesorios": order.accesorios,
            "defecto": order.defecto,
            "tipo": order.tipo,
            "estado": "finalizado",
            "informe": order.informe or "",
            "costo_verificacion": order.costo_verificacion,
            "costo_reparacion": order.costo_reparacion,
            "costo_limpieza": order.costo_limpieza,
            "fecha_finalizacion": timezone.now(),
        },
    )


def _producto_de_orden(body, order=None):
    """Resuelve un producto de catálogo o permite un nombre ingresado manualmente."""
    producto_id = body.get("productoId")
    nombre_producto = str(body.get("producto") or "").strip()
    producto = None
    if producto_id not in (None, ""):
        try:
            producto = Product.objects.get(pk=producto_id)
        except (Product.DoesNotExist, TypeError, ValueError):
            raise ValueError("Debe seleccionar un producto válido del catálogo o escribir uno manualmente.")
        nombre_producto = producto.nombre_equipo
    elif not nombre_producto and order is not None:
        producto = order.producto
        nombre_producto = order.nombre_producto
    if not nombre_producto:
        raise ValueError("El producto es obligatorio.")
    if len(nombre_producto) > 150:
        raise ValueError("El nombre del producto no puede superar 150 caracteres.")
    empresa_id = body.get("empresaId")
    if producto and empresa_id not in (None, ""):
        try:
            selected_company_id = int(empresa_id)
        except (TypeError, ValueError):
            raise ValueError("Debe seleccionar una empresa válida.")
        if producto.empresa_id != selected_company_id:
            raise ValueError("El producto seleccionado no pertenece a la empresa de la orden.")
    return producto, nombre_producto


@require_http_methods(["GET", "POST"])
def api_ordenes(request):
    if request.method == "GET":
        error = _requiere_roles(request, {"superadmin", "admin", "tecnico", "visitante", "admin_empresa_x", "admin_empresa_x"})
    else:
        error = _requiere_roles(request, {"superadmin", "admin", "tecnico", "admin_empresa_x"})
    if error:
        return error

    if request.method == "GET":
        queryset = Order.objects.filter(eliminada=False).select_related("producto", "empresa").only(
            "id", "nro_otv", "nro_empresa", "fecha_carga", "fecha_finalizacion",
            "cliente", "empresa_id", "empresa__nombre", "cliente_particular",
            "producto_id", "producto__nombre_equipo", "nombre_producto", "defecto",
            "tipo", "estado", "serie", "condicion", "accesorios",
            "costo_verificacion", "costo_reparacion", "costo_limpieza", "informe", "telefono",
        )
        perfil = _perfil(request)
        if perfil and perfil.rol == "visitante":
            queryset = queryset.filter(empresa__in=perfil.empresas.filter(activa=True))
        empresa_id = request.GET.get("empresaId")
        if empresa_id:
            queryset = queryset.filter(empresa_id=empresa_id)
        return JsonResponse([_order_json(order) for order in queryset], safe=False)

    try:
        body = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST

    try:
        producto, nombre_producto = _producto_de_orden(body)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    payload = {
        "cliente": body.get("cliente", ""),
        "nro_empresa": body.get("nroEmpresa", ""),
        "cliente_particular": body.get("clienteParticular", ""),
        "telefono": body.get("telefono", ""),
        "producto": producto.pk if producto else "",
        "serie": body.get("serie", "no tiene") or "no tiene",
        "condicion": body.get("condicion", "con uso") or "con uso",
        "accesorios": body.get("accesorios", "Sin accesorios") or "Sin accesorios",
        "defecto": body.get("defecto", ""),
        "tipo": body.get("tipo", ""),
    }
    form = OrderForm(payload)
    if not form.is_valid():
        return JsonResponse({"errors": form.errors}, status=400)
    empresa = None
    if body.get("empresaId"):
        empresa = get_object_or_404(Empresa, pk=body["empresaId"], activa=True)
        if not (body.get("nroEmpresa") or "").strip():
            return JsonResponse({"errors": {"nroEmpresa": ["El número de OT de empresa es obligatorio."]}}, status=400)

    order = form.save(commit=False)
    if empresa:
        order.empresa = empresa
        order.cliente = empresa.nombre
    order.producto = producto
    order.nombre_producto = nombre_producto
    if producto:
        order.costo_verificacion = producto.costo_verificacion
        if order.tipo == "garantia":
            order.costo_reparacion = producto.costo_reparacion
        elif order.tipo == "presupuesto":
            order.costo_reparacion = producto.costo_reparacion_presupuesto
        else:
            order.costo_reparacion = 0
        order.costo_limpieza = 0
    order.save()
    _invalidate_order_cache()
    _registrar_auditoria(request, "crear", "orden", order.id, order.nro_otv)
    return JsonResponse(_order_json(order), status=201)


@require_http_methods(["PUT", "POST", "DELETE"])
def api_detalle_orden(request, pk):
    allowed_roles = {"superadmin", "admin", "admin_empresa_x"} if request.method == "DELETE" else {"superadmin", "admin", "tecnico", "admin_empresa_x"}
    error = _requiere_roles(request, allowed_roles)
    if error:
        return error
    order = get_object_or_404(Order, pk=pk, eliminada=False)
    if request.method == "DELETE":
        from django.utils import timezone
        order.eliminada = True
        order.fecha_eliminacion = timezone.now()
        order.save(update_fields=["eliminada", "fecha_eliminacion"])
        FinalizadoOrden.objects.filter(orden=order).delete()
        _invalidate_order_cache()
        _registrar_auditoria(request, "eliminar", "orden", order.id, f"{order.nro_otv} (número reservado)")
        return JsonResponse({"success": True, "nroOTV": order.nro_otv})
    try:
        body = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = request.POST

    if "cliente" in body:
        try:
            producto, nombre_producto = _producto_de_orden(body, order)
        except ValueError as error:
            return JsonResponse({"error": str(error)}, status=400)
        payload = {
            "cliente": body.get("cliente", order.cliente),
            "nro_empresa": body.get("nroEmpresa", ""),
            "cliente_particular": body.get("clienteParticular", ""),
            "telefono": body.get("telefono", ""),
            "producto": producto.pk if producto else "",
            "serie": body.get("serie", order.serie) or "no tiene",
            "condicion": body.get("condicion", order.condicion) or "con uso",
            "accesorios": body.get("accesorios", order.accesorios) or "Sin accesorios",
            "defecto": body.get("defecto") or order.defecto or "No Funciona",
            "tipo": body.get("tipo", order.tipo),
        }
        form = OrderForm(payload, instance=order)
        if not form.is_valid():
            return JsonResponse({"errors": form.errors}, status=400)
        empresa = None
        if body.get("empresaId"):
            empresa = get_object_or_404(Empresa, pk=body["empresaId"], activa=True)
            if not (body.get("nroEmpresa") or "").strip():
                return JsonResponse({"errors": {"nroEmpresa": ["El número de OT de empresa es obligatorio."]}}, status=400)

        order = form.save(commit=False)
        if empresa:
            order.empresa = empresa
            order.cliente = empresa.nombre
        order.producto = producto
        order.nombre_producto = nombre_producto
        if producto:
            order.costo_verificacion = producto.costo_verificacion
            if order.tipo == "garantia":
                order.costo_reparacion = producto.costo_reparacion
            elif order.tipo == "presupuesto":
                order.costo_reparacion = producto.costo_reparacion_presupuesto
            else:
                order.costo_reparacion = 0
            order.costo_limpieza = 0
    if "estado" in body:
        if body["estado"] not in dict(Order.ESTADOS):
            return JsonResponse({"error": "El estado debe ser Finalizado o En proceso."}, status=400)
        if body["estado"] == "finalizado" and order.estado != "finalizado":
            from django.utils import timezone
            order.fecha_finalizacion = timezone.now()
        elif body["estado"] == "en_proceso":
            order.fecha_finalizacion = None
        order.estado = body["estado"]
    if "informe" in body:
        informe = str(body["informe"] or "").strip()
        if len(informe) > 10000:
            return JsonResponse({"error": "El informe no puede superar 10.000 caracteres."}, status=400)
        order.informe = informe
    for key, field in {
        "costoVerif": "costo_verificacion",
        "costoRep": "costo_reparacion",
        "costoLimp": "costo_limpieza",
    }.items():
        if key in body:
            try:
                setattr(order, field, _entero_no_negativo(body[key] or 0, "El costo"))
            except ValueError as error:
                return JsonResponse({"error": str(error)}, status=400)
    if order.estado == "finalizado":
        selected_costs = (
            order.costo_verificacion > 0,
            order.costo_reparacion > 0,
            order.costo_limpieza > 0,
        )
        if selected_costs not in {
            (True, False, False),
            (False, True, True),
            (False, True, False),
        }:
            return JsonResponse(
                {"error": "Al finalizar, debe seleccionar solo verificación o el costo de mano de obra."},
                status=400,
            )
    order.save()
    _crear_finalizado_orden(order)
    _invalidate_order_cache()
    _registrar_auditoria(request, "editar", "orden", order.id, order.nro_otv)
    return JsonResponse(_order_json(order))


@require_http_methods(["GET"])
def api_finalizados(request):
    error = _requiere_roles(request, {"superadmin", "admin", "tecnico", "admin_empresa_x", "visitante"})
    if error:
        return error
    queryset = FinalizadoOrden.objects.filter(orden__eliminada=False).only(
        "orden_id", "nro_otv", "nro_empresa", "fecha_finalizacion", "cliente",
        "telefono", "nombre_producto", "serie", "condicion", "accesorios",
        "defecto", "tipo", "estado", "informe", "costo_verificacion",
        "costo_reparacion", "costo_limpieza",
    )
    perfil = _perfil(request)
    if perfil and perfil.rol == "visitante":
        queryset = queryset.filter(orden__empresa__in=perfil.empresas.filter(activa=True))
    empresa_id = request.GET.get("empresaId")
    if empresa_id:
        queryset = queryset.filter(orden__empresa_id=empresa_id)
    return JsonResponse(
        [_finalizado_json(item) for item in queryset],
        safe=False,
    )


@require_http_methods(["GET"])
def api_dashboard(request):
    from django.utils import timezone

    orders = Order.objects.filter(eliminada=False)
    perfil = _perfil(request)
    if perfil and perfil.rol == "visitante":
        orders = orders.filter(empresa__in=perfil.empresas.filter(activa=True))
        cached = None
    else:
        cached = cache.get(DASHBOARD_CACHE_KEY)
        if cached is not None:
            return JsonResponse(cached)
    today = timezone.localdate()
    summary = orders.aggregate(
        total=Count("id"),
        hoy=Count("id", filter=Q(fecha=today)),
        enProceso=Count("id", filter=Q(estado="en_proceso")),
        finalizadas=Count("id", filter=Q(estado="finalizado")),
        presupuestos=Count("id", filter=Q(tipo="presupuesto")),
        garantias=Count("id", filter=Q(tipo="garantia")),
        reingresos=Count("id", filter=Q(tipo="reingreso")),
    )
    data = {
        **summary,
        "notificaciones": [
            {"tipo": "pendientes", "mensaje": f"{summary['enProceso']} órdenes en proceso."}
        ] if summary["enProceso"] else [],
    }
    if not (perfil and perfil.rol == "visitante"):
        cache.set(DASHBOARD_CACHE_KEY, data, timeout=30)
    return JsonResponse(data)


@require_http_methods(["GET"])
def api_auditoria(request):
    error = _requiere_roles(request, {"superadmin", "admin", "admin_empresa_x"})
    if error:
        return error
    try:
        page_size = min(max(int(request.GET.get("page_size", "10")), 1), 50)
    except ValueError:
        page_size = 10
    paginator = Paginator(AuditLog.objects.select_related("actor").only(
        "id", "created_at", "actor__username", "action", "entity", "description",
    ), page_size)
    page_obj = paginator.get_page(request.GET.get("page", "1"))
    results = [
        {
            "id": item.id,
            "fecha": item.created_at.isoformat(),
            "usuario": item.actor.username if item.actor else "Sistema",
            "evento": item.action,
            "entidad": item.entity,
            "detalle": item.description,
        }
        for item in page_obj.object_list
    ]
    return JsonResponse({
        "results": results,
        "total": paginator.count,
        "page": page_obj.number,
        "pages": paginator.num_pages,
    })


def _exportar_empresa_dia(
    request,
    *,
    cliente,
    titulo,
    archivo,
    entidad_auditoria,
    roles,
    incluir_defecto=False,
):
    error = _requiere_roles(request, roles)
    if error:
        return error
    fecha = request.GET.get("fecha", "").strip()
    try:
        fecha_seleccionada = datetime.strptime(fecha, "%Y-%m-%d").date()
    except ValueError:
        return JsonResponse({"error": "La fecha debe tener formato YYYY-MM-DD."}, status=400)

    from django.utils import timezone
    if fecha_seleccionada > timezone.localdate():
        return JsonResponse({"error": "La fecha no puede superar el día actual."}, status=400)

    orders = Order.objects.filter(
        eliminada=False,
        cliente=cliente,
        fecha=fecha_seleccionada,
    ).only("nro_otv", "nro_empresa", "nombre_producto", "defecto").order_by("id")

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = titulo
    headers = ["NRO. OT", "NRO. EMPRESA", "PRODUCTO"]
    if incluir_defecto:
        headers.append("DEFECTO REPORTADO")
    headers.append("")
    sheet.append(headers)
    for order in orders:
        values = [order.nro_otv, order.nro_empresa, order.nombre_producto]
        if incluir_defecto:
            values.append(order.defecto)
        values.append("")
        sheet.append(values)

    header_fill = PatternFill("solid", fgColor="D9D9D9")
    thin = Side(style="thin", color="595959")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    for cell in sheet[1]:
        cell.fill = header_fill
        cell.font = Font(name="Arial", size=14, bold=True)
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = border
    sheet.row_dimensions[1].height = 30
    column_count = len(headers)
    for row in sheet.iter_rows(min_row=2, max_row=sheet.max_row, min_col=1, max_col=column_count):
        for cell in row:
            cell.font = Font(name="Arial", size=13)
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            cell.border = border
        sheet.row_dimensions[row[0].row].height = 26
    widths = (14, 17, 25, 32, 16) if incluir_defecto else (16, 19, 34, 23)
    for index, width in enumerate(widths, 1):
        sheet.column_dimensions[get_column_letter(index)].width = width
    sheet.freeze_panes = "A2"
    last_column = get_column_letter(column_count)
    sheet.auto_filter.ref = f"A1:{last_column}{max(sheet.max_row, 1)}"
    sheet.sheet_view.showGridLines = False
    sheet.print_title_rows = "1:1"
    sheet.page_setup.paperSize = sheet.PAPERSIZE_LEGAL
    sheet.page_setup.orientation = "landscape"
    sheet.page_setup.fitToWidth = 1
    sheet.page_setup.fitToHeight = 0
    sheet.page_margins.left = 0.35
    sheet.page_margins.right = 0.35
    sheet.page_margins.top = 0.5
    sheet.page_margins.bottom = 0.5
    sheet.sheet_properties.pageSetUpPr.fitToPage = True

    output = BytesIO()
    workbook.save(output)
    response = HttpResponse(output.getvalue(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    response["Content-Disposition"] = f'attachment; filename="{archivo}-{fecha}.xlsx"'
    _registrar_auditoria(request, "exportar", entidad_auditoria, "", fecha)
    return response


@require_http_methods(["GET"])
def api_exportar_ordenes(request):
    error = _requiere_roles(request, {"superadmin", "admin", "admin_empresa_x"})
    if error:
        return error
    desde = request.GET.get("desde")
    hasta = request.GET.get("hasta")
    if not desde or not hasta:
        return JsonResponse({"error": "Debe indicar fecha desde y hasta."}, status=400)
    try:
        fecha_desde = datetime.strptime(desde, "%Y-%m-%d").date()
        fecha_hasta = datetime.strptime(hasta, "%Y-%m-%d").date()
    except ValueError:
        return JsonResponse({"error": "Las fechas deben tener formato YYYY-MM-DD."}, status=400)
    if fecha_desde > fecha_hasta:
        return JsonResponse({"error": "La fecha desde no puede ser posterior a la fecha hasta."}, status=400)
    from django.utils import timezone
    fecha_actual = timezone.localdate()
    if fecha_desde > fecha_actual or fecha_hasta > fecha_actual:
        return JsonResponse({"error": "El rango no puede superar el día actual."}, status=400)

    orders = FinalizadoOrden.objects.filter(
        orden__fecha__range=(fecha_desde, fecha_hasta),
        orden__eliminada=False,
    ).order_by("fecha_finalizacion")
    empresa = request.GET.get("empresa")
    empresa_id = request.GET.get("empresaId")
    tipo = request.GET.get("tipo")
    if empresa_id:
        orders = orders.filter(orden__empresa_id=empresa_id)
    elif empresa:
        orders = orders.filter(orden__cliente=empresa)
    if tipo in dict(Order.TIPOS):
        orders = orders.filter(tipo=tipo)
    headers = [
        "No.",
        "Nro. OT",
        "FECHA DEL SERVICIO\n(FECHA DE INGRESO AL TALLER)",
        "OBSERVACIÓN",
        "Nro. empresa",
        "",
        "GARANTÍA",
        "PRESUPUESTO",
        "PRODUCTO",
        "DESCRIPCIÓN DEL TRABAJO",
        "MONTO TRABAJO\n(MANO DE OBRA)",
        "MONTO REPUESTOS",
        "MONTO FLETE",
        "MONTO FACTURADO",
    ]

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Órdenes"
    sheet.append(headers)

    for number, item in enumerate(orders, 1):
        row_number = number + 1
        sheet.append([
            number,
            item.nro_empresa,
            item.orden.fecha,
            "",
            item.nro_otv,
            "",
            "*" if item.tipo == "garantia" else "",
            "*" if item.tipo == "presupuesto" else "",
            item.nombre_producto,
            item.informe,
            item.costo_total,
            None,
            None,
            f"=SUM(K{row_number}:M{row_number})",
        ])

    dark_fill = PatternFill("solid", fgColor="D9D9D9")
    company_fill = PatternFill("solid", fgColor="F4B183")
    thin = Side(style="thin", color="595959")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    header_font = Font(name="Arial", size=9, bold=True, color="000000")
    body_font = Font(name="Arial", size=9, color="000000")

    for cell in sheet[1]:
        cell.fill = dark_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
    sheet.row_dimensions[1].height = 45

    for row in sheet.iter_rows(min_row=2, max_row=sheet.max_row, min_col=1, max_col=14):
        for cell in row:
            cell.font = body_font
            cell.border = border
            cell.alignment = Alignment(vertical="center", wrap_text=cell.column in {9, 10})
        row[0].alignment = Alignment(horizontal="center", vertical="center")
        row[1].alignment = Alignment(horizontal="center", vertical="center")
        row[1].fill = company_fill
        row[2].alignment = Alignment(horizontal="center", vertical="center")
        row[2].number_format = "dd/mm/yyyy"
        row[4].alignment = Alignment(horizontal="center", vertical="center")
        row[6].alignment = Alignment(horizontal="center", vertical="center")
        row[7].alignment = Alignment(horizontal="center", vertical="center")
        for amount_cell in row[10:14]:
            amount_cell.alignment = Alignment(horizontal="right", vertical="center")
            amount_cell.number_format = '#,##0'

    widths = [6, 14, 18, 18, 15, 3, 12, 13, 24, 42, 18, 16, 14, 18]
    for index, width in enumerate(widths, 1):
        sheet.column_dimensions[get_column_letter(index)].width = width
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = f"A1:N{max(sheet.max_row, 1)}"
    sheet.sheet_view.showGridLines = False
    sheet.print_title_rows = "1:1"
    sheet.page_setup.orientation = "landscape"
    sheet.page_setup.fitToWidth = 1
    sheet.sheet_properties.pageSetUpPr.fitToPage = True
    workbook.calculation.fullCalcOnLoad = True
    workbook.calculation.forceFullCalc = True

    output = BytesIO()
    workbook.save(output)
    response = HttpResponse(output.getvalue(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    response["Content-Disposition"] = f'attachment; filename="ordenes-empresa-{desde}-{hasta}.xlsx"'
    _registrar_auditoria(request, "exportar", "ordenes", "", f"{desde} a {hasta}")
    return response
