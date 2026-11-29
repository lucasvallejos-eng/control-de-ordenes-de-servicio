from django.urls import path
from . import views

app_name = 'database'

urlpatterns = [
    path('', views.lista_productos, name='lista_productos'),
    path('<int:pk>/editar/', views.editar_producto, name='editar_producto'),
    path('<int:pk>/eliminar/', views.eliminar_producto, name='eliminar_producto'),
    path('api/productos/', views.api_productos, name='api_productos'),
    path('api/productos/<int:pk>/', views.api_detalle_producto, name='api_detalle_producto'),
    path('api/productos/<int:pk>/eliminar/', views.eliminar_producto, name='api_eliminar_producto'),
    path('api/ordenes/', views.api_ordenes, name='api_ordenes'),
    path('api/finalizados/', views.api_finalizados, name='api_finalizados'),
    path('api/ordenes/exportar/', views.api_exportar_ordenes, name='api_exportar_ordenes'),
    path('api/ordenes/<int:pk>/', views.api_detalle_orden, name='api_detalle_orden'),
    path('api/dashboard/', views.api_dashboard, name='api_dashboard'),
    path('api/auditoria/', views.api_auditoria, name='api_auditoria'),
    path('api/auth/login/', views.api_login, name='api_login'),
    path('api/health/', views.api_health, name='api_health'),
    path('api/auth/logout/', views.api_logout, name='api_logout'),
    path('api/auth/sesion/', views.api_sesion, name='api_sesion'),
    path('api/empresas/', views.api_empresas, name='api_empresas'),
    path('api/empresas/crear/', views.api_crear_empresa, name='api_crear_empresa'),
    path('api/empresas/<int:pk>/', views.api_detalle_empresa, name='api_detalle_empresa'),
    path('api/usuarios/', views.api_usuarios, name='api_usuarios'),
    path('api/usuarios/crear/', views.api_crear_usuario, name='api_crear_usuario'),
    path('api/usuarios/<int:pk>/', views.api_detalle_usuario, name='api_detalle_usuario'),
]
