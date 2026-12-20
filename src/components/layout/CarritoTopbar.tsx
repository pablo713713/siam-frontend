import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BRAND, btnStyle } from '../ui/tokens';
import { precioBaseBs, useDolarParalelo } from '../../utils/precios';
import {
  enviarANuevaVenta, quitarDelCarrito, useCarritoBusqueda, vaciarCarrito, ventaEnRevision,
} from '../../utils/carritoBusqueda';
import css from './Topbar.module.css';
import { IconoCarrito, IconoCarritoMas, IconoX } from '../ui/Iconos';

/** Ícono de carrito con contador y lista flotante (solo Vendedor y Administrador). */
export function CarritoTopbar() {
  const items = useCarritoBusqueda();
  const { tipoCambio } = useDolarParalelo();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState('');
  const caja = useRef<HTMLDivElement>(null);

  // Se cierra al hacer clic fuera o con Escape
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierto]);

  const realizarVenta = () => {
    if (ventaEnRevision()) {
      setAviso('Hay una venta en Nueva venta esperando la revisión. Termina esa venta antes de empezar otra.');
      return;
    }
    if (enviarANuevaVenta()) {
      setAbierto(false);
      navigate('/ventas/nueva');
    }
  };

  const total = items.reduce((s, p) => s + precioBaseBs(p, tipoCambio), 0);

  return (
    <div ref={caja} style={{ position: 'relative' }}>
      <button
        className={css.cartBtn}
        onClick={() => { setAviso(''); setAbierto((v) => !v); }}
        title="Carrito"
        aria-label={`Carrito: ${items.length} producto${items.length === 1 ? '' : 's'}`}
        aria-expanded={abierto}
      >
        <IconoCarrito size={20} />
        {items.length > 0 && <span className={css.cartBadge}>{items.length > 99 ? '99+' : items.length}</span>}
      </button>

      {abierto && (
        <div className={css.cartPanel} role="dialog" aria-label="Carrito">
          <div className={css.cartHead}>
            <span>Carrito</span>
            {items.length > 0 && (
              <button className={css.cartLink} onClick={vaciarCarrito}>Vaciar</button>
            )}
          </div>

          {items.length === 0 ? (
            <div className={css.cartEmpty}>
              No hay productos. Agrégalos desde <strong>Búsqueda avanzada</strong> (Ctrl+B) con el ícono
              {' '}<span style={{ display: 'inline-block', verticalAlign: 'middle' }}><IconoCarritoMas size={16} /></span>.
            </div>
          ) : (
            <ul className={css.cartList}>
              {items.map((p) => {
                const base = precioBaseBs(p, tipoCambio);
                return (
                  <li key={p.idFab} className={css.cartItem}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className={css.cartName}>{p.descPro}</div>
                      <div className={css.cartMeta}>{p.codFab ?? '—'} · {p.marca ?? '—'}</div>
                    </div>
                    <span className={css.cartPrice}>{base ? `Bs ${base}` : '—'}</span>
                    <button
                      className={css.cartRemove}
                      onClick={() => quitarDelCarrito(p.idFab!)}
                      title="Quitar solo este producto del carrito" aria-label={`Quitar ${p.descPro}`}
                    >
                      <IconoX size={14} /> Quitar
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {aviso && <div className={css.cartWarn} role="alert">{aviso}</div>}

          {items.length > 0 && (
            <div className={css.cartFoot}>
              <div style={{ fontSize: 12, color: BRAND.gray600 }}>
                {items.length} producto{items.length === 1 ? '' : 's'} · desde <strong style={{ color: BRAND.black }}>Bs {total}</strong>
                <div style={{ fontSize: 10 }}>Precio Mayor, 1 unidad. Cantidad y precio se ajustan en Nueva venta.</div>
              </div>
              <button style={btnStyle('primary')} onClick={realizarVenta}>
                <i className="ti ti-receipt" aria-hidden="true" /> Realizar venta
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
