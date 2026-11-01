# Manual de presentación — Parcial 2 (desempeño individual 60%)
## AquaChile · Guion de 10 minutos + demo sin internet

> **Documento histórico del Parcial 2.** La demo vigente ya no usa `/triaje`, `/bandeja`, `/planner`, `/metricas` ni datos simulados. Rutas actuales: `/`, `/postular`, `/login`, `/panel`, `/candidatos`, `/solicitudes`, `/postulaciones`. Ver [`SPRINTS.md`](SPRINTS.md).

## 1. Reparto (cada uno defiende lo suyo)
* **Vicente Herrera, Líder Técnico (IE2.1.3).** 3 min: por qué React+Vite+TS+Tailwind, estructura `app/features/components/lib`, escalabilidad por features, flujo postular-triaje-solicitud-planner-informe-métricas. Muestra árbol de carpetas y ERS sección 8-9.
* **Nicolás, Analista Programador (IE2.1.4 + IE2.2.2 + IE2.3.2).** 5 min: abre `SolicitudForm` (props/estados), cambia un estado en vivo, muestra `/postular` en 360px y `/bandeja` en 1440px, corre `pnpm --filter frontend test` en vivo, explica PUB-03 (TTL con reloj mockeado) y PUB-02 (mocks de 429), abre `coverage/index.html`.
* **Jeremy, Administrador de Base de Datos (soporte métricas y datos).** 2 min: `schema.sql` (postulaciones con `expires_at`, solicitudes, eventos), `seed.sql` ficticio, `GET /metricas` mock con 755 y timing 2 días.

## 2. Demo local (sin depender de wifi)
1. `pnpm install` ya ejecutado antes de exponer.
2. `pnpm dev` en `http://localhost:5173`. Pestañas abiertas: `/`, `/postular`, `/login`, `/panel`, `/candidatos`, `/solicitudes`, `/postulaciones`.
3. `pnpm test` en segunda terminal.

## 3. Preguntas probables y respuesta corta
* ¿Por qué Vitest? Es el runner del proyecto, funciona con Vite y TypeScript sin configuración extra, y permite pruebas de componentes con Testing Library y jsdom.
* ¿Cómo evitan abuso del form público? Rate-limit por IP (stub), honeypot, validación archivo, sin listado público, TTL 15 días con anonimización.
* ¿Dónde está el TTL real? Diseñado en ERS RF-PUB-03, simulado con reloj mockeado y prueba PUB-03; job diario queda para fase final.
* ¿Qué hace cada rol? Postulante solo crea; analista tria y registra; evaluador único que aprueba; jefatura lectura.
* ¿PII? Ninguna real. Todo fixture. Secretos solo en variables de entorno.

## 4. Checklist previo
Repo público abre, zip se genera, `pnpm -r test` en verde, cobertura sobre 80%, capturas 360/1440 listas, ERS v2 y cobertura impresos o en PDF para AVA.
