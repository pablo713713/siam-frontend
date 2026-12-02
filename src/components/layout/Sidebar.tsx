import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import css from './Sidebar.module.css';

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
  { icon: 'ti-qrcode',           label: 'Pagos QR',          to: '/pagos-qr',     requiredRole: 'Administrador' },
  { icon: 'ti-building-warehouse', label: 'Almacenes',       to: '/admin/almacenes', requiredRole: 'Administrador' },
  { section: 'Inventario' },
  { icon: 'ti-search',           label: 'Busqueda Avanzada', to: '/busqueda'      },
  { icon: 'ti-list',             label: 'Kardex',            to: '/kardex',       anyRole: ['Administrador', 'Acceso al Kardex'] },
  { icon: 'ti-transfer',         label: 'Movimientos de almacén', to: '/productos/movimientos' },
  { icon: 'ti-package-import',   label: 'Importaciones',     to: '/importaciones', anyRole: ['Administrador', 'Encargado de Almacen'] },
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

export function Sidebar() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const initials = usuario
    ? `${usuario.nombre?.[0] ?? ''}${usuario.apellido?.[0] ?? ''}`.toUpperCase()
    : '?';

  const navFiltrado = NAV.filter((item) => {
    if (item.anyRole) return usuario?.roles?.some((r) => item.anyRole!.includes(r)) ?? false;
    if (!item.requiredRole) return true;
    return usuario?.roles?.includes(item.requiredRole) ?? false;
  });

  return (
    <aside className={css.sidebar}>
      {}
      <div className={css.logoArea}>
        <div className={css.logoInner}>
          <div className={css.logoBars}>
            {[28, 22, 16].map((h, i) => (
              <div key={i} className={css.logoBar} style={{ height: h }} />
            ))}
          </div>
          <div>
            <div className={css.logoText}>SIAM</div>
            <div className={css.logoSub}>Maximport</div>
          </div>
        </div>
      </div>

      {}
      <nav className={css.nav}>
        {navFiltrado.map((item, i) => {
          if (item.section) {
            return (
              <div key={i} className={css.navSection}>
                {item.section}
              </div>
            );
          }
          const active = pathname === item.to;
          return (
            <div
              key={i}
              onClick={() => navigate(item.to!)}
              className={`${css.navItem} ${active ? css.navItemActive : ''}`}
            >
              <i className={`ti ${item.icon} ${css.navIcon}`} aria-hidden="true" />
              {item.labelSinAdmin && !usuario?.roles?.includes('Administrador') ? item.labelSinAdmin : item.label}
            </div>
          );
        })}
      </nav>

      {}
      <div className={css.userArea}>
        <div className={css.userInner}>
          <div className={css.avatar}>{initials}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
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
