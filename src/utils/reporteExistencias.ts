import { cargarPdf, encabezado, piePaginas, ahoraBolivia } from './traspasoPdf';

// ── Tipos (respuesta de /reporte-existencias) ────────────────────────────────

export interface AlmacenReporte {
  codSuc: string;
  nombre: string;
  virtual: boolean;
}

export interface FilaReporte {
  idFab: number;
  codFab: string;
  descripcion: string;
  unidad: string | null;
  stock: Record<string, number>;
  total: number;
  ciffBs: number | null;
}

export interface ReporteGenerado {
  almacenes: AlmacenReporte[];
  filas: FilaReporte[];
  dolarParalelo: number | null;
  /** Solo productos con TOTAL > 0 en los almacenes elegidos. */
  soloConExistencia?: boolean;
  truncado: boolean;
}

/** Reporte 3 (clasificación): ventas de una sucursal (por defecto MOTOR ZONE) en el período. */
export interface Clasificacion {
  desde: string;   // AAAA-MM-DD
  hasta: string;
  codSuc: string;
  nomSuc: string;
  meses: number;
  ventas: Record<number, { ventas: number; ultimaVenta: string | null }>;
}

/** 'AAAA-MM-DD' (o fecha ISO) → 'dd/mm/aaaa'. */
export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Título de la columna de ventas con el período: "VENTAS (30/06/2026 - 29/12/2026)". */
export const tituloVentas = (c: Clasificacion) => `VENTAS (${fechaCorta(c.desde)} - ${fechaCorta(c.hasta)})`;

export const ventasDe = (c: Clasificacion, idFab: number) => c.ventas[idFab]?.ventas ?? 0;
export const promedioDe = (c: Clasificacion, idFab: number) =>
  c.meses > 0 ? Math.round((ventasDe(c, idFab) / c.meses) * 100) / 100 : 0;

/** Orden del reporte 3: de mayor a menor TOTAL, luego por código. */
export function ordenarPorTotal(filas: FilaReporte[]): FilaReporte[] {
  return [...filas].sort((a, b) => b.total - a.total || a.codFab.localeCompare(b.codFab, 'es'));
}

/** Datos para el encabezado de los archivos exportados. */
export interface InfoReporte {
  nombre?: string;
  codFab: string;
  descripcion: string;
}

// ── MOD AUTO ─────────────────────────────────────────────────────────────────

/** Mayúsculas y sin tildes, para comparar sin distinguirlas. */
export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

/** ¿La descripción contiene lo buscado? (sin distinguir mayúsculas ni tildes) */
export function coincide(descripcion: string, busqueda: string): boolean {
  const q = normalizar(busqueda.trim());
  return q.length > 0 && normalizar(descripcion).includes(q);
}

/**
 * Agrega un grupo al MOD AUTO de un producto. Si ya tenía otro, se suman
 * separados por un espacio ("TOY." + "MITSUB." → "TOY. MITSUB."); si ya tenía
 * ese mismo grupo, no se repite.
 */
export function agregarGrupo(actual: string | undefined, grupo: string): string {
  const nuevo = grupo.replace(/\s+/g, ' ').trim();
  const previo = (actual ?? '').trim();
  if (!nuevo) return previo;
  if (!previo) return nuevo;
  const yaEsta = previo.split(' ').some((t) => normalizar(t) === normalizar(nuevo))
    || normalizar(previo) === normalizar(nuevo);
  return yaEsta ? previo : `${previo} ${nuevo}`;
}

/** Orden del segundo reporte: por MOD AUTO (los vacíos al final) y luego por código. */
export function ordenarPorModAuto(filas: FilaReporte[], mod: Record<number, string>): FilaReporte[] {
  return [...filas].sort((a, b) => {
    const ma = mod[a.idFab] ?? '';
    const mb = mod[b.idFab] ?? '';
    if (!ma !== !mb) return ma ? -1 : 1;
    return ma.localeCompare(mb, 'es') || a.codFab.localeCompare(b.codFab, 'es');
  });
}

// ── Exportar ─────────────────────────────────────────────────────────────────

interface Columna {
  titulo: string;
  ancho: number;
  valor: (f: FilaReporte) => string | number | Date | null;
  numero?: boolean;
  formato?: string;
}

function columnas(r: ReporteGenerado, mod: Record<number, string> | null, clasif: Clasificacion | null = null): Columna[] {
  const cols: Columna[] = [
    { titulo: 'COD. FABRICA', ancho: 30, valor: (f) => f.codFab },
    { titulo: 'DESCRIPCION', ancho: 52, valor: (f) => f.descripcion },
  ];
  if (mod) cols.push({ titulo: 'MOD AUTO', ancho: 18, valor: (f) => mod[f.idFab] || null });
  cols.push({ titulo: 'UNID.', ancho: 8, valor: (f) => f.unidad ?? '' });
  for (const a of r.almacenes) {
    // Sin stock = celda vacía (como en el reporte manual)
    cols.push({ titulo: a.nombre, ancho: 12, valor: (f) => f.stock[a.codSuc] || null, numero: true });
  }
  cols.push({ titulo: 'TOTALES', ancho: 11, valor: (f) => f.total || null, numero: true });
  cols.push({ titulo: 'PRECIO CIFF (Bs)', ancho: 15, valor: (f) => f.ciffBs, numero: true, formato: '#,##0.00' });
  if (clasif) {
    cols.push({ titulo: tituloVentas(clasif), ancho: 16, valor: (f) => ventasDe(clasif, f.idFab) || null, numero: true });
    cols.push({ titulo: 'PROMEDIO MENSUAL', ancho: 12, valor: (f) => promedioDe(clasif, f.idFab) || null, numero: true, formato: '#,##0.00' });
    cols.push({
      titulo: 'ULTIMA VENTA', ancho: 13, formato: 'dd/mm/yyyy',
      valor: (f) => {
        const u = clasif.ventas[f.idFab]?.ultimaVenta;
        if (!u) return null;
        const [y, m, d] = u.slice(0, 10).split('-').map(Number);
        return new Date(Date.UTC(y, m - 1, d));
      },
    });
  }
  return cols;
}

type Tipo = 1 | 2 | 3;
const TITULO: Record<Tipo, string> = {
  1: 'Reporte de existencias',
  2: 'Reporte de existencias por MOD AUTO',
  3: 'Reporte de clasificación',
};
const tipoDe = (mod: Record<number, string> | null, clasif: Clasificacion | null): Tipo => (clasif ? 3 : mod ? 2 : 1);

const nombreArchivo = (info: InfoReporte, tipo: Tipo, ext: string) => {
  const base = (info.nombre || [info.codFab, info.descripcion].filter(Boolean).join(' ') || 'reporte')
    .replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '_').slice(0, 60);
  const prefijo = tipo === 3 ? 'Reporte_clasificacion' : tipo === 2 ? 'Reporte_MOD_AUTO' : 'Reporte_existencias';
  return `${prefijo}_${base}.${ext}`;
};

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function textoFiltros(info: InfoReporte) {
  const partes = [];
  if (info.codFab) partes.push(`Cód. fábrica: "${info.codFab}"`);
  if (info.descripcion) partes.push(`Descripción: "${info.descripcion}"`);
  return partes.join(' · ');
}

/**
 * Excel: una fila de títulos con filtro (para ordenar y filtrar cualquier
 * columna desde Excel) y las cantidades como números. En una segunda hoja
 * quedan los filtros, los almacenes, la fecha y el dólar usado.
 */
export async function exportarExcel(
  r: ReporteGenerado, filas: FilaReporte[], info: InfoReporte, mod: Record<number, string> | null,
  clasif: Clasificacion | null = null,
) {
  const tipo = tipoDe(mod, clasif);
  const { default: ExcelJS } = await import('exceljs');
  const libro = new ExcelJS.Workbook();
  libro.creator = 'SIAM';
  const hoja = libro.addWorksheet(tipo === 3 ? 'Clasificacion' : tipo === 2 ? 'Reporte MOD AUTO' : 'Reporte', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  const cols = columnas(r, mod, clasif);
  hoja.columns = cols.map((c) => ({ header: c.titulo, width: c.ancho }));
  for (const f of filas) hoja.addRow(cols.map((c) => c.valor(f)));

  const titulos = hoja.getRow(1);
  titulos.font = { bold: true, size: 10 };
  titulos.alignment = { vertical: 'middle', wrapText: true };
  titulos.height = 28;
  titulos.eachCell((celda) => {
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
    celda.border = { bottom: { style: 'thin' } };
  });
  cols.forEach((c, i) => {
    if (!c.numero && !c.formato) return;
    const col = hoja.getColumn(i + 1);
    col.numFmt = c.formato ?? '#,##0';
    col.alignment = { horizontal: 'right' };
  });
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, filas.length + 1), column: cols.length } };

  const datos = libro.addWorksheet('Datos del reporte');
  datos.columns = [{ width: 22 }, { width: 70 }];
  const filasInfo: [string, string | number][] = [
    ['Reporte', tipo === 3 ? `Clasificación (ventas de ${clasif?.nomSuc ?? 'MOTOR ZONE'})` : tipo === 2 ? 'Existencias por MOD AUTO' : 'Existencias por almacén'],
  ];

  if (info.nombre) filasInfo.push(['Nombre', info.nombre]);
  filasInfo.push(
    ['Filtros', textoFiltros(info)],
    ['Almacenes', r.almacenes.map((a) => `${a.nombre} (${a.codSuc})`).join(', ')],
    ['Productos', filas.length],
    ['Existencias', r.soloConExistencia ? 'Solo productos con existencia (TOTAL > 0)' : 'Todos los productos (con o sin existencia)'],
    ['Dólar paralelo', r.dolarParalelo ?? 'sin registrar'],
    ['Generado', ahoraBolivia()],
  );
  if (mod) filasInfo.push(['Sin MOD AUTO', filas.filter((f) => !mod[f.idFab]).length]);
  if (clasif) {
    filasInfo.push(
      ['Inicio', fechaCorta(clasif.desde)],
      ['Fin', fechaCorta(clasif.hasta)],
      ['Meses del período', clasif.meses],
      ['Sucursal de ventas', `${clasif.nomSuc} (${clasif.codSuc})`],
      ['Ventas', `Contado y crédito de ${clasif.nomSuc}, menos devoluciones (por fecha de devolución)`],
    );
  }
  for (const [k, v] of filasInfo) datos.addRow([k, v]);
  datos.getColumn(1).font = { bold: true };

  const buffer = await libro.xlsx.writeBuffer();
  descargar(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    nombreArchivo(info, tipo, 'xlsx'),
  );
}

/** PDF horizontal con el mismo listado. */
export async function exportarPdf(
  r: ReporteGenerado, filas: FilaReporte[], info: InfoReporte, mod: Record<number, string> | null,
  clasif: Clasificacion | null = null,
) {
  const tipo = tipoDe(mod, clasif);
  const { jsPDF, autoTable } = await cargarPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  encabezado(doc, TITULO[tipo], ahoraBolivia());

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 60);
  const linea1 = [info.nombre, textoFiltros(info), `${filas.length} productos`].filter(Boolean).join(' · ');
  doc.text(linea1, 14, 34);
  const periodo = clasif
    ? ` · Ventas de ${clasif.nomSuc}: ${fechaCorta(clasif.desde)} al ${fechaCorta(clasif.hasta)} (${clasif.meses} meses)`
    : '';
  doc.text(
    `Almacenes: ${r.almacenes.map((a) => a.nombre).join(', ')} · Dólar paralelo: ${r.dolarParalelo ?? 'sin registrar'}${periodo}`,
    14, 39, { maxWidth: doc.internal.pageSize.getWidth() - 28 },
  );

  const cols = columnas(r, mod, clasif);
  const fmt = (c: Columna, v: string | number | Date | null) => {
    if (v == null || v === '') return '';
    if (v instanceof Date) return fechaCorta(v.toISOString());
    if (typeof v === 'number') {
      return c.formato === '#,##0.00'
        ? v.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : v.toLocaleString('es-BO');
    }
    return v;
  };
  autoTable(doc, {
    startY: 44,
    head: [cols.map((c) => c.titulo)],
    body: filas.map((f) => cols.map((c) => fmt(c, c.valor(f)))),
    styles: { fontSize: 7, cellPadding: 1.2, overflow: 'linebreak' },
    headStyles: { fillColor: [255, 255, 0], textColor: [17, 17, 17], fontStyle: 'bold' },
    columnStyles: Object.fromEntries(
      cols.map((c, i) => [i, c.numero ? { halign: 'right' as const } : i === 1 ? { cellWidth: 70 } : {}]),
    ),
    margin: { left: 10, right: 10 },
  });
  piePaginas(doc, TITULO[tipo]);
  doc.save(nombreArchivo(info, tipo, 'pdf'));
}
