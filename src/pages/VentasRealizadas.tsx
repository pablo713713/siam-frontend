import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import api from '../api/axios';
import { BRAND, S, btnStyle, badgeStyle, UI_CLS } from '../components/ui/tokens';
import { TableWrap } from '../components/ui/TableWrap';
import { Pagination } from '../components/ui/Pagination';
import { FlujoVentaTracker } from '../components/ventas/FlujoVentaTracker';
import { fechaLocalISO } from '../utils/fechas';

export interface VentaResumen {
  codVenta: string;
  fecha: string;
  total: number;
  estado: string;
  factura: number;
  tipoVenta: string;
  descuento: number;
  codUsu: string;
  /** Nombre y apellido del vendedor. */
  nomVendedor?: string | null;
  /** Revisor que firmó (vacío si todavía no se revisó). */
  revisor?: string | null;
  revisionPendiente?: boolean;
  nomCliente: string | null;
  apeCliente: string | null;
  razonSocial: string | null;
}

export interface VentaDetalle extends VentaResumen {
  obs: string | null;
  codCli: number | null;
  numCiNit: string | null;
  totalOriginal?: number; // <-- Nuevo
  totalDevuelto?: number;   // <-- Nuevo
  items: {
    idFab: number;
    codFab: string;
    cantidadOriginal: number; // <-- Nuevo: Cantidad comprada inicialmente
    cantidadDevuelta: number; // <-- Nuevo: Cantidad devuelta acumulada
    cantidad: number;         // Cantidad neta restante
    precioVenta: number;
    precLista: number;
    descuento: number;
    descPro: string;
    codPro: string;
  }[];
}

export interface Meta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const fmtMoney = (n: number) =>
  new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB', minimumFractionDigits: 2 }).format(n);

export const fmtDate = (d: string) => {
  const date = new Date(d);
  return isNaN(date.getTime()) ? d : date.toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const fmtDateTime = (d: string) => {
  const date = new Date(d);
  return isNaN(date.getTime()) ? d : date.toLocaleString('es-BO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const todayISO = () => fechaLocalISO();

export const addDays = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

export const isoDate = (d: Date) => fechaLocalISO(d);

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const DIAS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'];

export function estadoBadge(estado: string) {
  // 'D' es como el sistema anterior guardaba sus ventas terminadas
  if (estado === 'C' || estado === 'D') return <span style={badgeStyle('green')}>Completada</span>;
  if (estado === 'A') return <span style={badgeStyle('red')}>Anulada</span>;
  if (estado === 'P') return <span style={badgeStyle('gray')}>Pendiente</span>;
  return <span style={badgeStyle('gray')}>{estado}</span>;
}

export function nombreCliente(v: VentaResumen) {
  if (v.razonSocial && v.razonSocial.trim().toUpperCase() !== 'NINGUNO') {
    return v.razonSocial;
  }
  const partes = [v.nomCliente, v.apeCliente].filter(Boolean);
  return partes.length > 0 ? partes.join(' ') : 'Cliente ocasional';
}

// ── Componente Calendario ──
interface CalendarioProps {
  desde: string;
  hasta: string;
  onChange: (desde: string, hasta: string) => void;
  onClose: () => void;
}

export function Calendario({ desde, hasta, onChange, onClose }: CalendarioProps) {
  const hoy = new Date();
  const [mes, setMes] = useState(hoy.getMonth());
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [hover, setHover] = useState<string | null>(null);
  const [selStart, setSelStart] = useState<string | null>(desde || null);
  const [selEnd, setSelEnd] = useState<string | null>(hasta || null);
  const [seleccionando, setSeleccionando] = useState(false);
  const calRef = useRef<HTMLDivElement>(null);

  // Cerrar al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (calRef.current && !calRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const primerDia = new Date(anio, mes, 1);
  const diasEnMes = new Date(anio, mes + 1, 0).getDate();
  const offsetInicio = (primerDia.getDay() + 6) % 7;

  const celdas: (Date | null)[] = [
    ...Array(offsetInicio).fill(null),
    ...Array.from({ length: diasEnMes }, (_, i) => new Date(anio, mes, i + 1)),
  ];

  const isInRange = (d: Date) => {
    const iso = isoDate(d);
    const start = selStart;
    const end = seleccionando ? (hover ?? selEnd) : selEnd;
    if (!start) return false;
    if (!end) return iso === start;
    const [a, b] = start <= end ? [start, end] : [end, start];
    return iso >= a && iso <= b;
  };

  const isStart = (d: Date) => isoDate(d) === selStart;
  const isEnd = (d: Date) => {
    const end = seleccionando ? (hover ?? selEnd) : selEnd;
    return isoDate(d) === end;
  };

  const clickDia = (d: Date) => {
    const iso = isoDate(d);
    if (!seleccionando || !selStart) {
      setSelStart(iso);
      setSelEnd(null);
      setSeleccionando(true);
    } else {
      const [a, b] = selStart <= iso ? [selStart, iso] : [iso, selStart];
      setSelEnd(b);
      setSelStart(a);
      setSeleccionando(false);
      onChange(a, b);
      onClose();
    }
  };

  const mesAnterior = () => {
    if (mes === 0) { setMes(11); setAnio(a => a - 1); }
    else setMes(m => m - 1);
  };

  const mesSiguiente = () => {
    if (mes === 11) { setMes(0); setAnio(a => a + 1); }
    else setMes(m => m + 1);
  };

  const presets = [
    { label: 'Hoy', fn: () => { const h = todayISO(); onChange(h, h); onClose(); } },
    { label: 'Ayer', fn: () => { const a = isoDate(addDays(new Date(), -1)); onChange(a, a); onClose(); } },
    { label: 'Últimos 7 días', fn: () => { onChange(isoDate(addDays(new Date(), -6)), todayISO()); onClose(); } },
    { label: 'Últimos 30 días', fn: () => { onChange(isoDate(addDays(new Date(), -29)), todayISO()); onClose(); } },
    { label: 'Este mes', fn: () => { const h = new Date(); onChange(isoDate(new Date(h.getFullYear(), h.getMonth(), 1)), todayISO()); onClose(); } },
  ];

  return (
    <div
      ref={calRef}
      style={{
        position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 300,
        background: BRAND.white, border: `1px solid ${BRAND.gray200}`,
        borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
        display: 'flex',
        // En móvil el panel no debe ser más ancho que la pantalla (el contenido
        // fijo mide ~440px): se limita el ancho y el panel hace scroll interno
        // en vez de desbordar la página. En escritorio/tablet mantiene 520px.
        width: 'min(520px, calc(100vw - 80px))',
        overflowX: 'auto',
      }}
    >
      {/* Presets */}
      <div style={{
        borderRight: `1px solid ${BRAND.gray200}`, padding: '16px 12px',
        display: 'flex', flexDirection: 'column', gap: 4, minWidth: 140,
      }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.gray400, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>
          Accesos rápidos
        </div>
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={p.fn}
            style={{
              background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
              padding: '6px 10px', borderRadius: 6, fontSize: 13, color: BRAND.black,
              fontFamily: 'inherit', transition: 'background 0.1s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = BRAND.gray50)}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Grid Calendario */}
      <div style={{ padding: 16, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <button onClick={mesAnterior} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, borderRadius: 4, color: BRAND.gray600 }}>
            <i className="ti ti-chevron-left" style={{ fontSize: 16 }} />
          </button>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{MESES[mes]} {anio}</span>
          <button onClick={mesSiguiente} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, borderRadius: 4, color: BRAND.gray600 }}>
            <i className="ti ti-chevron-right" style={{ fontSize: 16 }} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 36px)', gap: 2, marginBottom: 4 }}>
          {DIAS.map((d) => (
            <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: BRAND.gray400, padding: '4px 0' }}>{d}</div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 36px)', gap: 2 }}>
          {celdas.map((d, i) => {
            if (!d) return <div key={`e-${i}`} />;
            const iso = isoDate(d);
            const enRango = isInRange(d);
            const esStart = isStart(d);
            const esEnd = isEnd(d);
            const esHoy = iso === todayISO();

            return (
              <div
                key={iso}
                onClick={() => clickDia(d)}
                onMouseEnter={() => seleccionando && setHover(iso)}
                style={{
                  width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: (esStart || esEnd) ? '50%' : enRango ? 0 : '50%',
                  background: (esStart || esEnd) ? BRAND.red : enRango ? '#ffeaea' : 'transparent',
                  color: (esStart || esEnd) ? BRAND.white : enRango ? BRAND.red : esHoy ? BRAND.red : BRAND.black,
                  fontWeight: (esStart || esEnd || esHoy) ? 700 : 400,
                  cursor: 'pointer',
                  fontSize: 13,
                  border: esHoy && !esStart && !esEnd ? `1px solid ${BRAND.red}` : 'none',
                  transition: 'background 0.1s',
                }}
              >
                {d.getDate()}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 12, fontSize: 12, color: BRAND.gray600, textAlign: 'center' }}>
          {selStart && selEnd
            ? `${selStart} → ${selEnd}`
            : selStart
            ? `Desde: ${selStart} — seleccioná fecha fin`
            : 'Seleccioná fecha de inicio'}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
          <button style={btnStyle()} onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

// ── Drawer Detalle ──
function DetalleDrawer({ codVenta, onClose }: { codVenta: string; onClose: () => void }) {
  const [detalle, setDetalle] = useState<VentaDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [anulando, setAnulando] = useState(false);
  const [msgAnular, setMsgAnular] = useState('');

  // Escuchar tecla ESC para cerrar modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    setLoading(true);
    setError('');
    api.get<VentaDetalle>(`/ventas/${codVenta}`)
      .then(({ data }) => setDetalle(data))
      .catch(() => setError('No se pudo cargar el detalle de la venta.'))
      .finally(() => setLoading(false));
  }, [codVenta]);

  const anular = async () => {
    if (!detalle) return;
    if (!window.confirm(
      `¿Anular la venta ${detalle.codVenta}?\n\n` +
      'Los productos vuelven al stock de MOTOR ZONE.',
    )) return;
    
    setAnulando(true);
    setMsgAnular('');
    try {
      const { data } = await api.put<{ unidadesMotorZone: number }>(`/ventas/${detalle.codVenta}/anular`);

      setDetalle({ ...detalle, estado: 'A' });
      setMsgAnular(
        data.unidadesMotorZone > 0
          ? `Venta anulada correctamente. ${data.unidadesMotorZone} unid. volvieron a MOTOR ZONE.`
          : 'Venta anulada correctamente.',
      );
    } catch (e: unknown) {
      if (axios.isAxiosError(e)) {
        setMsgAnular(e.response?.data?.message ?? 'Error al anular la venta.');
      } else {
        setMsgAnular('Ocurrió un error insospechado.');
      }
    } finally {
      setAnulando(false);
    }
  };

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 600 }} />
      <div style={{
        position: 'fixed', right: 0, top: 0, bottom: 0, width: 520, maxWidth: '95vw',
        background: BRAND.white, zIndex: 601, display: 'flex', flexDirection: 'column',
        boxShadow: '-4px 0 32px rgba(0,0,0,0.18)',
      }}>
        <div style={{ padding: '20px 24px', borderBottom: `1px solid ${BRAND.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>Detalle de Venta</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: BRAND.black, fontFamily: 'monospace' }}>{codVenta}</div>
          </div>
          <button onClick={onClose} aria-label="Cerrar detalle"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: BRAND.gray600,
              width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: 6, flexShrink: 0 }}>
            <i className="ti ti-x" style={{ fontSize: 20 }} aria-hidden="true" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          {loading && <div style={{ textAlign: 'center', padding: 48, color: BRAND.gray600 }}>Cargando detalle…</div>}
          {error && <div style={{ color: BRAND.red, padding: 16, borderRadius: 8, background: '#ffeaea', fontSize: 13 }}>{error}</div>}
          {detalle && (
            <>
              <FlujoVentaTracker
                compacto
                paso={detalle.estado === 'A' ? 0 : detalle.estado === 'P' ? 3 : 4}
                anulada={detalle.estado === 'A'}
                codVenta={detalle.codVenta}
                mensaje={
                  detalle.estado === 'A'
                    ? 'Venta anulada: los productos regresaron a MOTOR ZONE.'
                    : detalle.estado === 'P'
                    ? 'Venta todavía pendiente de confirmación en caja.'
                    : '¡Venta completada y cerrada correctamente!'
                }
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
                {estadoBadge(detalle.estado)}
                <span style={badgeStyle('gray')}>{detalle.tipoVenta === 'CO' ? 'Contado' : detalle.tipoVenta}</span>
                {detalle.factura === 1 && <span style={badgeStyle('gray')}>Con factura</span>}
              </div>

              <div style={{ background: BRAND.gray50, borderRadius: 8, padding: '14px 16px', marginBottom: 16 }}>
                <table style={{ ...S.table, fontSize: 13 }}>
                  <tbody>
                    {([
                      ['Fecha', fmtDateTime(detalle.fecha)],
                      ['Cliente', nombreCliente(detalle)],
                      detalle.numCiNit ? ['CI / NIT', detalle.numCiNit] : null,
                      detalle.descuento > 0 ? ['Descuento', `${detalle.descuento}%`] : null,
                      detalle.obs ? ['Observación', detalle.obs] : null,
                      ['Vendedor', detalle.nomVendedor || detalle.codUsu],
                    ] as ([string, string] | null)[]).filter((row): row is [string, string] => row !== null).map(([label, value]) => (
                      <tr key={label}>
                        <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, width: 130, fontSize: 12 }}>{label}</td>
                        <td style={S.td}>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 10 }}>
                  Productos ({detalle.items.length})
                </div>
                <div style={{ border: `1px solid ${BRAND.gray200}`, borderRadius: 8, overflowX: 'auto' }}>
                  <table style={S.table}>
                    <thead>
                      <tr>
                        {['Descripción', 'Cant.', 'Precio unit.', 'Subtotal'].map(h => (
                          <th key={h} style={{ ...S.th, fontSize: 11 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {detalle.items.map((it, i) => {
                        const tieneDevolucion = it.cantidadDevuelta > 0;
                        const esTotalmenteDevuelto = it.cantidad === 0;

                        return (
                          <tr
                            key={`${it.idFab}-${i}`}
                            style={{
                              background: i % 2 === 0 ? BRAND.white : BRAND.gray50,
                              opacity: esTotalmenteDevuelto ? 0.6 : 1,
                            }}
                          >
                            <td style={S.td}>
                              <div style={{ fontWeight: 600, fontSize: 13, fontFamily: 'monospace' }}>{it.codFab}</div>
                              <div style={{ fontSize: 11, color: BRAND.gray600 }}>
                                {it.descPro}
                                {esTotalmenteDevuelto && (
                                  <span style={{ ...badgeStyle('red'), marginLeft: 6, fontSize: 10 }}>Totalmente Devuelto</span>
                                )}
                              </div>
                            </td>

                            <td style={{ ...S.td, textAlign: 'center' as const }}>
                              {tieneDevolucion ? (
                                <div>
                                  <span style={{ textDecoration: 'line-through', color: BRAND.gray400, marginRight: 4, fontSize: 11 }}>
                                    {it.cantidadOriginal}
                                  </span>
                                  <span style={{ fontWeight: 700, color: esTotalmenteDevuelto ? BRAND.red : BRAND.black }}>
                                    {it.cantidad}
                                  </span>
                                  <div style={{ fontSize: 10, color: BRAND.red, marginTop: 2 }}>
                                    (-{it.cantidadDevuelta} dev.)
                                  </div>
                                </div>
                              ) : (
                                it.cantidad
                              )}
                            </td>

                            <td style={{ ...S.td, textAlign: 'right' as const }}>{fmtMoney(it.precioVenta)}</td>

                            <td style={{ ...S.td, textAlign: 'right' as const, fontWeight: 700 }}>
                              {tieneDevolucion && (
                                <div style={{ textDecoration: 'line-through', color: BRAND.gray400, fontSize: 11, fontWeight: 400 }}>
                                  {fmtMoney(it.cantidadOriginal * it.precioVenta)}
                                </div>
                              )}
                              <span style={{ color: esTotalmenteDevuelto ? BRAND.gray400 : BRAND.black }}>
                                {fmtMoney(it.cantidad * it.precioVenta)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Totales Informativos de Devolución */}
              {Number(detalle.totalDevuelto) > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 16px', background: BRAND.gray50, borderRadius: '8px 8px 0 0', border: `1px solid ${BRAND.gray200}`, borderBottom: 'none', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: BRAND.gray600 }}>
                    <span>Monto original de venta:</span>
                    <span>{fmtMoney(Number(detalle.totalOriginal))}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: BRAND.red, fontWeight: 600 }}>
                    <span>Crédito devuelto acumulado:</span>
                    <span>-{fmtMoney(Number(detalle.totalDevuelto))}</span>
                  </div>
                </div>
              )}

              {/* Total Neto Principal */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '14px 16px',
                background: BRAND.black,
                borderRadius: Number(detalle.totalDevuelto) > 0 ? '0 0 8px 8px' : '8px'
              }}>
                <span style={{ color: BRAND.gray400, fontSize: 13, fontWeight: 600 }}>TOTAL NETO</span>
                <span style={{ color: BRAND.white, fontSize: 22, fontWeight: 800 }}>{fmtMoney(Number(detalle.total))}</span>
              </div>

              {detalle.estado !== 'A' && (
                <div style={{ marginTop: 20 }}>
                  <button onClick={anular} disabled={anulando} className={UI_CLS.btnTouch} style={btnStyle('danger')}>
                    <i className={`ti ${anulando ? 'ti-loader-2' : 'ti-ban'}`} />
                    {anulando ? 'Anulando…' : 'Anular venta'}
                  </button>
                  {msgAnular && (
                    <div style={{ marginTop: 8, fontSize: 12, color: msgAnular.includes('correctamente') ? '#1a7a40' : BRAND.red, fontWeight: 600 }}>
                      {msgAnular}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

export function VentasRealizadas() {
  const [desde, setDesde]       = useState('');
  const [hasta, setHasta]       = useState('');
  const [showCal, setShowCal]   = useState(false);
  const [ventas, setVentas]     = useState<VentaResumen[]>([]);
  const [meta, setMeta]         = useState<Meta | null>(null);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [selVenta, setSelVenta] = useState<string | null>(null);

  const cargar = useCallback(async (p = 1, d = desde, h = hasta) => {
    setLoading(true);
    setError('');
    try {
      // C = confirmada en SIAM, D = venta terminada del sistema anterior, A = anulada
      const params: Record<string, string | number> = { page: p, limit: 200, estado: 'C,D,A' };
      if (d) params.fecha = d;
      if (h) params.fecha_fin = h;
      const { data } = await api.get('/ventas', { params });
      setVentas((data.data ?? []).filter((v: VentaResumen) => v.estado !== 'P'));
      setMeta(data.meta ?? null);
      setPage(p);
    } catch {
      setError('No se pudo cargar el listado de ventas.');
    } finally {
      setLoading(false);
    }
  }, [desde, hasta]);

  useEffect(() => { cargar(1, '', ''); }, []);

  const aplicarRango = (d: string, h: string) => {
    setDesde(d);
    setHasta(h);
    cargar(1, d, h);
  };

  const limpiar = () => {
    setDesde('');
    setHasta('');
    cargar(1, '', '');
  };

  const completada = (v: VentaResumen) => v.estado === 'C' || v.estado === 'D';
  const totalVentas = ventas.reduce((s, v) => s + (completada(v) ? Number(v.total) : 0), 0);
  const ventasActivas = ventas.filter(completada).length;

  const labelFecha = desde && hasta
    ? desde === hasta ? `${desde}` : `${desde} → ${hasta}`
    : desde ? `Desde ${desde}` : 'Últimas 200 ventas';

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.black }}>Ventas</div>
        <div style={{ color: BRAND.gray600, fontSize: 14, marginTop: 4 }}>
          Consulta, filtra y revisa el detalle de las ventas ya realizadas.
        </div>
      </div>

      <FlujoVentaTracker
        paso={4}
        rutaPropia="/ventas"
        mensaje={
          ventasActivas > 0
            ? `${ventasActivas} venta${ventasActivas === 1 ? '' : 's'} completada${ventasActivas === 1 ? '' : 's'} en el período consultado.`
            : 'Historial de ventas completadas y anuladas.'
        }
      />

      {/* Barra de Filtros */}
      <div style={{ ...S.card, display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative' }}>
          <label style={S.label}>Rango de fechas</label>
          <button
            onClick={() => setShowCal(s => !s)}
            style={{
              ...S.input, display: 'flex', alignItems: 'center', gap: 8,
              cursor: 'pointer', background: BRAND.white, minWidth: 220,
            }}
          >
            <i className="ti ti-calendar" style={{ color: BRAND.gray600 }} />
            {labelFecha}
          </button>
          {showCal && (
            <Calendario
              desde={desde}
              hasta={hasta}
              onChange={aplicarRango}
              onClose={() => setShowCal(false)}
            />
          )}
        </div>

        {loading && (
          <span style={{ fontSize: 12, color: BRAND.gray600, display: 'flex', alignItems: 'center', gap: 6 }}>
            <i className="ti ti-loader-2" /> Buscando…
          </span>
        )}

        {(desde || hasta) && (
          <button className={UI_CLS.btnTouch} style={btnStyle('secondary')} onClick={limpiar}>
            <i className="ti ti-x" /> Limpiar
          </button>
        )}
      </div>

      {error && (
        <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.red}`, color: BRAND.red, display: 'flex', gap: 8, alignItems: 'center' }}>
          <i className="ti ti-alert-circle" />{error}
        </div>
      )}

      {/* Tarjetas resumen */}
      {!loading && ventas.length > 0 && (
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
          {[
            { label: 'Total facturado', value: fmtMoney(totalVentas) },
            { label: 'Ventas realizadas', value: String(ventasActivas) },
            { label: 'Anuladas', value: String(ventas.length - ventasActivas) },
          ].map(stat => (
            <div key={stat.label} style={{
              background: BRAND.white, border: `1px solid ${BRAND.gray200}`, borderRadius: 10,
              padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 180px',
            }}>
              <div>
                <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase' }}>{stat.label}</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: BRAND.black }}>{stat.value}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tabla de Ventas */}
      <div style={S.card}>
        {loading && <div style={{ textAlign: 'center', padding: 48, color: BRAND.gray600 }}>Cargando ventas…</div>}

        {!loading && ventas.length === 0 && !error && (
          <div style={{ textAlign: 'center', padding: 48, color: BRAND.gray600 }}>
            <i className="ti ti-receipt-off" style={{ fontSize: 36, display: 'block', marginBottom: 8 }} />
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Sin ventas para este período</div>
          </div>
        )}

        {!loading && ventas.length > 0 && (
          <>
            <TableWrap etiqueta="Ventas realizadas">
              <table style={S.table}>
                <thead>
                  <tr>
                    {['Código venta', 'Cliente', 'Fecha y hora', 'Total', 'Revisor', 'Estado', ''].map(h => (
                      <th key={h} style={S.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ventas.map((v, i) => (
                    <tr
                      key={v.codVenta}
                      onClick={() => setSelVenta(v.codVenta)}
                      style={{
                        background: i % 2 === 0 ? BRAND.white : BRAND.gray50,
                        cursor: 'pointer',
                        opacity: v.estado === 'A' ? 0.55 : 1,
                        transition: 'background 0.1s',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#eef4ff')}
                      onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? BRAND.white : BRAND.gray50)}
                    >
                      <td style={{ ...S.td, fontFamily: 'monospace', fontSize: 12, color: BRAND.gray600 }}>{v.codVenta}</td>
                      <td style={{ ...S.td, maxWidth: 200 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {nombreCliente(v)}
                        </div>
                      </td>
                      <td style={{ ...S.td, fontSize: 12, whiteSpace: 'nowrap' }}>{fmtDate(v.fecha)}</td>
                      <td style={{ ...S.td, textAlign: 'right' as const, fontWeight: 700 }}>{fmtMoney(Number(v.total ))}</td>
                      <td style={{ ...S.td, fontSize: 12 }}>
                        {v.revisor ?? ''}
                        {v.revisionPendiente && <span style={{ ...badgeStyle('amber'), marginLeft: 4 }}>Falta revisión</span>}
                      </td>
                      <td style={S.td}>{estadoBadge(v.estado)}</td>
                      <td style={{ ...S.td, textAlign: 'center' as const }}>
                        <i className="ti ti-chevron-right" style={{ color: BRAND.gray400, fontSize: 16 }} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>

            {meta && (
              <Pagination
                page={page}
                totalPages={meta.totalPages}
                total={meta.total}
                onPage={(p) => void cargar(p)}
                etiqueta="ventas"
              />
            )}
          </>
        )}
      </div>

      {selVenta && <DetalleDrawer codVenta={selVenta} onClose={() => setSelVenta(null)} />}
    </div>
  );
}