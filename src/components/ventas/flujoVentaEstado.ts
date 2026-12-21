/**
 * Memoria ligera del último paso visitado en el flujo de ventas.
 * Permite detectar cuando el usuario avanza (camión feliz corriendo) o
 * retrocede a una etapa anterior (camión da la vuelta y vuelve triste),
 * tanto dentro de NuevaVenta como al navegar entre pantallas de Ventas
 * mantenidas en memoria por PantallasVivas.
 */

export type PasoFlujoVenta = 0 | 1 | 2 | 3 | 4;

export interface DefinicionPasoVenta {
  paso: PasoFlujoVenta;
  corto: string;
  titulo: string;
  descripcion: string;
  ruta: '/ventas/nueva' | '/ventas/confirmar' | '/ventas';
  roles: string[];
}

export const PASOS_FLUJO_VENTA: DefinicionPasoVenta[] = [
  {
    paso: 0,
    corto: 'Armar venta',
    titulo: 'Armando pedido',
    descripcion: 'Selecciona un cliente y agrega productos al carrito desde Motor Zone.',
    ruta: '/ventas/nueva',
    roles: ['Vendedor', 'Administrador'],
  },
  {
    paso: 1,
    corto: 'Pago',
    titulo: 'Forma de pago',
    descripcion: 'Elige efectivo o QR (y autorización si aplica) para registrar la preventa.',
    ruta: '/ventas/nueva',
    roles: ['Vendedor', 'Administrador'],
  },
  {
    paso: 2,
    corto: 'Revisión',
    titulo: 'Revisión física',
    descripcion: 'Venta registrada. Imprime la boleta y espera la firma del revisor.',
    ruta: '/ventas/nueva',
    roles: ['Vendedor', 'Administrador'],
  },
  {
    paso: 3,
    corto: 'Confirmar',
    titulo: 'Confirmar en caja',
    descripcion: 'Valida los precios de la preventa pendiente y confírmala para cerrarla.',
    ruta: '/ventas/confirmar',
    roles: ['Vendedor', 'Administrador'],
  },
  {
    paso: 4,
    corto: 'Realizada',
    titulo: 'Venta completada',
    descripcion: '¡Pedido entregado y registrado en el historial de Ventas realizadas!',
    ruta: '/ventas',
    roles: ['Administrador'],
  },
];

const KEY_ULTIMO_PASO = 'siam_flujo_venta_ultimo_paso';

let ultimoPasoEnMemoria: PasoFlujoVenta | null = null;

export function leerUltimoPasoVenta(): PasoFlujoVenta | null {
  if (ultimoPasoEnMemoria !== null) return ultimoPasoEnMemoria;
  try {
    const raw = sessionStorage.getItem(KEY_ULTIMO_PASO);
    if (raw === null) return null;
    const n = Number(raw);
    if (n >= 0 && n <= 4) {
      ultimoPasoEnMemoria = n as PasoFlujoVenta;
      return ultimoPasoEnMemoria;
    }
    return null;
  } catch {
    return null;
  }
}

export function guardarUltimoPasoVenta(paso: PasoFlujoVenta): void {
  ultimoPasoEnMemoria = paso;
  try {
    sessionStorage.setItem(KEY_ULTIMO_PASO, String(paso));
  } catch {
    /* modo privado sin storage: basta con la memoria de sesión */
  }
}
