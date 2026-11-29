# Control de Órdenes de Servicio · Empresa X

Aplicación de ejemplo para registrar ingresos de productos, crear órdenes de servicio, actualizar su estado, consultar finalizaciones y exportar listados por empresa.

## Uso previsto

La interfaz está pensada para usarse desde el celular del técnico cuando realiza el retiro de un equipo: permite registrar la orden en el lugar y entregar un comprobante al cliente. El flujo de alta se organiza en pasos breves y se adapta a pantallas pequeñas.

El comprobante está pensado para imprimirse con una impresora térmica portátil de **55, 75 u 80 mm**. El superadmin puede elegir el ancho desde **Configuración → Impresión**; esa preferencia se guarda en el navegador del dispositivo donde se ajusta. La impresión se abre mediante el diálogo de impresión del navegador, por lo que el teléfono y la impresora deben ser compatibles con ese flujo.

## Alcance

Esta es una **demo local**. Incluye empresas, productos, órdenes y tres cuentas ficticias (superadmin, admin y técnico) para probar permisos distintos. `levantar_todo.py` guarda los datos en SQLite (`backend/db.sqlite3`) y no requiere servicios en la nube; `publicar.py` es la excepción para una vista previa temporal con Cloudflare Quick Tunnel.

El modo local está limitado a la computadora que ejecuta los servidores. Para que un técnico use la aplicación desde su celular fuera de esa computadora, se necesita una URL accesible desde el teléfono, por ejemplo un despliegue o la vista previa temporal descrita abajo.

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

## Preproducción temporal

`python publicar.py` aplica migraciones y seed, compila el frontend, levanta Django y Vite Preview solo en `127.0.0.1` y abre un Cloudflare Quick Tunnel para generar una URL temporal HTTPS. La URL aparece en la terminal y funciona mientras `publicar.py` siga activo; `Ctrl+C` detiene el túnel y los servidores; si se inició en segundo plano, ejecuta `python publicar.py --apagar`. No es un despliegue persistente ni apto para producción. Cualquier persona con la URL puede abrir la demo y probar las tres cuentas ficticias.

## Advertencia sobre publicar o exponer

El modo de preproducción crea una URL pública temporal: cualquier persona que la conozca puede acceder a la demo mientras el túnel esté activo. Comparte el enlace solo con quienes deban verla y detenlo con `Ctrl+C` al terminar. El túnel está pensado para demostraciones, no para producción. Los datos y credenciales de ejemplo son públicos por diseño y **no deben usarse tal cual en producción**. Antes de cualquier uso real se requiere una revisión de seguridad, credenciales únicas y configuración segura del entorno.
