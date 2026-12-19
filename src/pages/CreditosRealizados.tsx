import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { BRAND, S, btnStyle, badgeStyle, UI_CLS } from '../components/ui/tokens';
import { TableWrap } from '../components/ui/TableWrap';
import { Pagination } from '../components/ui/Pagination';
import { Calendario, fmtDate, fmtDateTime, fmtMoney, type Meta } from './VentasRealizadas';
import { imprimirBoletaCredito } from '../utils/boletaCredito';
import { mensajeError } from '../utils/errores';
import { useAlCambiarStock } from '../utils/eventosStock';

/** Crédito pagado (C) o pagado con descuento (CD), de GET /creditos/realizados. */
export interface CreditoRealizado {
  codCre: string;
  fecInicio: string;
  fecFin: string;
  total: number;
  totalDevuelto: number;
  totalPagado: number;
  nroPagos: number;
  fechaPago: string | null;
  estado: string;
  codUsu: string;
  nomVendedor: string | null;
  codCli: number;
  nomCliente: string | null;
  apeCliente: string | null;
  razonSocial: string | null;
}

interface PagoCredito {
  nPago: string;
  fecha: string;
  monto: number;
  saldo: number;
  tipoPago: string | null;
  codUsu: string;
  nomUsuario: string | null;
}

interface CreditoDetalle {
  codCre: string;
  fecInicio: string;
  fecFin: string;
  total: number;
  saldo: number;
  estado: string;
  descuento: number | null;
  obs: string | null;
  codUsu: string;
  nomVendedor: string | null;
  nomCliente: string | null;
  apeCliente: string | null;
  razonSocial: string | null;
  numCiNit: string | null;
  items: {
    idFab: number;
    codFab: string;
    descPro: string;
    cantidadOriginal: number;
    cantidadDevuelta: number;
    cantidadDisponible: number;
    precioCre: number;
  }[];
  pagos?: PagoCredito[];
  devoluciones?: { idGrupo: string }[];
}

const LIMITE = 200;

function nombreCliente(c: { razonSocial: string | null; nomCliente: string | null; apeCliente: string | null }) {
  if (c.razonSocial && c.razonSocial.trim().toUpperCase() !== 'NINGUNO') return c.razonSocial;
  const partes = [c.nomCliente, c.apeCliente].filter(Boolean);
  return partes.length > 0 ? partes.join(' ') : 'Cliente ocasional';
}

function estadoCreditoBadge(estado: string) {
  if (estado === 'CD') return <span style={badgeStyle('green')}>Pagado con descuento</span>;
  if (estado === 'C') return <span style={badgeStyle('green')}>Pagado</span>;
  if (estado === 'A') return <span style={badgeStyle('amber')}>Activo</span>;
  return <span style={badgeStyle('gray')}>{estado}</span>;
}

function DetalleCredito({ codCre, onClose }: { codCre: string; onClose: () => void }) {
  const navigate = useNavigate();
  const [detalle, setDetalle] = useState<CreditoDetalle | null>(null);
  const [error, setError] = useState('');
  const [imprimiendo, setImprimiendo] = useState(false);

  useEffect(() => {
    let vivo = true;
    api.get<CreditoDetalle>(`/creditos/${codCre}`)
      .then(({ data }) => { if (vivo) setDetalle(data); })
      .catch((e) => { if (vivo) setError(mensajeError(e, 'No se pudo cargar el crédito.')); });
    return () => { vivo = false; };
  }, [codCre]);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [onClose]);

  const imprimir = async () => {
    setImprimiendo(true);
    try { await imprimirBoletaCredito(codCre); } catch { setError('No se pudo imprimir la boleta.'); }
    finally { setImprimiendo(false); }
  };

  const pagos = detalle?.pagos ?? [];
  const totalPagado = pagos.reduce((s, p) => s + Number(p.monto), 0);

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 600 }} />
      <div role="dialog" aria-modal="true" aria-label={`Detalle del crédito ${codCre}`} style={{
        position: 'fixed', right: 0, top: 0, bottom: 0, width: 560, maxWidth: '95vw',
        background: BRAND.white, zIndex: 601, display: 'flex', flexDirection: 'column',
        boxShadow: '-4px 0 32px rgba(0,0,0,0.18)',
      }}>
        <div style={{ padding: '20px 24px', borderBottom: `1px solid ${BRAND.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>Detalle de crédito</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: BRAND.black, fontFamily: 'monospace' }}>{codCre}</div>
          </div>
          <button onClick={onClose} aria-label="Cerrar detalle"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: BRAND.gray600, width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 6 }}>
            <i className="ti ti-x" style={{ fontSize: 20 }} aria-hidden="true" />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          {!detalle && !error && <div style={{ textAlign: 'center', padding: 48, color: BRAND.gray600 }}>Cargando detalle…</div>}
          {error && <div style={{ color: BRAND.red, padding: 16, borderRadius: 8, background: '#ffeaea', fontSize: 13, marginBottom: 12 }}>{error}</div>}
          {detalle && (
            <>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                {estadoCreditoBadge(detalle.estado)}
                {(detalle.devoluciones?.length ?? 0) > 0 && <span style={badgeStyle('red')}>Con devoluciones</span>}
              </div>

              <div style={{ background: BRAND.gray50, borderRadius: 8, padding: '14px 16px', marginBottom: 16 }}>
                <table style={{ ...S.table, fontSize: 13 }}>
                  <tbody>
                    {([
                      ['Cliente', nombreCliente(detalle)],
                      detalle.numCiNit ? ['CI / NIT', detalle.numCiNit] : null,
                      ['Fecha del crédito', fmtDateTime(detalle.fecInicio)],
                      ['Plazo', fmtDate(detalle.fecFin)],
                      ['Vendedor', detalle.nomVendedor || detalle.codUsu],
                      detalle.obs ? ['Observación', detalle.obs] : null,
                    ] as ([string, string] | null)[]).filter((r): r is [string, string] => r !== null).map(([k, v]) => (
                      <tr key={k}>
                        <td style={{ ...S.td, color: BRAND.gray600, fontWeight: 600, width: 140, fontSize: 12 }}>{k}</td>
                        <td style={S.td}>{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
                Productos ({detalle.items.length})
              </div>
              <div style={{ border: `1px solid ${BRAND.gray200}`, borderRadius: 8, overflowX: 'auto', marginBottom: 16 }}>
                <table style={S.table}>
                  <thead>
                    <tr>{['Producto', 'Cant.', 'Precio', 'Subtotal'].map((h) => <th key={h} style={{ ...S.th, fontSize: 11 }}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {detalle.items.map((it, i) => {
                      const devuelto = Number(it.cantidadDevuelta) > 0;
                      return (
                        <tr key={`${it.idFab}-${i}`} style={{ background: i % 2 === 0 ? BRAND.white : BRAND.gray50 }}>
                          <td style={S.td}>
                            <div style={{ fontWeight: 600, fontSize: 13, fontFamily: 'monospace' }}>{it.codFab}</div>
                            <div style={{ fontSize: 11, color: BRAND.gray600 }}>{it.descPro}</div>
                          </td>
                          <td style={{ ...S.td, textAlign: 'center' }}>
                            {devuelto ? (
                              <>
                                <span style={{ textDecoration: 'line-through', color: BRAND.gray400, fontSize: 11, marginRight: 4 }}>{it.cantidadOriginal}</span>
                                <strong>{it.cantidadDisponible}</strong>
                                <div style={{ fontSize: 10, color: BRAND.red }}>(-{it.cantidadDevuelta} dev.)</div>
                              </>
                            ) : it.cantidadOriginal}
                          </td>
                          <td style={{ ...S.td, textAlign: 'right' }}>{fmtMoney(Number(it.precioCre))}</td>
                          <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{fmtMoney(Number(it.cantidadDisponible) * Number(it.precioCre))}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.gray600, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
                Pagos ({pagos.length})
              </div>
              {pagos.length === 0 ? (
                <div style={{ fontSize: 13, color: BRAND.gray600, marginBottom: 16 }}>Sin pagos registrados.</div>
              ) : (
                <div style={{ border: `1px solid ${BRAND.gray200}`, borderRadius: 8, overflowX: 'auto', marginBottom: 16 }}>
                  <table style={S.table}>
                    <thead>
                      <tr>{['Fecha', 'Forma', 'Registró', 'Monto', 'Saldo'].map((h) => <th key={h} style={{ ...S.th, fontSize: 11 }}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {pagos.map((p, i) => (
                        <tr key={p.nPago} style={{ background: i % 2 === 0 ? BRAND.white : BRAND.gray50 }}>
                          <td style={{ ...S.td, fontSize: 12, whiteSpace: 'nowrap' }}>{fmtDateTime(p.fecha)}</td>
                          <td style={{ ...S.td, fontSize: 12 }}>{p.tipoPago || 'EFECTIVO'}</td>
                          <td style={{ ...S.td, fontSize: 12 }}>{p.nomUsuario || p.codUsu}</td>
                          <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{fmtMoney(Number(p.monto))}</td>
                          <td style={{ ...S.td, textAlign: 'right', color: BRAND.gray600 }}>{fmtMoney(Number(p.saldo))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', background: BRAND.black, borderRadius: 8, marginBottom: 20 }}>
                <span style={{ color: BRAND.gray400, fontSize: 13, fontWeight: 600 }}>TOTAL PAGADO</span>
                <span style={{ color: BRAND.white, fontSize: 22, fontWeight: 800 }}>{fmtMoney(totalPagado)}</span>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className={UI_CLS.btnTouch} style={btnStyle('secondary')} onClick={() => void imprimir()} disabled={imprimiendo}>
                  <i className="ti ti-printer" /> {imprimiendo ? 'Preparando…' : 'Imprimir boleta'}
                </button>
                <button className={UI_CLS.btnTouch} style={btnStyle('primary')}
                  onClick={() => navigate(`/devoluciones?venta=${encodeURIComponent(codCre)}`)}>
                  <i className="ti ti-arrow-back-up" /> Procesar devolución
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** Créditos ya pagados. Por defecto los últimos 200; se filtra por rango de fechas. */
export function CreditosRealizados() {
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [showCal, setShowCal] = useState(false);
  const [creditos, setCreditos] = useState<CreditoRealizado[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<string | null>(null);

  const cargar = useCallback(async (p = 1, d = desde, h = hasta) => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string | number> = { page: p, limit: LIMITE };
      if (d) params.fecha = d;
      if (h) params.fecha_fin = h;
      const { data } = await api.get<{ data: CreditoRealizado[]; meta: Meta }>('/creditos/realizados', { params });
      setCreditos(data.data ?? []);
      setMeta(data.meta ?? null);
      setPage(p);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar el listado de créditos.'));
    } finally {
      setLoading(false);
    }
  }, [desde, hasta]);

  // Carga inicial: los últimos 200
  useEffect(() => {
    const t = setTimeout(() => { void cargar(1, '', ''); }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // La pantalla sigue montada al navegar: al volver a ella (o a la ventana) se
  // vuelve a leer, así aparece el crédito que se acaba de pagar
  useAlCambiarStock(() => { void cargar(page); }, { ruta: '/creditos/realizados' });

  const aplicarRango = (d: string, h: string) => { setDesde(d); setHasta(h); void cargar(1, d, h); };
  const limpiar = () => { setDesde(''); setHasta(''); void cargar(1, '', ''); };

  const totalPagado = creditos.reduce((s, c) => s + Number(c.totalPagado), 0);
  const totalDevuelto = creditos.reduce((s, c) => s + Number(c.totalDevuelto), 0);

  const labelFecha = desde && hasta
    ? desde === hasta ? desde : `${desde} → ${hasta}`
    : desde ? `Desde ${desde}` : `Últimos ${LIMITE} créditos pagados`;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.black }}>Créditos realizados</div>
        <div style={{ color: BRAND.gray600, fontSize: 14, marginTop: 4 }}>
          Créditos ya pagados, el último pagado primero. Filtra por la fecha de pago y revisa productos, pagos y devoluciones.
        </div>
      </div>

      <div style={{ ...S.card, display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative' }}>
          <label style={S.label}>Rango de fechas</label>
          <button onClick={() => setShowCal((s) => !s)}
            style={{ ...S.input, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', background: BRAND.white, minWidth: 220 }}>
            <i className="ti ti-calendar" style={{ color: BRAND.gray600 }} />
            {labelFecha}
          </button>
          {showCal && <Calendario desde={desde} hasta={hasta} onChange={aplicarRango} onClose={() => setShowCal(false)} />}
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

      {!loading && creditos.length > 0 && (
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
          {[
            { label: 'Total cobrado', value: fmtMoney(totalPagado) },
            { label: 'Créditos pagados', value: String(creditos.length) },
            { label: 'Devuelto', value: fmtMoney(totalDevuelto) },
          ].map((stat) => (
            <div key={stat.label} style={{ background: BRAND.white, border: `1px solid ${BRAND.gray200}`, borderRadius: 10, padding: '14px 20px', flex: '1 1 180px' }}>
              <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase' }}>{stat.label}</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: BRAND.black }}>{stat.value}</div>
            </div>
          ))}
        </div>
      )}

      <div style={S.card}>
        {loading && <div style={{ textAlign: 'center', padding: 48, color: BRAND.gray600 }}>Cargando créditos…</div>}
        {!loading && creditos.length === 0 && !error && (
          <div style={{ textAlign: 'center', padding: 48, color: BRAND.gray600 }}>
            <i className="ti ti-receipt-off" style={{ fontSize: 36, display: 'block', marginBottom: 8 }} />
            <div style={{ fontWeight: 600 }}>Sin créditos pagados para este período</div>
          </div>
        )}
        {!loading && creditos.length > 0 && (
          <>
            <TableWrap etiqueta="Créditos realizados">
              <table style={S.table}>
                <thead>
                  <tr>
                    {['Código crédito', 'Cliente', 'Fecha del crédito', 'Pagado el', 'Vendedor', 'Total', 'Estado', ''].map((h) => (
                      <th key={h} style={S.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {creditos.map((c, i) => (
                    <tr key={c.codCre} onClick={() => setSel(c.codCre)}
                      style={{ background: i % 2 === 0 ? BRAND.white : BRAND.gray50, cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#eef4ff')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? BRAND.white : BRAND.gray50)}>
                      <td style={{ ...S.td, fontFamily: 'monospace', fontSize: 12, color: BRAND.gray600 }}>{c.codCre}</td>
                      <td style={{ ...S.td, maxWidth: 220 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombreCliente(c)}</div>
                      </td>
                      <td style={{ ...S.td, fontSize: 12, whiteSpace: 'nowrap' }}>{fmtDate(c.fecInicio)}</td>
                      <td style={{ ...S.td, fontSize: 12, whiteSpace: 'nowrap' }}>{c.fechaPago ? fmtDate(c.fechaPago) : '—'}</td>
                      <td style={{ ...S.td, fontSize: 12 }}>{c.nomVendedor || c.codUsu}</td>
                      <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>
                        {fmtMoney(Number(c.total) - Number(c.totalDevuelto))}
                        {Number(c.totalDevuelto) > 0 && (
                          <div style={{ fontSize: 10, color: BRAND.red, fontWeight: 600 }}>-{fmtMoney(Number(c.totalDevuelto))} dev.</div>
                        )}
                      </td>
                      <td style={S.td}>{estadoCreditoBadge(c.estado)}</td>
                      <td style={{ ...S.td, textAlign: 'center' }}><i className="ti ti-chevron-right" style={{ color: BRAND.gray400, fontSize: 16 }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
            {meta && (
              <Pagination page={page} totalPages={meta.totalPages} total={meta.total} onPage={(p) => void cargar(p)} etiqueta="créditos" />
            )}
          </>
        )}
      </div>

      {sel && <DetalleCredito codCre={sel} onClose={() => setSel(null)} />}
    </div>
  );
}
