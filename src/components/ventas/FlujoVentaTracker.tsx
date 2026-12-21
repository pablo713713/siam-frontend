import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  PASOS_FLUJO_VENTA,
  guardarUltimoPasoVenta,
  leerUltimoPasoVenta,
  type PasoFlujoVenta,
} from './flujoVentaEstado';
import css from './FlujoVentaTracker.module.css';

export interface FlujoVentaTrackerProps {
  /** Etapa actual del flujo de venta (0 a 4). */
  paso: PasoFlujoVenta;
  /** Ruta de la pantalla dueña del tracker (para reactivar animación con PantallasVivas). */
  rutaPropia?: '/ventas/nueva' | '/ventas/confirmar' | '/ventas';
  /** Si la venta fue anulada (estado 'A'), el camión aparece triste retrocediendo. */
  anulada?: boolean;
  /** Código de venta opcional (se muestra en el encabezado en vistas de detalle). */
  codVenta?: string;
  /** Texto descriptivo personalizado debajo de la barra. */
  mensaje?: string;
  /** Versión más compacta para drawers de detalle. */
  compacto?: boolean;
  /** Contador que al incrementarse fuerza una reacción de retroceso triste (ej. cerrar modal de pago). */
  pulsoRetroceso?: number;
}

type EstadoAnimo = 'feliz' | 'triste';

/** Posición horizontal (%) del centro de cada uno de los 5 segmentos. */
function porcentajeDePaso(paso: PasoFlujoVenta): number {
  return paso * 20 + 10;
}

/**
 * Camioncito realista con dos estados de ánimo:
 * - 'feliz': corre hacia adelante con el movimiento 6-7 y estelas rojas SIAM.
 * - 'triste': gira mirando hacia atrás, baja el morro, llora una lágrima azul
 *   bajo una nubecita gris y retrocede cabizbajo al paso anterior.
 */
function CamionFlujo({
  animo,
  enMovimiento,
  compacto,
}: {
  animo: EstadoAnimo;
  enMovimiento: boolean;
  compacto: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const idCab = `${uid}-cab`;
  const idBed = `${uid}-bed`;
  const idGlass = `${uid}-glass`;
  const idWind = `${uid}-wind`;
  const idTire = `${uid}-tire`;
  const idRim = `${uid}-rim`;

  const esTriste = animo === 'triste';

  return (
    <svg
      className={`${css.truckSvg} ${compacto ? css.truckCompacto : ''} ${esTriste ? css.triste : css.feliz} ${enMovimiento ? css.viajando : ''}`}
      viewBox="0 0 82 54"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={idCab} x1="40" y1="14" x2="64" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={esTriste ? '#E8EEF4' : '#FFFFFF'} />
          <stop offset="55%" stopColor={esTriste ? '#D2DCE6' : '#F2F5F8'} />
          <stop offset="100%" stopColor={esTriste ? '#9AA8B8' : '#B8C1CB'} />
        </linearGradient>
        <linearGradient id={idBed} x1="16" y1="25" x2="41" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={esTriste ? '#E2E8F0' : '#FFFFFF'} />
          <stop offset="100%" stopColor={esTriste ? '#9CA8B6' : '#BEC7D0'} />
        </linearGradient>
        <linearGradient id={idGlass} x1="43" y1="17" x2="55" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141C24" />
          <stop offset="50%" stopColor={esTriste ? '#263445' : '#2A3948'} />
          <stop offset="100%" stopColor="#10161C" />
        </linearGradient>
        <linearGradient id={idWind} x1="53" y1="16" x2="61" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D2B38" />
          <stop offset="50%" stopColor={esTriste ? '#3B5066' : '#435B70'} />
          <stop offset="100%" stopColor="#151E26" />
        </linearGradient>
        <radialGradient id={idTire} cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#4A4F55" />
          <stop offset="55%" stopColor="#23262A" />
          <stop offset="100%" stopColor="#0E1012" />
        </radialGradient>
        <radialGradient id={idRim} cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#D1D7DE" />
          <stop offset="100%" stopColor="#8A939E" />
        </radialGradient>
      </defs>

      {/* Sombra en la pista */}
      <ellipse className={css.sombra} cx="43" cy="48" rx="20.5" ry="2.4" fill="#000000" opacity="0.22" />

      {/* Estelas de velocidad solo cuando avanza feliz */}
      {!esTriste && (
        <g strokeLinecap="round">
          <line className={`${css.estela} ${css.estela1}`} x1="5" y1="22" x2="15" y2="22" stroke="#D72626" strokeWidth="2.3" />
          <line className={`${css.estela} ${css.estela2}`} x1="1.5" y1="28" x2="14.5" y2="28" stroke="#D72626" strokeWidth="2.7" />
          <line className={`${css.estela} ${css.estela3}`} x1="6" y1="34" x2="15" y2="34" stroke="#D72626" strokeWidth="2.1" />
        </g>
      )}

      {/* Nubecita de lluvia y gotitas cuando vuelve triste */}
      {esTriste && (
        <g className={css.nubeTriste}>
          <path
            d="M44 10.5C42.2 10.5 40.8 9.2 40.8 7.5C40.8 6 41.9 4.7 43.4 4.5C44.1 2.7 45.9 1.5 48 1.5C50.4 1.5 52.4 3.2 52.8 5.4C54.3 5.6 55.4 6.8 55.4 8.3C55.4 9.6 54.3 10.5 53 10.5H44Z"
            fill="#94A3B8"
          />
          <line className={`${css.gota} ${css.gota1}`} x1="44.5" y1="12" x2="43.5" y2="15.2" stroke="#3B82F6" strokeWidth="1.3" strokeLinecap="round" />
          <line className={`${css.gota} ${css.gota2}`} x1="48.5" y1="12.5" x2="47.5" y2="15.7" stroke="#60A5FA" strokeWidth="1.3" strokeLinecap="round" />
          <line className={`${css.gota} ${css.gota3}`} x1="52.2" y1="12" x2="51.2" y2="15.2" stroke="#3B82F6" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}

      {/* Chasis flexible central */}
      <g className={css.puente}>
        <path d="M25 37.5Q39 32.5 53 37.5L52 40.5Q39 36 26 40.5Z" fill="#1D2126" />
        <rect x="33" y="36" width="12" height="3.2" rx="1" fill="#2D333B" />
      </g>

      {/* Eje trasero */}
      <g className={css.ejeTrasero}>
        <circle cx="23.5" cy="40.5" r="4.5" fill="#131619" />
        <circle cx="23.5" cy="40.5" r="2.1" fill="#464E57" />
        <line x1="28.5" y1="35.5" x2="28.5" y2="41.5" stroke="#2C3238" strokeWidth="2.2" strokeLinecap="round" />
        <g className={css.ruedaTrasera}>
          <circle cx="28.5" cy="41.5" r="5.4" fill={`url(#${idTire})`} stroke="#0A0C0E" strokeWidth="0.9" />
          <circle cx="28.5" cy="41.5" r="3.2" fill={`url(#${idRim})`} stroke="#757E89" strokeWidth="0.6" />
          <line x1="28.5" y1="38.6" x2="28.5" y2="44.4" stroke="#5B646F" strokeWidth="0.9" />
          <line x1="25.6" y1="41.5" x2="31.4" y2="41.5" stroke="#5B646F" strokeWidth="0.9" />
          <circle cx="28.5" cy="41.5" r="1.2" fill="#9AA3AE" stroke="#444C54" strokeWidth="0.5" />
        </g>
      </g>

      {/* Eje delantero */}
      <g className={css.ejeDelantero}>
        <circle cx="57.8" cy="40.5" r="4.3" fill="#131619" />
        <circle cx="57.8" cy="40.5" r="1.9" fill="#464E57" />
        <line x1="52.5" y1="35.5" x2="52.5" y2="41.5" stroke="#2C3238" strokeWidth="2.2" strokeLinecap="round" />
        <g className={css.ruedaDelantera}>
          <circle cx="52.5" cy="41.5" r="5.4" fill={`url(#${idTire})`} stroke="#0A0C0E" strokeWidth="0.9" />
          <circle cx="52.5" cy="41.5" r="3.2" fill={`url(#${idRim})`} stroke="#757E89" strokeWidth="0.6" />
          <line x1="52.5" y1="38.6" x2="52.5" y2="44.4" stroke="#5B646F" strokeWidth="0.9" />
          <line x1="49.6" y1="41.5" x2="55.4" y2="41.5" stroke="#5B646F" strokeWidth="0.9" />
          <circle cx="52.5" cy="41.5" r="1.2" fill="#9AA3AE" stroke="#444C54" strokeWidth="0.5" />
        </g>
      </g>

      {/* Tolva trasera */}
      <g className={css.tolva}>
        <path d="M17 29.6Q28.5 25.8 40 28.8L39.5 31.2Q28.5 28.2 17.5 31.6Z" fill="#7D8792" />
        <path
          d="M16 30.4Q28.5 26.4 40.8 29.4L40.8 36.4Q28.5 33.6 16.5 37.2Z"
          fill={`url(#${idBed})`}
          stroke="#9BA6B2"
          strokeWidth="0.7"
        />
        <line x1="22.5" y1="29.2" x2="22.5" y2="35.4" stroke="#B6C0CA" strokeWidth="0.9" />
        <line x1="28.5" y1="28.4" x2="28.5" y2="34.4" stroke="#B6C0CA" strokeWidth="0.9" />
        <line x1="34.5" y1="28.8" x2="34.5" y2="34.8" stroke="#B6C0CA" strokeWidth="0.9" />
        <path
          d="M16.8 34.8Q28.5 31.8 40.4 34.6"
          stroke={esTriste ? '#64748B' : '#D72626'}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <rect x="39.2" y="18.2" width="1.7" height="11.2" rx="0.8" fill="#DCE3EA" stroke="#9AA5B1" strokeWidth="0.4" />
      </g>

      {/* Cabina delantera */}
      <g className={css.cabina}>
        <path
          d="M40.5 38V18.8C40.5 17.1 41.8 16 43.6 16H53.5C55.2 16 56.6 16.9 57.5 18.4L62.2 26.3C63.3 28.1 63.8 30.1 63.8 32.1V36.1C63.8 37.4 62.7 38.4 61.3 38.4L40.5 38Z"
          fill={`url(#${idCab})`}
          stroke="#8E9AA6"
          strokeWidth="0.7"
        />
        <path d="M43 19H51.6L54.4 26.5H43V19Z" fill={`url(#${idGlass})`} />
        <path d="M42.8 18.8H51.8L53.2 20.4H42.8Z" fill="#0E1318" opacity="0.85" />
        <path d="M53.5 18.6H55.9L60.4 26.4H56.6L53.5 18.6Z" fill={`url(#${idWind})`} />
        <line x1="55" y1="19.8" x2="58.2" y2="25.2" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />
        <rect x="53.4" y="24.4" width="2.2" height="3" rx="0.6" fill="#181D22" />
        <rect x="43.8" y="29.2" width="2.8" height="1.2" rx="0.5" fill="#23282E" />
        <line x1="41" y1="34.6" x2="57.2" y2="34.6" stroke={esTriste ? '#64748B' : '#D72626'} strokeWidth="1.5" strokeLinecap="round" />

        {/* Faro / ojito del camión */}
        <rect
          x="59.4"
          y="29.2"
          width="4.2"
          height="3.2"
          rx="0.8"
          fill={esTriste ? '#CBD5E1' : '#E8EEF4'}
          stroke="#7E8894"
          strokeWidth="0.6"
        />
        <rect
          x="60.4"
          y="29.9"
          width="2.4"
          height="1.8"
          rx="0.4"
          fill={esTriste ? '#93C5FD' : '#FFF3B0'}
        />

        {/* Ceja caída + lagrimita + boquita triste cuando retrocede */}
        {esTriste ? (
          <>
            {/* Párpado/ceja triste inclinada sobre el faro */}
            <line x1="58.8" y1="29.7" x2="63.8" y2="28.3" stroke="#334155" strokeWidth="1.3" strokeLinecap="round" />
            {/* Lagrimita azul cayendo */}
            <path
              className={css.lagrima}
              d="M62.6 32.8C62.6 32.8 64.1 34.8 64.1 35.8C64.1 36.6 63.4 37.3 62.6 37.3C61.8 37.3 61.1 36.6 61.1 35.8C61.1 34.8 62.6 32.8 62.6 32.8Z"
              fill="#3B82F6"
            />
            {/* Boquita triste en el parachoques */}
            <path d="M58.4 36.6Q60.8 34.9 63 36.5" stroke="#475569" strokeWidth="1.15" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <line x1="59.2" y1="34" x2="63.3" y2="34" stroke="#4D555E" strokeWidth="0.9" strokeLinecap="round" />
            <line x1="59.5" y1="35.6" x2="63.2" y2="35.6" stroke="#4D555E" strokeWidth="0.9" strokeLinecap="round" />
            <rect x="61.5" y="33" width="2.5" height="3.2" rx="0.4" fill="#F5C400" stroke="#9C7800" strokeWidth="0.4" />
          </>
        )}
      </g>
    </svg>
  );
}

/**
 * Barra animada del flujo de ventas inspirada en el seguimiento por tramos
 * (estilo delivery): muestra en qué etapa está la venta con un camioncito
 * que avanza feliz al progresar y da la vuelta triste al regresar a una etapa previa.
 */
export function FlujoVentaTracker({
  paso,
  rutaPropia,
  anulada = false,
  codVenta,
  mensaje,
  compacto = false,
  pulsoRetroceso = 0,
}: FlujoVentaTrackerProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { usuario } = useAuth();

  // Posición visual inicial: si venimos de otro paso global, arranca ahí y desliza al nuevo
  const [pasoVisual, setPasoVisual] = useState<PasoFlujoVenta>(() => {
    if (compacto) return paso;
    const prev = leerUltimoPasoVenta();
    return prev !== null ? prev : paso;
  });
  const [animo, setAnimo] = useState<EstadoAnimo>(() => {
    if (anulada) return 'triste';
    if (compacto) return 'feliz';
    const prev = leerUltimoPasoVenta();
    return prev !== null && paso < prev ? 'triste' : 'feliz';
  });
  const [viajando, setViajando] = useState(false);

  const pasoPrevLocalRef = useRef<PasoFlujoVenta>(paso);
  const pulsoPrevRef = useRef<number>(pulsoRetroceso);
  const timerViajeRef = useRef<number | null>(null);

  const dispararViaje = (nuevoAnimo: EstadoAnimo, destino: PasoFlujoVenta) => {
    setAnimo(nuevoAnimo);
    setViajando(true);
    // Un frame después movemos la posición para que CSS anime el recorrido desde el paso anterior
    requestAnimationFrame(() => {
      setPasoVisual(destino);
    });
    if (timerViajeRef.current) window.clearTimeout(timerViajeRef.current);
    timerViajeRef.current = window.setTimeout(() => {
      setViajando(false);
    }, 1050);
  };

  // Detecta cambios de paso (dentro de la pantalla o al entrar desde otra pantalla de Ventas)
  useEffect(() => {
    // Si la pantalla está oculta en PantallasVivas, esperamos a que vuelva a estar activa
    if (rutaPropia && pathname !== rutaPropia) return;

    if (anulada) {
      setAnimo('triste');
      setPasoVisual(paso);
      pasoPrevLocalRef.current = paso;
      return;
    }

    const origen = compacto
      ? pasoPrevLocalRef.current
      : (leerUltimoPasoVenta() ?? pasoPrevLocalRef.current);

    if (origen !== paso) {
      const retrocedio = paso < origen;
      // Coloca brevemente en el origen para que el camión recorra la barra hasta el destino
      setPasoVisual(origen);
      dispararViaje(retrocedio ? 'triste' : 'feliz', paso);
    } else {
      setPasoVisual(paso);
    }

    pasoPrevLocalRef.current = paso;
    if (!compacto) guardarUltimoPasoVenta(paso);
  }, [paso, pathname, rutaPropia, anulada, compacto]);

  // Pulso explícito de retroceso (ej.: usuario cierra el modal de pago o autorización sin completar)
  useEffect(() => {
    if (pulsoRetroceso === pulsoPrevRef.current) return;
    pulsoPrevRef.current = pulsoRetroceso;
    if (anulada) return;
    dispararViaje('triste', paso);
  }, [pulsoRetroceso, paso, anulada]);

  useEffect(() => () => {
    if (timerViajeRef.current) window.clearTimeout(timerViajeRef.current);
  }, []);

  const defActual = PASOS_FLUJO_VENTA[paso];
  const esTriste = anulada || animo === 'triste';
  const completada = !anulada && paso === 4;

  const badgeTexto = anulada
    ? 'Venta anulada'
    : esTriste
    ? 'Volviendo atrás'
    : completada
    ? 'Completada'
    : 'En curso';

  const badgeClase = anulada
    ? css.badgeError
    : esTriste
    ? css.badgeTriste
    : completada
    ? css.badgeOk
    : css.badgeCurso;

  const textoPie = mensaje ?? (
    anulada
      ? 'Esta venta fue anulada y los productos volvieron al almacén.'
      : esTriste
      ? `Volviendo a "${defActual.corto}"… ${defActual.descripcion}`
      : defActual.descripcion
  );

  const puedeIr = (roles: string[]) =>
    usuario?.roles?.some((r) => roles.includes(r)) ?? false;

  const alHacerClicPaso = (item: (typeof PASOS_FLUJO_VENTA)[number]) => {
    if (compacto) return;
    if (!puedeIr(item.roles)) return;
    if (item.ruta === pathname) return;
    if (!compacto) guardarUltimoPasoVenta(paso);
    navigate(item.ruta);
  };

  return (
    <section
      className={`${css.card} ${compacto ? css.cardCompacto : ''} ${esTriste ? css.cardTriste : ''}`}
      aria-label="Progreso del flujo de venta"
    >
      {/* Encabezado estilo seguimiento */}
      <div className={css.header}>
        <div className={css.headerLeft}>
          <div className={css.eyebrowRow}>
            <span className={css.eyebrow}>
              {codVenta ? `Flujo · ${codVenta}` : 'Flujo de venta'}
            </span>
            <span className={`${css.badge} ${badgeClase}`}>{badgeTexto}</span>
          </div>
          <div className={css.titulo}>
            {anulada ? 'Venta anulada' : `Paso ${paso + 1} de 5 · ${defActual.titulo}`}
          </div>
        </div>

        <div className={css.estadoMini} aria-hidden="true">
          {esTriste ? (
            <span className={css.moodChipTriste}>
              <i className="ti ti-arrow-back-up" /> Retroceso
            </span>
          ) : completada ? (
            <span className={css.moodChipOk}>
              <i className="ti ti-circle-check" /> Lista
            </span>
          ) : (
            <span className={css.moodChipFeliz}>
              <i className="ti ti-route" /> Avanzando
            </span>
          )}
        </div>
      </div>

      {/* Carril del camioncito animado */}
      <div className={`${css.carril} ${compacto ? css.carrilCompacto : ''}`}>
        <div
          className={`${css.truckPos} ${esTriste ? css.truckPosTriste : ''}`}
          style={{ left: `${porcentajeDePaso(pasoVisual)}%` }}
        >
          <CamionFlujo animo={esTriste ? 'triste' : 'feliz'} enMovimiento={viajando} compacto={compacto} />
        </div>
      </div>

      {/* Barra segmentada estilo delivery (5 tramos) */}
      <div className={css.barra} role="list" aria-label="Etapas de la venta">
        {PASOS_FLUJO_VENTA.map((item) => {
          const estadoTramo = anulada
            ? item.paso <= paso ? 'anulado' : 'pendiente'
            : item.paso < paso
            ? 'hecho'
            : item.paso === paso
            ? esTriste ? 'activoTriste' : 'activo'
            : 'pendiente';

          const navegable = !compacto && item.ruta !== pathname && puedeIr(item.roles);

          const contenido = (
            <>
              <div className={css.segmentoWrap}>
                <div
                  className={`${css.segmento} ${
                    estadoTramo === 'hecho'
                      ? css.segHecho
                      : estadoTramo === 'activo'
                      ? css.segActivo
                      : estadoTramo === 'activoTriste'
                      ? css.segActivoTriste
                      : estadoTramo === 'anulado'
                      ? css.segAnulado
                      : css.segPendiente
                  }`}
                />
              </div>
              <span
                className={`${css.pasoLabel} ${
                  item.paso === paso ? css.pasoLabelActivo : item.paso < paso ? css.pasoLabelHecho : ''
                }`}
              >
                <span className={css.pasoNum}>{item.paso + 1}.</span> {item.corto}
              </span>
            </>
          );

          if (navegable) {
            return (
              <button
                key={item.paso}
                type="button"
                role="listitem"
                className={`${css.pasoCol} ${css.pasoBtn}`}
                onClick={() => alHacerClicPaso(item)}
                title={`Ir a ${item.corto}`}
              >
                {contenido}
              </button>
            );
          }

          return (
            <div
              key={item.paso}
              role="listitem"
              aria-current={item.paso === paso ? 'step' : undefined}
              className={css.pasoCol}
            >
              {contenido}
            </div>
          );
        })}
      </div>

      {/* Pie descriptivo (como "Juan Pablo ya está en camino") */}
      <div className={css.footer}>
        <span className={css.footerText}>{textoPie}</span>
      </div>
    </section>
  );
}
