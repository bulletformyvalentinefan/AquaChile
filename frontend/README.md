<p align="center">
  <img src="public/img/aquachilemarca.png" alt="AquaChile" width="160">
</p>

<h1 align="center">Frontend · AquaChile</h1>

<p align="center">
  Portal público y consola interna en React + TypeScript + Vite + Tailwind CSS.
</p>

---

## 1. Responsabilidad

La aplicación cubre el flujo completo de reclutamiento y evaluación psicolaboral:

- Portal público con landing, vacantes y formulario de postulación.
- Login interno con roles de administrador, analista, evaluador y jefatura.
- Dashboard, triaje, candidatos, solicitudes y evaluaciones.
- Planner, archivos, agenda y estadísticas.
- Asistente Salmi y ajustes de usuario.

El entorno actual usa datos sintéticos. La aplicación no es un portal oficial de AquaChile ni debe usarse con información personal real.

## 2. Stack

| Componente | Tecnología |
|---|---|
| UI | React 19 |
| Lenguaje | TypeScript |
| Build y dev server | Vite 8 |
| Estilos | Tailwind CSS 4 |
| Navegación | React Router 7 |
| Pruebas | Vitest 5 + Testing Library + jsdom |
| Instalación y build | Bun 1.4 |

## 3. Estructura

```text
frontend/src/
├── main.tsx          Arranque, BrowserRouter y SesionProvider
├── App.tsx           Rutas públicas y privadas
├── pages/            Una pantalla por ruta
├── components/       UI reutilizable y componentes de dominio
├── context/          Sesión global y permisos por rol
├── api/              Un módulo por recurso; todo pasa por cliente.ts
├── lib/              Tipos, catálogos, validaciones y useCarga
├── test/             Setup de Vitest y helpers de render
└── index.css         Tokens y estilos globales de Tailwind
```

Criterio de separación: `pages` compone la pantalla, `components` concentra piezas reutilizables, `api` aísla HTTP, `lib` contiene lógica pura y `context` mantiene el estado global de sesión.

## 4. Rutas

| Ruta | Acceso | Pantalla |
|---|---|---|
| `/` | Público | Landing y vacantes. |
| `/empleos` | Público | Portal de empleo. |
| `/empleos/:id` | Público | Detalle de la vacante. |
| `/postular` | Público | Formulario de postulación. |
| `/postular/:requisicionId` | Público | Postulación ligada a una vacante. |
| `/mi-postulacion/:token` | Público | Estado y derechos del candidato. |
| `/login` | Público | Acceso interno por correo. |
| `/panel` | Sesión | Dashboard e indicadores. |
| `/candidatos` | Sesión | Listado y búsqueda. |
| `/candidatos/nuevo` | Admin, analista | Registro de candidato. |
| `/candidatos/:id` | Sesión | Expediente consolidado. |
| `/candidatos/:id/editar` | Admin, analista | Edición de candidato. |
| `/requisiciones` | Admin, analista, jefatura | Listado y flujo de requisiciones. |
| `/requisiciones/nueva` | Admin, analista, jefatura | Nueva requisición. |
| `/requisiciones/:id` | Admin, analista, jefatura | Detalle, aprobación y publicación. |
| `/administracion/perfiles` | Admin, jefatura | Perfiles de cargo versionados. |
| `/solicitudes` | Sesión | Listado, filtros y paginación. |
| `/solicitudes/nueva` | Admin, analista | Nueva solicitud. |
| `/solicitudes/:id` | Sesión | Detalle, gestión y evaluación. |
| `/postulaciones` | Admin, analista | Triaje de postulaciones. |
| `/planner` | Sesión | Tablero de tres etapas visibles. |
| `/estadisticas` | Sesión | Indicadores, tendencia, embudo y carga. |
| `/archivos` | Sesión | Carpetas por responsable, mes y postulante. |
| `/archivos/:solicitudId` | Sesión | Carpeta directa de una solicitud. |
| `/m365` | Admin | Configuración del workspace Microsoft 365. |
| `/asistente` | Sesión | Asistente Salmi. |
| `/ajustes` | Sesión | Avisos y conexión de Google Calendar. |
| `*` | Público | Página 404. |

Las rutas internas están protegidas por `RutaPrivada`; la UI además oculta acciones según `puede()` en `context/SesionContext.tsx`.

## 5. Sesión y permisos

- `SesionContext` guarda el usuario y expone `puede(accion)`.
- `RutaPermitida` bloquea rutas según la acción requerida.
- El frontend envía `x-usuario-id` en cada llamada interna.
- Los permisos del navegador son solo de experiencia: el backend vuelve a validar rol y pertenencia.

La sesión actual es de validación, sin contraseña ni JWT. No debe usarse con datos reales.

## 6. Tema y diseño

El sitio público y la consola interna comparten tokens, pero no la misma piel:

- **Público:** clase `.tema-publico`, tipografía **PT Sans**, azul `#425563`, naranjo `#FE5000`, naranjo de botón `#D94300` y gris `#F7F7F7`.
- **Interno:** tipografía Instrument Sans y componentes de la consola.
- Los tokens viven en `src/index.css` (`brand`, `brand-hover`, `brand-cta`, `brand-blue`, `brand-light`, `brand-soft`).
- El tema público se encapsula en `.tema-publico` para no alterar el dashboard.
- El logo blanco del sitio público está en `public/img/aquachile-blanco.png`.

El diseño es responsivo: sidebar en escritorio y barra superior en móvil, grillas de 1/2/4 columnas, tablas con scroll horizontal y formularios de una a dos columnas.

## 7. Cliente API

El cliente usa rutas relativas (`/api`). En desarrollo, Vite las redirige al backend; en producción, el Ingress de k3s envía `/api` al servicio de la API.

- `src/api/cliente.ts` centraliza `fetch`, errores y cabeceras.
- Cada recurso tiene su módulo en `src/api/`.
- Las llamadas se mockean con `vi.mock` en las pruebas.

## 8. Desarrollo

Requisitos: Node.js 22 o superior y Bun 1.4.

```bash
bun install
bun --filter frontend dev
```

Vite sirve la aplicación en `http://localhost:5173` y redirige `/api` al backend en `http://localhost:3000`.

Acceso de validación (sin contraseña):

| Correo | Rol |
|---|---|
| `admin@demo.cl` | Administrador |
| `analista@demo.cl` | Analista |
| `evaluador@demo.cl` | Evaluador |
| `jefatura@demo.cl` | Jefatura |

## 9. Pruebas y build

```bash
bun --filter frontend test
bun --filter frontend test:watch
bun --filter frontend test:coverage
bun --filter frontend build
```

Estado al 2026-12-01: **54 archivos y 293 pruebas en verde**, con **85,2% de líneas** cubiertas. No necesitan base de datos ni backend: las llamadas HTTP se reemplazan con `vi.mock`.

## Documentación relacionada

- [Operación y despliegue](../docs/OPERACION.md)
- [Backend](../backend/README.md)
- [Asistente](../asistente/README.md)
- [README principal](../README.md)
