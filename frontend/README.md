# Frontend — AquaChile MVP

Interfaz React + TypeScript + Vite del MVP de Reclutamiento y Selección.

## Fuente de datos

El frontend **no** consulta Supabase: pide los datos a la API Go y deja que el
backend resuelva el alcance por rol (REQ-FE-01, REQ-SEC-01). Supabase Auth se usa
solo para la sesión: el token que entrega se envía como `Authorization: Bearer`.

| Archivo | Rol |
|---|---|
| `src/lib/backend.ts` | Cliente HTTP de la API Go (token, errores, query) |
| `src/lib/api-client.ts` | Mapeo de la respuesta del backend a los tipos de la interfaz |
| `src/lib/api.ts` | Cableado: elige API real o fixtures según el modo |
| `src/lib/supabase.ts` | Cliente de Supabase Auth (solo sesión) |

## Modos

- `VITE_DATA_MODE=api` + `VITE_API_URL` → consume la API Go. Si el servidor
  falla, el error queda visible en el estado: no hay caída silenciosa a los datos
  de demostración (REQ-QA-07).
- `VITE_DATA_MODE=fixtures` (o sin `VITE_API_URL`) → datos de demostración
  offline, sin backend.

## Configuración

Copiar `.env.example` a `.env.local` y ajustar. Solo se usan variables públicas
`VITE_*`; la clave de servicio nunca llega al navegador.

```
VITE_API_URL=http://localhost:8080
VITE_DATA_MODE=api
VITE_SUPABASE_URL=https://wuozsunuzfrgbzakuqbv.supabase.co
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

Las seis cuentas de `docs/REQUERIMIENTOS_MVP.md` §4.2 se crean y provisionan con:

```bash
set -a; . ../.env; set +a
node scripts/provision-demo-users.mjs
```
