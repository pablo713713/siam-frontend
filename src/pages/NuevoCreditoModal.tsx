import { useState, useRef } from 'react';
import api from '../api/axios';
import css from './Creditos.module.css';
import type { ClienteCredito, Producto } from '../types';
import { anchoGuardado, guardarAncho, imprimirBoletaCredito, type AnchoTicket } from '../utils/boletaCredito';
import { precioBaseBs, useDolarParalelo } from '../utils/precios';
import { PrecioEnteroInput } from '../components/ui/PrecioEnteroInput';
import { UI_CLS } from '../components/ui/tokens';
import { COD_SUC_PRINCIPAL as COD_SUC_MOTORZONE } from '../utils/almacenes';

const PLAZO_DEFAULT = 4;

interface StockAlmacen { codSuc: string; nomSuc: string; cantidad: number; }
interface StockFab { idFab: number; stockMotorZone: number; totalStock: number; porAlmacen: StockAlmacen[]; }

interface ItemCarritoCredito {
  idFab: number;
  codFab: string;
  descPro: string;
  cantidad: number;
  /** Precio en Bs (entero). */
  precioUnitario: number;
  /** Precio Mayor en Bs redondeado hacia arriba: base y mínimo. */
  precioBase: number;
  /** En Bs. */
  importe: number;
  plisPro: number;
  pmayPro: number;
  stockMotorZone: number;
  totalStock: number;
  stockPorAlmacen: StockAlmacen[];
}

interface Props {
  clientesHabilitados: ClienteCredito[];
  onClose: () => void;
  onCreated: () => void;
}

export function NuevoCreditoModal({ clientesHabilitados, onClose, onCreated }: Props) {
  const [clienteSel, setClienteSel] = useState<ClienteCredito | null>(null);
  const [buscarCli, setBuscarCli] = useState('');
  const [carrito, setCarrito] = useState<ItemCarritoCredito[]>([]);
  const [semanasPlazo, setSemanasPlazo] = useState(PLAZO_DEFAULT);
  const [queryProducto, setQueryProducto] = useState('');
  const [productoResults, setProductoResults] = useState<Producto[]>([]);
  const [loadingProducto, setLoadingProducto] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const [anchoBoleta, setAnchoBoleta] = useState<AnchoTicket>(anchoGuardado);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Precio base (Mayor en Bs) según el dólar paralelo vigente. Si cambia el
  // dólar, el precio que seguía la base se actualiza y nunca queda bajo el mínimo.
  const recalcularBases = (tc: number) => {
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

  const clientesFiltrados = clientesHabilitados.filter((c) => {
    const term = buscarCli.trim().toLowerCase();
    if (!term) return false;
    const nombre = c.razonSocial || `${c.nomCliente ?? ''} ${c.apeCliente ?? ''}`;
    return `${nombre} ${c.codCli}`.toLowerCase().includes(term);
  });

  const flash = (text: string, type: 'ok' | 'err' = 'ok') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 5000);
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
    const base = precioBaseBs(p, tipoCambio);
    if (!p.idFab || base <= 0) return;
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
        precioUnitario: base,
        precioBase: base,
        importe: base,
        plisPro: p.plisPro ?? 0,
        pmayPro: p.pmayPro ?? 0,
        stockMotorZone: data.stockMotorZone,
        totalStock: data.totalStock,
        stockPorAlmacen: data.porAlmacen,
      }]);
    } catch { flash('Error al obtener stock.', 'err'); }
    setQueryProducto(''); setProductoResults([]);
  };

  const cambiarCantidad = (idFab: number, nuevaCantidad: number) => {
    if (nuevaCantidad < 1) return;
    setCarrito((prev) => prev.map((item) => {
      if (item.idFab !== idFab) return item;
      return { ...item, cantidad: nuevaCantidad, importe: nuevaCantidad * item.precioUnitario };
    }));
  };

  // Precio en Bs, solo enteros
  const cambiarPrecio = (idFab: number, nuevoPrecio: number) => {
    const precio = Math.max(0, Math.floor(nuevoPrecio));
    setCarrito((prev) => prev.map((item) =>
      item.idFab !== idFab ? item : { ...item, precioUnitario: precio, importe: item.cantidad * precio }
    ));
  };

  const quitarDelCarrito = (idFab: number) => setCarrito((prev) => prev.filter((i) => i.idFab !== idFab));

  const totalCarritoBs = carrito.reduce((sum, i) => sum + i.importe, 0);
  const bajoMinimo = carrito.filter((i) => i.precioUnitario < i.precioBase);
  // Margen del cliente: si el total supera lo disponible no se puede registrar
  const disponible = clienteSel ? Number(clienteSel.disponible) : 0;
  const excedeLimite = !!clienteSel && totalCarritoBs > disponible + 0.005;

  const crearCredito = async () => {
    if (!clienteSel) { flash('Seleccioná un cliente habilitado para crédito.', 'err'); return; }
    if (!carrito.length) { flash('El carrito está vacío.', 'err'); return; }
    if (!tipoCambio) { flash(errorTc || 'Cargando el dólar paralelo…', 'err'); return; }
    if (bajoMinimo.length) {
      flash(`El precio de "${bajoMinimo[0].descPro}" no puede ser menor al precio Mayor (Bs ${bajoMinimo[0].precioBase}).`, 'err');
      return;
    }
    if (excedeLimite) {
      flash(`El cliente alcanzó su límite de crédito: solo tiene Bs ${disponible.toFixed(2)} disponibles.`, 'err');
      return;
    }
    for (const item of carrito) {
      // Solo se vende desde MOTOR ZONE (igual que la venta al contado)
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
      const { data } = await api.post('/creditos', {
        cod_cli: clienteSel.codCli,
        cod_suc: COD_SUC_MOTORZONE,
        semanasPlazo,
        descuento: 0,
        obs: '',
        items: carrito.map((i) => ({
          id_fab: i.idFab,
          cod_fab: i.codFab,
          cantidad: i.cantidad,
          precio_cre: i.precioUnitario,
        })),
      });
      flash(`Crédito ${data.cod_cre} registrado correctamente. Imprimiendo boleta…`);
      onCreated();
      try {
        await imprimirBoletaCredito(data.cod_cre, anchoBoleta);
      } catch {
        flash(`Crédito ${data.cod_cre} registrado, pero no se pudo imprimir la boleta. Reimprímela desde la lista de créditos.`, 'err');
        return;
      }
      setTimeout(onClose, 800);
    } catch (err: unknown) {
      const m = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
      flash((Array.isArray(m) ? m[0] : m) ?? 'Error al registrar el crédito.', 'err');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 600, display: 'flex', overflowY: 'auto', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 10, width: 720, maxWidth: '95vw', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', margin: 'auto', boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: '#fff', zIndex: 1 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, color: '#111' }}>Nueva venta a crédito</h2>
          <button onClick={onClose} aria-label="Cerrar"
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#777',
              width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 6 }}>
            <i className="ti ti-x" aria-hidden="true" />
          </button>
        </div>

        <div style={{ padding: 22 }}>
          {/* Cliente */}
          <div style={{ marginBottom: 18 }}>
            <label className={css.panelHint} style={{ display: 'block', marginBottom: 6, fontWeight: 700 }}>Cliente (obligatorio)</label>
            {!clienteSel ? (
              <>
                <input
                  className={css.search}
                  style={{ marginTop: 0 }}
                  value={buscarCli}
                  onChange={(e) => setBuscarCli(e.target.value)}
                  placeholder="Buscar cliente habilitado por nombre o código"
                />
                {clientesFiltrados.length > 0 && (
                  <div style={{ border: '1px solid #eee', borderRadius: 6, marginTop: 6, maxHeight: 200, overflowY: 'auto' }}>
                    {clientesFiltrados.map((c) => {
                      const nombre = c.razonSocial || `${c.nomCliente ?? ''} ${c.apeCliente ?? ''}`;
                      return (
                        <div key={c.codCli} onClick={() => { setClienteSel(c); setBuscarCli(''); }}
                          style={{ padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid #f5f5f5' }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#fafafa')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                        >
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{nombre}</div>
                          <div style={{ fontSize: 11, color: '#888' }}>Código {c.codCli} · Disponible {c.disponible.toFixed(2)}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', border: '1px solid #eee', borderRadius: 6 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{clienteSel.razonSocial || `${clienteSel.nomCliente ?? ''} ${clienteSel.apeCliente ?? ''}`}</div>
                  <div style={{ fontSize: 11, color: '#888' }}>
                    Límite Bs {Number(clienteSel.creditoMaximo).toFixed(2)} · Debe Bs {Number(clienteSel.usado).toFixed(2)} ·{' '}
                    <strong style={{ color: '#1b7540' }}>Disponible Bs {disponible.toFixed(2)}</strong>
                  </div>
                </div>
                <button onClick={() => setClienteSel(null)} style={{ background: 'none', border: '1px solid #ddd', borderRadius: 6, padding: '6px 10px', cursor: 'pointer', fontSize: 12 }}>Cambiar</button>
              </div>
            )}
          </div>

          {/* Plazo */}
          <div style={{ marginBottom: 18, display: 'flex', gap: 8, alignItems: 'center' }}>
            <label className={css.panelHint} style={{ fontWeight: 700 }}>Plazo (semanas)</label>
            <input
              type="number" min={1} value={semanasPlazo}
              onChange={(e) => setSemanasPlazo(Math.max(1, Number(e.target.value)))}
              style={{ width: 70, padding: '6px 8px', border: '1px solid #ddd', borderRadius: 5, fontSize: 13, fontFamily: 'inherit' }}
            />
          </div>

          {/* Productos */}
          <div style={{ marginBottom: 12, position: 'relative' }}>
            <label className={css.panelHint} style={{ display: 'block', marginBottom: 6, fontWeight: 700 }}>Agregar productos</label>
            <input className={css.search} style={{ marginTop: 0 }} value={queryProducto}
              onChange={(e) => handleProductoChange(e.target.value)}
              placeholder="Buscar por nombre, código, marca..."
            />
            {loadingProducto && <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>Buscando…</div>}
            {productoResults.length > 0 && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #eee', borderRadius: 6, boxShadow: '0 4px 16px rgba(0,0,0,0.10)', zIndex: 10, maxHeight: 260, overflowY: 'auto' }}>
                {productoResults.map((p) => (
                  <div key={p.idFab} style={{ padding: '10px 12px', borderBottom: '1px solid #f5f5f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.codFab}</div>
                      <div style={{ fontSize: 11, color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.descPro} · Mayor {precioBaseBs(p, tipoCambio) ? `Bs ${precioBaseBs(p, tipoCambio)}` : '—'}</div>
                    </div>
                    <button onClick={() => agregarAlCarrito(p)} disabled={!p.idFab || precioBaseBs(p, tipoCambio) <= 0}
                      style={{ background: '#d72626', color: '#fff', border: 'none', borderRadius: 5, padding: '6px 10px', fontSize: 12, cursor: 'pointer' }}>
                      Agregar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Carrito */}
          {carrito.length > 0 && (
            <div className={css.tableWrap} style={{ marginBottom: 16 }}>
              <table className={css.table}>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th style={{ textAlign: 'center' }}>Cant.</th>
                    <th style={{ textAlign: 'right' }}>Precio Bs</th>
                    <th style={{ textAlign: 'right' }}>Importe Bs</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {carrito.map((item) => (
                    <tr key={item.idFab}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{item.codFab}</div>
                        <div style={{ fontSize: 11, color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.descPro}</div>
                        <div style={{ fontSize: 10, color: item.cantidad > item.stockMotorZone ? '#D72626' : '#888' }}>
                          MZ: {item.stockMotorZone} · Total: {item.totalStock}
                          {item.cantidad > item.stockMotorZone && ' · falta en MOTOR ZONE (requiere traspaso)'}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input type="number" min={1} value={item.cantidad}
                          onChange={(e) => cambiarCantidad(item.idFab, Math.max(1, Number(e.target.value)))}
                          style={{ width: 50, textAlign: 'center', border: '1px solid #ddd', borderRadius: 4, padding: '3px 4px', fontFamily: 'inherit' }}
                        />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <PrecioEnteroInput
                          valor={item.precioUnitario}
                          minimo={item.precioBase}
                          onChange={(n) => cambiarPrecio(item.idFab, n)}
                          ariaLabel={`Precio de ${item.descPro}`}
                          width={85}
                        />
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>Bs {item.importe}</td>
                      <td>
                        <button onClick={() => quitarDelCarrito(item.idFab)} style={{ background: 'none', border: 'none', color: '#d72626', cursor: 'pointer' }}>
                          <i className="ti ti-trash" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {errorTc && (
            <div style={{ padding: '10px 14px', borderRadius: 6, marginBottom: 14, fontSize: 12, fontWeight: 600, background: '#fff0f0', color: '#a51d1d' }}>
              {errorTc}
            </div>
          )}

          {msg && (
            <div style={{ padding: '10px 14px', borderRadius: 6, marginBottom: 14, fontSize: 12, fontWeight: 600, background: msg.type === 'ok' ? '#ecfaf1' : '#fff0f0', color: msg.type === 'ok' ? '#1b7540' : '#a51d1d' }}>
              {msg.text}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span className={css.totalLabel}>Total</span>
              <div className={css.totalValue}>Bs {totalCarritoBs.toFixed(2)}</div>
              {clienteSel && (
                <div style={{ fontSize: 11, fontWeight: 600, color: excedeLimite ? '#a51d1d' : '#888' }}>
                  {excedeLimite
                    ? `Supera el límite: faltan Bs ${(totalCarritoBs - disponible).toFixed(2)} de margen`
                    : `Disponible después del crédito: Bs ${(disponible - totalCarritoBs).toFixed(2)}`}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ fontSize: 11, color: '#666', display: 'flex', alignItems: 'center', gap: 4 }}>
                Boleta
                <select
                  value={anchoBoleta}
                  onChange={(e) => { const a = Number(e.target.value) as AnchoTicket; setAnchoBoleta(a); guardarAncho(a); }}
                  style={{ fontSize: 12, padding: '6px 4px', borderRadius: 6, border: '1px solid #ddd' }}
                  aria-label="Ancho del rollo de la boleta"
                >
                  <option value={80}>80 mm</option>
                  <option value={58}>58 mm</option>
                </select>
              </label>
              <button onClick={onClose} disabled={loading} className={UI_CLS.btnTouch} style={{ border: '1px solid #ddd', background: '#fff', borderRadius: 6, padding: '10px 16px', fontSize: 13, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={crearCredito} disabled={loading || !carrito.length || !clienteSel || excedeLimite || !tipoCambio || bajoMinimo.length > 0} className={`${css.payButton} ${UI_CLS.btnTouch}`}>
                {loading ? 'Registrando…' : 'Registrar crédito'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}