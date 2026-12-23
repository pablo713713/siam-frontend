/**
 * Atajos de teclado del sistema. Se eligieron combinaciones que los
 * navegadores (Chrome, Edge, Firefox) no usan, para no pisar funciones como
 * copiar o pegar. Con Alt se exige que Ctrl NO esté presionado: en teclados en
 * español AltGr equivale a Ctrl + Alt y se usa para escribir @, # o €.
 */
export interface Atajo {
  teclas: string;
  descripcion: string;
  soloAdmin?: boolean;
}

export const ATAJOS: Atajo[] = [
  { teclas: 'Ctrl+B', descripcion: 'Ir a Búsqueda avanzada con el cursor en el buscador' },
  { teclas: 'Alt+C', descripcion: 'Ir a Confirmar venta', soloAdmin: true },
  { teclas: 'Alt+Z', descripcion: 'Volver a la pantalla anterior (se puede repetir)' },
];

/** ¿Es Alt + la letra indicada (sin Ctrl, Shift ni Cmd)? Usa la tecla física. */
export function esAltLetra(e: KeyboardEvent, letra: string): boolean {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
  return e.code === `Key${letra.toUpperCase()}` || e.key.toLowerCase() === letra.toLowerCase();
}

/**
 * Historial de pantallas para Alt+Z. Guarda las rutas visitadas en orden; al
 * volver se saca la actual y se va a la anterior. No sale del sistema (a
 * diferencia del botón Atrás del navegador, que podría llevar al login).
 */
export class HistorialPantallas {
  private pila: string[] = [];
  private volviendo = false;
  private readonly maximo: number;
  constructor(maximo = 30) { this.maximo = maximo; }

  /** Registrar la pantalla a la que se entró. */
  visitar(ruta: string) {
    if (this.volviendo) { this.volviendo = false; return; }
    if (this.pila[this.pila.length - 1] === ruta) return;
    this.pila.push(ruta);
    if (this.pila.length > this.maximo) this.pila.shift();
  }

  /** Ruta anterior a la actual (o null si no hay). La saca del historial. */
  anterior(): string | null {
    if (this.pila.length < 2) return null;
    this.pila.pop();
    this.volviendo = true;
    return this.pila[this.pila.length - 1];
  }

  limpiar() { this.pila = []; this.volviendo = false; }
}
