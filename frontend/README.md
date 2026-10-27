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
- `VITE_DATA_MODE=fixtures` → datos de demostración offline, sin backend.
- Sin modo explícito se intenta usar API. Si falta `VITE_API_URL` o el modo
  es inválido, se muestra un error de configuración; nunca se activa la demo.

En modo real las rutas internas requieren sesión de Supabase Auth y un perfil
autorizado de `GET /api/me`. `/postular` permanece pública y no carga el store
interno. El selector de roles existe únicamente en demo.

Las escrituras sin contrato HTTP o almacenamiento privado están bloqueadas en
modo real. Los botones demo solo modifican memoria. Ver el alcance y los
bloqueos en [docs/frontend/DEV_NICOLAS.md](../docs/frontend/DEV_NICOLAS.md).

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
pnpm test:e2e       # navegador con API/Auth locales y datos ficticios
pnpm test:supabase  # comprueba el esquema migrado y el rechazo de anon
pnpm check          # lint + tooling + tests + build
```

Si no hay Chrome instalado, las pruebas de Karma corren con Zen Browser:

```bash
FIREFOX_BIN=/opt/zen-browser-bin/zen-bin pnpm test:zen
```

## Aceptacion local en navegador

`pnpm test:e2e` inicia Vite en `localhost:4317` y un servidor sintético en
`127.0.0.1:4318`. No requiere `.env`, cuentas ni claves reales. Prueba escritorio
y móvil en modo API; las llamadas externas se bloquean.

En Windows usa Chrome instalado si está disponible. También acepta `CHROME_BIN`
con la ruta del ejecutable. Si no hay navegador, instalar Chromium de Playwright:

```powershell
pnpm exec playwright install chromium
pnpm test:e2e
```

Las pruebas de sesión y lectura no certifican persistencia Supabase ni el flujo
completo de negocio. Los resultados temporales no se versionan.

## Cuentas de prueba

Las seis cuentas de `docs/backend/REQUERIMIENTOS_MVP.md` §4.2 se crean y provisionan con:

```bash
set -a; . ../.env; set +a
node scripts/provision-demo-users.mjs
```

Este ejemplo usa Bash. En PowerShell, inyectar las variables mediante el entorno
seguro de la terminal, sin cargar archivos con sintaxis Bash. El script requiere
`SUPABASE_URL`, `SUPABASE_SECRET_KEY` y `DEMO_PASSWORD`; no tiene contraseña por
defecto. No ejecutarlo como test: crea cuentas reales y requiere autorización
para el entorno demo. No garantiza por sí solo un perfil en `public.usuarios`.
