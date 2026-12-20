import { ahoraBolivia, cargarPdf, encabezado, fechaLegible, piePaginas } from './traspasoPdf';

export interface PagoQr {
  id: number;
  fecha: string;
  hora: string;
  tipo: 'VENTA' | 'PAGO_CREDITO' | 'PAGO_MULTIPLE';
  documento: string;
  nPago: string | null;
  monto: number;
  detalle: string | null;
  codUsuCuenta: string;
  cuenta: string;
  codUsuRegistra: string;
  vendedor: string;
  cliente: string | null;
  productos: { codFab: string; descPro: string; cantidad: number; precio: number }[];
}

export const TIPO_PAGO_QR: Record<PagoQr['tipo'], string> = {
  VENTA: 'Venta', PAGO_CREDITO: 'Pago de crédito', PAGO_MULTIPLE: 'Pago de créditos',
};

const bs = (n: number) =>
  new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);

/** Texto del documento: N° de venta, crédito o cliente. */
export function documentoPagoQr(p: PagoQr): string {
  if (p.tipo === 'VENTA') return `Venta N° ${p.documento}`;
  if (p.tipo === 'PAGO_CREDITO') return `Crédito ${p.documento}`;
  return `Cliente ${p.documento}`;
}

/** Productos (venta) o créditos saldados (pago múltiple), en una línea por renglón. */
export function contenidoPagoQr(p: PagoQr): string {
  if (p.tipo === 'VENTA') return p.productos.map((x) => `${x.cantidad} × ${x.descPro} (${x.codFab})`).join('\n');
  return p.detalle ?? (p.nPago ? `Pago ${p.nPago}` : '');
}

/** Historial de pagos por QR con los filtros aplicados (horizontal). */
export async function exportarPagosQr(pagos: PagoQr[], filtrosTexto: string, montoTotal: number) {
  const { jsPDF, autoTable } = await cargarPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });

  encabezado(doc, 'Pagos por QR', `${pagos.length} pago${pagos.length === 1 ? '' : 's'} · Bs ${bs(montoTotal)}`);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(102, 102, 102);
  doc.text(`Filtros: ${filtrosTexto}`, 14, 34);

  autoTable(doc, {
    startY: 38,
    head: [['Fecha', 'Hora', 'Documento', 'Cliente', 'Productos / detalle', 'Total Bs', 'Vendedor', 'Cuenta QR']],
    body: pagos.map((p) => [
      fechaLegible(p.fecha), p.hora, `${TIPO_PAGO_QR[p.tipo]}\n${documentoPagoQr(p)}`, p.cliente ?? '',
      contenidoPagoQr(p), bs(p.monto), p.vendedor, p.cuenta,
    ]),
    foot: [['', '', '', '', 'TOTAL', bs(montoTotal), '', '']],
    theme: 'striped',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.6, textColor: [17, 17, 17], overflow: 'linebreak' },
    headStyles: { fillColor: [17, 17, 17], textColor: 255, fontStyle: 'bold', fontSize: 7.5 },
    footStyles: { fillColor: [245, 245, 245], textColor: [17, 17, 17], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 18 }, 1: { cellWidth: 13 }, 2: { cellWidth: 38 }, 3: { cellWidth: 34 },
      5: { cellWidth: 20, halign: 'right' }, 6: { cellWidth: 32 }, 7: { cellWidth: 32 },
    },
    margin: { left: 14, right: 14, bottom: 16 },
  });

  piePaginas(doc, `SIAM · Pagos por QR · Generado el ${ahoraBolivia()} (hora de Bolivia)`);
  doc.save('pagos_qr_siam.pdf');
}
