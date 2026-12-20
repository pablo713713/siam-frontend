import api from '../api/axios';
import { anchoGuardado, bs, esc, estilosTicket, fecha, imprimirHtml, type AnchoTicket } from './boletaCredito';

/**
 * Boleta de una venta al contado en ticket térmico (SAT Q23T de 80 mm, o 58 mm).
 * Lleva la misma información que el detalle de la venta en Confirmar venta.
 * Se imprime con el precio de la preventa: si el cajero lo cambia al
 * confirmar, se corrige a mano sobre la boleta.
 */
export interface VentaBoleta {
  codVenta: string;
  fecha: string;
  total: number;
  descuento: number | null;
  obs: string | null;
  codUsu: string;
  nomVendedor?: string | null;
  codCli: number | null;
  nomCliente: string | null;
  apeCliente: string | null;
  razonSocial: string | null;
  numCiNit: string | null;
  pagoQr?: string | null;
  revisadoPor?: string | null;
  estado: string;
  items: { idFab: number; codFab: string; descPro: string; cantidad: number; precioVenta: number }[];
}

export function htmlBoletaVenta(v: VentaBoleta, ancho: AnchoTicket): string {
  const razon = v.razonSocial && v.razonSocial.trim().toUpperCase() !== 'NINGUNO' ? v.razonSocial : '';
  const cliente = razon || `${v.nomCliente ?? ''} ${v.apeCliente ?? ''}`.trim() || 'Cliente';
  const bruto = v.items.reduce((s, it) => s + Number(it.cantidad) * Number(it.precioVenta), 0);
  const desc = Number(v.descuento ?? 0);

  const filas = v.items.map((it) => `
    <div class="item">
      <div class="desc">${esc(it.descPro)}</div>
      <div class="cod">${esc(it.codFab)}</div>
      <div class="fila"><span>${esc(it.cantidad)} x ${bs(it.precioVenta)}</span><span>${bs(Number(it.cantidad) * Number(it.precioVenta))}</span></div>
    </div>`).join('');

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Venta ${esc(v.codVenta)}</title>
${estilosTicket(ancho)}</head>
<body>
  <div class="c t">MAXIMPORT</div>
  <div class="c">SIAM · Ventas</div>
  <div class="sep"></div>
  <div class="c b">BOLETA DE VENTA</div>
  <div class="c">N° ${esc(v.codVenta)}</div>
  <div class="sep"></div>
  <div class="fila kv"><span>Fecha</span><span>${esc(fecha(v.fecha, true))}</span></div>
  <div class="fila kv"><span>Vendedor</span><span>${esc(v.nomVendedor || v.codUsu)}</span></div>
  <div class="fila kv"><span>Pago</span><span>${v.pagoQr ? `QR · ${esc(v.pagoQr)}` : 'Efectivo'}</span></div>
  ${v.revisadoPor ? `<div class="fila kv"><span>Revisado por</span><span>${esc(v.revisadoPor)}</span></div>` : ''}
  <div class="sep"></div>
  <div class="b">${esc(cliente)}</div>
  ${v.numCiNit && v.numCiNit !== '0' ? `<div>CI/NIT: ${esc(v.numCiNit)}</div>` : ''}
  <div class="sep"></div>
  ${filas}
  <div class="sep"></div>
  ${desc > 0 ? `<div class="fila"><span>Subtotal</span><span>${bs(bruto)}</span></div>
  <div class="fila"><span>Descuento ${Number.isInteger(desc) ? desc : bs(desc)}%</span><span>-${bs(bruto - Number(v.total))}</span></div>` : ''}
  <div class="fila total"><span>TOTAL Bs</span><span>${bs(v.total)}</span></div>
  ${v.obs ? `<div class="sep"></div><div>Obs: ${esc(v.obs)}</div>` : ''}
  <div class="pie">${v.estado === 'P' ? 'Preventa · el precio se confirma en caja<br>' : ''}Documento interno · sin valor fiscal</div>
</body></html>`;
}

/** Trae la venta completa y abre el diálogo de impresión del ticket. */
export async function imprimirBoletaVenta(codVenta: string, ancho: AnchoTicket = anchoGuardado()) {
  const { data } = await api.get<VentaBoleta>(`/ventas/${codVenta}`);
  imprimirHtml(htmlBoletaVenta(data, ancho));
}
