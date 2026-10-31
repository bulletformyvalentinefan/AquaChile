# Reglas de desarrollo asistido por IA
## AquaChile — Ejecución de código con gobernanza (trabajo de Nicolás, Analista Programador)

Versión: 1.0. Fecha: 29-09-2026.
Define: Vicente Herrera (Líder Técnico). Ejecuta: Nicolás. Respalda datos: Jeremy.

## 1. Principio
Solo el Analista Programador ejecuta código generado con IA. La IA propone, el responsable valida, el Líder Técnico aprueba cambios de arquitectura. Ningún código entra a `main` sin su prueba correspondiente en verde.

## 2. Alcance permitido
Permitido: `frontend/src/**`, `frontend/src/test/**`, `supabase/seed.sql` (solo datos ficticios), `docs/**`.
Prohibido: `.env` y cualquier secreto, cambios en la configuración de Vitest sin revisión del Líder, dependencias fuera de pnpm, PII real, archivos binarios de clientes, cambios de modelo sin visto bueno del Administrador de Base de Datos.

## 3. Reglas operativas
1. Un cambio, una prueba: todo componente nuevo o modificado incluye o actualiza su prueba Vitest.
2. Prompt versionado: cada bloque generado con IA se registra en el mensaje de commit (`prompt: <objetivo>`, `reglas aplicadas`).
3. Validación previa: `pnpm test` local en verde antes de push. Push con test en rojo se revierte.
4. Formato: Conventional Commits (`feat(frontend):`, `test(frontend):`, `docs(ers):`, `fix(triaje):`).
5. Seguridad: no pegar secretos, tokens, correos reales ni CV reales en prompts. Solo fixtures (`Marcos T.`, `CV_MarcosT_ficticio.pdf`).
6. Formulario público: todo input se trata como hostil. Validar tipo/tamaño de archivo, normalizar texto, no reflejar correo sin enmascarar, respuestas genéricas.
7. TTL y rate-limit: la lógica vive en `lib/` y es testeable con reloj mockeado; nunca depende solo del cliente para producción final.
8. Prohibido inventar APIs: si el contrato Graph/Supabase no existe en `docs/arquitectura/ARQUITECTURA.md`, se usa el mock de `lib/api.ts` y se documenta como pendiente.

## 4. Criterios de rechazo automático
Test en rojo, cobertura bajo umbral, secreto detectado, PII real, dependencia sin declarar en `package.json`, cambio de esquema sin migración.

## 5. Trazabilidad
Cada PR indica: archivos tocados, specs afectadas, resultado `pnpm test`, captura si es UI. El Líder Técnico firma el merge.
