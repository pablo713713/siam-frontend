# CONTEXT-FRONTEND.md — Guía de colaboración SIAM Frontend

Este documento es la fuente de verdad para el desarrollo colaborativo del frontend de SIAM.
Pasalo completo a la IA al inicio de cada sesión de trabajo de frontend.
Actualizalo cada vez que se implementen nuevas funcionalidades.

> Para contexto del backend ver el `CONTEXT.md` del repositorio `siam-api`

---

## ¿Qué es SIAM Frontend?

Interfaz web del Sistema Integral de Administración y Mercadería. Consume la API REST del backend SIAM corriendo en `localhost:3000`. Se puede instalar como PWA.

---

## Stack tecnológico

| Tecnología | Versión | Uso |
|---|---|---|
| React | 19.x | Framework UI |
| TypeScript | 6.x | Lenguaje |
| Vite | 8.x | Bundler y dev server |
| vite-plugin-pwa | 1.x | Manifest y service worker (PWA) |
| React Router | 7.x | Navegación |
| Axios | 1.x | Cliente HTTP |
| Recharts | 3.x | Gráficas (Dashboard, consumo de cliente) |
| jsPDF + jspdf-autotable | 4.x / 5.x | Boletas y reportes en PDF |
| CSS Modules | - | Estilos (`*.module.css`) |
| pnpm | 11.x | Package manager |

Node.js requerido: v20.19+ o v22.12+ (por Vite 8).

---

## Estructura de carpetas

```
src/
├── api/
│   └── axios.ts          # Cliente HTTP con interceptores
├── components/
│   ├── admin/            # NuevoUsuarioModal, NuevoClienteModal, AlmacenesKardexUsuario
│   ├── clientes/         # ConsumoCliente
│   ├── devoluciones/     # CambioProducto
│   ├── firma/            # FirmaConRol
│   ├── kardex/           # DocumentoKardexModal
│   ├── layout/           # MainLayout, Sidebar, Topbar, CarritoTopbar
│   ├── productos/        # NuevoProductoModal, EditarProductoModal, ProductoForm
│   ├── traspasos/        # FirmaTraspasoModal, EncargadosModal, DevolucionTraspasoModal
│   ├── ui/               # Modal, Pagination, TableWrap, PrecioEnteroInput, Iconos, tokens
│   └── ventas/           # FormaPagoModal, DescuentoPago, RevisionModal
├── context/
│   └── AuthContext.tsx   # Estado global de autenticación
├── pages/                # Una página por pantalla (ver "Rutas configuradas")
├── routes/
│   └── PrivateRoute.tsx  # Guard de rutas protegidas
├── types/
│   └── index.ts          # Tipos TypeScript alineados con el backend
├── utils/
│   ├── boletaVenta.ts, boletaCredito.ts, traspasoPdf.ts,
│   │   auditoriaPdf.ts, pagosQrPdf.ts     # Generación de PDFs
│   ├── precios.ts        # Cálculo y formato de precios
│   ├── errores.ts        # Mensajes de error de la API
│   ├── carritoBusqueda.ts # Carrito armado desde Búsqueda
│   └── eventosStock.ts   # Aviso de cambios de stock entre pantallas
├── App.tsx               # Router, permisos por rol y pantallas persistentes
└── main.tsx
```

---

## Configuración del cliente HTTP

```typescript
// src/api/axios.ts
// URL base: /api (proxy hacia localhost:3000 via vite.config.ts)
// Interceptor request: inyecta el JWT guardado en localStorage ('siam_token')
// Interceptor response: en 401 borra 'siam_token' y 'siam_usuario' y redirige a /login
```

El proxy en `vite.config.ts` redirige `/api/*` a `http://localhost:3000` — nunca hardcodear la URL del backend en los componentes.

---

## Autenticación

- Token JWT guardado en `localStorage` con key `siam_token`
- Usuario guardado en `localStorage` con key `siam_usuario` (JSON)
- `AuthContext` provee: `usuario`, `token`, `login(token, usuario)`, `logout()`, `isAuthenticated`
- `PrivateRoute` redirige a `/login` si no hay token
- Token expira en 8 horas (definido en el backend)

### Usuario (respuesta del login / payload del JWT)
```typescript
{
  cod_usu: string;       // '0000001'
  alias: string;         // 'bladyd'
  nombre: string;        // 'BLADIMIR'
  apellido: string;      // 'PAZ MAMANI'
  roles: string[];       // ['Administrador', ...]
  id_roles: number[];
  almacenes: Almacen[];  // almacenes asignados al usuario
  cod_emp?: string;      // empresa del usuario
}
```

### Permisos por rol

Definidos en `App.tsx` (lista `RUTAS`). Si una ruta tiene `roles`, basta con tener uno de ellos; si no, se redirige a `/busqueda`.

| Grupo | Roles |
|---|---|
| `ADMIN` | Administrador |
| `VENTAS` | Vendedor, Administrador |
| `KARDEX` | Administrador (todos los almacenes), Acceso al Kardex (solo sus almacenes) |
| Importaciones / Traspasos | Administrador, Encargado de Almacen |

---

## Tipos TypeScript — alineados con el backend

Todos en `src/types/index.ts`. Principales:

```typescript
// Auth y roles
Usuario, AuthResponse, Rol, UsuarioRolResponse, CreateRolDto, UpdateRolDto, AsignarRolDto
// Productos y búsqueda
Producto, ProductoDetalle, CatalogosProducto, CambioProducto, PaginatedResult<T>,
AdvancedSearchParams, StockSucursal
// Kardex
MovimientoKardex, KardexResponse, TipoOperacion, OrigenMovimiento
// Clientes
ClientePerfil, ClienteExtension, CompraHistorial, HistorialComprasResponse
// Reportes
IngresosResponse, GananciaResponse
// Ventas
ClienteVenta, ProductoVenta, ItemCarrito
// Almacenes, mercadería y traspasos
Almacen, IngresoMercaderiaRequest, MovimientoMercaderiaResponse, TraspasoAlmacenRequest,
ContextoTraspaso, FirmaTraspaso, TraspasoHistorial, HistorialTraspasosResponse, EncargadosAlmacen
// Auditoría
AuditoriaProducto, AuditoriaProductosResponse
// Créditos
CreditoActivo, ClienteCredito, CupoCreditoCliente, CreditoClienteResponse, PagoMultipleResponse
```

---

## Rutas configuradas

Todas (salvo `/login`) requieren sesión. Las pantallas visitadas se mantienen montadas en segundo plano (máx. 10) para conservar formularios, filtros y scroll al volver. Atajo `Ctrl + B` → Búsqueda.

| Ruta | Componente | Roles |
|---|---|---|
| `/login` | `Login` | Público |
| `/dashboard` | `Dashboard` | Administrador |
| `/roles` | `Roles` | Administrador |
| `/asignar-rol` | `AsignarRol` | Administrador |
| `/tipo-cambio` | `TipoCambio` | Administrador |
| `/auditoria` | `Auditoria` | Administrador |
| `/pagos-qr` | `PagosQr` | Administrador |
| `/busqueda` | `Busqueda` | Cualquiera |
| `/kardex` | `Kardex` | KARDEX |
| `/productos/movimientos` | `MovimientosAlmacen` | Cualquiera |
| `/importaciones` | `Importaciones` | Administrador, Encargado de Almacen |
| `/admin/almacenes` | `ConfigAlmacenes` | Administrador |
| `/productos/historial` | `HistorialProductos` | Administrador |
| `/productos/traspasos` | `HistorialTraspasos` | Administrador, Encargado de Almacen |
| `/productos/:id` | `DetalleProducto` | Administrador |
| `/productos/:id/kardex` | `KardexProducto` | KARDEX |
| `/clientes` | `PerfilCliente` | Cualquiera |
| `/ventas/nueva` | `NuevaVenta` | VENTAS |
| `/ventas/confirmar` | `ConfirmarVenta` | VENTAS |
| `/ventas` | `VentasRealizadas` | Administrador |
| `/creditos` | `Creditos` | VENTAS |
| `/creditos/abiertos` | `CreditosAbiertos` | VENTAS |
| `/devoluciones` | `Devoluciones` | Administrador |
| `*` | Redirect a `/dashboard` (Administrador) o `/busqueda` (resto) | — |

---

## Endpoints del backend usados

Todos con prefijo `/api`.

| Método | Ruta | Descripción |
|---|---|---|
| POST | /auth/login | Login → devuelve JWT |
| GET | /roles | Listar roles |
| POST | /roles | Crear rol |
| PUT | /roles/:id | Actualizar rol |
| DELETE | /roles/:id | Desactivar rol |
| POST | /roles/asignar | Asignar rol a usuario |
| GET | /roles/usuario/:cod_usu | Roles de un usuario |
| DELETE | /roles/usuario/:cod_usu/rol/:id | Quitar rol a usuario |
| GET | /usuarios/search | Buscar usuarios |
| POST | /usuarios | Crear usuario |
| GET | /usuarios/catalogos | Catálogos para alta de usuario |
| GET | /usuarios/vendedores | Listar vendedores |
| GET | /usuarios/con-rol/:rol | Usuarios con un rol |
| POST | /usuarios/verificar-password | Verificar contraseña (firmas) |
| GET | /productos/search | Búsqueda básica |
| GET | /productos/search/advanced | Búsqueda avanzada con paginación |
| GET | /productos/catalogos | Catálogos de producto |
| POST | /productos | Crear producto |
| GET / PUT | /productos/fab/:idFab | Ver / editar producto |
| GET | /productos/stock-fab/:idFab | Stock por almacén |
| GET | /productos/:id/kardex | Kardex unificado |
| GET | /productos/:id/kardex-almacen | Kardex por almacén |
| GET | /productos/kardex/almacenes | Almacenes con acceso al kardex |
| GET | /productos/kardex/documento | Documento de un movimiento de kardex |
| GET | /productos/almacenes-disponibles | Almacenes disponibles |
| POST | /productos/actualizar-mercaderia | Ingreso de mercadería (importaciones) |
| GET | /productos/traspaso/contexto | Datos para registrar un traspaso |
| POST | /productos/traspaso | Registrar traspaso |
| GET | /productos/traspasos | Historial de traspasos |
| GET | /productos/traspasos/filtros | Filtros del historial de traspasos |
| POST | /productos/traspasos/:id/devolucion | Devolución de traspaso |
| GET | /productos/auditoria | Historial de cambios de productos |
| GET | /almacenes/config | Configuración de almacenes |
| PUT | /almacenes/config/:id | Actualizar almacén |
| GET | /almacenes/config/kardex | Configuración de acceso al kardex |
| GET | /almacenes/encargados | Encargados de almacén |
| GET | /almacenes/usuario/:cod_usu | Almacenes de un usuario |
| POST | /almacenes/asignar | Asignar almacén a usuario |
| DELETE | /almacenes/usuario/:cod_usu/almacen/:id | Quitar almacén a usuario |
| GET | /almacenes/kardex/usuario/:cod_usu | Almacenes de kardex de un usuario |
| POST | /almacenes/kardex/asignar | Asignar almacén de kardex |
| DELETE | /almacenes/kardex/usuario/:cod_usu/almacen/:id | Quitar almacén de kardex |
| GET | /clientes/search | Buscar clientes |
| POST | /clientes | Crear cliente |
| GET | /clientes/ocasional | Cliente ocasional |
| GET | /clientes/calificaciones | Calificaciones de cliente |
| GET | /clientes/:cod_cli/perfil | Perfil combinado del cliente |
| PUT | /clientes/:cod_cli/extension | Actualizar extensión del cliente |
| GET | /clientes/:cod_cli/historial-compras | Historial de compras |
| GET | /clientes/:cod_cli/compras/:cod | Detalle de una compra |
| GET | /clientes/:cod_cli/consumo | Consumo del cliente (gráficas) |
| GET | /ventas | Ventas realizadas |
| POST | /ventas | Registrar venta |
| GET | /ventas/:cod | Detalle de venta |
| POST | /ventas/:cod/revision | Enviar venta a revisión |
| PUT | /ventas/:cod/confirmar | Confirmar venta |
| PUT | /ventas/:cod/anular | Anular venta |
| GET | /ventas/dolar-paralelo/vigente | Tipo de cambio vigente |
| POST | /ventas/dolar-paralelo | Registrar tipo de cambio |
| POST | /devoluciones | Registrar devolución |
| GET | /creditos/activos | Créditos activos |
| GET | /creditos/abiertos | Créditos abiertos |
| GET | /creditos/clientes-habilitados | Clientes habilitados para crédito |
| GET | /creditos/cliente/:cod_cli | Créditos y cupo de un cliente |
| POST | /creditos/cliente/:cod_cli/pago-multiple | Pago de varios créditos |
| POST | /creditos | Crear crédito |
| GET | /creditos/:cod | Detalle de crédito |
| POST | /creditos/:cod/devolucion | Devolución sobre crédito |
| GET | /auditoria | Auditoría |
| GET | /auditoria/filtros | Filtros de auditoría |
| GET | /pagos-qr | Pagos QR |
| GET | /pagos-qr/filtros | Filtros de pagos QR |
| GET | /reportes/ingresos | Ingresos totales por rango |
| GET | /reportes/ganancia | Ganancia neta por rango |

---

## PWA

- `vite-plugin-pwa` con `registerType: 'autoUpdate'`
- Se cachean los assets estáticos del build
- La API nunca se cachea (`NetworkOnly`, y `/api` excluido del `navigateFallback`)
- Service worker desactivado en desarrollo; probar con `pnpm build && pnpm preview`

---

## Convenciones de desarrollo

- Componentes en PascalCase: `LoginForm.tsx`
- Carpetas en minúsculas (kebab-case si son varias palabras): `traspasos/`, `user-profile/`
- Hooks personalizados con prefijo `use`: `useAuth`, `useProductos`
- Llamadas HTTP siempre a través de `src/api/axios.ts`, nunca fetch directo
- Tipos siempre en `src/types/index.ts`
- No hardcodear URLs — usar siempre el cliente axios configurado
- Estilos con CSS Modules — un archivo `.module.css` por componente/página
- Nuevas pantallas: agregarlas a la lista `RUTAS` de `App.tsx` con sus `roles`
- No usar `any`

---

## Épicas y estado actual

### ÉPICA F1 — Infraestructura y configuración ✅

**HU-F1.01 — Inicialización y enrutamiento** ✅
- Proyecto Vite + React + TypeScript creado
- React Router configurado con lista de rutas `RUTAS` y permisos por rol
- `PrivateRoute` y `RoleRoute` implementados
- Estructura de carpetas definida

**HU-F1.02 — Cliente HTTP e interceptores** ✅
- Axios configurado con base URL `/api`
- Proxy en `vite.config.ts` hacia `localhost:3000`
- Interceptor de request: inyecta JWT automáticamente
- Interceptor de response: redirige a `/login` en 401
- `AuthContext` con `login()`, `logout()`, `isAuthenticated`

### Módulos implementados ✅

- **Administración:** dashboard con gráficas, roles, asignación de roles, usuarios, tipo de cambio, configuración de almacenes, auditoría, pagos QR
- **Inventario:** búsqueda avanzada, detalle y edición de productos, kardex (general y por almacén), movimientos de almacén, importaciones, traspasos con firma y devolución, historial de productos
- **Clientes:** perfil, extensión, historial de compras, consumo
- **Ventas:** nueva venta con carrito, forma de pago y descuentos, revisión y confirmación, ventas realizadas, boletas en PDF
- **Créditos:** créditos activos/abiertos, pago múltiple, boletas de crédito
- **Devoluciones:** devoluciones y cambio de producto
- **PWA** y pantallas persistentes entre navegaciones

---

## Cómo usar este documento con la IA

Al iniciar una sesión de trabajo frontend, pegá este documento y decile:

> "Este es el contexto completo del frontend SIAM. [descripción de lo que querés hacer]"

Si también necesitás contexto del backend (para saber qué endpoints usar o qué devuelven), pegá también el `CONTEXT.md` del backend.

Al terminar una sesión, pedile a la IA:

> "Actualizá el CONTEXT.md del frontend con lo que implementamos hoy"

---

## Comandos útiles

```powershell
pnpm dev          # levantar en desarrollo (localhost:5173)
pnpm build        # compilar para producción
pnpm preview      # previsualizar build
pnpm lint         # linter
pnpm approve-builds  # aprobar build scripts si pnpm los bloquea
```

---

## Problemas frecuentes

**pnpm dev falla con ERR_PNPM_IGNORED_BUILDS**
Ejecutá `pnpm approve-builds`, aprobá todos y volvé a correr `pnpm dev`.

**CORS error al llamar al backend**
Verificar que en `siam-api/src/main.ts` esté `app.enableCors({ origin: 'http://localhost:5173' })` y que el backend esté corriendo.

**Token no se envía en los requests**
Verificar que el token esté guardado en `localStorage` con la key exacta `siam_token`.
