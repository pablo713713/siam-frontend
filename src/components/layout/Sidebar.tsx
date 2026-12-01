import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import css from './Sidebar.module.css';

/** id compartido con el botón del menú del Topbar (aria-controls) */
export const ID_SIDEBAR = 'siam-sidebar-nav';

/** Elementos enfocables dentro del drawer (para mover y atrapar el foco) */
const SELECTOR_FOCO =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface NavItem {
  icon?: string;
  label?: string;
  to?: string;
  section?: string;
  requiredRole?: string;
  anyRole?: string[]; // visible si el usuario tiene al menos uno de estos roles
  labelSinAdmin?: string; // texto para quien no es Administrador
}

const NAV: NavItem[] = [
  { section: 'Administracion',                                                     requiredRole: 'Administrador' },
  { icon: 'ti-layout-dashboard', label: 'Dashboard',         to: '/dashboard',    requiredRole: 'Administrador' },
  { icon: 'ti-shield-lock',      label: 'Roles',             to: '/roles',        requiredRole: 'Administrador' },
  { icon: 'ti-user-check',       label: 'Asignar Rol',       to: '/asignar-rol',  requiredRole: 'Administrador' },
  { icon: 'ti-currency-dollar',  label: 'Tipo de Cambio',    to: '/tipo-cambio',  requiredRole: 'Administrador' },
  { icon: 'ti-shield-search',    label: 'Auditoría',         to: '/auditoria',    requiredRole: 'Administrador' },
  { section: 'Inventario' },
  { icon: 'ti-search',           label: 'Busqueda Avanzada', to: '/busqueda'      },
  { icon: 'ti-list',             label: 'Kardex',            to: '/kardex'        },
  { icon: 'ti-transfer',         label: 'Movimientos de almacén', to: '/productos/movimientos' },
  { icon: 'ti-history',          label: 'Historial de traspasos', labelSinAdmin: 'Historial de salidas', to: '/productos/traspasos', anyRole: ['Administrador', 'Encargado de Almacen'] },
  { icon: 'ti-file-pencil',      label: 'Historial de productos', to: '/productos/historial', requiredRole: 'Administrador' },
  { section: 'Clientes' },
  { icon: 'ti-users',            label: 'Gestion de Clientes', to: '/clientes'    },
  { section: 'Ventas' },
  { icon: 'ti-shopping-cart',    label: 'Nueva Venta',       to: '/ventas/nueva', requiredRole: 'Vendedor'      },
  { icon: 'ti-shopping-cart',    label: 'Confirmar Venta',       to: '/ventas/confirmar', requiredRole: 'Vendedor'      }, 
  { icon: 'ti-receipt',          label: 'Ventas realizadas',        to: '/ventas',       requiredRole: 'Administrador' },
  { icon: 'ti-wallet',           label: 'Clientes con Créditos',                  to: '/creditos', requiredRole: 'Vendedor' },
  { icon: 'ti-wallet',           label: 'Créditos Abiertos',                  to: '/creditos/abiertos', requiredRole: 'Vendedor' },
  { icon: 'ti-arrow-back-up',    label: 'Devoluciones',      to: '/devoluciones', requiredRole: 'Administrador' },
];

interface SidebarProps {
  /** true mientras el drawer está desplegado (solo ≤1199px) */
  abierto?: boolean;
  /** Cierre solicitado por el propio panel (selección de ruta / Escape) */
  onCerrar?: () => void;
}

export function Sidebar({ abierto = false, onCerrar }: SidebarProps) {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const asideRef = useRef<HTMLElement | null>(null);

  // Al abrir: el foco entra al panel para no quedar en un botón que se oculta
  useEffect(() => {
    if (!abierto) return;
    const temporizador = window.setTimeout(() => {
      const primero = asideRef.current?.querySelector<HTMLElement>(SELECTOR_FOCO) ?? null;
      primero?.focus();
    }, 60);
    return () => window.clearTimeout(temporizador);
  }, [abierto]);

  const initials = usuario
    ? `${usuario.nombre?.[0] ?? ''}${usuario.apellido?.[0] ?? ''}`.toUpperCase()
    : '?';

  const esAdmin = usuario?.roles?.includes('Administrador') ?? false;

  const navFiltrado = NAV.filter((item) => {
    if (item.anyRole) return usuario?.roles?.some((r) => item.anyRole!.includes(r)) ?? false;
    if (!item.requiredRole) return true;
    return usuario?.roles?.includes(item.requiredRole) ?? false;
  });

  // Mientras el drawer está abierto el Tab queda dentro del panel (es modal);
  // si no está abierto no se intercepta nada (el rail de tablet es de tabulación normal).
  const controlarTab = (evento: KeyboardEvent<HTMLElement>) => {
    if (!abierto || evento.key !== 'Tab') return;
    const foco = asideRef.current?.querySelectorAll<HTMLElement>(SELECTOR_FOCO);
    if (!foco || foco.length === 0) return;
    const primero = foco[0];
    const ultimo = foco[foco.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  };

  return (
    <aside
      id={ID_SIDEBAR}
      ref={asideRef}
      className={css.sidebar}
      data-abierto={abierto ? 'true' : 'false'}
      onKeyDown={controlarTab}
    >
      <div className={css.logoArea}>
        <div className={css.logoInner}>
          <div className={css.logoBars}>
            {[28, 22, 16].map((h, i) => (
              <div key={i} className={css.logoBar} style={{ height: h }} />
            ))}
          </div>
          <div className={css.logoTextWrap}>
            <div className={css.logoText}>SIAM</div>
            <div className={css.logoSub}>Maximport</div>
          </div>
        </div>
      </div>

      <nav className={css.nav} aria-label="Navegación principal">
        {navFiltrado.map((item, i) => {
          if (item.section) {
            return (
              <div key={i} className={css.navSection}>
                {item.section}
              </div>
            );
          }
          const activo = pathname === item.to;
          const etiqueta =
            item.labelSinAdmin && !esAdmin ? item.labelSinAdmin : item.label!;
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                navigate(item.to!);
                // Solo cierra (y devuelve el foco) si el drawer estaba desplegado
                if (abierto) onCerrar?.();
              }}
              className={`${css.navItem} ${activo ? css.navItemActive : ''}`}
              aria-current={activo ? 'page' : undefined}
              title={etiqueta}
            >
              <i className={`ti ${item.icon} ${css.navIcon}`} aria-hidden="true" />
              <span className={css.navLabel}>{etiqueta}</span>
            </button>
          );
        })}
      </nav>

      <div className={css.userArea}>
        <div className={css.userInner}>
          <div className={css.avatar}>{initials}</div>
          <div className={css.userInfo}>
            <div className={css.userName}>
              {usuario?.nombre} {usuario?.apellido}
            </div>
            <div className={css.userRole}>
              {usuario?.roles?.join(', ') ?? 'Sin rol'}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
