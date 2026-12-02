import { useSyncExternalStore } from 'react';
import type { Producto } from '../types';

/**
 * Carrito de la barra superior.
 *
 * Flujo: en Búsqueda avanzada se agregan productos con el ícono de carrito;
 * el ícono de la barra superior muestra el contador y la lista; "Realizar
 * venta" los manda a Nueva venta y vacía este carrito.
 *
 * - Se guarda en el navegador por usuario, así que sobrevive a una recarga.
 * - Las pantallas siguen montadas al cambiar de pantalla (PantallasVivas), por
 *   eso el envío a Nueva venta se avisa con un evento y no solo al montar.
 * - Si Nueva venta tiene una venta esperando revisión (clave VENTA_EN_REVISION),
 *   no se puede mandar otra hasta que se revise.
 */

export type ProductoCarrito = Pick<
  Producto,
  'idFab' | 'codFab' | 'descPro' | 'marca' | 'plisPro' | 'pminPro' | 'pmayPro'
> & { id: number };

/** La pone Nueva venta mientras la venta confirmada espera la revisión. */
export const VENTA_EN_REVISION = 'siam_venta_en_revision';
/** Productos enviados a Nueva venta, que esta pantalla consume al recibirlos. */
const PARA_VENTA = 'siam_productos_para_venta';
const EVENTO_CARRITO = 'siam:carrito-busqueda';
export const EVENTO_PARA_VENTA = 'siam:productos-para-venta';

function clave(): string {
  try {
    const u = JSON.parse(localStorage.getItem('siam_usuario') ?? 'null') as { cod_usu?: string } | null;
    return `siam_carrito_busqueda:${u?.cod_usu ?? 'anon'}`;
  } catch {
    return 'siam_carrito_busqueda:anon';
  }
}

function leer(): ProductoCarrito[] {
  try {
    const v = JSON.parse(localStorage.getItem(clave()) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as ProductoCarrito[]) : [];
  } catch {
    return [];
  }
}

// useSyncExternalStore necesita la misma referencia mientras no cambie
let cache: { raw: string | null; items: ProductoCarrito[] } = { raw: '\u0000sin-leer', items: [] };
function snapshot(): ProductoCarrito[] {
  const raw = localStorage.getItem(clave());
  if (raw !== cache.raw) cache = { raw, items: leer() };
  return cache.items;
}

function guardar(items: ProductoCarrito[]) {
  localStorage.setItem(clave(), JSON.stringify(items));
  window.dispatchEvent(new Event(EVENTO_CARRITO));
}

function suscribir(cb: () => void) {
  window.addEventListener(EVENTO_CARRITO, cb);
  window.addEventListener('storage', cb); // otra pestaña
  return () => {
    window.removeEventListener(EVENTO_CARRITO, cb);
    window.removeEventListener('storage', cb);
  };
}

export function useCarritoBusqueda(): ProductoCarrito[] {
  return useSyncExternalStore(suscribir, snapshot);
}

export function agregarAlCarrito(p: Producto): void {
  if (!p.idFab) return;
  const items = leer();
  if (items.some((i) => i.idFab === p.idFab)) return;
  guardar([...items, {
    id: p.id, idFab: p.idFab, codFab: p.codFab, descPro: p.descPro, marca: p.marca,
    plisPro: p.plisPro, pminPro: p.pminPro, pmayPro: p.pmayPro,
  }]);
}

export function quitarDelCarrito(idFab: number): void {
  guardar(leer().filter((i) => i.idFab !== idFab));
}

export function vaciarCarrito(): void {
  guardar([]);
}

export function ventaEnRevision(): boolean {
  return !!localStorage.getItem(VENTA_EN_REVISION);
}

/** Manda los productos a Nueva venta y vacía el carrito. */
export function enviarANuevaVenta(): boolean {
  const items = leer();
  if (items.length === 0 || ventaEnRevision()) return false;
  const previos = tomarProductosParaVenta(false);
  const unidos = [...previos, ...items.filter((i) => !previos.some((p) => p.idFab === i.idFab))];
  localStorage.setItem(PARA_VENTA, JSON.stringify(unidos));
  vaciarCarrito();
  window.dispatchEvent(new Event(EVENTO_PARA_VENTA));
  return true;
}

/** Nueva venta toma (y borra) los productos que le enviaron. */
export function tomarProductosParaVenta(borrar = true): ProductoCarrito[] {
  try {
    const v = JSON.parse(localStorage.getItem(PARA_VENTA) ?? '[]') as unknown;
    if (borrar) localStorage.removeItem(PARA_VENTA);
    return Array.isArray(v) ? (v as ProductoCarrito[]) : [];
  } catch {
    if (borrar) localStorage.removeItem(PARA_VENTA);
    return [];
  }
}
