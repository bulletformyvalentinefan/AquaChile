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
- Planner de cuatro etapas y carpetas de documentos.
- Paneles de Planner, SharePoint y Teams integrados en Planner, Archivos y la ficha de solicitud.
- Asistente Salmi.

Todos los datos son ficticios. La aplicación no es un portal oficial de AquaChile ni debe usarse con información personal real.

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
| `/administracion/perfiles` | Admin, analista | Perfiles de cargo versionados. |
| `/solicitudes` | Sesión | Listado, filtros y paginación. |
| `/solicitudes/nueva` | Admin, analista | Nueva solicitud. |
| `/solicitudes/:id` | Sesión | Detalle, gestión y evaluación. |
| `/postulaciones` | Admin, analista | Triaje de postulaciones. |
| `/planner` | Sesión | Tablero de cuatro etapas. |
| `/estadisticas` | Sesión | Indicadores, tendencia, embudo y carga por evaluador. |
| `/archivos` | Sesión | Carpetas por responsable, mes y postulante. |
| `/archivos/:solicitudId` | Sesión | Carpeta directa de una solicitud. |
| `/m365` | Admin | Configuración del workspace Microsoft 365 y prueba de conexión. |
| `/asistente` | Sesión | Asistente Salmi. |
| `*` | Público | Página 404. |

Las rutas internas están protegidas por `RutaPrivada`; la UI además oculta acciones según `puede()` en `context/SesionContext.tsx`.

La ficha de solicitud permite sincronizar con SharePoint/Planner, agendar en Teams, enviar correo, procesar la transcripción y generar informes Excel. Los paneles de solo lectura se reutilizan en Planner y Archivos.

El expediente consolida procesos, postulaciones, documentos, comunicaciones y timeline. El portal tokenizado permite al candidato consultar su estado y pedir derechos sin sesión interna.

## Desarrollo

Requisitos: Node.js 22 o superior y pnpm 10.

```bash
pnpm install
pnpm --filter frontend dev
```

Vite sirve la aplicación en `http://localhost:5173` y redirige `/api` al backend en `http://localhost:3000`.

Cuentas de demostración (sin contraseña):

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

## Google Calendar

1. En Google Cloud, habilita **Google Calendar API** y configura la pantalla de consentimiento OAuth. Añade el permiso `https://www.googleapis.com/auth/calendar.events.owned`. Si el consentimiento está en modo de prueba, añade las cuentas de prueba autorizadas.
2. Crea un **ID de cliente OAuth de aplicación web**. Registra `http://localhost:5173` y el origen HTTPS de tu despliegue en **Orígenes autorizados de JavaScript**. No se usa un URI de redirección: el consentimiento se abre en una ventana emergente.
3. Define `VITE_GOOGLE_CALENDAR_CLIENT_ID` con el **ID público** del cliente en `frontend/.env.local` y reinicia Vite. Para Docker, pásalo como `--build-arg VITE_GOOGLE_CALENDAR_CLIENT_ID=...`; para la publicación de GitHub Actions, define la variable de repositorio del mismo nombre y genera una nueva imagen. No se requiere un secreto de cliente. Sin el ID, la opción no aparece.
4. En **Planner**, mueve una solicitud con responsable a **Entrevista Agendada**, elige **Google Calendar**, guarda y pulsa **Añadir a Google Calendar**. También puedes abrir el flujo desde una tarjeta ya agendada. Autoriza una cuenta de prueba y comprueba el evento con **Ver en Google Calendar**.

El evento dura 30 minutos en la zona `America/Santiago`, se crea en el calendario principal de la cuenta seleccionada y no incluye nombres de postulantes, invitados ni notificaciones. La autorización se usa en el navegador para crear el evento; el token no se guarda ni se envía al backend. El Planner conserva la fecha aunque Google falle. Puedes reintentar con la misma fecha y hora; los cambios de fecha, hora o cancelación se gestionan manualmente en Google Calendar.

## Pruebas y build

```bash
pnpm --filter frontend test
pnpm --filter frontend test:watch
pnpm --filter frontend test:coverage
pnpm --filter frontend build
```

Al 2026-11-20: **24 archivos y 93 pruebas en verde**. No necesitan base de datos ni backend: las llamadas HTTP se reemplazan con `vi.mock`.

El detalle de la suite está en [`docs/frontend/COBERTURA_TESTING.md`](../docs/frontend/COBERTURA_TESTING.md) y las convenciones en [`docs/GUIA_TESTS.md`](../docs/GUIA_TESTS.md).

## API y responsive

El cliente usa rutas relativas (`/api`). En desarrollo, Vite las redirige al backend; en producción, el Ingress de k3s envía `/api` al servicio de la API.

El diseño es responsivo con Tailwind: sidebar en escritorio y barra superior en móvil, grillas de 1/2/4 columnas, tablas con scroll horizontal y formularios que pasan de una a dos columnas según el ancho.

## Documentación relacionada

- [Arquitectura](../docs/arquitectura/ARQUITECTURA.md)
- [ERS académico](../docs/frontend/ERS.md)
- [Cobertura de pruebas](../docs/frontend/COBERTURA_TESTING.md)
- [Guía de pruebas](../docs/GUIA_TESTS.md)
- [README principal](../README.md)

---

Volver al [índice de documentación](../docs/README.md).
