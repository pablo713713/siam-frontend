import { avisarStockCambiado } from '../utils/eventosStock';
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { BRAND, S, badgeStyle, btnStyle } from '../components/ui/tokens';
import { FirmaTraspasoModal } from '../components/traspasos/FirmaTraspasoModal';
import { TraspasoAlmacenesVisual, type EstadoEnvioVisual } from '../components/traspasos/TraspasoAlmacenesVisual';
import { NuevoProductoModal } from '../components/productos/NuevoProductoModal';
import type {
  Almacen,
  ContextoTraspaso,
  IngresoMercaderiaRequest,
  TipoTraspasoRegistro as TipoTraspaso,
  MovimientoMercaderiaResponse,
  Producto,
  TraspasoAlmacenRequest,
} from '../types';

// INGRESO = Importaciones (antes "Actualizar mercadería"), en su propio apartado.
// INTERNO / EXTERNO = las dos modalidades de traspaso entre almacenes.
type TipoMovimiento = 'INGRESO' | 'INTERNO' | 'EXTERNO';
type ModoPantalla = 'MOVIMIENTOS' | 'IMPORTACIONES';

interface ProductoMovimiento {
  producto: Producto;
  cantidad: number;
  obs: string;
}

interface BusquedaProductosResponse {
  data: Producto[];
}

interface ApiErrorResponse {
  message?: string | string[];
}

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join(', ');
    if (message) return message;
  }
  return 'No se pudo completar la operación. Intenta nuevamente.';
};

const LIMIT = 30;

// Misma regla que el backend (calcularTipoTraspaso): solo se usa para mostrar
// qué firma se pedirá; el backend vuelve a calcularlo y es quien decide.
const calcularTipoTraspaso = (
  ctx: ContextoTraspaso | null, origen: string, destino: string, reposicion: boolean,
): TipoTraspaso => {
  const tienda = ctx?.almacenesTienda ?? [];
  const origenEnTienda = tienda.includes(origen);
  // Todo lo que va a MOTOR ZONE lo lleva un vendedor (doble firma), salvo una reposición
  if (destino === ctx?.almacenPrincipal && origen !== ctx?.almacenPrincipal) {
    return reposicion ? 'INGRESO_TIENDA' : 'SALIDA_VENTA';
  }
  if (!origenEnTienda && tienda.includes(destino)) return 'INGRESO_TIENDA';
  return 'ENTRE_ALMACENES';
};

const ETIQUETA_TIPO: Record<TipoTraspaso, { texto: string; ayuda: string; color: 'amber' | 'blue' | 'gray' }> = {
  SALIDA_VENTA: {
    texto: 'Salida',
    ayuda: 'Doble firma: primero tú (encargado) y luego el vendedor que se lleva los productos.',
    color: 'amber',
  },
  INGRESO_TIENDA: {
    texto: 'Ingreso a tienda',
    ayuda: 'Firmas tú con tu contraseña.',
    color: 'blue',
  },
  ENTRE_ALMACENES: {
    texto: 'Entre almacenes',
    ayuda: 'Firmas tú con tu contraseña.',
    color: 'gray',
  },
  EXTERNO: {
    texto: 'Traspaso externo',
    ayuda: 'Llegó de otra ubicación con su hoja firmada. Firmas solo tú, que recibes la mercadería.',
    color: 'blue',
  },
};

/** Importaciones: mismo formulario, solo el ingreso de mercadería. */
export function Importaciones() {
  return <MovimientosAlmacen modo="IMPORTACIONES" />;
}

export function MovimientosAlmacen({ modo = 'MOVIMIENTOS' }: { modo?: ModoPantalla }) {
  const { usuario } = useAuth();
  const [tipo, setTipo] = useState<TipoMovimiento>(modo === 'IMPORTACIONES' ? 'INGRESO' : 'INTERNO');
  const esTraspaso = tipo !== 'INGRESO';
  const [almacenes, setAlmacenes] = useState<Almacen[]>([]);
  const [loadingAlmacenes, setLoadingAlmacenes] = useState(true);
  const [almacenesError, setAlmacenesError] = useState('');
  const [almacenDestino, setAlmacenDestino] = useState('');
  const [almacenOrigen, setAlmacenOrigen] = useState('');
  const [termino, setTermino] = useState('');
  const [resultados, setResultados] = useState<Producto[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [items, setItems] = useState<ProductoMovimiento[]>([]);
  const [observacion, setObservacion] = useState('');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [contexto, setContexto] = useState<ContextoTraspaso | null>(null);
  const [firmaAbierta, setFirmaAbierta] = useState(false);
  const [errorFirma, setErrorFirma] = useState('');
  const [nuevoProductoAbierto, setNuevoProductoAbierto] = useState(false);
  const [busquedaHecha, setBusquedaHecha] = useState(false);
  // Hacia MOTOR ZONE sin vendedor: reposición de tienda, firma solo el encargado
  const [reposicion, setReposicion] = useState(false);
  // Almacén cuyo stock muestran los resultados de la búsqueda
  const [stockDe, setStockDe] = useState('');
  // Animación visual del camión transportando mercadería entre almacenes
  const [estadoEnvio, setEstadoEnvio] = useState<EstadoEnvioVisual>('preparando');
  const [ultimoEnvio, setUltimoEnvio] = useState<{ origen: string; destino: string; unidades: number } | null>(null);
  const timerEnvioRef = useRef<number | null>(null);
  const timerResetRef = useRef<number | null>(null);

  const limpiarTimersEnvio = () => {
    if (timerEnvioRef.current) window.clearTimeout(timerEnvioRef.current);
    if (timerResetRef.current) window.clearTimeout(timerResetRef.current);
  };

  useEffect(() => limpiarTimersEnvio, []);

  const dispararEntregaVisual = (origenNom: string, destinoNom: string, unidades: number) => {
    limpiarTimersEnvio();
    setUltimoEnvio({ origen: origenNom, destino: destinoNom, unidades });
    setEstadoEnvio('enviando');
    timerEnvioRef.current = window.setTimeout(() => {
      setEstadoEnvio('entregado');
      timerResetRef.current = window.setTimeout(() => {
        setEstadoEnvio('preparando');
        setUltimoEnvio(null);
      }, 3400);
    }, 1250);
  };

  // Registrar productos nuevos: quienes manejan mercadería (lo valida el backend)
  const puedeCrearProducto = Boolean(
    usuario?.roles?.some((r) => r === 'Administrador' || r === 'Encargado de Almacen'),
  );

  useEffect(() => {
    const cargarAlmacenes = async () => {
      try {
        const { data } = await api.get<Almacen[]>('/productos/almacenes-disponibles');
        setAlmacenes(data);
        if (modo === 'IMPORTACIONES') {
          setAlmacenDestino(data[0]?.codSuc ?? '');
          return;
        }
        // Si falla el contexto, el ingreso de mercadería sigue funcionando
        const { data: ctx } = await api.get<ContextoTraspaso>('/productos/traspaso/contexto');
        setContexto(ctx);
        // Interno: origen = uno de mis almacenes; destino por defecto MOTOR ZONE
        const sel = valoresIniciales('INTERNO', ctx);
        setAlmacenOrigen(sel.origen);
        setAlmacenDestino(sel.destino);
      } catch (requestError) {
        setAlmacenesError(getErrorMessage(requestError));
      } finally {
        setLoadingAlmacenes(false);
      }
    };
    void cargarAlmacenes();
    // Solo al montar: el modo de la pantalla no cambia
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listas de cada modalidad: solo almacenes con esa modalidad marcada por el Administrador.
  //  - Interno: origen = mis almacenes; destino = cualquiera con interno.
  //  - Externo: destino = mis almacenes (recibo yo); origen = cualquiera con externo.
  const listas = (t: TipoMovimiento, ctx: ContextoTraspaso | null) =>
    t === 'EXTERNO'
      ? { origenes: ctx?.externo?.origenes ?? [], destinos: ctx?.externo?.destinos ?? [] }
      : { origenes: ctx?.interno?.origenes ?? ctx?.origenes ?? [], destinos: ctx?.interno?.destinos ?? ctx?.destinos ?? [] };
  const lista = listas(tipo, contexto);
  const origenesTraspaso = tipo === 'EXTERNO'
    ? lista.origenes.filter((o) => o.codSuc !== almacenDestino)
    : lista.origenes;
  const destinosTraspaso = tipo === 'EXTERNO'
    ? lista.destinos
    : lista.destinos.filter((d) => d.codSuc !== almacenOrigen);

  // Interno: destino por defecto MOTOR ZONE (casi todo va ahí).
  // Externo: destino = mi primer almacén; origen = el primero distinto.
  function valoresIniciales(t: TipoMovimiento, ctx: ContextoTraspaso | null) {
    const l = listas(t, ctx);
    if (t === 'EXTERNO') {
      const destino = l.destinos[0]?.codSuc ?? '';
      return { destino, origen: l.origenes.find((o) => o.codSuc !== destino)?.codSuc ?? '' };
    }
    const origen = l.origenes[0]?.codSuc ?? '';
    const principal = ctx?.almacenPrincipal ?? '';
    const destino = principal && principal !== origen && l.destinos.some((d) => d.codSuc === principal)
      ? principal
      : l.destinos.find((d) => d.codSuc !== origen)?.codSuc ?? '';
    return { origen, destino };
  }

  const destinoEsPrincipal = tipo === 'INTERNO'
    && almacenDestino === contexto?.almacenPrincipal && almacenOrigen !== contexto?.almacenPrincipal;
  const tipoTraspaso: TipoTraspaso = tipo === 'EXTERNO'
    ? 'EXTERNO'
    : calcularTipoTraspaso(contexto, almacenOrigen, almacenDestino, reposicion && destinoEsPrincipal);
  const puedeTraspasar = Boolean(
    contexto?.puedeTraspasar && (tipo === 'EXTERNO' ? lista.destinos.length > 0 : lista.origenes.length > 0),
  );

  const cambiarTipo = (valor: TipoMovimiento) => {
    limpiarTimersEnvio();
    setEstadoEnvio('preparando');
    setUltimoEnvio(null);
    setTipo(valor);
    setError('');
    setExito('');
    setResultados([]);
    setBusquedaHecha(false);
    const sel = valoresIniciales(valor, contexto);
    setAlmacenOrigen(sel.origen);
    setAlmacenDestino(sel.destino);
  };

  const cambiarOrigen = (origen: string) => {
    setAlmacenOrigen(origen);
    if (tipo === 'INTERNO' && almacenDestino === origen) {
      setAlmacenDestino(lista.destinos.find((d) => d.codSuc !== origen)?.codSuc ?? '');
    }
  };

  const cambiarDestino = (destino: string) => {
    setAlmacenDestino(destino);
    if (tipo === 'EXTERNO' && almacenOrigen === destino) {
      setAlmacenOrigen(lista.origenes.find((o) => o.codSuc !== destino)?.codSuc ?? '');
    }
  };

  const buscarProductos = async () => {
    const query = termino.trim();
    if (!query) {
      setError('Ingresa una descripción o código para buscar productos.');
      return;
    }

    setError('');
    setExito('');
    setBuscando(true);
    try {
      // Traspaso (interno o externo): stock en el almacén de origen · Ingreso: en el de destino
      const codSuc = esTraspaso ? almacenOrigen : almacenDestino;
      const { data } = await api.get<BusquedaProductosResponse>(
        '/productos/search/advanced',
        { params: { q: query, page: 1, limit: LIMIT, ...(codSuc ? { cod_suc: codSuc } : {}) } },
      );
      setResultados(data.data ?? []);
      setStockDe(codSuc);
      setBusquedaHecha(true);
    } catch (requestError) {
      setResultados([]);
      setError(getErrorMessage(requestError));
    } finally {
      setBuscando(false);
    }
  };

  const agregarProducto = (producto: Producto) => {
    if (producto.idFab == null) {
      setError('El producto seleccionado no tiene un ID de fábrica válido.');
      return;
    }
    setError('');
    setExito('');
    if (estadoEnvio === 'entregado') {
      limpiarTimersEnvio();
      setEstadoEnvio('preparando');
      setUltimoEnvio(null);
    }
    setItems((actuales) => {
      if (actuales.some((item) => item.producto.idFab === producto.idFab)) return actuales;
      return [...actuales, { producto, cantidad: 1, obs: '' }];
    });
  };

  const actualizarItem = (
    idFab: number,
    cambio: Partial<Pick<ProductoMovimiento, 'cantidad' | 'obs'>>,
  ) => {
    setItems((actuales) =>
      actuales.map((item) =>
        item.producto.idFab === idFab ? { ...item, ...cambio } : item,
      ),
    );
  };

  const registrarMovimiento = async () => {
    if (items.length === 0) {
      setError('Agrega al menos un producto para continuar.');
      return;
    }
    if (items.some((item) => !Number.isInteger(item.cantidad) || item.cantidad < 1)) {
      setError('Cada cantidad debe ser un número entero mayor a cero.');
      return;
    }
    if (!usuario?.cod_usu) {
      setError('No se pudo identificar al usuario. Vuelve a iniciar sesión.');
      return;
    }
    if (!almacenDestino) {
      setError('Selecciona el almacén destino.');
      return;
    }
    if (esTraspaso && (!almacenOrigen || almacenOrigen === almacenDestino)) {
      setError('Selecciona almacenes de origen y destino diferentes.');
      return;
    }

    setError('');
    setExito('');

    // El traspaso se firma antes de registrarse
    if (esTraspaso) {
      setErrorFirma('');
      setFirmaAbierta(true);
      return;
    }

    setEnviando(true);
    setEstadoEnvio('enviando');
    try {
      const unidadesIngreso = items.reduce((s, i) => s + i.cantidad, 0);
      const { data } = await api.post<MovimientoMercaderiaResponse>(
        '/productos/actualizar-mercaderia',
        {
          cod_suc: almacenDestino,
          obs: observacion.trim() || undefined,
          items: payloadItems(),
        } satisfies IngresoMercaderiaRequest,
      );
      setExito(data.message);
      avisarStockCambiado(items.map((i) => i.producto.idFab!));
      dispararEntregaVisual('Importación', almacenNombre(almacenDestino), unidadesIngreso);
      limpiarFormulario();
    } catch (requestError) {
      setEstadoEnvio('preparando');
      setError(getErrorMessage(requestError));
    } finally {
      setEnviando(false);
    }
  };

  const payloadItems = () => items.map((item) => ({
    id_fab: item.producto.idFab!,
    cantidad: item.cantidad,
    ...(item.obs.trim() ? { obs: item.obs.trim() } : {}),
  }));

  const limpiarFormulario = () => {
    setItems([]);
    setObservacion('');
    setResultados([]);
    setTermino('');
    setBusquedaHecha(false);
  };

  // Se llama desde el modal de firma
  const registrarTraspasoFirmado = async (firma: { password_firma: string; password_encargado?: string; cod_usu_vendedor?: string }) => {
    setErrorFirma('');
    setEnviando(true);
    setEstadoEnvio('enviando');
    try {
      const unidadesTraspaso = items.reduce((s, i) => s + i.cantidad, 0);
      const { data } = await api.post<MovimientoMercaderiaResponse>(
        '/productos/traspaso',
        {
          modalidad: tipo === 'EXTERNO' ? 'EXTERNO' : 'INTERNO',
          cod_suc_ori: almacenOrigen,
          cod_suc_des: almacenDestino,
          ...firma,
          ...(destinoEsPrincipal ? { reposicion } : {}),
          obs: observacion.trim() || undefined,
          items: payloadItems(),
        } satisfies TraspasoAlmacenRequest,
      );
      const f = data.firma;
      setExito(
        f
          ? `${data.message}. ` +
            (f.encargado
              ? `Entregó ${f.encargado.nombre || f.encargado.alias} y se lo llevó ${f.firmante.nombre || f.firmante.alias}`
              : tipo === 'EXTERNO'
                ? `Recibido y firmado por ${f.firmante.nombre || f.firmante.alias}`
                : `Firmado por ${f.firmante.nombre || f.firmante.alias}`) +
            ` el ${f.fechaBolivia} a las ${f.horaBolivia}.`
          : data.message,
      );
      setFirmaAbierta(false);
      // Nueva venta (y otras pantallas abiertas) vuelven a leer el stock
      avisarStockCambiado(items.map((i) => i.producto.idFab!));
      dispararEntregaVisual(almacenNombre(almacenOrigen), almacenNombre(almacenDestino), unidadesTraspaso);
      limpiarFormulario();
    } catch (requestError) {
      // Contraseña incorrecta, sin stock, etc.: se muestra dentro del modal
      setEstadoEnvio('preparando');
      setErrorFirma(getErrorMessage(requestError));
    } finally {
      setEnviando(false);
    }
  };

  const almacenNombre = (codigo: string) =>
    [...almacenes, ...(contexto?.origenes ?? []), ...(contexto?.destinos ?? [])]
      .find((almacen) => almacen.codSuc === codigo)?.nomSuc ?? codigo;

  return (
    <div>
      <header style={S.pageHeader}>
        <div>
          <h1 style={S.pageTitle}>{modo === 'IMPORTACIONES' ? 'Importaciones' : 'Movimientos entre almacenes'}</h1>
          <p style={S.pageSubtitle}>
            {modo === 'IMPORTACIONES'
              ? 'Registra el ingreso de mercadería importada a un almacén.'
              : 'Traspasos internos (mismo lugar) y externos (llegan de otra ubicación).'}
          </p>
        </div>
      </header>

      {almacenesError && <div style={S.errorBanner} role="alert">{almacenesError}</div>}
      {error && <div style={S.errorBanner} role="alert">{error}</div>}
      {exito && <div style={S.successBanner} role="status">{exito}</div>}

      {modo === 'MOVIMIENTOS' && (
      <section style={S.card} aria-label="Tipo de traspaso">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {([
            ['INTERNO', 'Traspaso interno', 'ti-transfer'],
            ['EXTERNO', 'Traspaso externo', 'ti-truck-delivery'],
          ] as const).map(([valor, etiqueta, icono]) => (
            <button
              key={valor}
              type="button"
              onClick={() => cambiarTipo(valor)}
              style={tipo === valor ? btnStyle('primary') : btnStyle()}
              aria-pressed={tipo === valor}
            >
              <i className={`ti ${icono}`} aria-hidden="true" />
              {etiqueta}
            </button>
          ))}
        </div>
        <p style={{ fontSize: 12, color: BRAND.gray600, margin: '10px 0 0' }}>
          {tipo === 'EXTERNO'
            ? 'La mercadería llegó de otro lugar (en camión, con una hoja firmada). Eliges tu almacén como destino y firmas solo tú.'
            : 'Los dos almacenes están en el mismo lugar: firman el que entrega y el que lleva los productos.'}
        </p>
      </section>
      )}

      <section style={S.card}>
        <h2 style={S.cardTitle}>Almacenes</h2>
        {loadingAlmacenes ? (
          <p style={{ color: BRAND.gray600, fontSize: 13 }}>Cargando almacenes…</p>
        ) : almacenes.length === 0 ? (
          <p style={{ color: BRAND.gray600, fontSize: 13 }}>No hay almacenes disponibles para movimientos.</p>
        ) : (
          <TraspasoAlmacenesVisual
            modo={tipo}
            origenes={origenesTraspaso}
            destinos={esTraspaso ? destinosTraspaso : almacenes}
            almacenOrigen={almacenOrigen}
            almacenDestino={almacenDestino}
            almacenPrincipal={contexto?.almacenPrincipal}
            onCambiarOrigen={cambiarOrigen}
            onCambiarDestino={cambiarDestino}
            origenBloqueado={tipo === 'INTERNO' && origenesTraspaso.length <= 1}
            deshabilitado={enviando}
            totalProductos={items.length}
            totalUnidades={items.reduce((s, i) => s + i.cantidad, 0)}
            estadoEnvio={estadoEnvio}
            ultimoEnvio={ultimoEnvio}
          />
        )}
        {esTraspaso && !loadingAlmacenes && !puedeTraspasar && (
          <p style={{ color: BRAND.red, fontSize: 12, marginBottom: 0 }} role="alert">
            {!contexto?.puedeTraspasar
              ? 'Solo un usuario con rol "Encargado de Almacen" puede registrar traspasos.'
              : tipo === 'EXTERNO'
                ? 'No tienes ningún almacén asignado que esté habilitado para traspaso externo. Pide al administrador que lo revise.'
                : 'No tienes ningún almacén asignado que esté habilitado para traspaso interno. Pide al administrador que lo revise.'}
          </p>
        )}
        {esTraspaso && puedeTraspasar && almacenOrigen && almacenDestino && almacenOrigen !== almacenDestino && (
          <p style={{ fontSize: 12, color: BRAND.gray600, margin: '12px 0 0', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={badgeStyle(ETIQUETA_TIPO[tipoTraspaso].color)}>{ETIQUETA_TIPO[tipoTraspaso].texto}</span>
            {ETIQUETA_TIPO[tipoTraspaso].ayuda}
          </p>
        )}
        {tipo === 'INTERNO' && puedeTraspasar && destinoEsPrincipal && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: BRAND.gray600, marginTop: 8 }}>
            <input type="checkbox" checked={reposicion} disabled={enviando} onChange={(e) => setReposicion(e.target.checked)} />
            Es una reposición de tienda: ningún vendedor se lleva estos productos (firma solo el encargado)
          </label>
        )}
        {esTraspaso && almacenOrigen && almacenDestino && almacenOrigen === almacenDestino && (
          <p style={{ color: BRAND.red, fontSize: 12, marginBottom: 0 }} role="alert">
            El almacén de origen y destino deben ser diferentes.
          </p>
        )}
      </section>

      <section style={S.card}>
        <h2 style={S.cardTitle}>Agregar productos</h2>
        <form
          onSubmit={(event) => { event.preventDefault(); void buscarProductos(); }}
          style={{ display: 'flex', alignItems: 'end', gap: 10, flexWrap: 'wrap' }}
        >
          <div style={{ ...S.formGroup, flex: 1, minWidth: 220, marginBottom: 0 }}>
            <label htmlFor="producto-busqueda" style={S.label}>Descripción o código de fábrica</label>
            <input
              id="producto-busqueda"
              value={termino}
              onChange={(event) => { setTermino(event.target.value); setBusquedaHecha(false); }}
              style={S.input}
              placeholder="Buscar producto"
              disabled={buscando || enviando}
            />
          </div>
          <button type="submit" style={btnStyle('secondary')} disabled={buscando || enviando}>
            <i className="ti ti-search" aria-hidden="true" />
            {buscando ? 'Buscando…' : 'Buscar'}
          </button>
        </form>

        {resultados.length > 0 && (
          <div style={{ overflowX: 'auto', marginTop: 16 }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Código fábrica</th>
                  <th style={S.th}>Descripción</th>
                  <th style={S.th}>Marca</th>
                  {stockDe && <th style={{ ...S.th, textAlign: 'right' }}>Stock en {almacenNombre(stockDe)}</th>}
                  <th style={S.th}></th>
                </tr>
              </thead>
              <tbody>
                {resultados.map((producto, index) => {
                  const agregado = items.some((item) => item.producto.idFab === producto.idFab);
                  // Verde suave: hay stock en el almacén · rojo pastel: no hay
                  const stock = producto.stockAlmacen;
                  const fondo = stockDe && stock !== undefined ? (stock > 0 ? '#eaf7ee' : '#fdecec') : undefined;
                  return (
                    <tr key={`${producto.idFab ?? producto.id}-${index}`} style={{ background: fondo }}>
                      <td style={S.td}>{producto.codFab ?? '—'}</td>
                      <td style={S.td}>{producto.descPro}</td>
                      <td style={S.td}>{producto.marca ?? '—'}</td>
                      {stockDe && (
                        <td style={{ ...S.td, textAlign: 'right', fontWeight: 700, color: (stock ?? 0) > 0 ? '#1a7a40' : BRAND.red, fontVariantNumeric: 'tabular-nums' }}>
                          {stock ?? '—'}
                        </td>
                      )}
                      <td style={S.td}>
                        <button
                          type="button"
                          style={btnStyle(agregado ? 'ghost' : 'secondary', 'sm')}
                          onClick={() => agregarProducto(producto)}
                          disabled={agregado || producto.idFab == null || enviando}
                        >
                          {agregado ? 'Agregado' : 'Agregar'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!buscando && termino.trim() && resultados.length === 0 && (
          <p style={{ color: BRAND.gray600, fontSize: 13, marginBottom: 0 }}>
            {busquedaHecha
              ? 'No se encontró ningún producto con ese texto.'
              : 'Usa el botón Buscar para consultar productos.'}
          </p>
        )}

        {/* Mercadería nueva que todavía no existe en el sistema */}
        {tipo === 'INGRESO' && busquedaHecha && puedeCrearProducto && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 14, paddingTop: 14, borderTop: `1px solid ${BRAND.gray200}` }}>
            <span style={{ fontSize: 12, color: BRAND.gray600 }}>
              ¿Llegó un producto que no está en la lista?
            </span>
            <button
              type="button"
              style={btnStyle('secondary', 'sm')}
              onClick={() => setNuevoProductoAbierto(true)}
              disabled={enviando}
            >
              <i className="ti ti-plus" aria-hidden="true" />
              Registrar nuevo producto
            </button>
          </div>
        )}
      </section>

      <section style={S.card}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
          <h2 style={{ ...S.cardTitle, marginBottom: 0 }}>Detalle del movimiento</h2>
          <span style={badgeStyle('gray')}>{items.length} producto{items.length === 1 ? '' : 's'}</span>
        </div>

        {items.length === 0 ? (
          <p style={{ ...S.emptyState, padding: '20px 8px' }}>Agrega productos para preparar el movimiento.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Código</th>
                  <th style={S.th}>Producto</th>
                  <th style={{ ...S.th, width: 130 }}>Cantidad</th>
                  <th style={S.th}>Observación del producto</th>
                  <th style={S.th}></th>
                </tr>
              </thead>
              <tbody>
                {items.map(({ producto, cantidad, obs }) => (
                  <tr key={producto.idFab}>
                    <td style={S.td}>{producto.codFab ?? '—'}</td>
                    <td style={S.td}>{producto.descPro}</td>
                    <td style={S.td}>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={cantidad}
                        onChange={(event) => actualizarItem(producto.idFab!, { cantidad: Number(event.target.value) })}
                        style={{ ...S.input, minWidth: 90 }}
                        aria-label={`Cantidad de ${producto.descPro}`}
                        disabled={enviando}
                      />
                      {esTraspaso && producto.stockAlmacen !== undefined && stockDe === almacenOrigen && (
                        <div style={{ fontSize: 11, marginTop: 4, color: cantidad > producto.stockAlmacen ? BRAND.red : BRAND.gray600 }}>
                          Disponible: {producto.stockAlmacen}
                        </div>
                      )}
                    </td>
                    <td style={S.td}>
                      <input
                        value={obs}
                        onChange={(event) => actualizarItem(producto.idFab!, { obs: event.target.value })}
                        style={S.input}
                        aria-label={`Observación de ${producto.descPro}`}
                        disabled={enviando}
                      />
                    </td>
                    <td style={S.td}>
                      <button
                        type="button"
                        style={btnStyle('danger', 'sm')}
                        onClick={() => setItems((actuales) => actuales.filter((item) => item.producto.idFab !== producto.idFab))}
                        disabled={enviando}
                        aria-label={`Quitar ${producto.descPro}`}
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ ...S.formGroup, marginTop: 16 }}>
          <label htmlFor="observacion-movimiento" style={S.label}>Observación general</label>
          <textarea
            id="observacion-movimiento"
            value={observacion}
            onChange={(event) => setObservacion(event.target.value)}
            style={{ ...S.input, minHeight: 82, resize: 'vertical' }}
            disabled={enviando}
          />
        </div>

        {esTraspaso && almacenOrigen && almacenDestino && (
          <p style={{ color: BRAND.gray600, fontSize: 12 }}>
            {almacenNombre(almacenOrigen)} <i className="ti ti-arrow-right" aria-hidden="true" /> {almacenNombre(almacenDestino)}
          </p>
        )}
        <button
          type="button"
          style={btnStyle('primary')}
          onClick={() => void registrarMovimiento()}
          disabled={
            enviando || loadingAlmacenes || almacenes.length === 0 || Boolean(almacenesError)
            || (esTraspaso && !puedeTraspasar)
          }
        >
          <i className={`ti ${tipo === 'INGRESO' ? 'ti-package-import' : 'ti-transfer'}`} aria-hidden="true" />
          {enviando
            ? 'Registrando…'
            : tipo === 'INGRESO'
              ? 'Registrar ingreso de mercadería'
              : 'Firmar y registrar traspaso'}
        </button>
      </section>

      {nuevoProductoAbierto && (
        <NuevoProductoModal
          onClose={() => setNuevoProductoAbierto(false)}
          onCreado={(producto) => {
            setNuevoProductoAbierto(false);
            agregarProducto(producto);
            setExito(`Producto "${producto.descPro}" registrado y agregado al ingreso. Indica la cantidad que llegó.`);
          }}
        />
      )}

      {firmaAbierta && (
        <FirmaTraspasoModal
          tipo={tipoTraspaso}
          origen={almacenNombre(almacenOrigen)}
          destino={almacenNombre(almacenDestino)}
          totalProductos={items.length}
          totalUnidades={items.reduce((s, i) => s + i.cantidad, 0)}
          nombreEncargado={`${usuario?.nombre ?? ''} ${usuario?.apellido ?? ''}`.trim() || usuario?.alias || ''}
          enviando={enviando}
          error={errorFirma}
          onCancel={() => setFirmaAbierta(false)}
          onConfirm={(firma) => void registrarTraspasoFirmado(firma)}
        />
      )}
    </div>
  );
}
