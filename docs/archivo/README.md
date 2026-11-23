# Archivo documental

> Documentos retirados de la documentación activa. No se mantienen ni se enlazan desde el índice vigente; se conservan en el historial de Git.

## Archivados

| Documento | Motivo |
|---|---|
| [CONTEXTO.md](CONTEXTO.md) | Contexto AS-IS y Vía 2 M365, reemplazado por la arquitectura vigente. |
| [REQUERIMIENTOS_MVP.md](REQUERIMIENTOS_MVP.md) | Contrato de la API Go original, reemplazado por Express y `backend/README.md`. |

## Retirados en la limpieza del 2026-11-23

La limpieza dejó solo el set vigente. Estos grupos se retiraron porque describían una etapa anterior o especulaciones que el código ya superó:

- **Mercado y producto:** `estudio-mercado.md`, `producto/PLAN_PRODUCTO_PROFESIONAL.md`.
- **Evolución:** `evolucion/01-ALCANCE.md` a `13-DECISIONES.md` y su README.
- **Entregas académicas:** `entregas/SPRINTS.md`, `ACEPTACION_MVP.md`, `REGISTRO_APORTES.md`, `REGLAS_DESARROLLO_ASISTIDO_IA.md`, `MANUAL_PRESENTACION.md`, `RUBRICA_PARCIAL2.md`.
- **Presentaciones e informes:** `presentacion/{VICENTE,NICOLAS,JEREMY}.md`, `informes/INFORME_*.md`.
- **Documentos superados:** `arquitectura/ALCANCE_MVP.md`, `arquitectura/FLUJO.md`, `asistente/PROMPT.md`, `frontend/ERS.md`, `producto-m365/ACCESO_M365_AQUACHILE.md`, `producto-m365/CHECKLIST_ETAPA2.md`, `_meta/GUIA_DOCUMENTACION.md`, `_meta/PLANTILLA.md`.

Para recuperar cualquiera:

```bash
git log --all -- docs/ruta/al/archivo.md
git show <commit>:docs/ruta/al/archivo.md
```
