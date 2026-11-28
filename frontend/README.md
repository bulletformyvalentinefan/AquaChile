<p align="center">
  <img src="public/img/aquachilemarca.png" alt="AquaChile" width="160">
</p>

<h1 align="center">Frontend · AquaChile</h1>

<p align="center">
  Portal público y consola interna en React + TypeScript + Vite + Tailwind CSS.
</p>

---

## Visión general

La aplicación cubre el flujo completo de reclutamiento y evaluación psicolaboral:

- Portal público con vacantes y formulario de postulación.
- Login interno con roles de administrador, analista, evaluador y jefatura.
- Dashboard con indicadores del proceso.
- Revisión y triaje de postulaciones.
- Gestión de candidatos y solicitudes.
- Evaluaciones psicolaborales.
- Planner con un tablero único de Microsoft Planner, tres etapas visibles y detalle lateral.
- Archivos con un navegador único sobre SharePoint.
- Agenda con Teams, invitación `.ics` y conexión opcional a Google Calendar.
- Ajustes de avisos y calendario personal.
- Asistente Salmi.

El entorno actual usa datos sintéticos. La aplicación no es un portal oficial de AquaChile ni debe usarse con información personal real.

## Stack

| Componente | Tecnología |
|---|---|
| UI | React 19 |
| Lenguaje | TypeScript |
| Build y dev server | Vite 8 |
| Estilos | Tailwind CSS 4 |
| Navegación | React Router 7 |
| Pruebas | Vitest 5 + Testing Library + jsdom |

## Estructura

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

## Rutas

| Ruta | Acceso | Pantalla |
|---|---|---|
| `/` | Público | Landing y vacantes. |
| `/empleos` | Público | Portal de empleo con vacantes publicadas. |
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
| `/planner` | Sesión | Tablero de tres etapas visibles; el cierre se completa desde la ficha. |
| `/estadisticas` | Sesión | Indicadores, tendencia, embudo y carga por evaluador. |
| `/archivos` | Sesión | Carpetas por responsable, mes y postulante. |
| `/archivos/:solicitudId` | Sesión | Carpeta directa de una solicitud. |
| `/m365` | Admin | Configuración del workspace Microsoft 365 y prueba de conexión. |
| `/asistente` | Sesión | Asistente Salmi. |
| `/ajustes` | Sesión | Preferencias de avisos y conexión de Google Calendar. |
| `*` | Público | Página 404. |

Las rutas internas están protegidas por `RutaPrivada`; la UI además oculta acciones según `puede()` en `context/SesionContext.tsx`.

La ficha permite mover la tarjeta, crear la reunión de Teams, añadir el evento a Google Calendar y revisar SharePoint, transcripción e informe IA. La sincronización con Graph y el procesamiento de la entrevista ocurren en segundo plano, sin botones manuales.

El expediente consolida procesos, postulaciones, documentos, comunicaciones y timeline. El portal tokenizado permite al candidato consultar su estado y pedir derechos sin sesión interna.

## Desarrollo

Requisitos: Node.js 22 o superior y pnpm 10.

```bash
pnpm install
pnpm --filter frontend dev
```

Vite sirve la aplicación en `http://localhost:5173` y redirige `/api` al backend en `http://localhost:3000`.

Acceso de validación (sin contraseña):

| Correo | Rol |
|---|---|
| `admin@demo.cl` | Administrador |
| `analista@demo.cl` | Analista |
| `evaluador@demo.cl` | Evaluador |
| `evaluador2@demo.cl` | Evaluador |
| `evaluador3@demo.cl` | Evaluador |
| `evaluador4@demo.cl` | Evaluador |
| `evaluador5@demo.cl` | Evaluador |
| `jefatura@demo.cl` | Jefatura |

## Pruebas y build

```bash
pnpm --filter frontend test
pnpm --filter frontend test:watch
pnpm --filter frontend test:coverage
pnpm --filter frontend build
```

Al 2026-11-27: **40 archivos y 239 pruebas en verde**. No necesitan base de datos ni backend: las llamadas HTTP se reemplazan con `vi.mock`.

El detalle de la suite está en [`docs/frontend/COBERTURA_TESTING.md`](../docs/frontend/COBERTURA_TESTING.md) y las convenciones en [`docs/GUIA_TESTS.md`](../docs/GUIA_TESTS.md).

## API y responsive

El cliente usa rutas relativas (`/api`). En desarrollo, Vite las redirige al backend; en producción, el Ingress de k3s envía `/api` al servicio de la API.

El diseño es responsivo con Tailwind: sidebar en escritorio y barra superior en móvil, grillas de 1/2/4 columnas, tablas con scroll horizontal y formularios que pasan de una a dos columnas según el ancho.

## Documentación relacionada

- [Arquitectura](../docs/arquitectura/ARQUITECTURA.md)
- [Estado del producto](../docs/ESTADO.md)
- [Qué está implementado](../docs/IMPLEMENTADO.md)
- [Cobertura de pruebas](../docs/frontend/COBERTURA_TESTING.md)
- [Guía de pruebas](../docs/GUIA_TESTS.md)
- [README principal](../README.md)

---

Volver al [índice de documentación](../docs/README.md).
