import { useEffect, useRef } from 'react';

/**
 * Aviso de "cambió el stock" entre pantallas.
 *
 * Las pantallas siguen montadas al navegar (PantallasVivas), así que una que ya
 * cargó stock (p. ej. Nueva venta) no se entera sola de un traspaso hecho en
 * otra. Quien mueve stock llama a avisarStockCambiado(); quien lo muestra usa
 * useAlCambiarStock(), que también se dispara:
 *  - en otra pestaña del navegador (evento storage),
 *  - al volver a la ventana o a la pestaña,
 *  - al volver a abrir esa pantalla dentro de SIAM,
 *  - cada cierto tiempo, por si el traspaso lo hizo otro usuario en otra PC.
 */

const EVENTO = 'siam:stock-cambiado';
const CLAVE_STORAGE = 'siam_stock_cambiado';
export const EVENTO_PANTALLA_ACTIVA = 'siam:pantalla-activa';

export function avisarStockCambiado(idFabs: number[] = []): void {
  window.dispatchEvent(new CustomEvent<number[]>(EVENTO, { detail: idFabs }));
  try {
    // Otras pestañas reciben el evento "storage" con este cambio
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify({ idFabs, t: Date.now() }));
  } catch { /* sin almacenamiento: solo esta pestaña */ }
}

/** Avisa qué pantalla quedó visible (lo llama PantallasVivas). */
export function avisarPantallaActiva(ruta: string): void {
  window.dispatchEvent(new CustomEvent<string>(EVENTO_PANTALLA_ACTIVA, { detail: ruta }));
}

interface Opciones {
  /** Ruta de la pantalla: al volver a ella se refresca. */
  ruta?: string;
  /** Cada cuántos ms refrescar mientras `activo` (0 = nunca). */
  cadaMs?: number;
  /** Si es false no se refresca por tiempo (p. ej. carrito vacío). */
  activo?: boolean;
}

export function useAlCambiarStock(alCambiar: () => void, { ruta, cadaMs = 0, activo = true }: Opciones = {}): void {
  const cb = useRef(alCambiar);
  useEffect(() => { cb.current = alCambiar; });

  useEffect(() => {
    const disparar = () => cb.current();
    const alStorage = (e: StorageEvent) => { if (e.key === CLAVE_STORAGE) disparar(); };
    const alVisible = () => { if (document.visibilityState === 'visible') disparar(); };
    const alPantalla = (e: Event) => {
      if (ruta && (e as CustomEvent<string>).detail === ruta) disparar();
    };
    window.addEventListener(EVENTO, disparar);
    window.addEventListener('storage', alStorage);
    window.addEventListener('focus', disparar);
    document.addEventListener('visibilitychange', alVisible);
    window.addEventListener(EVENTO_PANTALLA_ACTIVA, alPantalla);
    return () => {
      window.removeEventListener(EVENTO, disparar);
      window.removeEventListener('storage', alStorage);
      window.removeEventListener('focus', disparar);
      document.removeEventListener('visibilitychange', alVisible);
      window.removeEventListener(EVENTO_PANTALLA_ACTIVA, alPantalla);
    };
  }, [ruta]);

  useEffect(() => {
    if (!activo || !cadaMs) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') cb.current();
    }, cadaMs);
    return () => window.clearInterval(id);
  }, [activo, cadaMs]);
}
