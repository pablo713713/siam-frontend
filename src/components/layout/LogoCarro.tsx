import css from './LogoCarro.module.css';

interface LogoCarroProps {
  /** Tamaño del ícono: 'sm' para el sidebar/rail, 'lg' para la pantalla de login */
  size?: 'sm' | 'lg';
  className?: string;
}

/**
 * Ícono de la empresa: camioncito blanco en movimiento haciendo caballito
 * ("corriendo") con ruedas giratorias, estelas de velocidad en rojo SIAM
 * y pista animada.
 */
export function LogoCarro({ size = 'sm', className = '' }: LogoCarroProps) {
  return (
    <span
      className={`${css.wrap} ${size === 'lg' ? css.lg : css.sm} ${className}`}
      aria-hidden="true"
    >
      <svg
        className={css.svg}
        viewBox="0 0 64 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Pista / marcas de asfalto pasando hacia atrás */}
        <line
          className={css.pista}
          x1="4"
          y1="42.5"
          x2="60"
          y2="42.5"
          stroke="#3E3E3E"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />

        {/* Sombra bajo el carro (se achica cuando salta) */}
        <ellipse
          className={css.sombra}
          cx="36"
          cy="40"
          rx="16.5"
          ry="2.2"
          fill="#000000"
          opacity="0.55"
        />

        {/* Líneas de velocidad en rojo SIAM */}
        <g stroke="#D72626" strokeLinecap="round">
          <line className={`${css.estela} ${css.estela1}`} x1="5" y1="16" x2="15" y2="16" strokeWidth="2.4" />
          <line className={`${css.estela} ${css.estela2}`} x1="1.5" y1="22.5" x2="14" y2="22.5" strokeWidth="2.8" />
          <line className={`${css.estela} ${css.estela3}`} x1="6" y1="29" x2="14.5" y2="29" strokeWidth="2.2" />
        </g>

        {/* Camioncito inclinado hacia arriba (como corriendo / en caballito) */}
        <g className={css.camion}>
          {/* Chasis inferior oscuro */}
          <rect x="17" y="31" width="38" height="3.2" rx="1.2" fill="#2A2A2A" />

          {/* Tolva trasera (camioncito kei) */}
          <rect x="16" y="23.5" width="21" height="8.5" rx="1.4" fill="#F2F2F2" />
          {/* Baranda superior de la tolva */}
          <rect x="16" y="23.5" width="21" height="2" rx="0.8" fill="#FFFFFF" />
          {/* Divisiones de la tolva */}
          <line x1="23" y1="25.5" x2="23" y2="29.5" stroke="#CCCCCC" strokeWidth="1" />
          <line x1="30" y1="25.5" x2="30" y2="29.5" stroke="#CCCCCC" strokeWidth="1" />
          {/* Protector trasero de cabina */}
          <rect x="35.6" y="15.5" width="1.8" height="9" rx="0.8" fill="#E5E5E5" />

          {/* Cabina frontal tipo kei truck */}
          <path
            d="M38 32.5V15.8C38 14.5 39 13.5 40.3 13.5H49C50.4 13.5 51.6 14.3 52.3 15.5L56.5 22.8C57.3 24.2 57.8 25.8 57.8 27.4V30.8C57.8 31.8 57 32.5 56 32.5H38Z"
            fill="#FFFFFF"
          />

          {/* Franja roja SIAM a lo largo de tolva y cabina */}
          <rect x="16.4" y="29.2" width="40.8" height="2" rx="0.8" fill="#D72626" />

          {/* Ventana lateral de la cabina */}
          <path
            d="M40.3 16H47.6L49.8 22.4H40.3V16Z"
            fill="#1A1A1A"
          />
          {/* Parabrisas inclinado */}
          <path
            d="M49.4 16H51L54.8 22.4H51.8L49.4 16Z"
            fill="#242424"
          />
          {/* Brillo sutil en parabrisas */}
          <line x1="50.4" y1="17.2" x2="52.6" y2="21.2" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />

          {/* Manija de puerta */}
          <rect x="40.6" y="24.8" width="2.8" height="1.2" rx="0.6" fill="#2A2A2A" />

          {/* Faro delantero */}
          <rect x="54.5" y="25.4" width="3.3" height="2.6" rx="1" fill="#FFE082" />
          {/* Parachoques delantero */}
          <rect x="54.2" y="30.6" width="4" height="2.2" rx="1" fill="#D4D4D4" />

          {/* Guardabarros / arcos de rueda (semicirculares para no sobresalir abajo) */}
          <path d="M19 34A6 6 0 0 1 31 34Z" fill="#141414" />
          <path d="M42 34A6 6 0 0 1 54 34Z" fill="#141414" />

          {/* Rueda trasera girando */}
          <g className={css.ruedaTrasera}>
            <circle cx="25" cy="34" r="4.9" fill="#262626" stroke="#0C0C0C" strokeWidth="1" />
            <circle cx="25" cy="34" r="2.7" fill="#E8E8E8" />
            <line x1="25" y1="31.5" x2="25" y2="36.5" stroke="#555555" strokeWidth="1.1" />
            <line x1="22.5" y1="34" x2="27.5" y2="34" stroke="#555555" strokeWidth="1.1" />
            <circle cx="25" cy="34" r="1.1" fill="#D72626" />
          </g>

          {/* Rueda delantera girando en el aire */}
          <g className={css.ruedaDelantera}>
            <circle cx="48" cy="34" r="4.9" fill="#262626" stroke="#0C0C0C" strokeWidth="1" />
            <circle cx="48" cy="34" r="2.7" fill="#E8E8E8" />
            <line x1="48" y1="31.5" x2="48" y2="36.5" stroke="#555555" strokeWidth="1.1" />
            <line x1="45.5" y1="34" x2="50.5" y2="34" stroke="#555555" strokeWidth="1.1" />
            <circle cx="48" cy="34" r="1.1" fill="#D72626" />
          </g>
        </g>
      </svg>
    </span>
  );
}
