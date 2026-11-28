# Control de Órdenes de Servicio · Empresa X

Aplicación de ejemplo para registrar ingresos de productos, crear órdenes de servicio, actualizar su estado, consultar finalizaciones y exportar listados por empresa.

## Alcance

Esta es una **demo local**. Incluye empresas, productos, órdenes y tres cuentas ficticias (superadmin, admin y técnico) para probar permisos distintos. Guarda los datos en SQLite (`backend/db.sqlite3`) y no requiere servicios en la nube. No contiene integración con proveedores externos.

## Requisitos

- Python 3.10 o posterior
- Node.js 20.19+ (incluye npm)

## Ejecutar desde cero

1. Abre una terminal en la carpeta del proyecto.
2. Ejecuta `python levantar_todo.py` (en Windows también puedes usar `py levantar_todo.py`).
3. El lanzador instala dependencias faltantes, aplica migraciones, carga el seed idempotente y arranca backend e interfaz solo en `127.0.0.1`. Abre `http://localhost:8443` si el navegador no se abre automáticamente.
4. En el aviso de acceso elige uno de estos usuarios:
   - Superadmin: `superadmin` / `SuperDemo2026!`
   - Admin: `admin` / `AdminDemo2026!`
   - Técnico: `tecnico` / `TecnicoDemo2026!`
5. En **Control**, selecciona `Empresa X Norte` o `Empresa X Sur`. Verás las entradas del día, las finalizadas y la lista de órdenes con descarga Excel.
6. Detén los servidores con `Ctrl+C` en la terminal.

La primera ejecución crea `backend/db.sqlite3` y `node_modules/`. Repetir el arranque no duplica empresas, productos, usuarios ni órdenes seed.

## Compilación local

`python publicar.py` instala las dependencias del frontend y ejecuta `npm run build`. El script solo crea una compilación local en `dist/`; no publica ni despliega a un servicio remoto.

## Advertencia sobre publicar o exponer

El sistema está diseñado para uso local y demostrativo. Publicarlo, abrir sus direcciones o puertos a una red, o desplegarlo sin endurecer autenticación, autorización, cookies, secretos, validación y almacenamiento supone riesgos de acceso y exposición de datos. Los datos de ejemplo y credenciales visibles son públicos por diseño y **no deben usarse tal cual en producción**. Antes de cualquier uso real se requiere una revisión de seguridad, datos ficticios sustituidos por datos autorizados, credenciales únicas y configuración segura del entorno.
