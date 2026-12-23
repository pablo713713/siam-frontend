import { avisarPantallaActiva } from './utils/eventosStock';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  BrowserRouter, Routes, Route, Navigate, matchPath, useLocation, useNavigate, type Location,
} from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PrivateRoute } from './routes/PrivateRoute';
import { MainLayout }      from './components/layout/MainLayout';
import { Login }           from './pages/Login';
import { Dashboard }       from './pages/Dashboard';
import { Roles }           from './pages/Roles';
import { AsignarRol }      from './pages/AsignarRol';
import { Busqueda }        from './pages/Busqueda';
import { DetalleProducto } from './pages/DetalleProducto';
import { PerfilCliente }   from './pages/PerfilCliente';
import { useAuth } from './context/AuthContext';
import { NuevaVenta } from './pages/NuevaVenta';
import { KardexProducto } from './pages/KardexProducto';
import { Kardex } from './pages/Kardex';
import { TipoCambio } from './pages/TipoCambio';
import { VentasRealizadas } from './pages/VentasRealizadas';
import { ConfirmarVenta } from './pages/ConfirmarVentas';
import { Devoluciones } from './pages/Devoluciones';
import { Creditos } from './pages/Creditos';
import { MovimientosAlmacen, Importaciones } from './pages/MovimientosAlmacen';
import { ConfigAlmacenes } from './pages/ConfigAlmacenes';
import { HistorialTraspasos } from './pages/HistorialTraspasos';
import { HistorialProductos } from './pages/HistorialProductos';
import { CreditosAbiertos } from './pages/CreditosAbiertos';
import { CreditosRealizados } from './pages/CreditosRealizados';
import { ReporteExistencias } from './pages/ReporteExistencias';
import { RevisionesPendientes } from './pages/RevisionesPendientes';
import { MiPerfil } from './pages/MiPerfil';
import { esAltLetra, HistorialPantallas } from './utils/atajos';
import { Auditoria } from './pages/Auditoria';
import { PagosQr } from './pages/PagosQr';
import { RegistroProductos } from './pages/RegistroProductos';


function RoleRoute({ role, children }: { role: string | string[]; children: React.ReactNode }) {
  const { usuario, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Con una lista, basta con tener uno de los roles
  const permitidos = Array.isArray(role) ? role : [role];
  if (!usuario?.roles?.some((r) => permitidos.includes(r))) return <Navigate to="/busqueda" replace />;
  return <>{children}</>;
}

// Pantallas del sistema. roles: si se indica, solo esos roles pueden entrar.
interface RutaApp { path: string; element: ReactNode; roles?: string[] }
const ADMIN = ['Administrador'];
const VENTAS = ['Vendedor', 'Administrador'];
// Área de créditos y Devoluciones: rol Créditos (separado de Vendedor) y Administrador
const CREDITOS = ['Créditos', 'Administrador'];
// Kardex: Administrador (todos los almacenes) o rol Acceso al Kardex (sus almacenes)
const KARDEX = ['Administrador', 'Acceso al Kardex'];
const RUTAS: RutaApp[] = [
  // Administrador
  { path: '/dashboard', element: <Dashboard />, roles: ADMIN },
  { path: '/roles', element: <Roles />, roles: ADMIN },
  { path: '/asignar-rol', element: <AsignarRol />, roles: ADMIN },
  { path: '/tipo-cambio', element: <TipoCambio />, roles: ADMIN },
  { path: '/auditoria', element: <Auditoria />, roles: ADMIN },
  { path: '/pagos-qr', element: <PagosQr />, roles: ADMIN },
  // Inventario
  { path: '/busqueda', element: <Busqueda /> },
  { path: '/kardex', element: <Kardex />, roles: KARDEX },
  { path: '/productos/movimientos', element: <MovimientosAlmacen /> },
  // Antes "Actualizar mercadería" dentro de Movimientos
  { path: '/importaciones', element: <Importaciones />, roles: ['Administrador', 'Encargado de Almacen'] },
  { path: '/admin/almacenes', element: <ConfigAlmacenes />, roles: ADMIN },
  { path: '/productos/historial', element: <HistorialProductos />, roles: ADMIN },
  { path: '/productos/registro', element: <RegistroProductos />, roles: ['Administrador', 'Registro de Productos'] },
  { path: '/productos/traspasos', element: <HistorialTraspasos />, roles: ['Administrador', 'Encargado de Almacen'] },
  // Movimientos de todos los almacenes juntos: solo Administrador
  { path: '/productos/:id', element: <DetalleProducto />, roles: ADMIN },
  { path: '/productos/:id/kardex', element: <KardexProducto />, roles: KARDEX },
  // Clientes
  { path: '/clientes', element: <PerfilCliente /> },
  // Ventas
  { path: '/ventas/nueva', element: <NuevaVenta />, roles: VENTAS },
  { path: '/ventas/confirmar', element: <ConfirmarVenta />, roles: VENTAS },
  { path: '/ventas', element: <VentasRealizadas />, roles: ADMIN },
  { path: '/creditos', element: <Creditos />, roles: CREDITOS },
  { path: '/creditos/abiertos', element: <CreditosAbiertos />, roles: CREDITOS },
  { path: '/creditos/realizados', element: <CreditosRealizados />, roles: CREDITOS },
  // Devoluciones
  { path: '/devoluciones', element: <Devoluciones />, roles: CREDITOS },
  { path: '/reportes/existencias', element: <ReporteExistencias />, roles: ['Reportes', 'Administrador'] },
  { path: '/ventas/revisiones', element: <RevisionesPendientes />, roles: ['Revisor', 'Administrador'] },
  // Cualquier usuario con sesión
  { path: '/perfil', element: <MiPerfil /> },
];

const rutasRouter = RUTAS.map((r) => (
  <Route
    key={r.path}
    path={r.path}
    element={r.roles ? <RoleRoute role={r.roles}>{r.element}</RoleRoute> : <PrivateRoute>{r.element}</PrivateRoute>}
  />
));

// Pantallas que se mantienen abiertas en segundo plano (la actual nunca se descarta)
const MAX_PANTALLAS_ABIERTAS = 10;

/**
 * Las pantallas visitadas se mantienen montadas (ocultas) en vez de
 * desmontarse: al volver a una, sigue exactamente como se dejó (formularios,
 * filtros, resultados, scroll). Cada pantalla oculta tiene su propio
 * <Routes location> para conservar sus parámetros de URL.
 */
function PantallasVivas() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, usuario } = useAuth();
  const abiertas = useRef(new Map<string, Location>());
  const scrolls = useRef(new Map<string, number>());
  const anterior = useRef<string | null>(null);
  // Alt + Z: pantallas visitadas, para volver a la anterior
  const historial = useRef(new HistorialPantallas());

  const coincidencias = RUTAS.filter((r) => matchPath(r.path, location.pathname));
  const esRuta = coincidencias.length > 0;
  // Sin el rol requerido no se abre (ni se guarda) la pantalla
  const sinPermiso = esRuta && coincidencias.every(
    (r) => r.roles && !usuario?.roles?.some((rol) => r.roles!.includes(rol)),
  );
  const clave = location.pathname;

  if (!isAuthenticated) {
    abiertas.current.clear();
    scrolls.current.clear();
  } else if (esRuta && !sinPermiso) {
    // Orden de uso: la actual pasa al final; se descarta la que lleva más tiempo sin usarse
    abiertas.current.delete(clave);
    abiertas.current.set(clave, location);
    while (abiertas.current.size > MAX_PANTALLAS_ABIERTAS) {
      const masVieja = abiertas.current.keys().next().value as string;
      abiertas.current.delete(masVieja);
      scrolls.current.delete(masVieja);
    }
  }

  // Cada pantalla recuerda su posición de scroll
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    if (anterior.current && anterior.current !== clave) {
      main.scrollTop = scrolls.current.get(clave) ?? 0;
    }
    anterior.current = clave;
    // Las pantallas que muestran datos vivos (p. ej. stock en Nueva venta) se refrescan al volver
    avisarPantallaActiva(clave);
    const guardar = () => scrolls.current.set(clave, main.scrollTop);
    main.addEventListener('scroll', guardar, { passive: true });
    return () => main.removeEventListener('scroll', guardar);
  }, [clave]);

  const rutaActual = location.pathname + location.search;
  const registrable = isAuthenticated && esRuta && !sinPermiso;
  useEffect(() => {
    if (!isAuthenticated) historial.current.limpiar();
    else if (registrable) historial.current.visitar(rutaActual);
  }, [rutaActual, registrable, isAuthenticated]);

  const esAdmin = usuario?.roles?.includes('Administrador') ?? false;

  // Atajos (ver utils/atajos.ts):
  //  Ctrl + B: Búsqueda avanzada con el cursor en el campo de búsqueda
  //  Alt + C:  Confirmar venta (solo Administrador; a los demás no les hace nada)
  //  Alt + Z:  volver a la pantalla anterior
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (!isAuthenticated) return;
      if (esAltLetra(e, 'c')) {
        e.preventDefault();
        if (esAdmin) navigate('/ventas/confirmar');
        return;
      }
      if (esAltLetra(e, 'z')) {
        e.preventDefault();
        const ruta = historial.current.anterior();
        if (ruta) navigate(ruta);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        navigate('/busqueda');
        const enfocar = (intentos: number) => {
          const campo = document.getElementById('search-q') as HTMLInputElement | null;
          if (campo && campo.offsetParent !== null) { campo.focus(); campo.select(); return; }
          if (intentos > 0) setTimeout(() => enfocar(intentos - 1), 40);
        };
        setTimeout(() => enfocar(10), 0);
      }
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [navigate, esAdmin, isAuthenticated]);

  if (location.pathname === '/login') return <Login />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!esRuta) return <DefaultRedirect />;
  if (sinPermiso) return <Navigate to="/busqueda" replace />;

  return (
    <MainLayout>
      {[...abiertas.current.entries()].map(([k, loc]) => (
        <div key={k} style={{ display: k === clave ? 'contents' : 'none' }} aria-hidden={k !== clave}>
          <Routes location={loc}>{rutasRouter}</Routes>
        </div>
      ))}
    </MainLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <PantallasVivas />
      </BrowserRouter>
    </AuthProvider>
  );
}

function DefaultRedirect() {
  const { usuario, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (usuario?.roles?.includes('Administrador')) return <Navigate to="/dashboard" replace />;
  return <Navigate to="/busqueda" replace />;
}
