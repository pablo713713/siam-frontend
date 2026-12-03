import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle, badgeStyle } from '../components/ui/tokens';
import type { Producto, AdvancedSearchParams, ProductoDetalle } from '../types';
import { useAuth } from '../context/AuthContext';
import { EditarProductoModal } from '../components/productos/EditarProductoModal';
import css from './Busqueda.module.css';
import { fmtBs, useDolarParalelo } from '../utils/precios';
import { agregarAlCarrito, useCarritoBusqueda } from '../utils/carritoBusqueda';
import { IconoCarritoCheck, IconoCarritoMas } from '../components/ui/Iconos';
import type { ColumnaOrdenBusqueda } from '../types';

type Orden = { col: ColumnaOrdenBusqueda; dir: 'asc' | 'desc' };
/** Por defecto la búsqueda se ordena por código de fábrica. */
const ORDEN_DEFECTO: Orden = { col: 'codFab', dir: 'asc' };

interface BusquedaProps {
  quickSearch?: string;
  setQuickSearch?: (q: string) => void;
}

interface ResumenProducto {
  idFab: number;
  stockMotorZone: number;
  totalStock: number;
  porAlmacen: {
    codSuc: string;
    nomSuc: string;
    cantidad: number;
  }[];
}
const LIMIT = 200;

export function Busqueda({ quickSearch = '', setQuickSearch }: BusquedaProps) {
  const [q, setQ]               = useState(quickSearch);
  const [codigo, setCodigo]     = useState('');
  const [results, setResults]   = useState<Producto[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(false);
  const [searched, setSearched] = useState(false);
  const { usuario } = useAuth();
  // Editar productos: solo Administrador (el backend también lo exige)
  const esAdmin = usuario?.roles?.includes('Administrador') ?? false;
  // Precios en Bs: los de la BD están en dólares × dólar paralelo vigente
  const { tipoCambio, error: errorTc } = useDolarParalelo();
  const puedeVender = usuario?.roles?.some((r) => r === 'Vendedor' || r === 'Administrador') ?? false;
  const enCarrito = new Set(useCarritoBusqueda().map((i) => i.idFab));
  const [editando, setEditando] = useState(false);
  const [orden, setOrden] = useState<Orden>(ORDEN_DEFECTO);
  const [aviso, setAviso] = useState('');

  const [productoSel, setProductoSel]         = useState<Producto | null>(null);
  const [resumen, setResumen]                 = useState<ResumenProducto | null>(null);
  const [loadingResumen, setLoadingResumen]   = useState(false);

  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { if (quickSearch) setQ(quickSearch); }, [quickSearch]);

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    if (!q.trim() && !codigo.trim()) { setResults([]); setTotal(0); setSearched(false); return; }
    debounce.current = setTimeout(() => { search(1); }, 350);
    return () => { if (debounce.current) clearTimeout(debounce.current); };
  }, [q, codigo]);

  const search = async (targetPage = 1, o: Orden = orden) => {
    setLoading(true); setSearched(true);
    const params: AdvancedSearchParams = { page: targetPage, limit: LIMIT, orden: o.col, dir: o.dir };
    if (q.trim())      params.q      = q.trim();
    if (codigo.trim()) params.codigo = codigo.trim();
    try {
      const { data } = await api.get('/productos/search/advanced', { params });
      if (Array.isArray(data)) { setResults(data); setTotal(data.length); }
      else { setResults(data.data ?? data.items ?? []); setTotal(data.total ?? 0); }
      setPage(targetPage);
    } catch {
      setResults([]); setTotal(0);
    } finally { setLoading(false); }
  };

  // Clic en la cabecera: ordena por esa columna (de nuevo clic: invierte el orden).
  // Lo ordena la API, así el orden vale para todos los resultados y no solo esta página.
  const ordenarPor = (col: ColumnaOrdenBusqueda) => {
    const nuevo: Orden = { col, dir: orden.col === col && orden.dir === 'asc' ? 'desc' : 'asc' };
    setOrden(nuevo);
    if (q.trim() || codigo.trim()) void search(1, nuevo);
  };

  const cabeceraOrden = (col: ColumnaOrdenBusqueda, texto: string) => {
    const activa = orden.col === col;
    return (
      <th
        style={{ ...S.th, padding: 0 }}
        aria-sort={activa ? (orden.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      >
        <button
          type="button"
          onClick={() => ordenarPor(col)}
          title={`Ordenar por ${texto.toLowerCase()}`}
          style={{
            all: 'unset', boxSizing: 'border-box', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
            width: '100%', padding: (S.th.padding as string | undefined) ?? '10px 12px',
            color: activa ? BRAND.black : 'inherit', fontWeight: activa ? 800 : 'inherit',
          }}
        >
          {texto}
          <span aria-hidden="true" style={{ fontSize: 10, color: activa ? BRAND.red : BRAND.gray400 }}>
            {activa ? (orden.dir === 'asc' ? '▲' : '▼') : '↕'}
          </span>
        </button>
      </th>
    );
  };

  const clear = () => {
    setQ(''); setCodigo(''); setResults([]); setTotal(0);
    setSearched(false); setPage(1); setProductoSel(null); setResumen(null);
    setQuickSearch?.('');
  };

  const seleccionarProducto = async (p: Producto) => {
    setProductoSel(p); setLoadingResumen(true); setResumen(null);
    try {
      const { data } = await api.get(`/productos/stock-fab/${p.idFab}`);
      setResumen(data);
    } catch {
      setResumen(null);
    } finally { setLoadingResumen(false); }
  };

  const cerrarPanel = () => { setProductoSel(null); setResumen(null); };

  // Tras editar: refleja los datos nuevos en la tabla y en el panel sin volver a buscar.
  // La selección se actualiza con el MISMO objeto del nuevo arreglo para que el
  // resaltado (que es por referencia, fila a fila) siga coincidiendo tras editar.
  const productoEditado = (p: ProductoDetalle, mensaje: string) => {
    const actualizar = (r: Producto): Producto => r.idFab !== p.idFab ? r : {
      ...r,
      descPro: p.descPro, marca: p.marca, modelo: p.modelo, codigo: p.codigoTipo,
      barra: p.barra, codAnt: p.codAnt,
      plisPro: p.plisPro, pminPro: p.pminPro, pmayPro: p.pmayPro,
      plisBs: p.plisBs, pminBs: p.pminBs, pmayBs: p.pmayBs,
    };
    const nuevos = results.map(actualizar);
    const idxSel = productoSel ? results.indexOf(productoSel) : -1;
    setResults(nuevos);
    if (productoSel) setProductoSel(idxSel >= 0 ? nuevos[idxSel] : actualizar(productoSel));
    setEditando(false);
    setAviso(mensaje);
    setTimeout(() => setAviso(''), 6000);
  };
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div style={{ paddingBottom: productoSel ? 200 : 0, transition: 'padding-bottom 0.3s' }}>
      {}
      <div className={css.header}>
        <h1 className={css.title}>Busqueda avanzada</h1>
        <p className={css.subtitle}>Productos — Inventario Maximport</p>
      </div>

      {}
      <div className={css.filtersCard}>
        <div className={css.filtersRow}>
          <div className={css.filterGroup}>
            <label className={css.filterLabel} htmlFor="search-q">Nombre / descripcion</label>
            <input id="search-q" style={S.input} value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por nombre o descripcion"
            />
          </div>
          <div className={css.filterActions}>
            {(q || codigo) && (
              <button style={btnStyle('ghost')} onClick={clear}>
                <i className="ti ti-x" aria-hidden="true" /> Limpiar
              </button>
            )}
          </div>
        </div>
      </div>

      {aviso && <div style={S.successBanner} role="status">{aviso}</div>}
      {errorTc && <div style={S.errorBanner} role="alert">{errorTc} Los precios no se pueden mostrar en Bs.</div>}

      {}
      {searched && (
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
            <>
              <div className={css.tableWrap}>
                <table style={S.table}>
                  <thead>
                    <tr>
                      {cabeceraOrden('codFab', 'Cod. Fabrica')}
                      {cabeceraOrden('marca', 'Marca')}
                      {cabeceraOrden('descPro', 'Descripcion')}
                      <th style={{ ...S.th, textAlign: 'right' }}>P. Fact</th>
                      <th style={{ ...S.th, textAlign: 'right' }}>P. Detalle</th>
                      <th style={{ ...S.th, textAlign: 'right' }}>P. Mayor</th>
                      {/* El costo (CIIF) solo lo ve el administrador */}
                      {esAdmin && <th style={{ ...S.th, textAlign: 'right' }}>P. CIIF</th>}
                      <th style={S.th}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Resaltado por REFERENCIA exacta (productoSel === p):
                        solo la fila clickeada, nunca un grupo por id/descripción */}
                    {results.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => seleccionarProducto(p)}
                        className={`${css.tableRow} ${productoSel === p ? css.tableRowSelected : ''}`}
                      >
                        {/* El código de fábrica es el dato principal: va resaltado */}
                        <td style={{ ...S.td, fontWeight: 700, whiteSpace: 'nowrap' }}>{p.codFab ?? '—'}</td>
                        <td style={S.td}>{p.marca ?? '—'}</td>
                        <td style={{ ...S.td, fontSize: 12, maxWidth: 280 }}>{p.descPro}</td>
                        <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtBs(p.plisPro, tipoCambio)}</td>
                        <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtBs(p.pminPro, tipoCambio)}</td>
                        <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtBs(p.pmayPro, tipoCambio)}</td>
                        {esAdmin && <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtBs(p.ciffSus, tipoCambio)}</td>}
                        <td style={S.td} onClick={(e) => e.stopPropagation()}>
                          {puedeVender && (() => {
                            const agregado = !!p.idFab && enCarrito.has(p.idFab);
                            const sinPrecio = !p.idFab || !(Number(p.pmayPro) > 0 || Number(p.plisPro) > 0);
                            return (
                              <button
                                style={{
                                  ...btnStyle(agregado ? 'secondary' : 'primary', 'sm'),
                                  width: 36, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0,
                                  ...(agregado ? { color: '#1a7a40', background: '#eaf7ee' } : {}),
                                }}
                                disabled={agregado || sinPrecio}
                                title={agregado ? 'Ya está en el carrito' : sinPrecio ? 'Sin precio' : 'Agregar al carrito'}
                                aria-label={agregado ? `${p.descPro} ya está en el carrito` : `Agregar ${p.descPro} al carrito`}
                                onClick={(e) => { e.stopPropagation(); agregarAlCarrito(p); }}
                              >
                                {agregado ? <IconoCarritoCheck size={18} /> : <IconoCarritoMas size={18} />}
                              </button>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <Pagination page={page} totalPages={totalPages} total={total} onPage={search} />
              )}
            </>
          )}
        </div>
      )}

      {}
      {productoSel && (
        <div style={{
          position: 'fixed', bottom: 0, left: 'var(--sidebar-w, 220px)', right: 0,
          background: BRAND.white, borderTop: `2px solid ${BRAND.red}`,
          boxShadow: '0 -4px 24px rgba(0,0,0,0.12)',
          zIndex: 500, height: 200, display: 'flex', flexDirection: 'column',
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 20px', borderBottom: `1px solid ${BRAND.gray200}`,
            background: BRAND.gray50, flexShrink: 0,
          }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{productoSel.descPro}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {esAdmin && productoSel.idFab != null && (
                <button type="button" style={btnStyle('secondary', 'sm')} onClick={() => setEditando(true)}>
                  <i className="ti ti-edit" aria-hidden="true" /> Editar información
                </button>
              )}
              <button onClick={cerrarPanel} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: BRAND.gray600, fontSize: 18, padding: 4, lineHeight: 1,
              }} aria-label="Cerrar panel">x</button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', flex: 1, overflow: 'hidden' }}>
            {/* Stock */}
            <div style={{ padding: '12px 20px', borderRight: `1px solid ${BRAND.gray200}`, overflowY: 'auto' }}>
              <div style={S.sectionLabel}>Stock por almacen</div>
              {loadingResumen ? (
                <div style={{ fontSize: 12, color: BRAND.gray600 }}>Cargando...</div>
              ) : (
                <table style={{ ...S.table, fontSize: 12 }}>
                  <thead>
                    <tr>
                      <th style={{ ...S.th, fontSize: 11, padding: '6px 8px' }}>Sucursal</th>
                      <th style={{ ...S.th, fontSize: 11, padding: '6px 8px', textAlign: 'center' }}>Cant.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen && resumen.porAlmacen.length > 0 ? (
                      resumen.porAlmacen.map((s) => (
                        <tr key={s.codSuc}>
                          <td style={{ ...S.td, padding: '6px 8px', fontSize: 12 }}>{s.nomSuc}</td>
                          <td style={{ ...S.td, padding: '6px 8px', textAlign: 'center', fontWeight: 700,
                            color: BRAND.green }}>{s.cantidad}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={2} style={{ ...S.td, padding: '10px 8px', textAlign: 'center', color: BRAND.gray400 }}>
                          Sin stock en ningún almacén
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* Derecha — Detalle */}
            <div style={{ padding: '8px 20px', overflowY: 'auto' }}>
              <div style={S.sectionLabel}>Detalle del producto</div>
                {productoSel ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px' }}>
                    {[
                      { label: 'COD. FABRICA', value: productoSel.codFab },
                      { label: 'MARCA',        value: productoSel.marca },
                      { label: 'DESCRIPCION',  value: productoSel.descPro },
                    ].map(({ label, value }) => (
                      <div key={label}>
                        <div style={{ fontSize: 9, fontWeight: 700, color: BRAND.gray400, letterSpacing: 0.8, textTransform: 'uppercase' }}>{label}</div>
                        <div style={{ fontSize: 12, color: BRAND.black, fontWeight: 500 }}>{value ?? '—'}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: BRAND.gray400 }}>Sin datos</div>
                )}
            </div>
          </div>
        </div>
      )}

      {editando && productoSel?.idFab != null && (
        <EditarProductoModal
          idFab={productoSel.idFab}
          descripcion={productoSel.descPro}
          onClose={() => setEditando(false)}
          onGuardado={productoEditado}
        />
      )}
    </div>
  );
}

interface PaginationProps {
  page: number; totalPages: number; total: number;
  onPage: (p: number) => void;
}

function Pagination({ page, totalPages, total, onPage }: PaginationProps) {
  const pages: (number | '...')[] = [];
  const start = Math.max(1, page - 2);
  const end   = Math.min(totalPages, page + 2);
  if (start > 1) { pages.push(1); if (start > 2) pages.push('...'); }
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages) { if (end < totalPages - 1) pages.push('...'); pages.push(totalPages); }

  const base: React.CSSProperties = {
    width: 32, height: 32, borderRadius: 6, border: `1px solid ${BRAND.gray200}`,
    background: BRAND.white, color: BRAND.black, cursor: 'pointer',
    fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  };
  const active: React.CSSProperties = { ...base, background: BRAND.red, color: BRAND.white,
    border: `1px solid ${BRAND.red}`, fontWeight: 700 };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center',
      padding: '16px', borderTop: `1px solid ${BRAND.gray100}` }}>
      <button style={base} onClick={() => onPage(page - 1)} disabled={page === 1} aria-label="Pagina anterior">
        <i className="ti ti-chevron-left" aria-hidden="true" />
      </button>
      {pages.map((p, i) =>
        p === '...'
          ? <span key={i} style={{ padding: '0 4px', color: BRAND.gray400 }}>...</span>
          : <button key={i} style={p === page ? active : base} onClick={() => onPage(p as number)}>{p}</button>
      )}
      <button style={base} onClick={() => onPage(page + 1)} disabled={page === totalPages} aria-label="Pagina siguiente">
        <i className="ti ti-chevron-right" aria-hidden="true" />
      </button>
      <span style={{ fontSize: 12, color: BRAND.gray600, marginLeft: 8 }}>
        Pagina {page} de {totalPages} · {total} resultados
      </span>
    </div>
  );
}
