/**
 * Íconos del carrito dibujados en SVG (trazos de Tabler Icons, licencia MIT).
 * No dependen de la fuente de íconos que se carga desde internet: se ven
 * siempre, aunque la red bloquee el CDN.
 */
interface Props {
  size?: number;
  strokeWidth?: number;
}

function Svg({ size = 18, strokeWidth = 2, children }: Props & { children: React.ReactNode }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {children}
    </svg>
  );
}

const Ruedas = () => (
  <>
    <circle cx="6" cy="19" r="2" />
    <circle cx="17" cy="19" r="2" />
  </>
);

export function IconoCarrito(p: Props) {
  return (
    <Svg {...p}>
      <Ruedas />
      <path d="M17 17h-11v-14h-2" />
      <path d="M6 5l14 1l-1 7h-13" />
    </Svg>
  );
}

export function IconoCarritoMas(p: Props) {
  return (
    <Svg {...p}>
      <circle cx="6" cy="19" r="2" />
      <path d="M12.5 17h-6.5v-14h-2" />
      <path d="M6 5l14 1l-.86 6.017" />
      <path d="M16.5 13h-10.5" />
      <path d="M16 19h6" />
      <path d="M19 16v6" />
    </Svg>
  );
}

export function IconoCarritoCheck(p: Props) {
  return (
    <Svg {...p}>
      <circle cx="6" cy="19" r="2" />
      <path d="M11.5 17h-5.5v-14h-2" />
      <path d="M6 5l14 1l-1 7h-13" />
      <path d="M15 19l2 2l4 -4" />
    </Svg>
  );
}

export function IconoX(p: Props) {
  return (
    <Svg {...p}>
      <path d="M18 6l-12 12" />
      <path d="M6 6l12 12" />
    </Svg>
  );
}
