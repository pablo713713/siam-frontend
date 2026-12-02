import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Nombre de la tabla para la región accesible (opcional). */
  etiqueta?: string;
}

/**
 * Contenedor responsive para tablas anchas: scroll horizontal interno cuando
 * hace falta, sin desbordar la página y sin recortar columnas.
 *
 * Con `etiqueta` el contenedor queda como `role="region"` enfocable con
 * teclado, para que un lector de pantalla pueda desplazar la tabla.
 * No impone anchos fijos: la tabla conserva su tamaño natural.
 */
export function TableWrap({ children, etiqueta }: Props) {
  return (
    <div
      style={{ overflowX: 'auto' }}
      {...(etiqueta
        ? { role: 'region' as const, 'aria-label': etiqueta, tabIndex: 0 }
        : {})}
    >
      {children}
    </div>
  );
}
