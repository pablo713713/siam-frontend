import type React from 'react';
import { BRAND, UI_CLS } from './tokens';

interface Props {
  /** Página actual (1-based). */
  page: number;
  /** Total de páginas. Con 1 o menos no se renderiza nada (como antes). */
  totalPages: number;
  /** Total de resultados, si la API lo informa (opcional). */
  total?: number;
  onPage: (p: number) => void;
  /** Texto después del total, p. ej. "ventas pendientes" (opcional). */
  etiqueta?: string;
}

/**
 * Paginación reutilizable: anterior/siguiente con los extremos deshabilitados,
 * ventana de páginas numeradas con "..." y estado actual (`aria-current`).
 * En pantallas pequeñas los controles se reorganizan en varias filas
 * (flex-wrap) y conservan área táctil (clase `btnTouch`).
 */
export function Pagination({ page, totalPages, total, onPage, etiqueta }: Props) {
  if (totalPages <= 1) return null;

  // Ventana de páginas: la actual ±2, con primera/última y "..."
  const pages: (number | '...')[] = [];
  const start = Math.max(1, page - 2);
  const end   = Math.min(totalPages, page + 2);
  if (start > 1) { pages.push(1); if (start > 2) pages.push('...'); }
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages) { if (end < totalPages - 1) pages.push('...'); pages.push(totalPages); }

  const base: React.CSSProperties = {
    width: 32, height: 32, borderRadius: 6, border: `1px solid ${BRAND.gray200}`,
    background: BRAND.white, color: BRAND.black, cursor: 'pointer',
    fontSize: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    padding: 0, flexShrink: 0,
  };
  const active: React.CSSProperties = {
    ...base, background: BRAND.red, color: BRAND.white,
    border: `1px solid ${BRAND.red}`, fontWeight: 700,
  };

  return (
    <nav
      aria-label="Paginación"
      style={{
        display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap',
        justifyContent: 'center', padding: '16px 0',
      }}
    >
      <button
        className={UI_CLS.btnTouch}
        style={base}
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        aria-label="Página anterior"
      >
        <i className="ti ti-chevron-left" aria-hidden="true" />
      </button>
      {pages.map((p, i) =>
        p === '...'
          ? <span key={i} style={{ padding: '0 4px', color: BRAND.gray400 }}>...</span>
          : (
            <button
              key={i}
              className={UI_CLS.btnTouch}
              style={p === page ? active : base}
              onClick={() => onPage(p)}
              aria-current={p === page ? 'page' : undefined}
            >
              {p}
            </button>
          ),
      )}
      <button
        className={UI_CLS.btnTouch}
        style={base}
        onClick={() => onPage(page + 1)}
        disabled={page >= totalPages}
        aria-label="Página siguiente"
      >
        <i className="ti ti-chevron-right" aria-hidden="true" />
      </button>
      <span style={{ fontSize: 12, color: BRAND.gray600, marginLeft: 8 }}>
        Página {page} de {totalPages}
        {total != null ? ` · ${total}${etiqueta ? ` ${etiqueta}` : ''}` : ''}
      </span>
    </nav>
  );
}
