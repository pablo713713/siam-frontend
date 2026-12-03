import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { DocumentoKardexModal, type TipoDocumentoKardex } from '../components/kardex/DocumentoKardexModal';
import { BRAND, S, btnStyle, badgeStyle, UI_CLS } from '../components/ui/tokens';
import { TableWrap } from '../components/ui/TableWrap';
import type { Almacen, Producto, AdvancedSearchParams } from '../types';
import css from './Kardex.module.css';

interface InfoProducto {
  codSiam: string;
  codFabrica: string;
  idFab: number;
  descripcion: string;
  marca: string;
}

interface Movimiento {
  fecha: string;
  idFab: number;
  codigo: string;
  descripcion: string;
  entrada: number;
  salida: number;
  /** Existencia del almacén después de este movimiento. */
  existencia: number;
  /** El otro almacén (origen de una entrada / destino de una salida); null si no hay. */
  sucursal: string | null;
  usuario: string;
  /** Cliente de ventas y créditos; vacío en remisiones e inventarios. */
  cliente: string | null;
  observacion: string;
  tipoDoc?: TipoDocumentoKardex | null;  // documento que se abre al hacer clic
  documento?: string | null;
}

const PERIODOS = [
  { label: 'Todo', value: '' },
  { label: 'Último año', value: () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toISOString().split('T')[0]; } },
  { label: 'Último mes', value: () => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().split('T')[0]; } },
  { label: 'Última semana', value: () => { const d = new Date(); d.setDate(d.getDate() - 7); return d.toISOString().split('T')[0]; } },
];

const LIMIT = 200;

export function Kardex() {
  // Documento abierto en la ventana de detalle (clic en un movimiento)
  const [docAbierto, setDocAbierto] = useState<{ tipo: TipoDocumentoKardex; codigo: string } | null>(null);
  // --- Búsqueda de producto ---
  const [q, setQ]               = useState('');
  const [codigo, setCodigo]     = useState('');
  const [results, setResults]   = useState<Producto[]>([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(false);
  const [searched, setSearched] = useState(false);

  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchId = useRef(0);
  // Con un producto abierto, los resultados se muestran como lista superpuesta
  // bajo el buscador (como Google) y se cierran al hacer clic fuera
  const [sugerenciasAbiertas, setSugerenciasAbiertas] = useState(false);
  const cajaBusqueda = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sugerenciasAbiertas) return;
    const alClicFuera = (e: MouseEvent) => {
      if (cajaBusqueda.current && !cajaBusqueda.current.contains(e.target as Node)) setSugerenciasAbiertas(false);
    };
    const alEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') setSugerenciasAbiertas(false); };
    document.addEventListener('mousedown', alClicFuera);
    document.addEventListener('keydown', alEscape);
    return () => {
      document.removeEventListener('mousedown', alClicFuera);
      document.removeEventListener('keydown', alEscape);
    };
  }, [sugerenciasAbiertas]);

  // --- Producto seleccionado + kardex ---
  const [productoSel, setProductoSel]     = useState<Producto | null>(null);
  const [info, setInfo]                   = useState<InfoProducto | null>(null);
  const [movimientos, setMovimientos]     = useState<Movimiento[]>([]);
  const [loadingKardex, setLoadingKardex] = useState(false);
  const [almacenes, setAlmacenes]         = useState<Almacen[]>([]);
  const [errorAlmacenes, setErrorAlmacenes] = useState('');

  // Cada almacén tiene su propio kardex: siempre se ve uno (no hay "todos")
  const [codSuc, setCodSuc]         = useState('');
  const [almacenesCargados, setAlmacenesCargados] = useState(false);
  const [stockActual, setStockActual] = useState<number | null>(null);
  const [periodoSel, setPeriodoSel] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');

  useEffect(() => {
    // Solo los almacenes cuyo kardex puede ver el usuario (Administrador: todos)
    api.get<Almacen[]>('/productos/kardex/almacenes')
      .then(({ data }) => {
        const lista = Array.isArray(data) ? data : [];
        setAlmacenes(lista);
        setCodSuc((actual) => actual || lista[0]?.codSuc || '');
      })
      .catch(() => setErrorAlmacenes('No se pudieron cargar los almacenes.'))
      .finally(() => setAlmacenesCargados(true));
  }, []);

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    if (!q.trim() && !codigo.trim()) { setResults([]); setTotal(0); setSearched(false); return; }
    debounce.current = setTimeout(() => { search(); }, 350);
    return () => { if (debounce.current) clearTimeout(debounce.current); };
  }, [q, codigo]);

  const search = async () => {
    const id = ++searchId.current;
    setLoading(true); setSearched(true);
    const params: AdvancedSearchParams = { page: 1, limit: LIMIT };
    if (q.trim())      params.q      = q.trim();
    if (codigo.trim()) params.codigo = codigo.trim();
    try {
      const { data } = await api.get('/productos/search/advanced', { params });
      if (id !== searchId.current) return; // llegó tarde: ya hay una búsqueda más nueva en curso
      if (Array.isArray(data)) { setResults(data); setTotal(data.length); }
      else { setResults(data.data ?? data.items ?? []); setTotal(data.total ?? 0); }
    } catch {
      if (id !== searchId.current) return;
      setResults([]); setTotal(0);
    } finally {
      if (id === searchId.current) setLoading(false);
    }
  };

  const clear = () => {
    setQ(''); setCodigo(''); setResults([]); setTotal(0); setSearched(false);
    cerrarKardex();
  };

  // El kardex es de un código de fábrica (ID_FAB), no del producto agrupado:
  // en el legacy un producto junta derecho/izquierdo y varias marcas.
  const cargarKardex = async (prod: Pick<Producto, 'id' | 'idFab'>, suc = codSuc, fecha = fechaDesde) => {
    if (!suc) return;
    setLoadingKardex(true);
    try {
      const params: Record<string, string> = { codSuc: suc };
      if (prod.idFab) params.idFab = String(prod.idFab);
      if (fecha) params.fechaDesde = fecha;

      const { data } = await api.get(`/productos/${prod.id}/kardex-almacen`, { params });
      setInfo(data.info);
      setMovimientos(data.movimientos ?? []);
      setStockActual(typeof data.stockActual === 'number' ? data.stockActual : null);
    } catch {
      setInfo(null); setMovimientos([]); setStockActual(null);
    } finally {
      setLoadingKardex(false);
    }
  };

  const seleccionarProducto = (p: Producto) => {
    setSugerenciasAbiertas(false);
    setProductoSel(p);
    setPeriodoSel(''); setFechaDesde('');
    cargarKardex(p, codSuc, '');
  };

  // Se mantiene el almacén elegido para el siguiente producto
  const cerrarKardex = () => {
    setProductoSel(null); setInfo(null); setMovimientos([]); setStockActual(null);
    setPeriodoSel(''); setFechaDesde('');
  };

  const seleccionarPeriodo = (periodo: typeof PERIODOS[0]) => {
    if (!productoSel) return;
    setPeriodoSel(periodo.label);
    const fecha = typeof periodo.value === 'function' ? periodo.value() : periodo.value;
    setFechaDesde(fecha);
    cargarKardex(productoSel, codSuc, fecha);
  };

  const seleccionarAlmacen = (suc: string) => {
    if (!productoSel) return;
    setCodSuc(suc);
    cargarKardex(productoSel, suc, fechaDesde);
  };

  const formatFecha = (f: string) => {
    const d = new Date(f);
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const getNomSuc = (cod: string) => almacenes.find((a) => a.codSuc === cod)?.nomSuc ?? cod;

  if (almacenesCargados && !errorAlmacenes && almacenes.length === 0) {
    return (
      <div>
        <div className={css.header}>
          <h1 className={css.title}>Kardex</h1>
        </div>
        <div style={{ ...S.card, borderLeft: `4px solid ${BRAND.amber}`, background: BRAND.amberSubtle, fontSize: 13 }}>
          No tienes almacenes asignados para ver el kardex. Pide al administrador que te los asigne en
          <strong> Asignar Rol → Kardex que puede ver</strong>.
        </div>
      </div>
    );
  }

  return (
    <div>
      {}
      <div className={css.header}>
        <h1 className={css.title}>Kardex</h1>
        <p className={css.subtitle}>Movimientos de un producto en un almacén: cada almacén tiene su propio kardex</p>
      </div>

      {}
      <div className={css.filtersCard}>
        <div className={css.filtersRow}>
          <div className={css.filterGroup} ref={cajaBusqueda} style={{ position: 'relative' }}>
            <label className={css.filterLabel} htmlFor="kardex-search-q">Nombre / descripcion</label>
            <input id="kardex-search-q" style={S.input} value={q} autoComplete="off"
              onChange={(e) => { setQ(e.target.value); setSugerenciasAbiertas(true); }}
              onFocus={() => { if (q.trim()) setSugerenciasAbiertas(true); }}
              onKeyDown={(e) => {
                // Enter abre el primer resultado
                if (e.key === 'Enter' && productoSel && results[0]) { e.preventDefault(); seleccionarProducto(results[0]); }
              }}
              placeholder="Buscar producto por nombre o descripcion"
              role="combobox" aria-expanded={!!productoSel && sugerenciasAbiertas} aria-controls="kardex-sugerencias"
            />
            {productoSel && sugerenciasAbiertas && q.trim() && (
              <div
                id="kardex-sugerencias" role="listbox"
                style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50, marginTop: 4,
                  background: BRAND.white, border: `1px solid ${BRAND.gray200}`, borderRadius: 8,
                  boxShadow: '0 10px 28px rgba(0,0,0,0.12)', maxHeight: 360, overflowY: 'auto',
                }}
              >
                {loading && <div style={{ padding: '10px 14px', fontSize: 13, color: BRAND.gray600 }}>Buscando…</div>}
                {!loading && results.length === 0 && (
                  <div style={{ padding: '10px 14px', fontSize: 13, color: BRAND.gray600 }}>Sin resultados.</div>
                )}
                {!loading && results.slice(0, 12).map((p) => (
                  <button
                    key={p.id} type="button" role="option" aria-selected={productoSel?.id === p.id}
                    onClick={() => seleccionarProducto(p)}
                    onMouseEnter={(e) => (e.currentTarget.style.background = BRAND.gray50)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = productoSel?.id === p.id ? '#f3f8ff' : 'transparent')}
                    style={{
                      display: 'block', width: '100%', textAlign: 'left', padding: '8px 14px', cursor: 'pointer',
                      border: 0, borderBottom: `1px solid ${BRAND.gray100}`,
                      background: productoSel?.id === p.id ? '#f3f8ff' : 'transparent',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13, color: BRAND.black }}>{p.codFab ?? '—'}</div>
                    <div style={{ fontSize: 11, color: BRAND.gray600 }}>
                      {p.descPro ?? '—'} · {p.marca ?? '—'}{p.codPro ? ` · ${p.codPro}` : ''}
                    </div>
                  </button>
                ))}
                {!loading && total > 12 && (
                  <button
                    type="button" onClick={() => { setSugerenciasAbiertas(false); cerrarKardex(); }}
                    style={{ display: 'block', width: '100%', padding: '8px 14px', border: 0, background: BRAND.gray50, cursor: 'pointer', fontSize: 12, fontWeight: 600, color: BRAND.gray700 }}
                  >
                    Ver los {total} resultados
                  </button>
                )}
              </div>
            )}
          </div>
          <div className={css.filterActions}>
            {(q || codigo) && (
              <button className={UI_CLS.btnTouch} style={btnStyle('ghost')} onClick={clear}>
                <i className="ti ti-x" aria-hidden="true" /> Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      {}
      {searched && !productoSel && (
        <div className={css.tableCard}>
          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${BRAND.gray100}`,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>Resultados</span>
            {!loading && (
              <span style={badgeStyle('gray')}>{total} producto{total !== 1 ? 's' : ''}</span>
            )}
          </div>

          {loading && (
            <div className={css.emptyState}>
              <span className={css.emptyIcon} aria-hidden="true"><i className="ti ti-loader" /></span>
              <span className={css.emptyText}>Buscando...</span>
            </div>
          )}

          {!loading && results.length === 0 && (
            <div className={css.emptyState}>
              <span className={css.emptyIcon} aria-hidden="true"><i className="ti ti-search-off" /></span>
              <span className={css.emptyText}>No se encontraron productos con los filtros aplicados.</span>
            </div>
          )}

          {!loading && results.length > 0 && (
            <div className={css.tableWrap}>
              <table style={S.table}>
                <thead>
                  <tr>
                    <th style={S.th}>Cod. SIAM</th>
                    <th style={S.th}>Cod. Fabrica</th>
                    <th style={S.th}>Marca</th>
                    <th style={S.th}>Descripcion</th>
                    <th style={S.th}>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => seleccionarProducto(p)}
                      className={css.tableRow}
                    >
                      <td style={{ ...S.td, fontSize: 12, color: BRAND.gray600 }}>{p.codPro ?? '—'}</td>
                      <td style={{ ...S.td, fontSize: 12, fontWeight: 600 }}>{p.codFab ?? '—'}</td>
                      <td style={S.td}>{p.marca ?? '—'}</td>
                      <td style={{ ...S.td, maxWidth: 320 }}>{p.descPro}</td>
                      <td style={S.td}>
                        <span style={badgeStyle(p.estado === 'A' ? 'green' : 'red')}>
                          {p.estado === 'A' ? 'Activo' : p.estado ?? '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {}
      {productoSel && (
        <>
          {errorAlmacenes && <div style={S.errorBanner} role="alert">{errorAlmacenes}</div>}
          <div style={{ marginBottom: 16 }}>
            <button className={UI_CLS.btnTouch} style={btnStyle()} onClick={cerrarKardex}>
              <i className="ti ti-arrow-left" aria-hidden="true" />
              Volver a la busqueda
            </button>
          </div>

          {}
          <div style={S.card}>
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 16, alignItems: 'start',
            }}>
              {}
              <div>
                <div style={{ ...S.cardTitle, marginBottom: 12 }}>Filtros</div>

                {}
                <div style={S.formGroup}>
                  <label style={S.label}>Mostrar kardex desde</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {PERIODOS.map((p) => (
                      <button
                        key={p.label}
                        className={UI_CLS.btnTouch}
                        onClick={() => seleccionarPeriodo(p)}
                        style={{
                          padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                          cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                          border: `1px solid ${periodoSel === p.label ? BRAND.red : BRAND.gray200}`,
                          background: periodoSel === p.label ? '#ffeaea' : BRAND.white,
                          color: periodoSel === p.label ? BRAND.red : BRAND.black,
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <label style={{ ...S.label, marginBottom: 0 }}>Fecha personalizada:</label>
                    <input
                      type="date"
                      style={{ ...S.input, width: 'auto' }}
                      value={fechaDesde}
                      onChange={(e) => {
                        setFechaDesde(e.target.value);
                        setPeriodoSel('');
                        if (productoSel) cargarKardex(productoSel, codSuc, e.target.value);
                      }}
                    />
                  </div>
                </div>

                {}
                <div style={S.formGroup}>
                  <label style={S.label}>Mostrar kardex de almacén</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {almacenes.map((a) => (
                      <button
                        key={a.codSuc}
                        className={UI_CLS.btnTouch}
                        onClick={() => seleccionarAlmacen(a.codSuc)}
                        style={{
                          padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                          cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                          border: `1px solid ${codSuc === a.codSuc ? BRAND.red : BRAND.gray200}`,
                          background: codSuc === a.codSuc ? '#ffeaea' : BRAND.white,
                          color: codSuc === a.codSuc ? BRAND.red : BRAND.black,
                        }}
                      >
                        {a.nomSuc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {}
              <div style={{
                background: BRAND.gray50, borderRadius: 8,
                padding: 16, border: `1px solid ${BRAND.gray200}`,
              }}>
                <div style={{ ...S.cardTitle, marginBottom: 12 }}>Producto</div>
                {info ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {[
                      { label: 'Cód. SIAM',    value: info.codSiam },
                      { label: 'Cód. Fábrica', value: info.codFabrica },
                      { label: 'ID Fábrica',   value: String(info.idFab) },
                      { label: 'Descripción',  value: info.descripcion },
                      { label: 'Marca',        value: info.marca },
                    ].map(({ label, value }) => (
                      <div key={label} style={{ display: 'flex', gap: 8 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: BRAND.gray400, minWidth: 100, textTransform: 'uppercase' }}>
                          {label}
                        </span>
                        <span style={{ fontSize: 13, color: BRAND.black, fontWeight: 500 }}>
                          {value ?? '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: BRAND.gray400 }}>Cargando…</div>
                )}
              </div>
            </div>
          </div>

          {}
          <div style={S.card}>
            <div style={{
              display: 'flex', alignItems: 'center',
              justifyContent: 'space-between', marginBottom: 16,
            }}>
              <div style={S.cardTitle}>
                Kardex de {getNomSuc(codSuc)}
                {stockActual !== null && (
                  <span style={{ fontSize: 12, fontWeight: 600, color: BRAND.gray600, marginLeft: 10 }}>
                    Existencia actual: <strong style={{ color: BRAND.black }}>{stockActual}</strong>
                  </span>
                )}
              </div>
              <span style={badgeStyle('gray')}>
                {movimientos.length} registro{movimientos.length !== 1 ? 's' : ''}
              </span>
            </div>

            {loadingKardex && (
              <div style={{ color: BRAND.gray600, fontSize: 13 }}>Cargando movimientos…</div>
            )}

            {!loadingKardex && movimientos.length === 0 && (
              <div style={{ textAlign: 'center', padding: '32px 0', color: BRAND.gray600 }}>
                <i className="ti ti-clipboard-off" style={{ fontSize: 32, display: 'block', marginBottom: 8 }} aria-hidden="true" />
                No hay movimientos para los filtros seleccionados.
              </div>
            )}

            {!loadingKardex && movimientos.length > 0 && (
              <TableWrap etiqueta="Movimientos del kardex">
                <table style={S.table}>
                  <thead>
                    <tr>
                      <th style={S.th}>Fecha</th>
                      <th style={S.th}>N° documento</th>
                      <th style={S.th}>Descripción</th>
                      <th style={{ ...S.th, textAlign: 'center' }}>Entrada</th>
                      <th style={{ ...S.th, textAlign: 'center' }}>Salida</th>
                      <th style={{ ...S.th, textAlign: 'center' }}>Existencia</th>
                      <th style={S.th} title="De dónde vino (entrada) o a dónde fue (salida)">Origen / destino</th>
                      <th style={S.th}>Cliente</th>
                      <th style={S.th}>Usuario</th>
                      <th style={S.th}>Observación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimientos.map((m, i) => (
                      <tr
                        key={i}
                        onClick={() => m.tipoDoc && m.documento && setDocAbierto({ tipo: m.tipoDoc, codigo: m.documento })}
                        title={m.tipoDoc && m.documento ? 'Ver el detalle del documento' : undefined}
                        onMouseEnter={(e) => (e.currentTarget.style.background = BRAND.gray50)}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        style={{ transition: 'background 0.1s', cursor: m.tipoDoc && m.documento ? 'pointer' : 'default' }}
                      >
                        <td style={{ ...S.td, fontSize: 12, whiteSpace: 'nowrap' }}>{formatFecha(m.fecha)}</td>
                        <td style={{ ...S.td, fontSize: 12, fontFamily: 'monospace' }}>{m.documento ?? '—'}</td>
                        <td style={S.td}>
                          <span style={badgeStyle(
                            m.descripcion === 'REMISION DE INGRESO' ? 'green' :
                            m.descripcion === 'REMISION DE SALIDA' ? 'red' : 'gray'
                          )}>
                            {m.descripcion}
                          </span>
                        </td>
                        <td style={{ ...S.td, textAlign: 'center', fontWeight: 700, color: m.entrada > 0 ? '#1a7a40' : BRAND.gray400 }}>
                          {m.entrada > 0 ? m.entrada : '—'}
                        </td>
                        <td style={{ ...S.td, textAlign: 'center', fontWeight: 700, color: m.salida > 0 ? BRAND.red : BRAND.gray400 }}>
                          {m.salida > 0 ? m.salida : '—'}
                        </td>
                        <td style={{ ...S.td, textAlign: 'center', fontWeight: 700 }}>{m.existencia}</td>
                        <td style={{ ...S.td, fontSize: 12 }}>
                          {m.sucursal ? getNomSuc(m.sucursal) : <span style={{ color: BRAND.gray400 }}>—</span>}
                        </td>
                        <td style={{ ...S.td, fontSize: 12 }}>
                          {m.cliente || <span style={{ color: BRAND.gray400 }}>—</span>}
                        </td>
                        <td style={{ ...S.td, fontSize: 12 }}>{m.usuario}</td>
                        <td style={{ ...S.td, fontSize: 12, maxWidth: 250, color: BRAND.gray600 }}>
                          {m.observacion || <span style={{ color: BRAND.gray400 }}>—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            )}
          </div>
        </>
      )}
      {docAbierto && (
        <DocumentoKardexModal tipo={docAbierto.tipo} codigo={docAbierto.codigo} onClose={() => setDocAbierto(null)} />
      )}
    </div>
  );
}
