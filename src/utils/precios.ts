import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

/**
 * Regla de precios de venta (contado, crédito y cambio de producto):
 * - En la BD los precios están en dólares; en Bs = USD × dólar paralelo vigente.
 * - El precio base es el precio "Mayor" en Bs redondeado al siguiente entero
 *   (249,90 → 250). Si el producto no tiene Mayor, se usa Lista.
 * - Ese precio base es el mínimo: no se puede vender por debajo.
 * - Los precios se escriben en enteros.
 * El backend valida lo mismo (src/modules/ventas/precio-minimo.ts).
 */

interface PreciosUsd { pmayPro?: number | null; plisPro?: number | null }

export function precioBaseBs(p: PreciosUsd, tipoCambio: number | null): number {
  if (!tipoCambio || tipoCambio <= 0) return 0;
  const mayor = Number(p.pmayPro) || 0;
  const usd = mayor > 0 ? mayor : Number(p.plisPro) || 0;
  if (usd <= 0) return 0;
  // El épsilon evita que 250,0000001 (error de coma flotante) suba a 251
  return Math.ceil(usd * tipoCambio - 1e-6);
}

/** Convierte lo que se escribe en un campo de precio a entero (sin decimales). */
export function aEntero(valor: string): number {
  const n = Math.floor(Number(valor.replace(/[^\d]/g, '')));
  return Number.isFinite(n) ? n : 0;
}

/** Bs con dos decimales, para mostrar precios convertidos (no editables). */
export function fmtBs(usd: number | null | undefined, tipoCambio: number | null): string {
  const n = Number(usd) || 0;
  if (!n || !tipoCambio) return '—';
  return `Bs ${(n * tipoCambio).toFixed(2)}`;
}

/**
 * Dólar paralelo vigente de la empresa. Se vuelve a pedir al volver a la
 * ventana, por si el administrador lo cambió mientras la pantalla seguía abierta.
 * `alCambiar` se llama cada vez que llega un valor distinto (también el primero).
 */
export function useDolarParalelo(alCambiar?: (tc: number) => void): { tipoCambio: number | null; error: string } {
  const [tipoCambio, setTipoCambio] = useState<number | null>(null);
  const [error, setError] = useState('');
  const callback = useRef(alCambiar);
  useEffect(() => { callback.current = alCambiar; });

  useEffect(() => {
    let vivo = true;
    let ultimo: number | null = null;
    const cargar = () => {
      api.get('/ventas/dolar-paralelo/vigente')
        .then(({ data }) => {
          if (!vivo) return;
          const tc = Number(data?.tipoCambio);
          if (tc > 0) {
            setTipoCambio(tc); setError('');
            if (tc !== ultimo) { ultimo = tc; callback.current?.(tc); }
          } else setError('No hay dólar paralelo registrado.');
        })
        .catch(() => { if (vivo) setError('No hay dólar paralelo registrado. El administrador debe registrarlo en Tipo de cambio.'); });
    };
    cargar();
    window.addEventListener('focus', cargar);
    return () => { vivo = false; window.removeEventListener('focus', cargar); };
  }, []);

  return { tipoCambio, error };
}
