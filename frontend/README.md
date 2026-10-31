# Frontend — AquaChile demo

Interfaz React + TypeScript + Vite de Reclutamiento y Selección.

## Acceso y datos

La aplicación funciona en **modo demostración permanente, sin login**.
Todas las rutas abren sin cuenta ni contraseña. El selector de roles permite
explorar la demostración; no representa una autorización de usuarios reales.

Los datos son ficticios y los cambios se mantienen solo en memoria: recargar
restablece la demostración. No se envían documentos, correos ni cambios a
Microsoft 365, Supabase o la API Go.

No se necesita `.env.local`. Las variables antiguas `VITE_DATA_MODE`,
`VITE_API_URL` y `VITE_SUPABASE_*` no reactivan la conexión ni el login.
`src/lib/api.ts` conecta directamente los fixtures y no crea un cliente Auth.
Los adaptadores y componentes del modo conectado se conservan como código
previo, con sus pruebas unitarias, pero no se utilizan para conectar la demo.

El modo conectado y sus bloqueos se conservan como referencia en [docs/frontend/DEV_NICOLAS.md](../docs/frontend/DEV_NICOLAS.md).

## Comandos (PowerShell)

```powershell
npm.cmd exec --yes --package=pnpm@10 -- pnpm install --frozen-lockfile
npm.cmd exec --yes --package=pnpm@10 -- pnpm dev
npm.cmd exec --yes --package=pnpm@10 -- pnpm check
npm.cmd exec --yes --package=pnpm@10 -- pnpm test:e2e
```

`check` ejecuta lint, pruebas de herramientas, Karma y compilación.
La compilación genera `dist/`; `pnpm preview` permite verla localmente.

## Pruebas en navegador

Playwright inicia Vite en `localhost:4317` y comprueba el acceso directo a
las pantallas sin login ni solicitudes a servicios externos, en escritorio
y móvil. Inyecta variables antiguas de API para verificar que no reactiven
la autenticación. No necesita un servidor de datos ni cuentas de prueba.

En Windows utiliza Chrome instalado. También admite `CHROME_BIN`; si no hay
navegador disponible, ejecutar `pnpm exec playwright install chromium`.
