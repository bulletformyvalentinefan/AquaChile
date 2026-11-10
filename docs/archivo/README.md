# Archivo histórico

> **Estado:** Histórico
> **Tipo:** Índice
> **Dueño:** Equipo
> **Última revisión:** 2026-11-10
> **Implementado en:** —
> **Reemplaza / Reemplazado por:** —

---

## Qué es esta carpeta

Aquí viven los documentos que **ya no son fuente de verdad** pero deben conservarse por trazabilidad. No se borran: se archivan.

**Regla:** si un documento está aquí, no se usa para construir. Si necesitas su contenido, se cita como contexto histórico.

---

## Documentos archivados

| Documento | Tipo | Motivo | Fecha | Reemplazado por |
|---|---|---|---|---|
| [CONTEXTO.md](CONTEXTO.md) | Explicación | Contexto AS-IS y diseño Vía 2 M365; la implementación vigente es Express + React + Supabase + k3s | 2026-11-10 | [`ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md) y [`PLAN_PRODUCTO_PROFESIONAL.md`](../producto/PLAN_PRODUCTO_PROFESIONAL.md) |
| [REQUERIMIENTOS_MVP.md](REQUERIMIENTOS_MVP.md) | Referencia | Contrato de la API Go; el backend vigente es Express | 2026-11-10 | [`backend/README.md`](../../backend/README.md) y [`ARQUITECTURA.md`](../arquitectura/ARQUITECTURA.md) |

---

## Cómo archivar

1. Mueve el archivo a `docs/archivo/`.
2. Agrega una fila en esta tabla.
3. Actualiza los enlaces entrantes.
4. Marca el documento con `Estado: Archivado`.
5. Ejecuta `pnpm docs:check`.

Ver [`docs/_meta/GUIA_DOCUMENTACION.md`](../_meta/GUIA_DOCUMENTACION.md) para el proceso completo.
