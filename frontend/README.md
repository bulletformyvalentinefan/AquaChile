# Frontend — AquaChile MVP

Interfaz React + TypeScript + Vite del MVP de Reclutamiento y Selección.

## Fuente de datos

El frontend **no** consulta Supabase: pide los datos a la API Go y deja que el
backend resuelva el alcance por rol (REQ-FE-01, REQ-SEC-01). Supabase Auth se usa
solo para la sesión: el token que entrega se envía como `Authorization: Bearer`.

| Archivo | Rol |
|---|---|
| `src/lib/backend.ts` | Cliente HTTP de la API Go (token, errores con detalle por campo, descargas) |
| `src/lib/api-client.ts` | Interfaz `ApiDatos` y su implementación real sobre la API Go |
| `src/lib/api-demo.ts` | Implementación demo en memoria (fixtures), con las mismas reglas |
| `src/lib/api.ts` | Cableado: elige API real o demo según el modo |
| `src/lib/sesion.tsx` · `auth-supabase.ts` | Sesión: Supabase Auth + perfil de `GET /api/me` |
| `src/lib/permisos.ts` | Qué rutas y acciones muestra la interfaz según los permisos de la sesión |
| `src/lib/estado.ts` · `store.tsx` · `acciones.ts` | Estado confirmado por el servidor y operaciones que lo actualizan |

## Modos

- `VITE_DATA_MODE=api` + `VITE_API_URL` → consume la API Go y exige iniciar
  sesión con Supabase Auth. Si el servidor falla, la pantalla muestra el error y
  un botón de reintento: **nunca** cae a los datos de demostración (REQ-QA-07).
- `VITE_DATA_MODE=fixtures` (o sin `VITE_API_URL`) → modo demo explícito: se
  elige un rol ficticio en `/login`, los datos viven en memoria y se pierden al
  recargar. El pie de página lo indica siempre.

## Sesión y permisos

- `/postular` y `/login` son públicas; el resto exige sesión.
- El rol y los permisos los resuelve el servidor (`GET /api/me`). Cambiar el
  estado del navegador no concede permisos: la API vuelve a autorizar cada
  petición.
- Sin sesión, una ruta interna redirige a `/login?next=<ruta>`; sin permiso se
  muestra "Acceso denegado". Un `401` en cualquier operación cierra la sesión.

## Garantías de la interfaz

- Ninguna operación muestra éxito si el servidor no lo confirmó; un fallo deja
  el estado intacto y muestra el motivo (incluidos los errores por campo).
- Las ediciones de la bandeja se guardan al salir de la celda con la versión
  leída: si otra persona guardó antes, el servidor responde conflicto y la fila
  vuelve al valor real.
- Métricas, auditoría y notificaciones vienen de la API: no hay cifras fijas.
- Microsoft Planner, SharePoint y el envío de correos **no están integrados**;
  la interfaz no los anuncia como hechos.

## Configuración

Copiar `.env.example` a `.env.local` y completar. Solo se usan variables
públicas `VITE_*`; la clave secreta nunca llega al navegador.

```
VITE_API_URL=http://localhost:8080
VITE_DATA_MODE=api
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key>
```

## Comandos

```bash
pnpm install
pnpm dev            # servidor de desarrollo
pnpm build          # tsc -b + vite build
pnpm lint           # oxlint
pnpm test           # política de tests + Karma (Chrome)
pnpm test:zen       # Karma con Zen Browser (Firefox)
pnpm test:tooling   # pruebas de los scripts de tooling
pnpm test:supabase  # comprueba el esquema migrado y el rechazo de anon
pnpm check          # lint + tooling + tests + build
```

Si no hay Chrome instalado, las pruebas de Karma corren con Zen Browser:

```bash
FIREFOX_BIN=/opt/zen-browser-bin/zen-bin pnpm test:zen
```

## Cuentas de prueba

Las seis cuentas de `docs/REQUERIMIENTOS_MVP.md` §4.2 se crean en Supabase Auth
y se provisionan en `public.usuarios` con (solo en un proyecto de **pruebas**):

```bash
set -a; . ../.env; set +a
DEMO_PASSWORD='<contraseña de al menos 12 caracteres>' node scripts/provision-demo-users.mjs
```

La contraseña no tiene valor por defecto y no se commitea.
