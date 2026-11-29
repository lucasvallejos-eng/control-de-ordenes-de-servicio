import type { Order } from '../data/mock'

export const RECEIPT_PAPER_WIDTH_KEY = 'empresa_x_receipt_width_mm'

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function formatTicketDate(value: string): string {
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (isoDate) return `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}`

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-PY')
}

export function imprimirComprobante(o: Omit<Order, 'id'> | Order, existingWindow?: Window | null) {
  const printWindow = existingWindow ?? window.open('', '_blank', 'width=240,height=850')
  if (!printWindow) return

  const clienteNombre = escapeHtml(o.cliente === 'Particular' ? (o.clienteParticular || 'Particular') : o.cliente)
  const tipoLabel = o.tipo === 'garantia' ? 'Garantía' : o.tipo === 'reingreso' ? 'Reingreso' : 'Presupuesto'
  const fecha = escapeHtml(formatTicketDate(o.fecha))
  const numeroOT = escapeHtml(o.nroOTV.replace(/^OTV?-?/i, ''))
  const esParticular = o.cliente === 'Particular'
  const empresaNombre = escapeHtml((o.empresaNombre || o.cliente).trim().toUpperCase())
  const nroEmpresa = escapeHtml(o.nroEmpresa)
  const telefono = escapeHtml(o.telefono)
  const producto = escapeHtml(o.producto)
  const serie = escapeHtml(o.serie)
  const condicion = escapeHtml(o.condicion)
  const accesorios = escapeHtml(o.accesorios)
  const defecto = escapeHtml(o.defecto || 'Sin defecto especificado')
  const informe = escapeHtml(o.informe || 'Sin informe registrado')
  const configuredWidth = Number(localStorage.getItem(RECEIPT_PAPER_WIDTH_KEY) || 55)
  const paperWidth = [55, 75, 80].includes(configuredWidth) ? configuredWidth : 55
  const contentWidth = paperWidth - 8

  printWindow.document.write(`
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Comprobante de Orden ${escapeHtml(o.nroOTV)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @page { size: ${paperWidth}mm auto; margin: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      width: ${paperWidth}mm;
      padding: 4mm;
      color: #1A1410;
      background: #FFFFFF;
      font-size: 14px;
      text-align: right;
    }

    .ticket {
      width: ${contentWidth}mm;
      margin: 0;
    }

    .header {
      border-bottom: 1px solid #1E3A5F;
      padding-bottom: 3mm;
      margin-bottom: 4mm;
    }
    .brand { font-size: 20px; font-weight: 800; color: #1E3A5F; }
    .subtitle { font-size: 11px; color: #6B6057; font-weight: 600; text-transform: uppercase; margin-top: 1mm; }
    .otv-box {
      margin-top: 3mm;
      background: #F0EDE8;
      padding: 2mm;
    }
    .otv-number { font-size: 18px; font-weight: 800; font-family: monospace; color: #1E3A5F; }
    .otv-date { font-size: 12px; color: #5A5248; margin-top: 1mm; }
    .section-title {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #7A7268;
      margin-top: 4mm;
      margin-bottom: 2mm;
      border-bottom: 1px solid #E8E4DC;
      padding-bottom: 1mm;
    }
    .row {
      display: block;
      padding: 1.5mm 0;
      font-size: 13px;
      border-bottom: 1px dashed #EFECE6;
    }
    .label { color: #5A5248; font-weight: 600; display: block; }
    .val { font-weight: 700; color: #1A1410; display: block; overflow-wrap: anywhere; }
    .box-field {
      background: #FAFAF8;
      border: 1px solid #E8E4DC;
      padding: 2mm;
      margin-top: 1mm;
      font-size: 13px;
      line-height: 1.5;
      color: #2E2822;
    }
    .final-space {
      height: 50mm;
      border-bottom: 2px solid #1A1410;
    }
    .signature-space {
      height: 30mm;
      border-bottom: 1px solid #1A1410;
    }
    .signature-label {
      margin-top: 1.5mm;
      text-align: center;
      font-size: 12px;
      font-weight: 600;
      color: #5A5248;
    }
    .footer {
      margin-top: 6mm;
      text-align: right;
      font-size: 11px;
      color: #8C847A;
      border-top: 1px solid #E8E4DC;
      padding-top: 3mm;
    }
    @media print {
      body { padding: 4mm; }
    }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="header">
      <div>
        <div class="brand">EMPRESA X</div>
        <div class="subtitle">Gestión Integral de Servicio Técnico</div>
      </div>
      <div class="otv-box">
        <div class="otv-number">OT ${numeroOT}</div>
        ${!esParticular && o.nroEmpresa ? `<div class="otv-number">OT ${empresaNombre} ${nroEmpresa}</div>` : ''}
        <div class="otv-date">Fecha: ${fecha}</div>
      </div>
    </div>

    <div class="section-title">Datos del Cliente</div>
    <div class="row">
      <span class="label">Empresa / Cliente:</span>
      <span class="val">${clienteNombre}</span>
    </div>
    ${o.telefono ? `<div class="row"><span class="label">Teléfono:</span><span class="val">${telefono}</span></div>` : ''}

    <div class="section-title">Datos del Equipo y Servicio</div>
    <div class="row">
      <span class="label">Tipo de Ingreso:</span>
      <span class="val">${tipoLabel}</span>
    </div>
    <div class="row">
      <span class="label">Producto / Modelo:</span>
      <span class="val">${producto}</span>
    </div>
    ${o.serie ? `<div class="row"><span class="label">Número de Serie:</span><span class="val">${serie}</span></div>` : ''}
    ${o.condicion ? `<div class="row"><span class="label">Condición Física:</span><span class="val">${condicion}</span></div>` : ''}
    ${o.accesorios ? `<div class="row"><span class="label">Accesorios Incluidos:</span><span class="val">${accesorios}</span></div>` : ''}

    <div class="section-title">Defecto Reportado</div>
    <div class="box-field">${defecto}</div>
    ${o.estado === 'finalizado' ? `
      <div class="section-title">Informe Técnico</div>
      <div class="box-field">${informe}</div>
      <div class="final-space"></div>
    ` : `
      <div class="signature-space"></div>
      <div class="signature-label">Firma</div>
    `}

    <div class="footer">
      <p>Comprobante de ingreso de equipo a laboratorio técnico.</p>
    </div>
  </div>
  <script>
    window.onafterprint = function() {
      window.close();
    };
    window.onload = function() {
      window.focus();
      window.print();
      window.close();
    };
  </script>
</body>
</html>
  `)
  printWindow.document.close()
}

export function imprimirReporteDiario(orders: Order[], companyLabel = 'Empresa X') {
  const printWindow = window.open('', '_blank', 'width=1100,height=800')
  if (!printWindow) return
  const includeBlankColumn = companyLabel === 'Empresa X Norte'
  const rows = orders.map(order => `
    <tr>
      <td>${escapeHtml(order.nroEmpresa)}</td><td>${escapeHtml(order.producto)}</td><td>${escapeHtml(order.informe || '')}</td>${includeBlankColumn ? '<td></td>' : ''}
    </tr>`).join('')
  printWindow.document.write(`
    <!doctype html><html lang="es"><head><meta charset="utf-8"><title>Finalizado ${escapeHtml(companyLabel)}</title>
    <style>
    body{font-family:Arial,sans-serif;padding:24px;color:#1A1410;font-size:17px}h1{color:#1E3A5F;font-size:30px;margin-bottom:10px}p{font-size:18px}
    table{width:100%;border-collapse:collapse;font-size:17px;table-layout:fixed}th,td{border:1.5px solid #8E877D;padding:11px 10px;text-align:left;overflow-wrap:anywhere}th{background:#F0EDE8;font-size:17px}
    ${includeBlankColumn ? 'th:nth-child(1),td:nth-child(1){width:18%}th:nth-child(2),td:nth-child(2){width:25%}th:nth-child(3),td:nth-child(3){width:39%}th:nth-child(4),td:nth-child(4){width:18%}' : ''}
    </style>
    </head><body><h1>Finalizado ${escapeHtml(companyLabel)} - Cierre diario</h1>
    <p>Órdenes finalizadas: ${orders.length}</p>
    <table><thead><tr><th>OT ${escapeHtml(companyLabel.toUpperCase())}</th><th>PRODUCTO</th><th>INFORME</th>${includeBlankColumn ? '<th></th>' : ''}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${includeBlankColumn ? 4 : 3}">No hay órdenes finalizadas hoy.</td></tr>`}</tbody></table>
    <script>
      window.onafterprint=()=>window.close();
      window.onload=()=>{window.focus();window.print();window.close()};
    </script></body></html>`)
  printWindow.document.close()
}

function imprimirOrdenesEmpresaDia(orders: Order[], dateKey: string, companyLabel: string, includeDefect = false) {
  const printWindow = window.open('', '_blank', 'width=1200,height=800')
  if (!printWindow) return
  const date = escapeHtml(formatTicketDate(dateKey))
  const rows = orders.map(order => `
    <tr>
      <td>${escapeHtml(order.nroOTV)}</td>
      <td>${escapeHtml(order.nroEmpresa || '')}</td>
      <td>${escapeHtml(order.producto)}</td>
      ${includeDefect ? `<td>${escapeHtml(order.defecto || '')}</td>` : ''}
      <td></td>
    </tr>`).join('')
  printWindow.document.write(`
    <!doctype html><html lang="es"><head><meta charset="utf-8"><title>Ingresos ${escapeHtml(companyLabel)} ${date}</title>
    <style>
      @page{size:14in 8.5in landscape;margin:12mm}
      body{font-family:Arial,sans-serif;padding:0;color:#1A1410;font-size:17px}
      h1{margin:0;color:#1E3A5F;font-size:30px}p{margin:10px 0 22px;font-size:18px}
      table{width:100%;border-collapse:collapse;font-size:17px;table-layout:fixed}
      th,td{border:1.5px solid #8E877D;padding:12px 10px;text-align:left;overflow-wrap:anywhere}
      th{background:#F0EDE8;text-transform:uppercase}
      ${includeDefect ? `
      th:nth-child(1),td:nth-child(1){width:14%}
      th:nth-child(2),td:nth-child(2){width:17%}
      th:nth-child(3),td:nth-child(3){width:23%}
      th:nth-child(4),td:nth-child(4){width:30%}
      th:nth-child(5),td:nth-child(5){width:16%}` : `
      th:nth-child(1),td:nth-child(1){width:18%}
      th:nth-child(2),td:nth-child(2){width:22%}
      th:nth-child(3),td:nth-child(3){width:35%}
      th:nth-child(4),td:nth-child(4){width:25%}`}
    </style>
    </head><body>
    <h1>${escapeHtml(companyLabel)} - Productos cargados</h1>
    <p><strong>Fecha:</strong> ${date} &nbsp; <strong>Total:</strong> ${orders.length}</p>
    <table><thead><tr><th>Nro. OT</th><th>Nro. empresa</th><th>Producto</th>${includeDefect ? '<th>Defecto reportado</th>' : ''}<th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="${includeDefect ? 5 : 4}">No hay productos cargados en este día.</td></tr>`}</tbody></table>
    <script>
      window.onafterprint=()=>window.close();
      window.onload=()=>{window.focus();window.print();window.close()};
    </script></body></html>`)
  printWindow.document.close()
}
