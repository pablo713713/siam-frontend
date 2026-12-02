import { useEffect, useId, type ReactNode } from 'react';
import { S } from './tokens';
import css from './Modal.module.css';

interface Props {
  titulo: ReactNode;
  icono?: string;          // clase de icono Tabler, p. ej. "ti-edit"
  ancho?: number;
  onClose?: () => void;    // sin onClose no se muestra la X (operación en curso)
  children: ReactNode;
  etiqueta?: ReactNode;    // badge a la derecha del título
}

/** Panel flotante centrado, compartido por los formularios y confirmaciones. */
export function Modal({ titulo, icono, ancho = 480, onClose, children, etiqueta }: Props) {
  const idTitulo = useId();

  // Escape cierra la ventana (si se puede cerrar)
  useEffect(() => {
    if (!onClose) return;
    const alPresionar = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [onClose]);

  // Mientras el modal está abierto el contenido de fondo no rueda
  // (el propio overlay tiene su propio scroll interno)
  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = anterior; };
  }, []);

  return (
    <div
      className={css.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitulo}
    >
      <div
        className={css.panel}
        style={{ ...S.card, padding: 0, width: ancho, maxWidth: '100%', marginBottom: 0 }}
      >
        <div className={css.header}>
          <h2
            id={idTitulo}
            style={{ ...S.cardTitle, marginBottom: 0, flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}
          >
            {icono && <i className={`ti ${icono}`} aria-hidden="true" />}
            {titulo}
          </h2>
          {etiqueta}
          {onClose && (
            <button
              type="button"
              className={css.closeBtn}
              onClick={onClose}
              aria-label="Cerrar"
            >
              <i className="ti ti-x" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className={css.body}>{children}</div>
      </div>
    </div>
  );
}
