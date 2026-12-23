import type { Ref } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ID_SIDEBAR } from './Sidebar';
import css from './Topbar.module.css';
import { CarritoTopbar } from './CarritoTopbar';

const ROUTE_LABELS: Record<string, string> = {
  '/dashboard':   'Dashboard',
  '/roles':       'Gestion de Roles',
  '/asignar-rol': 'Asignacion de Roles',
  '/tipo-cambio': 'Tipo de Cambio',
  '/auditoria':   'Auditoría',
  '/busqueda':    'Busqueda de Productos',
  '/kardex':      'Kardex',
  '/productos/movimientos': 'Movimientos de Almacén',
  '/productos/historial':   'Historial de Productos',
  '/productos/registro':    'Registro de productos',
  '/productos/traspasos':   'Historial de Traspasos',
  '/clientes':    'Gestion de Clientes',
  '/ventas/nueva':'Nueva Venta',
  '/ventas/confirmar':'Confirmar Venta',
  '/ventas':'Ventas Realizadas',
  '/creditos':'Creditos de Clientes',
  '/creditos/abiertos':'Creditos Abiertos',
  '/creditos/realizados':'Créditos realizados',
  '/reportes/existencias':'Reporte de existencias',
  '/ventas/revisiones':'Revisiones pendientes',
  '/perfil':'Mi perfil',
  '/devoluciones':'Devoluciones',
  '/pagos-qr':    'Pagos por QR',
  '/importaciones': 'Importaciones',
  '/admin/almacenes': 'Almacenes',
};

/** Título de la barra superior. Solo lectura: no interviene en la navegación. */
function tituloDeRuta(pathname: string): string {
  const etiqueta = ROUTE_LABELS[pathname];
  if (etiqueta) return etiqueta;
  const segmento = pathname.split('/').filter(Boolean).pop() ?? '';
  if (!segmento) return 'SIAM';
  // /productos/:id → el segmento es numérico, no un nombre legible
  if (/^\d+$/.test(segmento)) return 'Detalle de Producto';
  return segmento.charAt(0).toUpperCase() + segmento.slice(1);
}

interface TopbarProps {
  /** Estado compartido con el drawer de navegación (aria-expanded) */
  menuAbierto?: boolean;
  onAlternarMenu?: () => void;
  /** Referencia al botón del menú: por aquí devuelve el foco al cerrar */
  hamburguesaRef?: Ref<HTMLButtonElement>;
}

export function Topbar({ menuAbierto = false, onAlternarMenu, hamburguesaRef }: TopbarProps) {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const initials = usuario
    ? `${usuario.nombre?.[0] ?? ''}${usuario.apellido?.[0] ?? ''}`.toUpperCase()
    : '?';

  const puedeVender = usuario?.roles?.some((r) => r === 'Vendedor' || r === 'Administrador') ?? false;

  const pageLabel = tituloDeRuta(pathname);

  return (
    <header className={css.topbar}>
      <button
        type="button"
        ref={hamburguesaRef}
        className={css.menuBtn}
        onClick={onAlternarMenu}
        aria-expanded={menuAbierto}
        aria-controls={ID_SIDEBAR}
        aria-label={menuAbierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
        title={menuAbierto ? 'Cerrar menú' : 'Menú'}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {menuAbierto ? (
            <>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </>
          ) : (
            <>
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </>
          )}
        </svg>
      </button>

      <span className={css.pageTitle}>{pageLabel}</span>

      <div className={css.userArea}>
        {puedeVender && <CarritoTopbar />}
        <button
          type="button" onClick={() => navigate('/perfil')} title="Mi perfil"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'inherit', font: 'inherit' }}
        >
          <div className={css.avatar}>{initials}</div>
          <span className={css.userName}>{usuario?.alias}</span>
        </button>
        <button
          onClick={() => { logout(); navigate('/login'); }}
          title="Cerrar sesion"
          aria-label="Cerrar sesion"
          className={css.logoutBtn}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      </div>
    </header>
  );
}
