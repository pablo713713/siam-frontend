import { useEffect, useId, useRef, useState } from 'react';
import type { Almacen } from '../../types';
import css from './TraspasoAlmacenesVisual.module.css';

export type EstadoEnvioVisual = 'preparando' | 'enviando' | 'entregado';
type FaseCamion = 'reposo' | 'viajando' | 'frenando';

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
  /** Resumen del último traslado completado. */
  ultimoEnvio?: { origen: string; destino: string; unidades: number } | null;
}

/**
 * Edificio arquitectónico de almacén / tienda apoyado directo sobre la pista
 * (sin recuadro exterior), con cortina enrollable animada y estantería interior.
 */
function EdificioAlmacen({
  abierto,
  esPrincipal,
  rol,
  recibido = false,
}: {
  abierto: boolean;
  esPrincipal: boolean;
  rol: 'origen' | 'destino' | 'opcion';
  recibido?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const roofColor = recibido ? '#15803D' : esPrincipal ? '#D72626' : rol === 'origen' ? '#1E293B' : '#141414';
  const stripeColor = recibido ? '#22C55E' : '#D72626';

  return (
    <svg
      className={`${css.edificioSvg} ${rol === 'opcion' ? css.edificioMini : ''} ${abierto ? css.puertaAbierta : ''}`}
      viewBox="0 0 112 74"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-wall`} x1="14" y1="24" x2="98" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F3F4F6" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id={`${uid}-int`} x1="56" y1="36" x2="56" y2="69" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
      </defs>

      <ellipse cx="56" cy="70.5" rx="48" ry="2.8" fill="#000000" opacity="0.1" />
      <rect x="12" y="25" width="88" height="45" rx="2.5" fill={`url(#${uid}-wall)`} stroke="#CBD5E1" strokeWidth="1.2" />

      <rect x="18" y="34" width="9" height="10" rx="1.2" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.9" />
      <rect x="85" y="34" width="9" height="10" rx="1.2" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.9" />
      <line x1="22.5" y1="34" x2="22.5" y2="44" stroke="#94A3B8" strokeWidth="0.7" />
      <line x1="89.5" y1="34" x2="89.5" y2="44" stroke="#94A3B8" strokeWidth="0.7" />

      <path d="M5 27L56 7L107 27V30H5V27Z" fill={roofColor} />
      <line x1="12" y1="28.5" x2="100" y2="28.5" stroke={stripeColor} strokeWidth="2.4" />

      <rect x="38" y="17" width="36" height="6.5" rx="1.6" fill="#FFFFFF" opacity="0.94" />
      <rect x="44" y="19.4" width="24" height="1.8" rx="0.9" fill={roofColor} opacity="0.85" />

      <rect x="33" y="36" width="46" height="34" rx="1.5" fill={`url(#${uid}-int)`} />
      <line x1="36" y1="53" x2="76" y2="53" stroke="#475569" strokeWidth="1.4" />
      <line x1="48" y1="42" x2="48" y2="69" stroke="#334155" strokeWidth="1" />
      <line x1="64" y1="42" x2="64" y2="69" stroke="#334155" strokeWidth="1" />
      <rect x="38" y="46.5" width="8" height="6" rx="0.9" fill="#D99B52" />
      <rect x="51" y="45.5" width="10" height="7" rx="0.9" fill="#C9883E" />
      <rect x="66" y="47" width="8" height="5.5" rx="0.9" fill="#E0A760" />
      <rect x="38" y="61" width="9" height="8" rx="0.9" fill="#C9883E" />
      <rect x="50" y="60" width="11" height="9" rx="0.9" fill="#D99B52" />
      <rect x="65" y="62" width="9" height="7" rx="0.9" fill="#B87A33" />

      <g className={css.cortina}>
        <rect x="33" y="36" width="46" height="34" rx="1" fill="#CBD5E1" stroke="#64748B" strokeWidth="1" />
        <line x1="34" y1="41.5" x2="78" y2="41.5" stroke="#94A3B8" strokeWidth="1" />
        <line x1="34" y1="47" x2="78" y2="47" stroke="#94A3B8" strokeWidth="1" />
        <line x1="34" y1="52.5" x2="78" y2="52.5" stroke="#94A3B8" strokeWidth="1" />
        <line x1="34" y1="58" x2="78" y2="58" stroke="#94A3B8" strokeWidth="1" />
        <line x1="34" y1="63.5" x2="78" y2="63.5" stroke="#94A3B8" strokeWidth="1" />
        <rect x="51" y="66.2" width="10" height="2" rx="1" fill="#475569" />
      </g>

      <rect x="32.5" y="35.5" width="47" height="34.5" rx="1.5" stroke="#475569" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

/**
 * Camioncito kei blanco transportando cajas con 3 fases fluidas:
 * - 'viajando': avanza con estelas y ruedas rápidas.
 * - 'frenando': desacelera suavemente, enciende luz de freno, cabecea levemente
 *   con inercia en las cajas y las ruedas van parando de a poco.
 * - 'reposo': detenido en la misma postura final del frenado (cero salto).
 */
function CamionCarga({
  cajas,
  fase,
  descargado,
}: {
  cajas: number;
  fase: FaseCamion;
  descargado: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const mostrarCajas = !descargado && cajas > 0;
  const cantCajas = Math.min(3, cajas);
  const faseCls =
    fase === 'viajando' ? css.truckViajando : fase === 'frenando' ? css.truckFrenando : css.truckReposo;

  return (
    <svg
      className={`${css.truckSvg} ${faseCls}`}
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

      <ellipse cx="44" cy="48.5" rx="22" ry="2.4" fill="#000000" opacity="0.2" />

      <g className={css.estelasWrap} stroke="#D72626" strokeLinecap="round">
        <line className={`${css.estela} ${css.estela1}`} x1="3" y1="24" x2="12.5" y2="24" strokeWidth="2.2" />
        <line className={`${css.estela} ${css.estela2}`} x1="0.5" y1="30" x2="12" y2="30" strokeWidth="2.6" />
        <line className={`${css.estela} ${css.estela3}`} x1="4.5" y1="36" x2="13" y2="36" strokeWidth="2" />
      </g>

      <g className={css.truckBody}>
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

        <rect x="17" y="36.5" width="43" height="3.4" rx="1.2" fill="#1E2328" />
        <rect x="15.5" y="29.5" width="26.5" height="8" rx="1.3" fill={`url(#${uid}-bed)`} stroke="#94A3B8" strokeWidth="0.8" />
        <line x1="23" y1="30.2" x2="23" y2="36.8" stroke="#CBD5E1" strokeWidth="0.9" />
        <line x1="31" y1="30.2" x2="31" y2="36.8" stroke="#CBD5E1" strokeWidth="0.9" />
        <rect x="40.5" y="18.5" width="1.8" height="11.5" rx="0.8" fill="#DCE3EA" stroke="#94A3B8" strokeWidth="0.5" />

        {/* Luz de freno trasera */}
        <circle className={css.luzFrenoGlow} cx="15.8" cy="34.2" r="3.6" fill="#FF3B30" />
        <rect x="15" y="32.6" width="2" height="2.8" rx="0.6" fill={fase === 'frenando' ? '#FF3B30' : '#D72626'} />

        <path
          d="M42.5 38V19C42.5 17.3 43.8 16.2 45.6 16.2H55.5C57.2 16.2 58.6 17.1 59.5 18.6L64.2 26.5C65.3 28.3 65.8 30.3 65.8 32.3V36.2C65.8 37.5 64.7 38.5 63.3 38.5L42.5 38Z"
          fill={`url(#${uid}-cab)`}
          stroke="#8E9AA6"
          strokeWidth="0.8"
        />
        <path d="M45 19.2H53.6L56.4 26.7H45V19.2Z" fill="#1E293B" />
        <path d="M55.5 18.8H57.9L62.4 26.6H58.6L55.5 18.8Z" fill="#334155" />
        <line x1="57" y1="20" x2="60.2" y2="25.3" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />

        <line x1="16.2" y1="34.8" x2="59.2" y2="34.8" stroke="#D72626" strokeWidth="1.7" strokeLinecap="round" />
        <rect x="61.4" y="29.4" width="4.2" height="3.2" rx="0.8" fill="#FFF3B0" stroke="#7E8894" strokeWidth="0.6" />
        <rect x="63.4" y="33.2" width="2.4" height="3.1" rx="0.4" fill="#F5C400" stroke="#9C7800" strokeWidth="0.4" />

        <circle cx="24" cy="41" r="4.4" fill="#131619" />
        <circle cx="59.5" cy="41" r="4.2" fill="#131619" />

        <g className={css.ruedaTrasera}>
          <circle cx="28.5" cy="42" r="5.4" fill="#23262A" stroke="#0A0C0E" strokeWidth="0.9" />
          <circle cx="28.5" cy="42" r="3.2" fill={`url(#${uid}-rim)`} stroke="#757E89" strokeWidth="0.6" />
          <line x1="28.5" y1="39.1" x2="28.5" y2="44.9" stroke="#5B646F" strokeWidth="0.9" />
          <line x1="25.6" y1="42" x2="31.4" y2="42" stroke="#5B646F" strokeWidth="0.9" />
          <circle cx="28.5" cy="42" r="1.1" fill="#D72626" />
        </g>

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
 * Escena abierta de traslado entre almacenes (sin cajas ni códigos visibles):
 * ambos depósitos descansan sobre la misma pista y el camioncito se desplaza
 * desacelerando suavemente con frenado progresivo natural.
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
  const [posicionPct, setPosicionPct] = useState<number>(24);
  const [sinTransicion, setSinTransicion] = useState(false);
  const [faseCamion, setFaseCamion] = useState<FaseCamion>('reposo');
  const [puertaOrigenAbierta, setPuertaOrigenAbierta] = useState(true);
  const [puertaDestinoAbierta, setPuertaDestinoAbierta] = useState(false);
  const [pulsoCaja, setPulsoCaja] = useState(false);

  const rutaAnteriorRef = useRef(`${almacenOrigen}->${almacenDestino}`);
  const estadoPrevRef = useRef<EstadoEnvioVisual>(estadoEnvio);
  const unidadesPrevRef = useRef(totalUnidades);
  const timerCerrarOrigenRef = useRef<number | null>(null);
  const timerAbrirDestinoRef = useRef<number | null>(null);
  const timer1Ref = useRef<number | null>(null);
  const timer2Ref = useRef<number | null>(null);
  const timerCajaRef = useRef<number | null>(null);

  const limpiarTimers = () => {
    if (timerCerrarOrigenRef.current) window.clearTimeout(timerCerrarOrigenRef.current);
    if (timerAbrirDestinoRef.current) window.clearTimeout(timerAbrirDestinoRef.current);
    if (timer1Ref.current) window.clearTimeout(timer1Ref.current);
    if (timer2Ref.current) window.clearTimeout(timer2Ref.current);
  };

  useEffect(() => () => {
    limpiarTimers();
    if (timerCajaRef.current) window.clearTimeout(timerCajaRef.current);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const alTeclar = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(null); };
    window.addEventListener('keydown', alTeclar);
    return () => window.removeEventListener('keydown', alTeclar);
  }, [abierto]);

  /**
   * Mueve el camión suavemente desde `desdePct` hasta `hastaPct` coordinando las puertas:
   * 1) Se abre la puerta del origen para que salga el camión.
   * 2) Una vez en la carretera, la puerta del origen se cierra detrás de él.
   * 3) Al acercarse al destino (si `abreDestino`), la puerta del destino se abre para recibirlo.
   */
  const iniciarTrayecto = (
    desdePct: number | null,
    hastaPct: number,
    durViajeMs = 950,
    abreDestino = false,
  ) => {
    limpiarTimers();
    setPuertaOrigenAbierta(true);
    setPuertaDestinoAbierta(false);

    if (desdePct !== null) {
      setSinTransicion(true);
      setPosicionPct(desdePct);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setSinTransicion(false);
          setFaseCamion('viajando');
          setPosicionPct(hastaPct);
        });
      });
    } else {
      setSinTransicion(false);
      setFaseCamion('viajando');
      setPosicionPct(hastaPct);
    }

    // Solo al salir rumbo al destino se cierra la puerta del almacén origen detrás del camión
    if (abreDestino) {
      timerCerrarOrigenRef.current = window.setTimeout(() => {
        setPuertaOrigenAbierta(false);
      }, 420);

      // Justo antes de llegar al destino, se abre su puerta para recibir el camión
      timerAbrirDestinoRef.current = window.setTimeout(() => {
        setPuertaDestinoAbierta(true);
      }, Math.max(480, durViajeMs - 260));
    }

    timer1Ref.current = window.setTimeout(() => {
      setFaseCamion('frenando');
      timer2Ref.current = window.setTimeout(() => {
        setFaseCamion('reposo');
      }, 880);
    }, durViajeMs);
  };

  // Al cambiar almacén origen o destino: sale del origen (puerta abre y cierra) y se acomoda
  useEffect(() => {
    const actual = `${almacenOrigen}->${almacenDestino}`;
    // Al cambiar almacén origen o destino: se abre origen, sale el camión y cierra brevemente o queda listo
    if (
      rutaAnteriorRef.current !== actual &&
      almacenDestino &&
      (!esTraspaso || (almacenOrigen && almacenOrigen !== almacenDestino))
    ) {
      iniciarTrayecto(18, totalProductos > 0 ? 34 : 26, 780, false);
    }
    rutaAnteriorRef.current = actual;
  }, [almacenOrigen, almacenDestino, esTraspaso, totalProductos]);

  // Reacciona a los estados reales del traslado (enviando -> entregado -> preparando)
  useEffect(() => {
    const prev = estadoPrevRef.current;
    if (prev === estadoEnvio) return;
    estadoPrevRef.current = estadoEnvio;

    if (estadoEnvio === 'enviando') {
      iniciarTrayecto(18, 82, 1050, true);
    } else if (estadoEnvio === 'entregado') {
      limpiarTimers();
      setSinTransicion(false);
      setPosicionPct(82);
      setPuertaOrigenAbierta(false);
      setPuertaDestinoAbierta(true);
      setFaseCamion('frenando');
      timer2Ref.current = window.setTimeout(() => setFaseCamion('reposo'), 880);
    } else if (estadoEnvio === 'preparando') {
      limpiarTimers();
      setSinTransicion(false);
      setPuertaOrigenAbierta(true);
      setPuertaDestinoAbierta(false);
      setFaseCamion('reposo');
      setPosicionPct(totalProductos > 0 ? 30 : 24);
    }
  }, [estadoEnvio, totalProductos]);

  // Al agregar unidades, rebota la carga en la tolva
  useEffect(() => {
    if (totalUnidades > unidadesPrevRef.current) {
      setPulsoCaja(true);
      if (estadoEnvio === 'preparando' && faseCamion === 'reposo') {
        setPosicionPct(30);
      }
      if (timerCajaRef.current) window.clearTimeout(timerCajaRef.current);
      timerCajaRef.current = window.setTimeout(() => setPulsoCaja(false), 550);
    }
    unidadesPrevRef.current = totalUnidades;
  }, [totalUnidades, estadoEnvio, faseCamion]);

  const buscar = (lista: Almacen[], cod: string) =>
    lista.find((a) => a.codSuc === cod) ?? [...origenes, ...destinos].find((a) => a.codSuc === cod);

  const objOrigen = buscar(origenes, almacenOrigen);
  const objDestino = buscar(destinos, almacenDestino);

  const enTransito = faseCamion === 'viajando';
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

  const origenCortinaAbierta = abierto === 'origen' || puertaOrigenAbierta;
  const destinoCortinaAbierta = abierto === 'destino' || puertaDestinoAbierta;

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

  return (
    <div className={css.root}>
      <div className={`${css.escena} ${entregado ? css.escenaEntregado : ''}`}>
        <div className={css.patio}>
          {/* ALMACÉN ORIGEN */}
          {esTraspaso ? (
            <button
              type="button"
              className={`${css.almacenSpot} ${abierto === 'origen' ? css.spotAbierto : ''} ${origenBloqueado ? css.spotBloqueado : ''}`}
              onClick={() => alternar('origen')}
              disabled={deshabilitado || origenBloqueado}
              aria-expanded={abierto === 'origen'}
              aria-label="Seleccionar almacén de origen"
            >
              <EdificioAlmacen
                abierto={origenCortinaAbierta}
                esPrincipal={almacenOrigen === almacenPrincipal}
                rol="origen"
              />
              <div className={css.spotMeta}>
                <span className={css.rolChipOrigen}>
                  {modo === 'EXTERNO' ? 'Origen externo' : 'Origen'}
                  {almacenOrigen === almacenPrincipal ? ' · Tienda' : ''}
                </span>
                <span className={css.spotNombre}>
                  {objOrigen?.nomSuc ?? 'Sin almacén'}
                  {!origenBloqueado && (
                    <i className={`ti ti-chevron-${abierto === 'origen' ? 'up' : 'down'} ${css.chevron}`} aria-hidden="true" />
                  )}
                </span>
              </div>
            </button>
          ) : (
            <div className={`${css.almacenSpot} ${css.spotBloqueado}`}>
              <div className={css.importBadge} aria-hidden="true">
                <i className="ti ti-ship" />
              </div>
              <div className={css.spotMeta}>
                <span className={css.rolChipImport}>Importación</span>
                <span className={css.spotNombre}>Mercadería nueva</span>
              </div>
            </div>
          )}

          {/* CARRETERA CONTINUA */}
          <div className={css.tramoRuta}>
            <div className={css.carretera}>
              <div className={`${css.asfalto} ${enTransito ? css.asfaltoActivo : ''}`} aria-hidden="true" />
              <div className={css.flechas} aria-hidden="true">
                <span>›</span><span>›</span><span>›</span>
              </div>

              {rutaValida && (
                <div
                  className={`${css.camionMover} ${sinTransicion ? css.sinTransicion : ''} ${pulsoCaja ? css.pulsoCarga : ''}`}
                  style={{ left: `${posicionPct}%` }}
                >
                  {unidadesVisibles > 0 && !entregado && (
                    <span className={css.badgeCarga} aria-hidden="true">
                      {unidadesVisibles} u.
                    </span>
                  )}
                  <CamionCarga
                    cajas={cajasVisuales}
                    fase={faseCamion}
                    descargado={entregado}
                  />
                </div>
              )}
            </div>
            <div className={css.lineaSuelo} aria-hidden="true" />
          </div>

          {/* ALMACÉN DESTINO */}
          <button
            type="button"
            className={`${css.almacenSpot} ${abierto === 'destino' ? css.spotAbierto : ''} ${entregado ? css.spotEntregado : ''}`}
            onClick={() => alternar('destino')}
            disabled={deshabilitado || destinos.length === 0}
            aria-expanded={abierto === 'destino'}
            aria-label="Seleccionar almacén destino"
          >
            <EdificioAlmacen
              abierto={destinoCortinaAbierta}
              esPrincipal={almacenDestino === almacenPrincipal}
              rol="destino"
              recibido={entregado}
            />
            <div className={css.spotMeta}>
              <span className={css.rolChipDestino}>
                {modo === 'EXTERNO' ? 'Recibe' : 'Destino'}
                {almacenDestino === almacenPrincipal ? ' · Tienda' : ''}
              </span>
              <span className={css.spotNombre}>
                {objDestino?.nomSuc ?? 'Sin almacén'}
                <i className={`ti ti-chevron-${abierto === 'destino' ? 'up' : 'down'} ${css.chevron}`} aria-hidden="true" />
              </span>
            </div>
          </button>
        </div>

        {/* BANDEJA ABIERTA DE ALMACENES (sin códigos) */}
        {abierto && (
          <div className={css.bandeja} role="region" aria-label={`Elegir almacén de ${abierto}`}>
            <div className={css.bandejaHead}>
              <div>
                <span className={css.bandejaTitulo}>
                  {abierto === 'origen'
                    ? (modo === 'EXTERNO' ? 'Almacenes de origen (externo)' : 'Tus almacenes de origen')
                    : (modo === 'EXTERNO' ? 'Tu almacén que recibe' : 'Almacenes destino disponibles')}
                </span>
                <span className={css.bandejaAyuda}>
                  {abierto === 'origen'
                    ? (modo === 'EXTERNO'
                        ? 'Habilitados para traspaso externo.'
                        : 'Solo los almacenes que tienes asignados.')
                    : (modo === 'EXTERNO'
                        ? 'Solo tus almacenes habilitados para traspaso externo.'
                        : 'Elige a qué almacén irá la mercadería.')}
                </span>
              </div>
              <button
                type="button"
                className={css.cerrarBtn}
                onClick={() => setAbierto(null)}
                aria-label="Cerrar lista de almacenes"
              >
                <i className="ti ti-x" aria-hidden="true" />
              </button>
            </div>

            {listaAbierta.length === 0 ? (
              <p className={css.vacio}>No hay otros almacenes disponibles para esta modalidad.</p>
            ) : (
              <div className={css.bandejaFila}>
                {listaAbierta.map((alm) => {
                  const activo = alm.codSuc === seleccionadoAbierto;
                  const esPrin = alm.codSuc === almacenPrincipal;
                  return (
                    <button
                      key={alm.codSuc}
                      type="button"
                      className={`${css.opcionEdificio} ${activo ? css.opcionActiva : ''}`}
                      onClick={() => seleccionarAlmacen(alm.codSuc)}
                      aria-pressed={activo}
                    >
                      <EdificioAlmacen abierto={activo} esPrincipal={esPrin} rol="opcion" />
                      <span className={css.opcionNombre}>
                        {alm.nomSuc}
                        {activo && <i className={`ti ti-circle-check ${css.checkIcon}`} aria-hidden="true" />}
                      </span>
                      {esPrin && <span className={css.opcionTag}>Tienda principal</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
