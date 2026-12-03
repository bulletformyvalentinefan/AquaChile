# Contribuciones por rol

> **Estado:** Vigente
> **Fecha:** 2026-12-03
> **Alcance:** roles y responsabilidad principal de cada integrante. No es un ranking de commits.

El historial de Git no mide bien el aporte: `fluxcdbot` genera cientos de commits automáticos para actualizar imágenes y varias ramas se integran con squash. La evidencia válida es el rol, los módulos y las decisiones que cada persona sostuvo.

## Roles

| Persona | Rol | Responsabilidad principal | Evidencia en el repositorio |
|---|---|---|---|
| Vicente Herrera | **Cloud Engineer** | VPS, k3s, registry Zot, Flux, Traefik/Cloudflare Tunnel, secretos, monitoreo, CI/CD, despliegue y operación | `k8s/`, `infra/`, `clusters/`, `scripts/`, `.github/workflows/`, `docs/despliegue/` |
| Jeremy | **Base de datos** | Esquema, migraciones, Supabase, RLS, modelo de datos, consultas, respaldos y retención | `supabase/migrations/`, `supabase/seed*.sql`, repositorios SQL en `backend/src/modules/**/*.repository.ts` |
| Nicolás Irarrazabal | **Backend** | API Express, autenticación y permisos, reglas de negocio, integraciones Microsoft Graph, Brevo y Calendar, pruebas de seguridad | `backend/src/app.ts`, `backend/src/middleware/`, `backend/src/modules/`, `asistente/` |

## Nota sobre el historial

- `fluxcdbot` no es una persona: automatiza la actualización de tags de imágenes para Flux.
- El conteo de commits incluye merges, squash y commits de bots; no se usa para calcular porcentajes.
- Los aportes se acreditan por rol y por la responsabilidad técnica descrita arriba.
