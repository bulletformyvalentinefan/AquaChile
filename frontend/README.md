# Frontend — AquaChile

Interfaz React + TypeScript + Vite para el portal público y la gestión interna de reclutamiento y evaluaciones.

## Desarrollo

Requisitos: Node.js 22 o superior y pnpm 10.

```bash
pnpm install
pnpm dev
```

Vite sirve la aplicación en `http://localhost:5173` y redirige `/api` al backend en `http://localhost:3000`.

## Tests y build

```bash
pnpm test           # Vitest + Testing Library
pnpm test:watch     # modo interactivo
pnpm test:coverage  # reporte de cobertura
pnpm build          # tsc --noEmit && vite build
```

Las pruebas no necesitan base de datos ni servicios externos. El detalle de la suite está en [`docs/frontend/COBERTURA_TESTING.md`](../docs/frontend/COBERTURA_TESTING.md).

## API

El cliente usa rutas relativas (`/api`). En desarrollo, Vite las redirige al backend; en producción, el Ingress de k3s envía `/api` al servicio de la API.
