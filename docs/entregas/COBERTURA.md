# Cobertura y suite de seguridad

> **Estado:** Vigente
> **Fecha:** 2026-12-03
> **CI:** `.github/workflows/ci.yml` en GitHub Actions
> **Comandos:** `bun --filter backend test:coverage` · `bun --filter frontend test:coverage` · `bun --filter asistente test`

## Resultado

| Capa | Archivos | Pruebas | Líneas | Umbral | Reporte |
|---|---:|---:|---:|---:|---|
| Backend | 15 | 145 | **81,11%** | 70% | `backend/coverage/index.html` |
| Frontend | 9 | 61 | **75,42%** | 70% | `frontend/coverage/index.html` |
| Asistente | 3 | 33 | — | — | `bun --filter asistente test` |

La suite se redujo de 109 archivos/679 casos a **27 archivos/239 casos**, priorizando autenticación, autorización, validación, cierre, portal y correo. Los repositorios SQL se validan contra Postgres con el seed y los scripts de verificación, no con mocks de la capa de datos.

La cobertura ya no se mide sobre todo el código: se mide sobre los módulos críticos. Backend incluye `config`, `middleware`, `auth`, `postulaciones`, cierre de `solicitudes`, `portal`, `documentos`, `notificaciones` y herramientas del asistente. Frontend incluye rutas, sesión, layout, login, formulario público, detalle de solicitud y estado temporal de reuniones. El asistente mantiene su suite propia sin umbral de cobertura.

## Qué demuestra la suite

- **Autenticación:** contraseña scrypt, token firmado, expiración y configuración segura de producción.
- **Autorización:** alcance por rol, IDOR en solicitudes y fichas, jefatura en lectura, auditoría restringida.
- **Cierre y confirmación:** transiciones válidas, bloqueo de retrocesos, cierre con motivo y conflictos de entrevista.
- **Formulario público:** consentimiento, duplicados, CV y validación de archivos, Turnstile y honeypot.
- **Correo:** denylist de dominios de prueba, errores reintentables y cupo diario. Los tests usan repositorios y proveedores falsos; no hay envíos reales.
- **Portal:** token válido, expiración, solicitud de derechos y rechazo de token inválido.
- **Asistente:** enmascaramiento de PII, bloqueo de recomendaciones, prompt injection, token interno y límites del cuerpo.
- **Frontend:** rutas bloqueadas, menú por rol, login, formulario público y acciones restringidas en el detalle.

## CI

El workflow `CI` corre en `push` a `main`, pull requests y ejecución manual:

1. Instala dependencias con `bun install --frozen-lockfile`.
2. Ejecuta backend y frontend con cobertura y el asistente con su suite.
3. Ejecuta `node scripts/check-docs.mjs`.
4. Publica `backend/coverage` y `frontend/coverage` como artifact.

Variables del job: `NODE_ENV=test`, `MAIL_ENVIAR_REAL=false` y `BREVO_API_KEY` vacío. Ningún test valida entregas reales ni usa direcciones de correo reales.

## Evidencia reproducible

```bash
bun install
bun --filter backend test:coverage
bun --filter frontend test:coverage
bun --filter asistente test
bun docs:check
```

Los reportes HTML se abren desde `backend/coverage/index.html` y `frontend/coverage/index.html`. El resumen JSON queda en `coverage/coverage-summary.json` de cada proyecto.
