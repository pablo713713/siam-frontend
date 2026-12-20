# SIAM Frontend

Interfaz web del Sistema Integral de Administración y Mercadería, construida con React + Vite + TypeScript. Se puede instalar como PWA.

---

## Stack

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-vite--plugin--pwa-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-7-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-1-5A29E4?style=for-the-badge&logo=axios&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-3-22B5BF?style=for-the-badge)
![jsPDF](https://img.shields.io/badge/jsPDF-4-E34F26?style=for-the-badge)
![CSS Modules](https://img.shields.io/badge/CSS_Modules-000000?style=for-the-badge&logo=cssmodules&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-11-F69220?style=for-the-badge&logo=pnpm&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.19-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)

- **Recharts:** gráficas del dashboard
- **jsPDF + jspdf-autotable:** boletas y reportes en PDF
- **CSS Modules:** estilos en archivos `*.module.css`

---

## Requisitos previos

- **Node.js** v20.19+ o v22.12+ (requerido por Vite 8) → https://nodejs.org
- **pnpm** → ver instrucciones de instalación abajo
- **siam-api** corriendo en `localhost:3000` → ver README del backend

---

## Paso 1 — Instalar pnpm

Abrí PowerShell **como Administrador** y ejecutá:

```powershell
iwr https://get.pnpm.io/install.ps1 -useb | iex
```

Cerrá y abrí una terminal nueva. Verificá:

```powershell
pnpm -v
```

---

## Paso 2 — Clonar e instalar

```powershell
git clone https://github.com/pablo713713/siam-frontend.git
cd siam-frontend
pnpm install
```

Las dependencias que necesitan build scripts ya están aprobadas en `pnpm-workspace.yaml` (`allowBuilds`). Si pnpm igual pide aprobarlos:

```powershell
pnpm approve-builds
```

Seleccioná todos con espacio y confirmá con Enter.

---

## Paso 3 — Verificar que el backend está corriendo

El frontend consume la API en `localhost:3000`. Antes de levantar el frontend asegurate de que `siam-api` esté corriendo:

```powershell
# En la carpeta siam-api
pnpm start:dev
```

---

## Paso 4 — Levantar el frontend

```powershell
pnpm dev
```

Abrí el navegador en `http://localhost:5173`.

---

## Paso 5 — Verificar que funciona

En la pantalla de login ingresá con cualquier usuario de la tabla `USUARIO` de la BD:

- **Alias:** `bladyd`
- **Contraseña:** `pmb`

Si el login funciona, el sistema redirige según el rol del usuario:

- **Administrador** → `/dashboard`
- **Resto de roles** → `/busqueda`

---

## Scripts disponibles

```powershell
pnpm dev        # desarrollo con hot reload
pnpm build      # compilar para producción (tsc -b && vite build)
pnpm preview    # previsualizar el build
pnpm lint       # linter
```

---

## Estructura del proyecto

```
src/
├── api/
│   └── axios.ts          # Cliente HTTP con interceptores JWT
├── components/
│   ├── admin/            # Modales de usuarios, clientes y almacenes/kardex por usuario
│   ├── clientes/         # Consumo del cliente
│   ├── devoluciones/     # Cambio de producto
│   ├── firma/            # Firma con rol
│   ├── kardex/           # Documento de kardex
│   ├── layout/           # MainLayout, Sidebar, Topbar, CarritoTopbar
│   ├── productos/        # Alta/edición de productos
│   ├── traspasos/        # Firma, encargados y devolución de traspasos
│   ├── ui/               # Modal, Pagination, TableWrap, iconos, tokens
│   └── ventas/           # Forma de pago, descuentos, revisión
├── context/
│   └── AuthContext.tsx   # Estado global de autenticación
├── pages/                # Una página por pantalla (Dashboard, Busqueda, Kardex, NuevaVenta, Creditos, ...)
├── routes/
│   └── PrivateRoute.tsx  # Guard de rutas protegidas
├── types/
│   └── index.ts          # Tipos TypeScript alineados con el backend
├── utils/                # Generación de PDFs, precios, errores, carrito, eventos de stock
├── App.tsx               # Router principal, permisos por rol y pantallas persistentes
└── main.tsx
```

---

## Cómo funciona la autenticación

1. El usuario ingresa alias y contraseña en `/login`
2. El frontend llama a `POST /api/auth/login` en el backend
3. El backend devuelve un JWT y los datos del usuario (roles y almacenes asignados)
4. El token se guarda en `localStorage` con la key `siam_token` y el usuario con la key `siam_usuario`
5. Axios inyecta el token automáticamente en cada request siguiente
6. Si el backend responde 401 (por ejemplo, el token expiró a las 8 horas), el interceptor borra la sesión y redirige a `/login`

### Permisos por rol

Cada ruta de `App.tsx` puede indicar qué roles pueden entrar. Si el usuario no tiene ninguno de esos roles, se lo redirige a `/busqueda`. Roles usados: `Administrador`, `Vendedor`, `Encargado de Almacen`, `Acceso al Kardex`.

---

## Conexión con el backend

El proxy de Vite redirige todas las llamadas a `/api/*` hacia `http://localhost:3000`. Esto significa que en el código nunca se hardcodea la URL del backend — solo se usa `/api/...`.

Configuración en `vite.config.ts`:

```typescript
server: {
  port: 5173,
  proxy: {
    '/api': {
      target: 'http://localhost:3000',
      changeOrigin: true,
    },
  },
}
```

---

## PWA

`vite-plugin-pwa` genera el manifest y el service worker (`registerType: 'autoUpdate'`). Los assets estáticos se cachean, pero la API **nunca** se cachea (`NetworkOnly`) para que los datos siempre estén actualizados. El service worker está desactivado en desarrollo (`devOptions.enabled: false`); para probarlo usá `pnpm build && pnpm preview`.

---

## Reglas del proyecto

- Todas las llamadas HTTP van a través de `src/api/axios.ts`
- Los tipos van en `src/types/index.ts`
- Estilos con CSS Modules — un archivo `.module.css` por componente/página
- No usar `any`
- Componentes en PascalCase
- Carpetas en minúsculas (kebab-case si son varias palabras)
- Ver `CONTEXT.md` para la guía completa de arquitectura y colaboración

---

## Problemas frecuentes

**pnpm dev falla con ERR_PNPM_IGNORED_BUILDS**
Ejecutá `pnpm approve-builds`, aprobá todos y volvé a correr `pnpm dev`.

**Pantalla en blanco o error de CORS**
Verificá que el backend esté corriendo en `localhost:3000` y que tenga CORS habilitado para `localhost:5173`.

**El login no redirige**
Abrí DevTools → Network y verificá que el request a `/api/auth/login` devuelva 200 con el token.

**pnpm no se reconoce después de instalar**
Cerrá y abrí una terminal nueva para recargar el PATH.
