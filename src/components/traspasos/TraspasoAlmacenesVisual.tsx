import { useEffect, useId, useRef, useState } from 'react';
import type { Almacen } from '../../types';
import css from './TraspasoAlmacenesVisual.module.css';

export type EstadoEnvioVisual = 'preparando' | 'enviando' | 'entregado';

export interface TraspasoAlmacenesVisualProps {
  /** Modalidad actual: INTERNO, EXTERNO o INGRESO (Importaciones). */
  modo: 'INGRESO' | 'INTERNO' | 'EXTERNO';
  /** Almacenes disponibles para elegir como origen (solo traspasos). */
  origenes: Almacen[];
  /** Almacenes disponibles para elegir como destino. */
  destinos: Almacen[];
  almacenOrigen: string;
  almacenDestino: string;
  /** Código de la tienda principal (MOTOR ZONE) para destacarla visualmente. */
  almacenPrincipal?: string;
  onCambiarOrigen: (codSuc: string) => void;
  onCambiarDestino: (codSuc: string) => void;
  /** Si el selector de origen está bloqueado (ej. solo un almacén asignado). */
  origenBloqueado?: boolean;
  /** Si el formulario está enviando o deshabilitado. */
  deshabilitado?: boolean;
  /** Cantidad de productos distintos cargados en el detalle. */
  totalProductos: number;
  /** Suma de unidades cargadas (se refleja como cajas en la tolva del camión). */
  totalUnidades: number;
  /** Estado del traslado en curso para disparar la animación de entrega. */
  estadoEnvio: EstadoEnvioVisual;
  /** Resumen del último traslado completado (mantiene el rótulo visible durante la entrega). */
  ultimoEnvio?: { origen: string; destino: string; unidades: number } | null;
}

/**
 * Ilustración vectorial de un almacén / tienda con cortina metálica animada
 * que se levanta al abrir el selector o al salir/recibir el camión.
 */
function EdificioAlmacen({
  abierto,
  esPrincipal,
  rol,
  cajas = 3,
}: {
  abierto: boolean;
  esPrincipal: boolean;
  rol: 'origen' | 'destino' | 'opcion';
  cajas?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const roofColor = esPrincipal ? '#D72626' : rol === 'origen' ? '#1E293B' : '#141414';
  const accentColor = esPrincipal ? '#B91C1C' : '#D72626';

  return (
    <svg
      className={`${css.edificioSvg} ${rol === 'opcion' ? css.edificioMini : ''} ${abierto ? css.puertaAbierta : ''}`}
      viewBox="0 0 88 66"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-wall`} x1="12" y1="22" x2="76" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E5E7EB" />
        </linearGradient>
        <linearGradient id={`${uid}-interior`} x1="44" y1="31" x2="44" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#111827" />
          <stop offset="100%" stopColor="#273142" />
        </linearGradient>
      </defs>

      {/* Base / vereda */}
      <rect x="4" y="59" width="80" height="4" rx="2" fill="#D1D5DB" />

      {/* Paredes del galpón */}
      <rect x="10" y="22" width="68" height="38" rx="2.5" fill={`url(#${uid}-wall)`} stroke="#9CA3AF" strokeWidth="1.2" />

      {/* Techo industrial a dos aguas */}
      <path d="M5 24L44 7L83 24V27.5H5V24Z" fill={roofColor} />
      <path d="M10 24.5H78" stroke={accentColor} strokeWidth="2.5" />

      {/* Cartel pequeño superior */}
      <rect x="28" y="15.5" width="32" height="6" rx="1.5" fill="#FFFFFF" opacity="0.92" />
      <rect x="33" y="17.8" width="22" height="1.6" rx="0.8" fill={roofColor} opacity="0.85" />

      {/* Interior del almacén (visible al levantarse la cortina) */}
      <rect x="22" y="32" width="44" height="27" rx="1.5" fill={`url(#${uid}-interior)`} />

      {/* Estanterías y cajas adentro */}
      <g opacity="0.95">
        {cajas >= 1 && (
          <g>
            <rect x="26" y="49" width="11" height="9.5" rx="1" fill="#D99B52" stroke="#9A6426" strokeWidth="0.8" />
            <line x1="31.5" y1="49" x2="31.5" y2="53" stroke="#F3D5A5" strokeWidth="1.5" />
          </g>
        )}
        {cajas >= 2 && (
          <g>
            <rect x="38.5" y="48" width="12" height="10.5" rx="1" fill="#C9883E" stroke="#8C561B" strokeWidth="0.8" />
            <line x1="44.5" y1="48" x2="44.5" y2="52.5" stroke="#F3D5A5" strokeWidth="1.5" />
          </g>
        )}
        {cajas >= 3 && (
          <g>
            <rect x="52" y="50" width="10" height="8.5" rx="1" fill="#E0A760" stroke="#9A6426" strokeWidth="0.8" />
            <rect x="32" y="40.5" width="11" height="8.5" rx="1" fill="#E3AF6E" stroke="#9A6426" strokeWidth="0.8" />
            <line x1="37.5" y1="40.5" x2="37.5" y2="44" stroke="#F8E2BF" strokeWidth="1.3" />
          </g>
        )}
      </g>

      {/* Cortina metálica enrollable (se levanta con scaleY cuando abierto = true) */}
      <g className={css.cortina}>
        <rect x="22" y="32" width="44" height="27" rx="1" fill="#CBD5E1" stroke="#64748B" strokeWidth="1" />
        <line x1="23" y1="36.5" x2="65" y2="36.5" stroke="#94A3B8" strokeWidth="1" />
        <line x1="23" y1="41" x2="65" y2="41" stroke="#94A3B8" strokeWidth="1" />
        <line x1="23" y1="45.5" x2="65" y2="45.5" stroke="#94A3B8" strokeWidth="1" />
        <line x1="23" y1="50" x2="65" y2="50" stroke="#94A3B8" strokeWidth="1" />
        <line x1="23" y1="54.5" x2="65" y2="54.5" stroke="#94A3B8" strokeWidth="1" />
        <rect x="40" y="55.8" width="8" height="1.8" rx="0.9" fill="#475569" />
      </g>

      {/* Marco del portón */}
      <rect x="21.5" y="31.5" width="45" height="28" rx="1.5" stroke="#475569" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

/**
 * Camioncito kei blanco transportando cajas de mercadería en la tolva
 * de un almacén a otro.
 */
function CamionCarga({
  cajas,
  enMarcha,
  descargado,
}: {
  cajas: number;
  enMarcha: boolean;
  descargado: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const mostrarCajas = !descargado && cajas > 0;
  const cantCajas = Math.min(3, cajas);

  return (
    <svg
      className={`${css.truckSvg} ${enMarcha ? css.truckEnMarcha : css.truckQuieto}`}
      viewBox="0 0 84 54"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-cab`} x1="42" y1="14" x2="66" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#B8C1CB" />
        </linearGradient>
        <linearGradient id={`${uid}-bed`} x1="14" y1="26" x2="43" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <radialGradient id={`${uid}-rim`} cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#8A939E" />
        </radialGradient>
      </defs>

      {/* Sombra */}
      <ellipse cx="44" cy="48.5" rx="22" ry="2.4" fill="#000000" opacity="0.2" />

      {/* Estelas rojas SIAM al transportar */}
      <g className={css.estelasWrap} stroke="#D72626" strokeLinecap="round">
        <line className={`${css.estela} ${css.estela1}`} x1="3" y1="24" x2="12.5" y2="24" strokeWidth="2.2" />
        <line className={`${css.estela} ${css.estela2}`} x1="0.5" y1="30" x2="12" y2="30" strokeWidth="2.6" />
        <line className={`${css.estela} ${css.estela3}`} x1="4.5" y1="36" x2="13" y2="36" strokeWidth="2" />
      </g>

      {/* Cuerpo completo del camión */}
      <g className={css.truckBody}>
        {/* Cajas cargadas en la tolva */}
        {mostrarCajas && (
          <g className={css.cajasCarga}>
            {cantCajas >= 1 && (
              <g>
                <rect x="17.5" y="21.5" width="10.5" height="9.5" rx="1.1" fill="#D99B52" stroke="#9A6426" strokeWidth="0.9" />
                <line x1="22.7" y1="21.5" x2="22.7" y2="25.2" stroke="#F6DEC0" strokeWidth="1.6" />
              </g>
            )}
            {cantCajas >= 2 && (
              <g>
                <rect x="29" y="20.5" width="11" height="10.5" rx="1.1" fill="#C8873D" stroke="#8C561B" strokeWidth="0.9" />
                <line x1="34.5" y1="20.5" x2="34.5" y2="24.5" stroke="#F6DEC0" strokeWidth="1.6" />
              </g>
            )}
            {cantCajas >= 3 && (
              <g>
                <rect x="23" y="13" width="10.5" height="8.8" rx="1.1" fill="#E3AE6B" stroke="#9A6426" strokeWidth="0.9" />
                <line x1="28.2" y1="13" x2="28.2" y2="16.4" stroke="#FAE7CC" strokeWidth="1.5" />
              </g>
            )}
          </g>
        )}

        {/* Chasis */}
        <rect x="17" y="36.5" width="43" height="3.4" rx="1.2" fill="#1E2328" />

        {/* Tolva */}
        <rect x="15.5" y="29.5" width="26.5" height="8" rx="1.3" fill={`url(#${uid}-bed)`} stroke="#94A3B8" strokeWidth="0.8" />
        <line x1="23" y1="30.2" x2="23" y2="36.8" stroke="#CBD5E1" strokeWidth="0.9" />
        <line x1="31" y1="30.2" x2="31" y2="36.8" stroke="#CBD5E1" strokeWidth="0.9" />
        <rect x="40.5" y="18.5" width="1.8" height="11.5" rx="0.8" fill="#DCE3EA" stroke="#94A3B8" strokeWidth="0.5" />

        {/* Cabina kei truck */}
        <path
          d="M42.5 38V19C42.5 17.3 43.8 16.2 45.6 16.2H55.5C57.2 16.2 58.6 17.1 59.5 18.6L64.2 26.5C65.3 28.3 65.8 30.3 65.8 32.3V36.2C65.8 37.5 64.7 38.5 63.3 38.5L42.5 38Z"
          fill={`url(#${uid}-cab)`}
          stroke="#8E9AA6"
          strokeWidth="0.8"
        />
        {/* Ventana + parabrisas */}
        <path d="M45 19.2H53.6L56.4 26.7H45V19.2Z" fill="#1E293B" />
        <path d="M55.5 18.8H57.9L62.4 26.6H58.6L55.5 18.8Z" fill="#334155" />
        <line x1="57" y1="20" x2="60.2" y2="25.3" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />

        {/* Franja roja SIAM */}
        <line x1="16.2" y1="34.8" x2="59.2" y2="34.8" stroke="#D72626" strokeWidth="1.7" strokeLinecap="round" />

        {/* Faro y placa amarilla */}
        <rect x="61.4" y="29.4" width="4.2" height="3.2" rx="0.8" fill="#FFF3B0" stroke="#7E8894" strokeWidth="0.6" />
        <rect x="63.4" y="33.2" width="2.4" height="3.1" rx="0.4" fill="#F5C400" stroke="#9C7800" strokeWidth="0.4" />

        {/* Ruedas 3/4 */}
        <circle cx="24" cy="41" r="4.4" fill="#131619" />
        <circle cx="59.5" cy="41" r="4.2" fill="#131619" />

        {/* Rueda trasera girando */}
        <g className={css.ruedaTrasera}>
          <circle cx="28.5" cy="42" r="5.4" fill="#23262A" stroke="#0A0C0E" strokeWidth="0.9" />
          <circle cx="28.5" cy="42" r="3.2" fill={`url(#${uid}-rim)`} stroke="#757E89" strokeWidth="0.6" />
          <line x1="28.5" y1="39.1" x2="28.5" y2="44.9" stroke="#5B646F" strokeWidth="0.9" />
          <line x1="25.6" y1="42" x2="31.4" y2="42" stroke="#5B646F" strokeWidth="0.9" />
          <circle cx="28.5" cy="42" r="1.1" fill="#D72626" />
        </g>

        {/* Rueda delantera girando */}
        <g className={css.ruedaDelantera}>
          <circle cx="54.5" cy="42" r="5.4" fill="#23262A" stroke="#0A0C0E" strokeWidth="0.9" />
          <circle cx="54.5" cy="42" r="3.2" fill={`url(#${uid}-rim)`} stroke="#757E89" strokeWidth="0.6" />
          <line x1="54.5" y1="39.1" x2="54.5" y2="44.9" stroke="#5B646F" strokeWidth="0.9" />
          <line x1="51.6" y1="42" x2="57.4" y2="42" stroke="#5B646F" strokeWidth="0.9" />
          <circle cx="54.5" cy="42" r="1.1" fill="#D72626" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Selector visual de almacenes + pista animada de traslado:
 * - Cada almacén se representa como un edificio real con cortina metálica.
 * - Al hacer clic en un almacén, su cortina se levanta y despliega la galería
 *   de almacenes disponibles (siguiendo exactamente la lógica de INTERNO / EXTERNO / INGRESO).
 * - Entre origen y destino corre un camioncito cargado con cajas que recorre la
 *   ruta al cambiar almacenes, al cargar mercadería y al registrar el traslado.
 */
export function TraspasoAlmacenesVisual({
  modo,
  origenes,
  destinos,
  almacenOrigen,
  almacenDestino,
  almacenPrincipal,
  onCambiarOrigen,
  onCambiarDestino,
  origenBloqueado = false,
  deshabilitado = false,
  totalProductos,
  totalUnidades,
  estadoEnvio,
  ultimoEnvio,
}: TraspasoAlmacenesVisualProps) {
  const esTraspaso = modo !== 'INGRESO';
  const [abierto, setAbierto] = useState<'origen' | 'destino' | null>(null);
  const [viajePreview, setViajePreview] = useState(false);
  const [pulsoCaja, setPulsoCaja] = useState(false);
  const rutaAnteriorRef = useRef(`${almacenOrigen}->${almacenDestino}`);
  const unidadesPrevRef = useRef(totalUnidades);
  const timerPreviewRef = useRef<number | null>(null);
  const timerCajaRef = useRef<number | null>(null);

  // Cerrar el desplegable con Escape
  useEffect(() => {
    if (!abierto) return;
    const alTeclar = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(null); };
    window.addEventListener('keydown', alTeclar);
    return () => window.removeEventListener('keydown', alTeclar);
  }, [abierto]);

  // Al cambiar origen o destino, dispara un recorrido breve del carrito mostrando la nueva ruta
  useEffect(() => {
    const actual = `${almacenOrigen}->${almacenDestino}`;
    if (rutaAnteriorRef.current !== actual && almacenDestino && (!esTraspaso || (almacenOrigen && almacenOrigen !== almacenDestino))) {
      setViajePreview(true);
      if (timerPreviewRef.current) window.clearTimeout(timerPreviewRef.current);
      timerPreviewRef.current = window.setTimeout(() => setViajePreview(false), 1450);
    }
    rutaAnteriorRef.current = actual;
  }, [almacenOrigen, almacenDestino, esTraspaso]);

  // Al agregar unidades, rebota la carga en la tolva
  useEffect(() => {
    if (totalUnidades > unidadesPrevRef.current) {
      setPulsoCaja(true);
      if (timerCajaRef.current) window.clearTimeout(timerCajaRef.current);
      timerCajaRef.current = window.setTimeout(() => setPulsoCaja(false), 550);
    }
    unidadesPrevRef.current = totalUnidades;
  }, [totalUnidades]);

  useEffect(() => () => {
    if (timerPreviewRef.current) window.clearTimeout(timerPreviewRef.current);
    if (timerCajaRef.current) window.clearTimeout(timerCajaRef.current);
  }, []);

  const buscar = (lista: Almacen[], cod: string) =>
    lista.find((a) => a.codSuc === cod) ?? [...origenes, ...destinos].find((a) => a.codSuc === cod);

  const objOrigen = buscar(origenes, almacenOrigen);
  const objDestino = buscar(destinos, almacenDestino);

  const enTransito = estadoEnvio === 'enviando' || viajePreview;
  const entregado = estadoEnvio === 'entregado';
  const rutaValida = Boolean(almacenDestino && (!esTraspaso || (almacenOrigen && almacenOrigen !== almacenDestino)));

  const unidadesVisibles = entregado && ultimoEnvio ? ultimoEnvio.unidades : totalUnidades;
  const cajasVisuales = entregado
    ? 0
    : unidadesVisibles > 0
    ? Math.min(3, Math.ceil(unidadesVisibles / 2))
    : enTransito
    ? 2
    : 0;

  const origenCortinaAbierta = abierto === 'origen' || enTransito || totalProductos > 0;
  const destinoCortinaAbierta = abierto === 'destino' || enTransito || entregado;

  const listaAbierta = abierto === 'origen' ? origenes : abierto === 'destino' ? destinos : [];
  const seleccionadoAbierto = abierto === 'origen' ? almacenOrigen : almacenDestino;

  const alternar = (lado: 'origen' | 'destino') => {
    if (deshabilitado) return;
    if (lado === 'origen' && origenBloqueado) return;
    setAbierto((prev) => (prev === lado ? null : lado));
  };

  const seleccionarAlmacen = (codSuc: string) => {
    if (abierto === 'origen') onCambiarOrigen(codSuc);
    else if (abierto === 'destino') onCambiarDestino(codSuc);
    setAbierto(null);
  };

  const posicionCamion = entregado
    ? css.posDestino
    : estadoEnvio === 'enviando'
    ? css.posTransitoLoop
    : viajePreview
    ? css.posPreviewRun
    : totalProductos > 0
    ? css.posCargado
    : css.posOrigen;

  const tituloCarril = entregado && ultimoEnvio
    ? `Entregado en ${ultimoEnvio.destino} (${ultimoEnvio.unidades} unid.)`
    : estadoEnvio === 'enviando'
    ? `Transportando ${totalUnidades} unid.…`
    : modo === 'INGRESO'
    ? totalProductos > 0
      ? `Importación lista · ${totalUnidades} unid.`
      : 'Ingreso de mercadería importada'
    : modo === 'EXTERNO'
    ? totalProductos > 0
      ? `En camión externo · ${totalUnidades} unid.`
      : 'Traslado externo por camión'
    : totalProductos > 0
    ? `Listo para trasladar · ${totalUnidades} unid.`
    : 'Selecciona almacenes y agrega productos';

  return (
    <div className={css.root}>
      {/* Escenario visual: Almacén Origen ── [Camión transportando] ── Almacén Destino */}
      <div className={`${css.escenario} ${!esTraspaso ? css.escenarioIngreso : ''}`}>
        {/* ALMACÉN ORIGEN (o Puerto/Importación en modo INGRESO) */}
        {esTraspaso ? (
          <button
            type="button"
            className={`${css.almacenCard} ${abierto === 'origen' ? css.almacenCardAbierto : ''} ${origenBloqueado ? css.almacenBloqueado : ''}`}
            onClick={() => alternar('origen')}
            disabled={deshabilitado || origenBloqueado}
            aria-expanded={abierto === 'origen'}
            aria-label={modo === 'EXTERNO' ? 'Seleccionar almacén de origen' : 'Seleccionar almacén de origen'}
          >
            <div className={css.almacenTagRow}>
              <span className={css.tagOrigen}>
                {modo === 'EXTERNO' ? 'Origen externo' : 'Origen'}
              </span>
              {almacenOrigen === almacenPrincipal && (
                <span className={css.tagPrincipal}>Tienda</span>
              )}
              {!origenBloqueado && (
                <i className={`ti ti-chevron-${abierto === 'origen' ? 'up' : 'down'} ${css.chevron}`} aria-hidden="true" />
              )}
            </div>

            <EdificioAlmacen
              abierto={origenCortinaAbierta}
              esPrincipal={almacenOrigen === almacenPrincipal}
              rol="origen"
              cajas={entregado ? 1 : 3}
            />

            <div className={css.almacenNombre}>
              {objOrigen?.nomSuc ?? 'Sin almacén'}
            </div>
            <div className={css.almacenSub}>
              {objOrigen ? `Cód. ${objOrigen.codSuc}` : 'No disponible'}
              {!origenBloqueado && origenes.length > 1 ? ' · Clic para cambiar' : ''}
            </div>
          </button>
        ) : (
          <div className={`${css.almacenCard} ${css.almacenImport}`}>
            <div className={css.almacenTagRow}>
              <span className={css.tagImport}>Importación</span>
            </div>
            <div className={css.importIconWrap} aria-hidden="true">
              <i className="ti ti-ship" />
            </div>
            <div className={css.almacenNombre}>Mercadería nueva</div>
            <div className={css.almacenSub}>Proveedor / contenedor</div>
          </div>
        )}

        {/* CARRETERA CENTRAL CON EL CARRITO TRANSPORTANDO */}
        <div className={`${css.rutaCol} ${entregado ? css.rutaEntregado : ''}`}>
          <div className={css.rutaEstado}>
            <span className={`${css.rutaPill} ${entregado ? css.pillOk : enTransito ? css.pillActivo : ''}`}>
              <i
                className={`ti ${entregado ? 'ti-circle-check' : enTransito ? 'ti-truck-delivery' : 'ti-route'}`}
                aria-hidden="true"
              />
              {tituloCarril}
            </span>
          </div>

          <div className={css.carretera}>
            {/* Línea punteada del asfalto */}
            <div className={`${css.asfalto} ${enTransito ? css.asfaltoActivo : ''}`} aria-hidden="true" />

            {/* Flechas sutiles de dirección */}
            <div className={css.flechas} aria-hidden="true">
              <span>›</span><span>›</span><span>›</span>
            </div>

            {/* El camioncito cargado recorriendo de origen a destino */}
            {rutaValida && (
              <div className={`${css.camionMover} ${posicionCamion} ${pulsoCaja ? css.pulsoCarga : ''}`}>
                {unidadesVisibles > 0 && !entregado && (
                  <span className={css.badgeCarga} aria-hidden="true">
                    {unidadesVisibles} u.
                  </span>
                )}
                <CamionCarga
                  cajas={cajasVisuales}
                  enMarcha={enTransito}
                  descargado={entregado}
                />
              </div>
            )}
          </div>

          <div className={css.rutaPistaBase} aria-hidden="true" />
        </div>

        {/* ALMACÉN DESTINO */}
        <button
          type="button"
          className={`${css.almacenCard} ${abierto === 'destino' ? css.almacenCardAbierto : ''} ${entregado ? css.almacenRecibido : ''}`}
          onClick={() => alternar('destino')}
          disabled={deshabilitado || destinos.length === 0}
          aria-expanded={abierto === 'destino'}
          aria-label="Seleccionar almacén destino"
        >
          <div className={css.almacenTagRow}>
            <span className={css.tagDestino}>
              {modo === 'EXTERNO' ? 'Tu almacén (recibe)' : 'Destino'}
            </span>
            {almacenDestino === almacenPrincipal && (
              <span className={css.tagPrincipal}>Tienda</span>
            )}
            <i className={`ti ti-chevron-${abierto === 'destino' ? 'up' : 'down'} ${css.chevron}`} aria-hidden="true" />
          </div>

          <EdificioAlmacen
            abierto={destinoCortinaAbierta}
            esPrincipal={almacenDestino === almacenPrincipal}
            rol="destino"
            cajas={entregado ? 3 : 2}
          />

          <div className={css.almacenNombre}>
            {objDestino?.nomSuc ?? 'Sin almacén'}
          </div>
          <div className={css.almacenSub}>
            {objDestino ? `Cód. ${objDestino.codSuc}` : 'No disponible'}
            {destinos.length > 1 ? ' · Clic para cambiar' : ''}
          </div>
        </button>
      </div>

      {/* PANEL DESPLEGABLE DE ALMACENES (se abre al hacer clic en un almacén) */}
      {abierto && (
        <div className={css.galeriaWrap} role="region" aria-label={`Elegir almacén de ${abierto}`}>
          <div className={css.galeriaHead}>
            <div>
              <span className={css.galeriaTitulo}>
                {abierto === 'origen'
                  ? (modo === 'EXTERNO' ? 'Elige de qué almacén vino la mercadería' : 'Elige el almacén de origen')
                  : (modo === 'EXTERNO' ? 'Elige tu almacén que recibe' : 'Elige el almacén destino')}
              </span>
              <span className={css.galeriaAyuda}>
                {abierto === 'origen'
                  ? (modo === 'EXTERNO'
                      ? 'Almacenes habilitados para traspaso externo.'
                      : 'Solo los almacenes que tienes asignados.')
                  : (modo === 'EXTERNO'
                      ? 'Solo tus almacenes habilitados para traspaso externo.'
                      : 'Almacenes disponibles para recibir este movimiento.')}
              </span>
            </div>
            <button
              type="button"
              className={css.cerrarBtn}
              onClick={() => setAbierto(null)}
              aria-label="Cerrar selector de almacenes"
            >
              <i className="ti ti-x" aria-hidden="true" />
            </button>
          </div>

          {listaAbierta.length === 0 ? (
            <p className={css.vacio}>No hay otros almacenes disponibles para esta modalidad.</p>
          ) : (
            <div className={css.galeriaGrid}>
              {listaAbierta.map((alm) => {
                const activo = alm.codSuc === seleccionadoAbierto;
                const esPrin = alm.codSuc === almacenPrincipal;
                return (
                  <button
                    key={alm.codSuc}
                    type="button"
                    className={`${css.opcionCard} ${activo ? css.opcionActiva : ''}`}
                    onClick={() => seleccionarAlmacen(alm.codSuc)}
                    aria-pressed={activo}
                  >
                    <EdificioAlmacen abierto={activo} esPrincipal={esPrin} rol="opcion" cajas={activo ? 3 : 2} />
                    <div className={css.opcionInfo}>
                      <div className={css.opcionNombre}>
                        {alm.nomSuc}
                        {esPrin && <span className={css.tagPrincipalMini}>Principal</span>}
                      </div>
                      <div className={css.opcionCod}>Código {alm.codSuc}</div>
                    </div>
                    {activo && (
                      <i className={`ti ti-circle-check ${css.checkIcon}`} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
