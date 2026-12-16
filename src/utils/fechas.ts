/**
 * Fecha 'AAAA-MM-DD' según el reloj de la computadora (hora de Bolivia).
 *
 * No usar `toISOString()` para esto: convierte a hora UTC, que en Bolivia va
 * 4 horas adelantada. Desde las 20:00 daba el día siguiente, y una fecha
 * guardada como medianoche se mostraba como el día anterior.
 */
export function fechaLocalISO(d: Date = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}
