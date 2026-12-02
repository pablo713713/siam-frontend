import { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle, UI_CLS } from '../components/ui/tokens';
import { TableWrap } from '../components/ui/TableWrap';
import type { ClienteVenta, Producto } from '../types';

const COD_CLI_OCASIONAL = 1;
const COD_SUC_MOTORZONE = '00011';
const STORAGE_KEY = 'siam_carrito';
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
  precioUnitario: number;
  precioOriginal: number;
  importe: number;
  stockMotorZone: number;
  totalStock: number;
  stockPorAlmacen: StockAlmacen[];
  plisPro: number;
  pminPro: number;
  pmayPro: number;
}

export function NuevaVenta() {

  const [clienteSel, setClienteSel] = useState<ClienteVenta | null>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_CLI) ?? 'null'); } catch { return null; }
  });
  const [carrito, setCarrito] = useState<ItemCarrito[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'); } catch { return []; }
  });
  const [tipoCambio, setTipoCambio] = useState<number>(1);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(carrito)); }, [carrito]);
  useEffect(() => { localStorage.setItem(STORAGE_CLI, JSON.stringify(clienteSel)); }, [clienteSel]);

  // Cargar tipo de cambio paralelo
  useEffect(() => {
    api.get('/ventas/dolar-paralelo/vigente')
      .then(({ data }) => setTipoCambio(Number(data.tipoCambio) || 1))
      .catch(() => setTipoCambio(1));
  }, []);

  // Producto pendiente desde búsqueda
  useEffect(() => {
    const pendiente = localStorage.getItem('siam_producto_pendiente');
    if (!pendiente) return;
    localStorage.removeItem('siam_producto_pendiente');
    const p: Producto = JSON.parse(pendiente);
    if (!p.idFab || !p.plisPro) return;
    if (carrito.find((i) => i.idFab === p.idFab)) return;
    api.get<StockFab>(`/productos/stock-fab/${p.idFab}`).then(({ data }) => {
      setCarrito((prev) => [...prev, {
        idFab: p.idFab!,
        codFab: p.codFab ?? '',
        descPro: p.descPro,
        cantidad: 1,
        precioUnitario: p.plisPro!,
        precioOriginal: p.plisPro!,
        importe: p.plisPro!,
        stockMotorZone: data.stockMotorZone,
        totalStock: data.totalStock,
        stockPorAlmacen: data.porAlmacen,
        plisPro: p.plisPro ?? 0,
        pminPro: p.pminPro ?? 0,
        pmayPro: p.pmayPro ?? 0,
      }]);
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
    if (!p.idFab || !p.plisPro) return;
    if (carrito.find((i) => i.idFab === p.idFab)) {
      flash('Este producto ya está en el carrito.', 'err');
      setQueryProducto(''); setProductoResults([]);
      return;
    }
    try {
      const { data } = await api.get<StockFab>(`/productos/stock-fab/${p.idFab}`);
      setCarrito((prev) => [...prev, {
        idFab: p.idFab!,
        codFab: p.codFab ?? '',
        descPro: p.descPro,
        cantidad: 1,
        precioUnitario: p.plisPro!,
        precioOriginal: p.plisPro!,
        importe: p.plisPro!,
        stockMotorZone: data.stockMotorZone,
        totalStock: data.totalStock,
        stockPorAlmacen: data.porAlmacen,
        plisPro: p.plisPro ?? 0,
        pminPro: p.pminPro ?? 0,
        pmayPro: p.pmayPro ?? 0,
      }]);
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

  const cambiarPrecio = (idFab: number, nuevoPrecioBS: number) => {
    if (nuevoPrecioBS < 0) return;
    const nuevoPrecioUSD = tipoCambio > 0 ? nuevoPrecioBS / tipoCambio : 0;
    setCarrito((prev) => prev.map((item) => {
      if (item.idFab !== idFab) return item;
      return {
        ...item,
        precioUnitario: nuevoPrecioUSD,
        importe: item.cantidad * nuevoPrecioUSD,
      };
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
  const totalOriginal = carrito.reduce((sum, i) => sum + i.precioOriginal * i.cantidad, 0);
  const descPct = totalOriginal > 0
    ? ((totalCarrito - totalOriginal) / totalOriginal * 100).toFixed(1)
    : '0.0';
  const descColor = Number(descPct) > 0 ? BRAND.gray600 : Number(descPct) < 0 ? '#1a7a40' : BRAND.red;

  const confirmarVenta = async () => {
    if (!clienteSel) { flash('Seleccioná un cliente.', 'err'); return; }
    if (!carrito.length) { flash('El carrito está vacío.', 'err'); return; }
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
          precio_venta: i.precioUnitario * tipoCambio,
          prec_lista: i.precioOriginal * tipoCambio,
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
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginBottom: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <label style={S.label}>Buscar por nombre, apellido o razón social</label>
                <input
                  style={S.input}
                  value={queryCliente}
                  onChange={(e) => { setQueryCliente(e.target.value); buscarCliente(e.target.value); }}
                  placeholder="Ej: Juan, Pérez, Ferretería..."
                />
              </div>
              <button className={UI_CLS.btnTouch} style={btnStyle()} onClick={seleccionarOcasional}>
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#ffeaea', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <i className="ti ti-user" style={{ color: BRAND.red, fontSize: 18 }} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  {clienteSel.codCli === COD_CLI_OCASIONAL ? 'Cliente Ocasional' : `${clienteSel.nomCli} ${clienteSel.apeCli}`}
                </div>
                <div style={{ fontSize: 12, color: BRAND.gray600, overflowWrap: 'anywhere' }}>{clienteSel.razonSocial} · NIT: {clienteSel.numCiNit}</div>
              </div>
            </div>
            <button className={UI_CLS.btnTouch} style={btnStyle()} onClick={() => setClienteSel(null)}>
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
                    <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.codFab}</div>
                    <div style={{ fontSize: 11, color: BRAND.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.descPro} · {p.marca ?? '—'} · <strong>${p.plisPro?.toFixed(2) ?? '—'}</strong></div>
                  </div>
                  <button style={btnStyle('primary')} onClick={() => agregarAlCarrito(p)} disabled={!p.plisPro || !p.idFab}>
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
          <TableWrap etiqueta="Carrito de venta">
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Producto</th>
                  <th style={{ ...S.th, textAlign: 'center', width: 140 }}>Cantidad</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Precio Unit. Bs</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Precios Bs</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Importe $</th>
                  <th style={S.th}></th>
                </tr>
              </thead>
              <tbody>
                {carrito.map((item) => {
                  const descItem = item.precioOriginal > 0
                    ? ((item.precioUnitario - item.precioOriginal) / item.precioOriginal * 100).toFixed(1)
                    : '0.0';
                  const descItemColor = Number(descItem) > 0 ? BRAND.gray600 : Number(descItem) < 0 ?  BRAND.red:'#1a7a40';

                  return (
                    <>
                      <tr key={item.idFab} style={{ verticalAlign: 'top' }}>
                        <td style={S.td}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{item.codFab}</div>
                          <div style={{ fontSize: 11, color: BRAND.gray600 }}>{item.descPro}</div>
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
                            <button className={UI_CLS.btnTouch} onClick={() => cambiarCantidad(item.idFab, item.cantidad - 1)}
                              style={{ width: 22, height: 22, borderRadius: 4, border: `1px solid ${BRAND.gray200}`, background: BRAND.white, cursor: 'pointer', fontSize: 13 }}>−</button>
                            <input
                              type="number"
                              min={1}
                              value={item.cantidad}
                              onChange={(e) => cambiarCantidad(item.idFab, Math.max(1, Number(e.target.value)))}
                              style={{ width: 48, textAlign: 'center', fontWeight: 700, fontSize: 14, color: getColorCantidad(item), border: `1px solid ${BRAND.gray200}`, borderRadius: 4, padding: '2px 4px', fontFamily: 'inherit' }}
                            />
                            <button className={UI_CLS.btnTouch} onClick={() => cambiarCantidad(item.idFab, item.cantidad + 1)}
                              style={{ width: 22, height: 22, borderRadius: 4, border: `1px solid ${BRAND.gray200}`, background: BRAND.white, cursor: 'pointer', fontSize: 13 }}>+</button>
                          </div>
                        </td>

                        {/* Precio editable + desc% por item */}
                        <td style={{ ...S.td, textAlign: 'right' }}>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={(item.precioUnitario * tipoCambio).toFixed(2)}
                            onChange={(e) => cambiarPrecio(item.idFab, Number(e.target.value))}
                            style={{ width: 90, textAlign: 'right', fontWeight: 600, fontSize: 13, border: `1px solid ${BRAND.gray200}`, borderRadius: 4, padding: '3px 6px', fontFamily: 'inherit' }}
                          />
                          <div style={{ fontSize: 10, color: descItemColor, marginTop: 2, fontWeight: 600 }}>
                            desc: {Number(descItem) > 0 ? '+' : ''}{descItem}%
                          </div>
                        </td>

                        {/* Precios Bs — no editables */}
                        <td style={{ ...S.td, textAlign: 'right' }}>
                          <div style={{ fontSize: 11, color: BRAND.gray600 }}>
                            <div>Lista: <strong>Bs {(item.plisPro * tipoCambio).toFixed(2)}</strong></div>
                            <div>Mayor: <strong>Bs {(item.pmayPro * tipoCambio).toFixed(2)}</strong></div>
                            <div>Min: <strong>Bs {(item.pminPro * tipoCambio).toFixed(2)}</strong></div>
                          </div>
                        </td>

                        <td style={{ ...S.td, textAlign: 'right', fontWeight: 700, color: BRAND.black }}>Bs {(item.importe * tipoCambio).toFixed(2)}</td>
                        <td style={S.td}>
                          {/* Quitar del carrito: basurero, neutro por defecto y
                              rojo solo al hover (el rojo fijo se leía como
                              "botón de peligro" sin función clara) */}
                          <button
                            type="button"
                            className={UI_CLS.btnTouch}
                            onClick={() => quitarDelCarrito(item.idFab)}
                            title="Eliminar producto del carrito"
                            aria-label={`Eliminar ${item.descPro} del carrito`}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = '#ffeaea';
                              e.currentTarget.style.borderColor = BRAND.red;
                              e.currentTarget.style.color = BRAND.red;
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = BRAND.white;
                              e.currentTarget.style.borderColor = BRAND.gray200;
                              e.currentTarget.style.color = BRAND.gray600;
                            }}
                            style={{
                              width: 34, height: 34, borderRadius: 7,
                              border: `1px solid ${BRAND.gray200}`, background: BRAND.white,
                              cursor: 'pointer', color: BRAND.gray600,
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              transition: 'background 0.15s, border-color 0.15s, color 0.15s',
                            }}
                          >
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
                              stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                              strokeLinejoin="round" aria-hidden="true">
                              <path d="M4 7h16" />
                              <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
                              <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                            </svg>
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
          </TableWrap>

          {/* Total + desc% global */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 24, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${BRAND.gray200}`, flexWrap: 'wrap', rowGap: 12 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 600, textTransform: 'uppercase' }}>Desc%</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: descColor }}>
                {Number(descPct) > 0 ? '+' : ''}{descPct}%
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: BRAND.gray600, fontWeight: 600, textTransform: 'uppercase' }}>Total</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: BRAND.red }}>Bs {(totalCarrito*tipoCambio).toFixed(2)}</div>
            </div>
          </div>
        </div>
      )}

      {msg && (
        <div style={{ padding: '10px 16px', borderRadius: 8, marginBottom: 16, background: msg.type === 'ok' ? '#e6f9ee' : '#ffeaea', color: msg.type === 'ok' ? '#1a7a40' : BRAND.red, fontSize: 13, fontWeight: 600 }}>
          {msg.text}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <button className={UI_CLS.btnTouch} style={btnStyle()} onClick={cancelarVenta} disabled={loading}>
          <i className="ti ti-x" /> Cancelar
        </button>
        <button className={UI_CLS.btnTouch} style={btnStyle('primary')} onClick={confirmarVenta} disabled={loading || !carrito.length || !clienteSel}>
          <i className="ti ti-check" />
          {loading ? 'Registrando…' : `Confirmar venta · Bs ${(totalCarrito* tipoCambio).toFixed(2)}`}
        </button>
      </div>
    </div>
  );
}