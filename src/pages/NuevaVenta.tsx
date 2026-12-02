import { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle } from '../components/ui/tokens';
import type { ClienteVenta, Producto } from '../types';
import { fmtBs, precioBaseBs, useDolarParalelo } from '../utils/precios';
import { PrecioEnteroInput } from '../components/ui/PrecioEnteroInput';

const COD_CLI_OCASIONAL = 1;
const COD_SUC_MOTORZONE = '00011';
// v2: los precios del carrito se guardan en Bs enteros (antes en USD)
const STORAGE_KEY = 'siam_carrito_v2';
const STORAGE_CLI = 'siam_cliente_venta';

interface StockAlmacen {
  codSuc: string;
  nomSuc: string;
  cantidad: number;
}

interface StockFab {
  idFab: number;
  stockMotorZone: number;
  totalStock: number;
  porAlmacen: StockAlmacen[];
}

interface ItemCarrito {
  idFab: number;
  codFab: string;
  descPro: string;
  cantidad: number;
  /** Precio de venta en Bs (entero). */
  precioUnitario: number;
  /** Precio Mayor en Bs redondeado hacia arriba: base del carrito y mínimo. */
  precioBase: number;
  /** cantidad × precioUnitario, en Bs. */
  importe: number;
  stockMotorZone: number;
  totalStock: number;
  stockPorAlmacen: StockAlmacen[];
  plisPro: number;
  pminPro: number;
  pmayPro: number;
}

function nuevoItem(p: Producto, stock: StockFab, tipoCambio: number | null): ItemCarrito {
  const base = precioBaseBs(p, tipoCambio);
  return {
    idFab: p.idFab!,
    codFab: p.codFab ?? '',
    descPro: p.descPro,
    cantidad: 1,
    precioUnitario: base,
    precioBase: base,
    importe: base,
    stockMotorZone: stock.stockMotorZone,
    totalStock: stock.totalStock,
    stockPorAlmacen: stock.porAlmacen,
    plisPro: p.plisPro ?? 0,
    pminPro: p.pminPro ?? 0,
    pmayPro: p.pmayPro ?? 0,
  };
}

export function NuevaVenta() {

  const [clienteSel, setClienteSel] = useState<ClienteVenta | null>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_CLI) ?? 'null'); } catch { return null; }
  });
  const [carrito, setCarrito] = useState<ItemCarrito[]>(() => {
    localStorage.removeItem('siam_carrito'); // carrito antiguo, con precios en USD
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'); } catch { return []; }
  });

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(carrito)); }, [carrito]);
  useEffect(() => { localStorage.setItem(STORAGE_CLI, JSON.stringify(clienteSel)); }, [clienteSel]);

  // Precio base (Mayor en Bs) según el dólar paralelo vigente. Si cambia el
  // dólar, el precio que seguía la base se actualiza y nunca queda bajo el mínimo.
  const tcRef = useRef<number | null>(null);
  const recalcularBases = (tc: number) => {
    tcRef.current = tc;
    setCarrito((prev) => {
      let cambio = false;
      const sig = prev.map((it) => {
        const base = precioBaseBs(it, tc);
        if (base === it.precioBase) return it;
        cambio = true;
        const sigueBase = it.precioUnitario === it.precioBase || it.precioUnitario < base;
        const precio = sigueBase ? base : it.precioUnitario;
        return { ...it, precioBase: base, precioUnitario: precio, importe: precio * it.cantidad };
      });
      return cambio ? sig : prev;
    });
  };
  const { tipoCambio, error: errorTc } = useDolarParalelo(recalcularBases);

  // Producto pendiente desde búsqueda
  useEffect(() => {
    const pendiente = localStorage.getItem('siam_producto_pendiente');
    if (!pendiente) return;
    localStorage.removeItem('siam_producto_pendiente');
    const p: Producto = JSON.parse(pendiente);
    if (!p.idFab || !(p.pmayPro || p.plisPro)) return;
    if (carrito.find((i) => i.idFab === p.idFab)) return;
    // El precio base se completa cuando llega el dólar paralelo (efecto de arriba)
    api.get<StockFab>(`/productos/stock-fab/${p.idFab}`).then(({ data }) => {
      setCarrito((prev) => [...prev, nuevoItem(p, data, tcRef.current)]);
    }).catch(() => {});
  }, []);

  const [queryCliente, setQueryCliente]       = useState('');
  const [clienteResults, setClienteResults]   = useState<ClienteVenta[]>([]);
  const [loadingCliente, setLoadingCliente]   = useState(false);
  const [queryProducto, setQueryProducto]     = useState('');
  const [productoResults, setProductoResults] = useState<Producto[]>([]);
  const [loadingProducto, setLoadingProducto] = useState(false);
  const [loading, setLoading]                 = useState(false);
  const [msg, setMsg]                         = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const [expandedStock, setExpandedStock]     = useState<number | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceCliente = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = (text: string, type: 'ok' | 'err' = 'ok') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 5000);
  };

  const buscarCliente = async (val: string) => {
    if (debounceCliente.current) clearTimeout(debounceCliente.current);
    if (!val.trim()) { setClienteResults([]); return; }
    setLoadingCliente(true);
    debounceCliente.current = setTimeout(async () => {
      try {
        const { data } = await api.get('/clientes/search', { params: { q: val.trim(), limit: 10 } });
        setClienteResults(data.data ?? []);
      } catch { setClienteResults([]); }
      finally { setLoadingCliente(false); }
    }, 400);
  };

  const seleccionarCliente = (c: ClienteVenta) => {
    setClienteSel(c);
    setClienteResults([]);
    setQueryCliente('');
  };

  const seleccionarOcasional = async () => {
    try {
      const { data } = await api.get<ClienteVenta>('/clientes/ocasional');
      seleccionarCliente(data);
    } catch (err: unknown) {
      const m = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      flash(m ?? 'No se pudo cargar el cliente ocasional.', 'err');
    }
  };

  const handleProductoChange = (val: string) => {
    setQueryProducto(val);
    if (debounce.current) clearTimeout(debounce.current);
    if (!val.trim()) { setProductoResults([]); return; }
    setLoadingProducto(true);
    debounce.current = setTimeout(async () => {
      try {
        const { data } = await api.get('/productos/search', { params: { q: val.trim(), limit: 8 } });
        setProductoResults(Array.isArray(data.data) ? data.data : []);
      } catch { setProductoResults([]); }
      finally { setLoadingProducto(false); }
    }, 400);
  };

  const agregarAlCarrito = async (p: Producto) => {
    if (!p.idFab || precioBaseBs(p, tipoCambio) <= 0) return;
    if (carrito.find((i) => i.idFab === p.idFab)) {
      flash('Este producto ya está en el carrito.', 'err');
      setQueryProducto(''); setProductoResults([]);
      return;
    }
    try {
      const { data } = await api.get<StockFab>(`/productos/stock-fab/${p.idFab}`);
      setCarrito((prev) => [...prev, nuevoItem(p, data, tipoCambio)]);
    } catch { flash('Error al obtener stock.', 'err'); }
    setQueryProducto(''); setProductoResults([]);
  };

  const cambiarCantidad = (idFab: number, nuevaCantidad: number) => {
    if (nuevaCantidad < 1) return;
    setCarrito((prev) => prev.map((item) => {
      if (item.idFab !== idFab) return item;
      return {
        ...item,
        cantidad: nuevaCantidad,
        importe: nuevaCantidad * item.precioUnitario,
      };
    }));
  };

  // Precio en Bs, solo enteros
  const cambiarPrecio = (idFab: number, nuevoPrecio: number) => {
    const precio = Math.max(0, Math.floor(nuevoPrecio));
    setCarrito((prev) => prev.map((item) => {
      if (item.idFab !== idFab) return item;
      return { ...item, precioUnitario: precio, importe: item.cantidad * precio };
    }));
  };

  const quitarDelCarrito = (idFab: number) => {
    setCarrito((prev) => prev.filter((i) => i.idFab !== idFab));
    if (expandedStock === idFab) setExpandedStock(null);
  };

  const getColorCantidad = (item: ItemCarrito) => {
    // Solo se vende desde MOTOR ZONE
    return item.cantidad <= item.stockMotorZone ? '#1a7a40' : BRAND.red;
  };

  const totalCarrito = carrito.reduce((sum, i) => sum + i.importe, 0);
  // El ajuste en % se mide sobre el precio Mayor (la base del carrito)
  const totalBase = carrito.reduce((sum, i) => sum + i.precioBase * i.cantidad, 0);
  const descPct = totalBase > 0
    ? ((totalCarrito - totalBase) / totalBase * 100).toFixed(1)
    : '0.0';
  const descColor = Number(descPct) > 0 ? '#1a7a40' : Number(descPct) < 0 ? BRAND.red : BRAND.gray600;
  const bajoMinimo = carrito.filter((i) => i.precioUnitario < i.precioBase);

  const confirmarVenta = async () => {
    if (!clienteSel) { flash('Seleccioná un cliente.', 'err'); return; }
    if (!carrito.length) { flash('El carrito está vacío.', 'err'); return; }
    if (!tipoCambio) { flash(errorTc || 'Cargando el dólar paralelo…', 'err'); return; }
    if (bajoMinimo.length) {
      const i = bajoMinimo[0];
      flash(`El precio de "${i.descPro}" no puede ser menor al precio Mayor (Bs ${i.precioBase}).`, 'err');
      return;
    }
    for (const item of carrito) {
      // Solo se vende desde MOTOR ZONE: lo que esté en otros almacenes
      // debe traspasarse antes (Movimientos → Traspaso, salida a venta).
      if (item.cantidad > item.stockMotorZone) {
        flash(
          `Solo hay ${item.stockMotorZone} de "${item.descPro}" en MOTOR ZONE. ` +
          'Pide al encargado del almacén un traspaso a MOTOR ZONE antes de vender.',
          'err',
        );
        return;
      }
    }
    setLoading(true);
    try {
      const { data } = await api.post('/ventas', {
        cod_cli: clienteSel.codCli,
        cod_suc: COD_SUC_MOTORZONE,
        factura: false,
        estado: 'P',   // 👈 nace pendiente, se confirma después en "Confirmar Venta"
        descuento: 0,
        obs: '',
        items: carrito.map((i) => ({
          id_fab: i.idFab,
          cod_fab: i.codFab,
          cantidad: i.cantidad,
          precio_venta: i.precioUnitario,
          prec_lista: Math.round(i.plisPro * tipoCambio * 100) / 100,
          existencia: i.cantidad,
        })),
      });
      flash(`Venta ${data.cod_venta} enviada a Confirmar Venta.`);
      setCarrito([]);
      setClienteSel(null);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_CLI);
    } catch (err: unknown) {
      const m = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      flash(m ?? 'Error al registrar la venta.', 'err');
    } finally {
      setLoading(false);
    }
  };

  const cancelarVenta = () => {
    setCarrito([]);
    setClienteSel(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_CLI);
  };

  return (
    <div>
      {/* Cliente */}
      <div style={S.card}>
        <div style={S.cardTitle}>Cliente</div>
        {!clienteSel ? (
          <>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={S.label}>Buscar por nombre, apellido o razón social</label>
                <input
                  style={S.input}
                  value={queryCliente}
                  onChange={(e) => { setQueryCliente(e.target.value); buscarCliente(e.target.value); }}
                  placeholder="Ej: Juan, Pérez, Ferretería..."
                />
              </div>
              <button style={btnStyle()} onClick={seleccionarOcasional}>
                <i className="ti ti-user-off" /> Ocasional
              </button>
            </div>
            {loadingCliente && <div style={{ padding: '8px 12px', fontSize: 12, color: BRAND.gray600 }}>Buscando…</div>}
            {clienteResults.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {clienteResults.map((c) => (
                  <div key={c.codCli} onClick={() => seleccionarCliente(c)}
                    style={{ padding: '10px 14px', borderRadius: 8, cursor: 'pointer', border: `1px solid ${BRAND.gray200}`, transition: 'all 0.15s', display: 'flex', alignItems: 'center', gap: 12 }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.borderColor = BRAND.red; (e.currentTarget as HTMLDivElement).style.background = '#ffeaea'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.borderColor = BRAND.gray200; (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                  >
                    <i className="ti ti-user" style={{ color: BRAND.red, fontSize: 18 }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{c.nomCli} {c.apeCli}</div>
                      <div style={{ fontSize: 11, color: BRAND.gray600 }}>{c.razonSocial} · NIT: {c.numCiNit}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#ffeaea', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="ti ti-user" style={{ color: BRAND.red, fontSize: 18 }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  {clienteSel.codCli === COD_CLI_OCASIONAL ? 'Cliente Ocasional' : `${clienteSel.nomCli} ${clienteSel.apeCli}`}
                </div>
                <div style={{ fontSize: 12, color: BRAND.gray600 }}>{clienteSel.razonSocial} · NIT: {clienteSel.numCiNit}</div>
              </div>
            </div>
            <button style={btnStyle()} onClick={() => setClienteSel(null)}>
              <i className="ti ti-x" /> Cambiar
            </button>
          </div>
        )}
      </div>

      {/* Buscador productos */}
      <div style={S.card}>
        <div style={S.cardTitle}>Agregar productos</div>
        <div style={{ position: 'relative' }}>
          <input style={S.input} value={queryProducto}
            onChange={(e) => handleProductoChange(e.target.value)}
            placeholder="Buscar por nombre, código, marca..."
          />
          {loadingProducto && <div style={{ padding: '8px 12px', fontSize: 12, color: BRAND.gray600 }}>Buscando…</div>}
          {productoResults.length > 0 && (
            <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, background: BRAND.white, border: `1px solid ${BRAND.gray200}`, borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.10)', zIndex: 200, maxHeight: 320, overflowY: 'auto' }}>
              {productoResults.map((p) => (
                <div key={p.idFab} style={{ padding: '10px 14px', borderBottom: `1px solid ${BRAND.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.descPro}</div>
                    <div style={{ fontSize: 11, color: BRAND.gray600 }}>{p.codFab} · {p.marca ?? '—'} · Mayor <strong>{precioBaseBs(p, tipoCambio) ? `Bs ${precioBaseBs(p, tipoCambio)}` : '—'}</strong></div>
                  </div>
                  <button style={btnStyle('primary')} onClick={() => agregarAlCarrito(p)} disabled={!p.idFab || precioBaseBs(p, tipoCambio) <= 0}>
                    <i className="ti ti-plus" /> Agregar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Carrito */}
      {carrito.length > 0 && (
        <div style={S.card}>
          <div style={S.cardTitle}>Carrito — Motor Zone</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Producto</th>
                  <th style={{ ...S.th, textAlign: 'center', width: 140 }}>Cantidad</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Precio Unit. Bs</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Precios Bs</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Importe Bs</th>
                  <th style={S.th}></th>
                </tr>
              </thead>
              <tbody>
                {carrito.map((item) => {
                  const descItem = item.precioBase > 0
                    ? ((item.precioUnitario - item.precioBase) / item.precioBase * 100).toFixed(1)
                    : '0.0';
                  const descItemColor = Number(descItem) > 0 ? '#1a7a40' : Number(descItem) < 0 ? BRAND.red : BRAND.gray600;

                  return (
                    <>
                      <tr key={item.idFab} style={{ verticalAlign: 'top' }}>
                        <td style={S.td}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{item.descPro}</div>
                          <div style={{ fontSize: 11, color: BRAND.gray600 }}>{item.codFab}</div>
                          <div style={{ fontSize: 11, marginTop: 4, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ color: BRAND.gray600 }}>MZ: <strong style={{ color: item.stockMotorZone > 0 ? '#1a7a40' : BRAND.red }}>{item.stockMotorZone}</strong></span>
                            <span style={{ color: BRAND.gray600 }}>Total: <strong>{item.totalStock}</strong></span>
                            {item.cantidad > item.stockMotorZone && (
                              <button onClick={() => setExpandedStock(expandedStock === item.idFab ? null : item.idFab)}
                                style={{ background: 'none', border: `1px solid ${BRAND.red}`, borderRadius: 4, color: BRAND.red, fontSize: 10, cursor: 'pointer', padding: '1px 6px', fontFamily: 'inherit', fontWeight: 600 }}>
                                ⚠ Falta en MZ · ver almacenes {expandedStock === item.idFab ? '▲' : '▼'}
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Cantidad editable */}
                        <td style={{ ...S.td, textAlign: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                            <button onClick={() => cambiarCantidad(item.idFab, item.cantidad - 1)}
                              style={{ width: 22, height: 22, borderRadius: 4, border: `1px solid ${BRAND.gray200}`, background: BRAND.white, cursor: 'pointer', fontSize: 13 }}>−</button>
                            <input
                              type="number"
                              min={1}
                              value={item.cantidad}
                              onChange={(e) => cambiarCantidad(item.idFab, Math.max(1, Number(e.target.value)))}
                              style={{ width: 48, textAlign: 'center', fontWeight: 700, fontSize: 14, color: getColorCantidad(item), border: `1px solid ${BRAND.gray200}`, borderRadius: 4, padding: '2px 4px', fontFamily: 'inherit' }}
                            />
                            <button onClick={() => cambiarCantidad(item.idFab, item.cantidad + 1)}
                              style={{ width: 22, height: 22, borderRadius: 4, border: `1px solid ${BRAND.gray200}`, background: BRAND.white, cursor: 'pointer', fontSize: 13 }}>+</button>
                          </div>
                        </td>

                        {/* Precio editable + desc% por item */}
                        <td style={{ ...S.td, textAlign: 'right' }}>
                          <PrecioEnteroInput
                            valor={item.precioUnitario}
                            minimo={item.precioBase}
                            onChange={(n) => cambiarPrecio(item.idFab, n)}
                            ariaLabel={`Precio de ${item.descPro}`}
                          />
                          <div style={{ fontSize: 10, color: descItemColor, marginTop: 2, fontWeight: 600 }} title="Ajuste sobre el precio Mayor">
                            {Number(descItem) > 0 ? '+' : ''}{descItem}% s/ Mayor
                          </div>
                        </td>

                        {/* Precios Bs — no editables */}
                        <td style={{ ...S.td, textAlign: 'right' }}>
                          <div style={{ fontSize: 11, color: BRAND.gray600 }}>
                            <div>Lista: <strong>{fmtBs(item.plisPro, tipoCambio)}</strong></div>
                            <div>Mayor: <strong>{fmtBs(item.pmayPro, tipoCambio)}</strong></div>
                            <div>Min: <strong>{fmtBs(item.pminPro, tipoCambio)}</strong></div>
                          </div>
                        </td>

                        <td style={{ ...S.td, textAlign: 'right', fontWeight: 700, color: BRAND.black }}>Bs {item.importe}</td>
                        <td style={S.td}>
                          <button
                            type="button"
                            onClick={() => quitarDelCarrito(item.idFab)}
                            title="Eliminar producto"
                            aria-label={`Eliminar ${item.descPro}`}
                            style={{
                              width: 36, height: 36, borderRadius: 7,
                              border: `1px solid ${BRAND.red}`, background: '#ffeaea',
                              cursor: 'pointer', color: BRAND.red,
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            }}
                          >
                            <i className="ti ti-trash" style={{ fontSize: 18 }} />
                          </button>
                        </td>
                      </tr>

                      {expandedStock === item.idFab && (
                        <tr key={`${item.idFab}-dist`}>
                          <td colSpan={6} style={{ ...S.td, background: '#fffbf0', padding: 12 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.red, marginBottom: 4 }}>
                              Solo se vende desde MOTOR ZONE: hay {item.stockMotorZone} y pediste {item.cantidad}.
                            </div>
                            <div style={{ fontSize: 12, color: BRAND.gray600, marginBottom: 8 }}>
                              Para vender lo que está en otro almacén, el encargado de ese almacén debe registrar un traspaso a MOTOR ZONE (Movimientos → Traspaso).
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                              {item.stockPorAlmacen.map((alm) => (
                                <div key={alm.codSuc} style={{ border: `1px solid ${BRAND.gray200}`, borderRadius: 8, padding: '8px 12px', background: BRAND.white, minWidth: 160 }}>
                                  <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.gray600, marginBottom: 4 }}>{alm.nomSuc}</div>
                                  <div style={{ fontSize: 11, color: BRAND.gray600 }}>Disponible: <strong style={{ color: '#1a7a40' }}>{alm.cantidad}</strong></div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Total + desc% global */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 24, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${BRAND.gray200}` }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 600, textTransform: 'uppercase' }}>Ajuste s/ Mayor</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: descColor }}>
                {Number(descPct) > 0 ? '+' : ''}{descPct}%
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 600, textTransform: 'uppercase' }}>Total</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: BRAND.red }}>Bs {totalCarrito}</div>
            </div>
          </div>
        </div>
      )}

      {errorTc && (
        <div style={{ padding: '10px 16px', borderRadius: 8, marginBottom: 16, background: '#ffeaea', color: BRAND.red, fontSize: 13, fontWeight: 600 }}>
          {errorTc}
        </div>
      )}

      {msg && (
        <div style={{ padding: '10px 16px', borderRadius: 8, marginBottom: 16, background: msg.type === 'ok' ? '#e6f9ee' : '#ffeaea', color: msg.type === 'ok' ? '#1a7a40' : BRAND.red, fontSize: 13, fontWeight: 600 }}>
          {msg.text}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button style={btnStyle()} onClick={cancelarVenta} disabled={loading}>
          <i className="ti ti-x" /> Cancelar
        </button>
        <button style={btnStyle('primary')} onClick={confirmarVenta} disabled={loading || !carrito.length || !clienteSel || !tipoCambio || bajoMinimo.length > 0}>
          <i className="ti ti-check" />
          {loading ? 'Registrando…' : `Confirmar venta · Bs ${totalCarrito}`}
        </button>
      </div>
    </div>
  );
}