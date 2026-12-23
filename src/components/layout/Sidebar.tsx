import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LogoCarro } from './LogoCarro';
import css from './Sidebar.module.css';

/** id compartido con el botón del menú del Topbar (aria-controls) */
export const ID_SIDEBAR = 'siam-sidebar-nav';

/** Rail compacto de tablet: en ese rango el ícono de la empresa es el
 *  disparador del drawer (el botón del Topbar se oculta para no duplicarlo). */
const MQ_RAIL = '(min-width: 1024px) and (max-width: 1199px)';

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

const ROLES_CREDITOS = ['Administrador', 'Créditos'];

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
  { icon: 'ti-package',          label: 'Registro de productos', to: '/productos/registro', anyRole: ['Administrador', 'Registro de Productos'] },
  { icon: 'ti-file-pencil',      label: 'Historial de productos', to: '/productos/historial', requiredRole: 'Administrador' },
  { section: 'Clientes' },
  { icon: 'ti-users',            label: 'Gestion de Clientes', to: '/clientes'    },
  { section: 'Ventas' },
  { icon: 'ti-shopping-cart',    label: 'Nueva Venta',       to: '/ventas/nueva', requiredRole: 'Vendedor'      },
  { icon: 'ti-shopping-cart',    label: 'Confirmar Venta',   to: '/ventas/confirmar', requiredRole: 'Vendedor'  },
  { icon: 'ti-checklist',        label: 'Revisiones pendientes', to: '/ventas/revisiones', anyRole: ['Revisor', 'Administrador'] },
  { icon: 'ti-receipt',          label: 'Ventas realizadas', to: '/ventas',       requiredRole: 'Administrador' },
  // Área de créditos: rol Créditos (separado de Vendedor) y Administrador
  { section: 'Créditos' },
  { icon: 'ti-wallet',           label: 'Clientes con Créditos', to: '/creditos',            anyRole: ROLES_CREDITOS },
  { icon: 'ti-wallet',           label: 'Créditos Abiertos',     to: '/creditos/abiertos',   anyRole: ROLES_CREDITOS },
  { icon: 'ti-receipt-2',        label: 'Créditos realizados',   to: '/creditos/realizados', anyRole: ROLES_CREDITOS },
  { section: 'Reportes' },
  { icon: 'ti-report-analytics', label: 'Reporte de existencias', to: '/reportes/existencias', anyRole: ['Administrador', 'Reportes'] },
  { section: 'Devoluciones' },
  { icon: 'ti-arrow-back-up',    label: 'Devoluciones',      to: '/devoluciones', anyRole: ROLES_CREDITOS },
];

interface SidebarProps {
  /** true mientras el drawer está desplegado (solo ≤1199px) */
  abierto?: boolean;
  /** Cierre solicitado por el propio panel (selección de ruta / Escape) */
  onCerrar?: () => void;
  /** Apertura/cierre solicitado por el ícono de la empresa (solo rail de tablet) */
  onAlternar?: () => void;
  /** Botón del ícono de la empresa: por aquí devuelve el foco al cerrar */
  logoRef?: Ref<HTMLButtonElement>;
}

export function Sidebar({ abierto = false, onCerrar, onAlternar, logoRef }: SidebarProps) {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const asideRef = useRef<HTMLElement | null>(null);
  // Se evalúa ya en el primer render para no pintar un frame con la marca
  // "equivocada" antes de que corra el efecto.
  const [enRail, setEnRail] = useState(() => window.matchMedia(MQ_RAIL).matches);

  // El ícono de la empresa solo actúa como disparador en el rail de tablet;
  // fuera de ese rango se queda como marca (no debe alternar nada).
  useEffect(() => {
    const mq = window.matchMedia(MQ_RAIL);
    const alCambiar = () => setEnRail(mq.matches);
    alCambiar();
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, []);

  // Al abrir: el foco entra al primer enlace del panel (no al disparador,
  // que es el propio ícono de la empresa dentro del aside)
  useEffect(() => {
    if (!abierto) return;
    const temporizador = window.setTimeout(() => {
      const nav = asideRef.current?.querySelector<HTMLElement>('nav');
      const primero = nav?.querySelector<HTMLElement>(SELECTOR_FOCO) ?? null;
      primero?.focus();
    }, 60);
    return () => window.clearTimeout(temporizador);
  }, [abierto]);

  const initials = usuario
    ? `${usuario.nombre?.[0] ?? ''}${usuario.apellido?.[0] ?? ''}`.toUpperCase()
    : '?';

  const esAdmin = usuario?.roles?.includes('Administrador') ?? false;

  const visible = (item: NavItem) => {
    if (item.anyRole) return usuario?.roles?.some((r) => item.anyRole!.includes(r)) ?? false;
    if (!item.requiredRole) return true;
    return usuario?.roles?.includes(item.requiredRole) ?? false;
  };
  // Un título de sección solo se muestra si queda al menos una opción debajo
  const navFiltrado = NAV.filter(visible).filter((item, i, lista) =>
    !item.section || (i + 1 < lista.length && !lista[i + 1].section));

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

  // Ícono de la empresa: carro en movimiento (presente en todos los rangos)
  const marca = (
    <div className={css.logoInner}>
      <LogoCarro size="sm" />
      <div className={css.logoTextWrap}>
        <div className={css.logoText}>SIAM</div>
        <div className={css.logoSub}>Maximport</div>
      </div>
    </div>
  );

  // Rail de tablet: el ícono es el único disparador del drawer
  // (el botón del Topbar se oculta en ese rango para no confundirlos).
  const logo = enRail ? (
    <button
      type="button"
      ref={logoRef}
      className={`${css.logoArea} ${css.logoBtn}`}
      onClick={onAlternar}
      aria-expanded={abierto}
      aria-controls={ID_SIDEBAR}
      aria-label={abierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
      title={abierto ? 'Cerrar menú' : 'Menú'}
    >
      {marca}
    </button>
  ) : (
    <div className={css.logoArea}>{marca}</div>
  );

  return (
    <aside
      id={ID_SIDEBAR}
      ref={asideRef}
      className={css.sidebar}
      data-abierto={abierto ? 'true' : 'false'}
      onKeyDown={controlarTab}
    >
      {logo}

      {/* En el rail de tablet, con el drawer cerrado, la navegación es solo
          decorativa (un lado negro): `inert` la saca del orden de Tab, anula
          los clics y la saca del árbol de accesibilidad. Se reactiva al
          desplegar el panel con el ícono de la empresa. */}
      <nav
        className={css.nav}
        aria-label="Navegación principal"
        inert={enRail && !abierto}
      >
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
        <div
          className={css.userInner} role="link" tabIndex={0} title="Mi perfil"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('/perfil')}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate('/perfil'); } }}
        >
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
