import { useId } from 'react';
import css from './LogoCarro.module.css';

interface LogoCarroProps {
  /** Tamaño del ícono: 'sm' para el sidebar/rail, 'lg' para la pantalla de login */
  size?: 'sm' | 'lg';
  className?: string;
}

/**
 * Ícono de la empresa: camioncito kei realista en perspectiva 3/4 haciendo
 * el vaivén "six seven" (6-7) y galope con tolva arqueada y suspensión
 * articulada independiente, ruedas metálicas giratorias y estelas SIAM.
 */
export function LogoCarro({ size = 'sm', className = '' }: LogoCarroProps) {
  const uid = useId().replace(/:/g, '');
  const idCab = `${uid}-cab`;
  const idBed = `${uid}-bed`;
  const idGlass = `${uid}-glass`;
  const idWind = `${uid}-wind`;
  const idTire = `${uid}-tire`;
  const idRim = `${uid}-rim`;

  return (
    <span
      className={`${css.wrap} ${size === 'lg' ? css.lg : css.sm} ${className}`}
      aria-hidden="true"
    >
      <svg
        className={css.svg}
        viewBox="0 0 76 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={idCab} x1="40" y1="14" x2="64" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#F2F5F8" />
            <stop offset="85%" stopColor="#D6DCE3" />
            <stop offset="100%" stopColor="#B8C1CB" />
          </linearGradient>
          <linearGradient id={idBed} x1="16" y1="25" x2="41" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="60%" stopColor="#E6EBF0" />
            <stop offset="100%" stopColor="#BEC7D0" />
          </linearGradient>
          <linearGradient id={idGlass} x1="43" y1="17" x2="55" y2="25" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#141C24" />
            <stop offset="50%" stopColor="#2A3948" />
            <stop offset="100%" stopColor="#10161C" />
          </linearGradient>
          <linearGradient id={idWind} x1="53" y1="16" x2="61" y2="25" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D2B38" />
            <stop offset="45%" stopColor="#435B70" />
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

        {/* Pista / asfalto corriendo hacia atrás */}
        <line
          className={css.pista}
          x1="4"
          y1="48.5"
          x2="72"
          y2="48.5"
          stroke="#3A3A3A"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="7 6"
        />

        {/* Sombra dinámica que acompaña el balanceo 6-7 */}
        <ellipse
          className={css.sombra}
          cx="42"
          cy="46.2"
          rx="20.5"
          ry="2.5"
          fill="#000000"
          opacity="0.58"
        />

        {/* Estelas de velocidad (rojo SIAM + aire) */}
        <g strokeLinecap="round">
          <line className={`${css.estela} ${css.estela1}`} x1="5" y1="21" x2="15" y2="21" stroke="#D72626" strokeWidth="2.2" />
          <line className={`${css.estela} ${css.estela2}`} x1="1.5" y1="27" x2="14.5" y2="27" stroke="#D72626" strokeWidth="2.6" />
          <line className={`${css.estela} ${css.estela3}`} x1="6" y1="33" x2="15" y2="33" stroke="#D72626" strokeWidth="2" />
          <line className={`${css.estela} ${css.estela2}`} x1="3.5" y1="24" x2="11" y2="24" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
        </g>

        {/* Señales sutiles del vaivén "6 - 7" sincronizadas con el cabeceo */}
        <text
          className={css.seis}
          x="18.5"
          y="13.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="8.5"
          fontWeight="900"
          fontFamily="Barlow, Helvetica Neue, Arial, sans-serif"
        >
          6
        </text>
        <text
          className={css.siete}
          x="65.5"
          y="13.5"
          textAnchor="middle"
          fill="#D72626"
          fontSize="8.5"
          fontWeight="900"
          fontFamily="Barlow, Helvetica Neue, Arial, sans-serif"
        >
          7
        </text>

        {/* Chasis central flexible (une cabina y tolva durante el arqueo) */}
        <g className={css.puente}>
          <path
            d="M25 35.5Q39 30.5 53 35.5L52 38.5Q39 34 26 38.5Z"
            fill="#1D2126"
          />
          <rect x="33" y="34" width="12" height="3.2" rx="1" fill="#2D333B" />
        </g>

        {/* Eje trasero + rueda lejana 3/4 (sube en "6", impulsa en "7") */}
        <g className={css.ejeTrasero}>
          {/* Rueda trasera opuesta (perspectiva 3/4 realista) */}
          <circle cx="23.5" cy="38.5" r="4.6" fill="#131619" />
          <circle cx="23.5" cy="38.5" r="2.2" fill="#464E57" />
          {/* Brazo de suspensión */}
          <line x1="28.5" y1="33.5" x2="28.5" y2="39.5" stroke="#2C3238" strokeWidth="2.2" strokeLinecap="round" />
          {/* Rueda trasera principal */}
          <g className={css.ruedaTrasera}>
            <circle cx="28.5" cy="39.5" r="5.5" fill={`url(#${idTire})`} stroke="#0A0C0E" strokeWidth="0.9" />
            <circle cx="28.5" cy="39.5" r="3.3" fill={`url(#${idRim})`} stroke="#757E89" strokeWidth="0.6" />
            <line x1="28.5" y1="36.6" x2="28.5" y2="42.4" stroke="#5B646F" strokeWidth="0.9" />
            <line x1="25.6" y1="39.5" x2="31.4" y2="39.5" stroke="#5B646F" strokeWidth="0.9" />
            <line x1="26.5" y1="37.5" x2="30.5" y2="41.5" stroke="#5B646F" strokeWidth="0.7" />
            <circle cx="28.5" cy="39.5" r="1.2" fill="#9AA3AE" stroke="#444C54" strokeWidth="0.5" />
          </g>
        </g>

        {/* Eje delantero + rueda lejana 3/4 (baja en "6", despega en "7") */}
        <g className={css.ejeDelantero}>
          {/* Rueda delantera opuesta asomando bajo el parachoques */}
          <circle cx="57.8" cy="38.5" r="4.4" fill="#131619" />
          <circle cx="57.8" cy="38.5" r="2" fill="#464E57" />
          {/* Amortiguador delantero */}
          <line x1="52.5" y1="33.5" x2="52.5" y2="39.5" stroke="#2C3238" strokeWidth="2.2" strokeLinecap="round" />
          {/* Rueda delantera principal */}
          <g className={css.ruedaDelantera}>
            <circle cx="52.5" cy="39.5" r="5.5" fill={`url(#${idTire})`} stroke="#0A0C0E" strokeWidth="0.9" />
            <circle cx="52.5" cy="39.5" r="3.3" fill={`url(#${idRim})`} stroke="#757E89" strokeWidth="0.6" />
            <line x1="52.5" y1="36.6" x2="52.5" y2="42.4" stroke="#5B646F" strokeWidth="0.9" />
            <line x1="49.6" y1="39.5" x2="55.4" y2="39.5" stroke="#5B646F" strokeWidth="0.9" />
            <line x1="50.5" y1="37.5" x2="54.5" y2="41.5" stroke="#5B646F" strokeWidth="0.7" />
            <circle cx="52.5" cy="39.5" r="1.2" fill="#9AA3AE" stroke="#444C54" strokeWidth="0.5" />
          </g>
        </g>

        {/* Tolva trasera arqueada y flexible (como en el video) */}
        <g className={css.tolva}>
          {/* Interior sombreado de la tolva */}
          <path d="M17 27.6Q28.5 23.8 40 26.8L39.5 29.2Q28.5 26.2 17.5 29.6Z" fill="#7D8792" />
          {/* Costado metálico arqueado */}
          <path
            d="M16 28.4Q28.5 24.4 40.8 27.4L40.8 34.4Q28.5 31.6 16.5 35.2Z"
            fill={`url(#${idBed})`}
            stroke="#AAB4BF"
            strokeWidth="0.6"
          />
          {/* Borde superior con brillo */}
          <path d="M16.2 28.5Q28.5 24.6 40.6 27.5" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
          {/* Costillas estructurales de la tolva */}
          <line x1="22.5" y1="27.2" x2="22.5" y2="33.4" stroke="#B6C0CA" strokeWidth="0.9" />
          <line x1="28.5" y1="26.4" x2="28.5" y2="32.4" stroke="#B6C0CA" strokeWidth="0.9" />
          <line x1="34.5" y1="26.8" x2="34.5" y2="32.8" stroke="#B6C0CA" strokeWidth="0.9" />
          {/* Pinstripe rojo SIAM + luz trasera */}
          <path d="M16.8 32.8Q28.5 29.8 40.4 32.6" stroke="#D72626" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="15.8" y="31.2" width="1.8" height="2.4" rx="0.6" fill="#D72626" />
          {/* Barra protectora trasera de cabina */}
          <rect x="39.2" y="16.2" width="1.7" height="11.2" rx="0.8" fill="#DCE3EA" stroke="#9AA5B1" strokeWidth="0.4" />
        </g>

        {/* Cabina kei truck realista (cabecea en vaivén 6-7) */}
        <g className={css.cabina}>
          {/* Carrocería principal con sombreado metálico */}
          <path
            d="M40.5 36V16.8C40.5 15.1 41.8 14 43.6 14H53.5C55.2 14 56.6 14.9 57.5 16.4L62.2 24.3C63.3 26.1 63.8 28.1 63.8 30.1V34.1C63.8 35.4 62.7 36.4 61.3 36.4L40.5 36Z"
            fill={`url(#${idCab})`}
            stroke="#9BA5B0"
            strokeWidth="0.6"
          />
          {/* Brillo superior del techo */}
          <path d="M43.4 14.6H53.4" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />

          {/* Ventana lateral + deflector de lluvia oscuro */}
          <path d="M43 17H51.6L54.4 24.5H43V17Z" fill={`url(#${idGlass})`} />
          <path d="M42.8 16.8H51.8L53.2 18.4H42.8Z" fill="#0E1318" opacity="0.85" />

          {/* Parabrisas inclinado con reflejo */}
          <path d="M53.5 16.6H55.9L60.4 24.4H56.6L53.5 16.6Z" fill={`url(#${idWind})`} />
          <line x1="55" y1="17.8" x2="58.2" y2="23.2" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" strokeLinecap="round" />

          {/* Espejo retrovisor lateral */}
          <rect x="53.4" y="22.4" width="2.2" height="3" rx="0.6" fill="#181D22" />

          {/* Línea de puerta y manija */}
          <path d="M42.6 25.4V34.6M54.6 25.4L56.2 34.4" stroke="#BFC8D1" strokeWidth="0.65" />
          <rect x="43.8" y="27.2" width="2.8" height="1.2" rx="0.5" fill="#23282E" />

          {/* Franja acento SIAM en puerta */}
          <line x1="41" y1="32.6" x2="57.2" y2="32.6" stroke="#D72626" strokeWidth="1.4" strokeLinecap="round" />

          {/* Faro delantero cuadrado realista */}
          <rect x="59.4" y="27.2" width="4.2" height="3.2" rx="0.8" fill="#E8EEF4" stroke="#7E8894" strokeWidth="0.6" />
          <rect x="60.4" y="27.9" width="2.4" height="1.8" rx="0.4" fill="#FFF3B0" />

          {/* Parrilla y parachoques inferior */}
          <line x1="59.2" y1="32" x2="63.3" y2="32" stroke="#4D555E" strokeWidth="0.9" strokeLinecap="round" />
          <line x1="59.5" y1="33.6" x2="63.2" y2="33.6" stroke="#4D555E" strokeWidth="0.9" strokeLinecap="round" />

          {/* Placa amarilla estilo kei truck */}
          <rect x="61.5" y="31" width="2.5" height="3.2" rx="0.4" fill="#F5C400" stroke="#9C7800" strokeWidth="0.4" />
        </g>
      </svg>
    </span>
  );
}
