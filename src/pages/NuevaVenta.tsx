import { useState, useRef, useEffect } from 'react';
import api from '../api/axios';
import { BRAND, S, btnStyle, UI_CLS } from '../components/ui/tokens';
import { TableWrap } from '../components/ui/TableWrap';
import type { ClienteVenta } from '../types';
import { fmtBs, precioBaseBs, useDolarParalelo } from '../utils/precios';
import { PrecioEnteroInput } from '../components/ui/PrecioEnteroInput';
import { EVENTO_PARA_VENTA, VENTA_EN_REVISION, tomarProductosParaVenta, type ProductoCarrito } from '../utils/carritoBusqueda';
import { FormaPagoModal, type Pago } from '../components/ventas/FormaPagoModal';
import { RevisionModal } from '../components/ventas/RevisionModal';
import { AutorizacionPrecioModal, type AutorizacionPrecio } from '../components/ventas/AutorizacionPrecioModal';
import { FlujoVentaTracker } from '../components/ventas/FlujoVentaTracker';
import type { PasoFlujoVenta } from '../components/ventas/flujoVentaEstado';
import { imprimirBoletaVenta } from '../utils/boletaVenta';
import { mensajeError } from '../utils/errores';
import { IconoCarritoMas } from '../components/ui/Iconos';
import { useAlCambiarStock } from '../utils/eventosStock';
import { useNavigate } from 'react-router-dom';
import { COD_SUC_PRINCIPAL as COD_SUC_MOTORZONE } from '../utils/almacenes';

const COD_CLI_OCASIONAL = 1;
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

/** Venta ya registrada que espera la revisión (se guarda en el navegador). */
interface VentaHecha {
  codVenta: string;
  total: number;
  pagoQr: string | null;
}

function leerVentaHecha(): VentaHecha | null {
  try {
    const v = JSON.parse(localStorage.getItem(VENTA_EN_REVISION) ?? 'null') as VentaHecha | null;
    return v?.codVenta ? v : null;
  } catch {
    return null;
  }
}

function nuevoItem(p: ProductoCarrito, stock: StockFab, tipoCambio: number | null): ItemCarrito {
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


  const [queryCliente, setQueryCliente]       = useState('');
  const [clienteResults, setClienteResults]   = useState<ClienteVenta[]>([]);
  const [loadingCliente, setLoadingCliente]   = useState(false);
  const [loading, setLoading]                 = useState(false);
  const [msg, setMsg]                         = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  // Flujo al confirmar: forma de pago → venta registrada → boleta / revisión → nueva venta
  const [ventaHecha, setVentaHecha]           = useState<VentaHecha | null>(leerVentaHecha);
  const [pidiendoPago, setPidiendoPago]       = useState(false);
  // Venta bajo el precio Mayor: firma del Administrador, solo mientras se elige la forma de pago
  const [pidiendoAutorizacion, setPidiendoAutorizacion] = useState(false);
  const [autorizacion, setAutorizacion]       = useState<{ datos: AutorizacionPrecio; admin: string } | null>(null);
  const [revisando, setRevisando]             = useState(false);
  const [imprimiendo, setImprimiendo]         = useState(false);
  const [expandedStock, setExpandedStock]     = useState<number | null>(null);
  const [pulsoRetroceso, setPulsoRetroceso]   = useState(0);
  const [recienRevisada, setRecienRevisada]   = useState<string | null>(null);
  const navigate = useNavigate();
  const debounceCliente = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = (text: string, type: 'ok' | 'err' = 'ok') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 5000);
  };

  // Productos que llegan desde el carrito de la barra superior ("Realizar venta").
  // La pantalla sigue montada al navegar, así que se escucha el aviso además de
  // revisar al montar. El precio base se completa al llegar el dólar paralelo.
  useEffect(() => {
    const recibir = () => {
      const productos = tomarProductosParaVenta().filter((p) => p.idFab && (p.pmayPro || p.plisPro));
      if (productos.length === 0) return;
      Promise.all(productos.map((p) =>
        api.get<StockFab>(`/productos/stock-fab/${p.idFab}`)
          .then(({ data }) => nuevoItem(p, data, tcRef.current))
          .catch(() => null),
      )).then((nuevos) => {
        const ok = nuevos.filter((n): n is ItemCarrito => n !== null);
        if (ok.length > 0) setRecienRevisada(null);
        setCarrito((prev) => [...prev, ...ok.filter((n) => !prev.some((i) => i.idFab === n.idFab))]);
        if (ok.length < nuevos.length) flash('No se pudo obtener el stock de algunos productos; vuelve a agregarlos.', 'err');
      });
    };
    recibir();
    window.addEventListener(EVENTO_PARA_VENTA, recibir);
    return () => window.removeEventListener(EVENTO_PARA_VENTA, recibir);
  }, []);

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
    setRecienRevisada(null);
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

  // ── Stock en tiempo real ──
  // El stock de cada producto se leía solo al agregarlo. Ahora se vuelve a leer
  // tras un traspaso (en esta u otra pestaña), al volver a esta pantalla o a la
  // ventana, cada 20 s mientras haya productos, y justo antes de confirmar.
  const carritoRef = useRef(carrito);
  useEffect(() => { carritoRef.current = carrito; });
  const refrescarStock = async (): Promise<ItemCarrito[] | null> => {
    const ids = carritoRef.current.map((i) => i.idFab);
    if (ids.length === 0) return null;
    const resultados = await Promise.all(ids.map((id) =>
      api.get<StockFab>(`/productos/stock-fab/${id}`).then(({ data }) => data).catch(() => null),
    ));
    const porId = new Map(resultados.filter((r): r is StockFab => r !== null).map((r) => [Number(r.idFab), r]));
    if (porId.size === 0) return null;
    const actualizar = (lista: ItemCarrito[]) => lista.map((it) => {
      const st = porId.get(it.idFab);
      return st
        ? { ...it, stockMotorZone: st.stockMotorZone, totalStock: st.totalStock, stockPorAlmacen: st.porAlmacen }
        : it;
    });
    setCarrito((prev) => actualizar(prev));
    return actualizar(carritoRef.current);
  };
  useAlCambiarStock(() => { void refrescarStock(); }, {
    ruta: '/ventas/nueva',
    cadaMs: 20000,
    activo: carrito.length > 0,
  });

  const confirmarVenta = async () => {
    if (!clienteSel) { flash('Seleccioná un cliente.', 'err'); return; }
    if (!carrito.length) { flash('El carrito está vacío.', 'err'); return; }
    // Se valida con el stock de este momento (pudo haber un traspaso recién)
    const frescos = await refrescarStock();
    if (!tipoCambio) { flash(errorTc || 'Cargando el dólar paralelo…', 'err'); return; }
    for (const item of frescos ?? carrito) {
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
    // Algún precio bajo el Mayor: primero firma un Administrador
    setAutorizacion(null);
    if (bajoMinimo.length) { setPidiendoAutorizacion(true); return; }
    // La venta se registra recién al elegir la forma de pago (FormaPagoModal)
    setPidiendoPago(true);
  };

  const autorizada = (datos: AutorizacionPrecio, admin: string) => {
    setAutorizacion({ datos, admin });
    setPidiendoAutorizacion(false);
    setPidiendoPago(true);
  };

  // La firma vale solo para esta forma de pago: al cerrar, se pide de nuevo
  const cerrarPago = () => {
    setPidiendoPago(false);
    setAutorizacion(null);
    setPulsoRetroceso((n) => n + 1);
  };

  // Registra la preventa con la forma de pago. Si falla, el modal muestra el error
  // y se puede elegir otra forma de pago: no se registra nada.
  const registrarVenta = async (pago: Pago) => {
    if (!clienteSel || !tipoCambio) return;
    setLoading(true);
    try {
      const { data } = await api.post<{ cod_venta: string; total: number; pagoQr: string | null }>('/ventas', {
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
        pago,
        ...(autorizacion ? { autorizacion: autorizacion.datos } : {}),
      });
      const hecha: VentaHecha = { codVenta: data.cod_venta, total: Number(data.total), pagoQr: data.pagoQr ?? null };
      // La pantalla no se limpia: queda bloqueada hasta que se haga la revisión
      localStorage.setItem(VENTA_EN_REVISION, JSON.stringify(hecha));
      setVentaHecha(hecha);
      setPidiendoPago(false);
      const aut = autorizacion ? ` Precio bajo el Mayor autorizado por ${autorizacion.admin}.` : '';
      setAutorizacion(null);
      flash(`Venta ${data.cod_venta} registrada y enviada a Confirmar venta.${aut} Falta la revisión.`);
    } catch (err) {
      // 409: el vendedor tiene una preventa sin revisar (quizá hecha en otra PC)
      if ((err as { response?: { status?: number } })?.response?.status === 409) {
        setPidiendoPago(false);
        setAutorizacion(null);
        flash(mensajeError(err, 'Tienes una preventa pendiente de revisión.'), 'err');
        void sincronizarRevision();
        return;
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const limpiarPantalla = () => {
    setCarrito([]);
    setClienteSel(null);
    setVentaHecha(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_CLI);
    localStorage.removeItem(VENTA_EN_REVISION);
  };

  const ventaRevisada = (codVenta: string, revisor: string) => {
    setRevisando(false);
    limpiarPantalla();
    setRecienRevisada(codVenta);
    flash(revisor ? `Venta ${codVenta} revisada por ${revisor}. Lista para una nueva venta.` : `La venta ${codVenta} ya estaba revisada. Lista para una nueva venta.`);
  };

  const imprimirBoleta = async () => {
    if (!ventaHecha) return;
    setImprimiendo(true);
    try {
      await imprimirBoletaVenta(ventaHecha.codVenta);
    } catch (err) {
      flash(mensajeError(err, 'No se pudo imprimir la boleta.'), 'err');
    } finally {
      setImprimiendo(false);
    }
  };

  // La revisión puede firmarse en otra PC o tablet (Revisiones pendientes), así
  // que el servidor manda: si la venta en espera ya se revisó o se anuló, se
  // libera la pantalla; si el vendedor tiene una preventa sin revisar (hecha en
  // otra PC), se bloquea aquí también.
  const sincronizarRevision = async () => {
    const local = leerVentaHecha();
    try {
      if (local) {
        const { data } = await api.get<{ revisadoPor?: string | null; estado: string }>(`/ventas/${local.codVenta}`);
        if (data.revisadoPor) ventaRevisada(local.codVenta, data.revisadoPor);
        else if (data.estado === 'A') { limpiarPantalla(); flash(`La venta ${local.codVenta} fue anulada. Lista para una nueva venta.`, 'err'); }
        return;
      }
      const { data } = await api.get<{ pendiente: { codVenta: string; total: number } | null }>('/ventas/revisiones/mia');
      if (data.pendiente) {
        const hecha: VentaHecha = { codVenta: data.pendiente.codVenta, total: Number(data.pendiente.total), pagoQr: null };
        localStorage.setItem(VENTA_EN_REVISION, JSON.stringify(hecha));
        setVentaHecha(hecha);
      }
    } catch { /* sin conexión: se vuelve a intentar */ }
  };

  useEffect(() => {
    const t = setTimeout(() => { void sincronizarRevision(); }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mientras espera la revisión, se consulta cada 10 s (puede firmarse en otra PC)
  useEffect(() => {
    if (!ventaHecha) return;
    const id = setInterval(() => { void sincronizarRevision(); }, 10_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ventaHecha?.codVenta]);
  useAlCambiarStock(() => { void sincronizarRevision(); }, { ruta: '/ventas/nueva' });

  const cancelarVenta = () => {
    if (ventaHecha) return;
    if (carrito.length > 0 || clienteSel || recienRevisada) {
      setPulsoRetroceso((n) => n + 1);
    }
    setRecienRevisada(null);
    setCarrito([]);
    setClienteSel(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_CLI);
  };

  const unidades = carrito.reduce((s, i) => s + i.cantidad, 0);

  const pasoFlujo: PasoFlujoVenta = recienRevisada
    ? 3
    : ventaHecha
    ? 2
    : (pidiendoAutorizacion || pidiendoPago || (clienteSel !== null && carrito.length > 0))
    ? 1
    : 0;

  const mensajeFlujo = recienRevisada
    ? `Venta ${recienRevisada} revisada. Continúa en Confirmar Venta para cerrarla en caja.`
    : ventaHecha
    ? `Venta ${ventaHecha.codVenta} registrada. Imprime la boleta y realiza la revisión física.`
    : pidiendoAutorizacion
    ? 'Esperando firma del administrador para autorizar precio bajo el Mayor.'
    : pidiendoPago
    ? 'Elige efectivo o QR para registrar la preventa.'
    : clienteSel && carrito.length > 0
    ? `Cliente y ${carrito.length} producto${carrito.length === 1 ? '' : 's'} listos. Presiona "Confirmar venta" para pasar al pago.`
    : clienteSel
    ? 'Cliente seleccionado. Agrega productos desde Búsqueda avanzada para avanzar.'
    : carrito.length > 0
    ? `${carrito.length} producto${carrito.length === 1 ? '' : 's'} en el carrito. Selecciona un cliente para pasar al pago.`
    : undefined;

  return (
    <div>
      <FlujoVentaTracker
        paso={pasoFlujo}
        rutaPropia="/ventas/nueva"
        codVenta={ventaHecha?.codVenta ?? recienRevisada ?? undefined}
        mensaje={mensajeFlujo}
        pulsoRetroceso={pulsoRetroceso}
      />

      {/* Venta registrada: boleta y revisión. La pantalla se libera al revisar. */}
      {ventaHecha && (
        <div style={{
          ...S.card, borderLeft: `4px solid ${ventaHecha.pagoQr ? '#d9a400' : '#1a7a40'}`,
          background: ventaHecha.pagoQr ? '#fffbea' : '#f3fbf6',
        }} role="status">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: BRAND.black }}>
                <i className="ti ti-circle-check" aria-hidden="true" style={{ color: '#1a7a40' }} /> Venta{' '}
                <span style={{ fontFamily: 'monospace' }}>{ventaHecha.codVenta}</span> registrada · Bs {ventaHecha.total}
              </div>
              <div style={{ fontSize: 12, color: BRAND.gray600, marginTop: 4 }}>
                {ventaHecha.pagoQr ? <>Pagada por <strong>QR</strong> a la cuenta de <strong>{ventaHecha.pagoQr}</strong>. </> : <>Pago en <strong>efectivo</strong>. </>}
                Ya está en Confirmar venta y en <strong>Revisiones pendientes</strong>. Para empezar otra venta falta la <strong>revisión</strong>:
                un revisor puede firmarla aquí o desde su propia pantalla.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button style={btnStyle('secondary')} onClick={() => void imprimirBoleta()} disabled={imprimiendo}>
                <i className="ti ti-printer" aria-hidden="true" /> {imprimiendo ? 'Preparando…' : 'Imprimir boleta'}
              </button>
              <button style={btnStyle('primary')} onClick={() => setRevisando(true)}>
                <i className="ti ti-checklist" aria-hidden="true" /> Realizar revisión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mientras espera la revisión, la venta no se puede modificar */}
      <fieldset disabled={!!ventaHecha} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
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

      {/* Los productos llegan desde el carrito de Búsqueda avanzada */}
      {carrito.length === 0 && (
        <div style={{ ...S.card, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div style={S.cardTitle}>Productos</div>
            <div style={{ fontSize: 13, color: BRAND.gray600 }}>
              Agrega productos en <strong>Búsqueda avanzada</strong> con el ícono <span style={{ display: 'inline-block', verticalAlign: 'middle' }}><IconoCarritoMas size={16} /></span> y
              luego presiona <strong>Realizar venta</strong> en el carrito de arriba.
            </div>
          </div>
          <button style={btnStyle('secondary')} onClick={() => navigate('/busqueda')}>
            <i className="ti ti-search" aria-hidden="true" /> Ir a Búsqueda avanzada
          </button>
        </div>
      )}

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

      </fieldset>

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

      {!ventaHecha && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <button className={UI_CLS.btnTouch} style={btnStyle()} onClick={cancelarVenta} disabled={loading}>
            <i className="ti ti-x" /> Cancelar
          </button>
          {bajoMinimo.length > 0 ? (
            // Precio bajo el Mayor: se puede vender solo con la firma de un Administrador
            <button
              className={UI_CLS.btnTouch}
              style={{ ...btnStyle('primary'), background: '#f5c518', color: '#3a2a00' }}
              onClick={() => void confirmarVenta()}
              disabled={loading || !carrito.length || !clienteSel || !tipoCambio}
              title={`${bajoMinimo.length} producto(s) por debajo del precio Mayor`}
            >
              <i className="ti ti-shield-check" />
              {loading ? 'Registrando…' : `Confirmar venta bajo autorización · Bs ${totalCarrito}`}
            </button>
          ) : (
            <button className={UI_CLS.btnTouch} style={btnStyle('primary')} onClick={() => void confirmarVenta()} disabled={loading || !carrito.length || !clienteSel || !tipoCambio}>
              <i className="ti ti-check" />
              {loading ? 'Registrando…' : `Confirmar venta · Bs ${totalCarrito}`}
            </button>
          )}
        </div>
      )}

      {pidiendoPago && (
        <FormaPagoModal
          titulo="Forma de pago"
          total={totalCarrito}
          onConfirmar={registrarVenta}
          onClose={cerrarPago}
        />
      )}

      {pidiendoAutorizacion && (
        <AutorizacionPrecioModal
          productos={bajoMinimo.map((i) => ({
            idFab: i.idFab, codFab: i.codFab, descPro: i.descPro, cantidad: i.cantidad,
            precio: i.precioUnitario, precioMayor: i.precioBase,
          }))}
          onAutorizada={autorizada}
          onClose={() => { setPidiendoAutorizacion(false); setPulsoRetroceso((n) => n + 1); }}
        />
      )}

      {revisando && ventaHecha && (
        <RevisionModal
          codVenta={ventaHecha.codVenta}
          productos={carrito.length}
          unidades={unidades}
          onRevisada={(revisor) => ventaRevisada(ventaHecha.codVenta, revisor)}
          onClose={() => { setRevisando(false); setPulsoRetroceso((n) => n + 1); }}
        />
      )}
    </div>
  );
}