# Documentos, CV y SharePoint — estado y plan

> **Estado:** documentos implementados en PostgreSQL; Storage y SharePoint pendientes.
> **Última actualización:** 2026-11-05.

Este documento separa lo que ya funciona en el MVP de lo que pertenece a la integración futura con Microsoft 365.

## 1. Lo que existe hoy

| Funcionalidad | Estado |
|---|---|
| Subir CV, entrevista e informe desde la consola interna | Implementado. |
| Guardar el binario en la base de datos (`documentos.contenido`) | Implementado. |
| Descarga autenticada por sesión | Implementado. |
| Extraer texto de PDF, Word y Excel | Implementado. |
| Carpetas por responsable, mes y postulante | Implementado en `/archivos`. |
| Enlace de CV en la postulación pública | Implementado como `cv_url`; no sube archivo. |
| Supabase Storage y URLs firmadas | Pendiente. |
| Retención, anonimización y purga | Pendiente. |
| SharePoint, Planner, Teams y Exchange | Hoja de ruta M365. |

### Flujo actual

1. El usuario abre `/archivos` o `/archivos/:solicitudId`.
2. Sube un archivo por tipo: `.pdf` para CV, `.doc`/`.docx` para entrevista y `.xls`/`.xlsx` para informe.
3. El backend valida extensión, MIME y tamaño máximo de 5 MB.
4. Guarda el binario en `documentos` y extrae el texto cuando el formato lo permite.
5. La descarga exige sesión y pasa por `/api/documentos/:id/download`.

### Limitación

El binario vive en `bytea` dentro de PostgreSQL. Es privado y funcional para la demo, pero no reemplaza un bucket de objetos ni una política de retención.

```sql
-- Resumen del modelo vigente
documentos(
  id uuid primary key,
  solicitud_id uuid references solicitudes(id),
  tipo text check (tipo in ('cv', 'entrevista', 'informe')),
  nombre_original text,
  mime text,
  bytes integer,
  contenido bytea,
  url text,
  texto_extraido text,
  creado_por uuid references usuarios(id),
  creado_en timestamptz,
  actualizado_en timestamptz
)
```

## 2. Qué falta para producción

| Brecha | Criterio de cierre |
|---|---|
| Bucket privado | Migrar `contenido` a Supabase Storage y guardar solo la ruta. |
| URLs firmadas | Descargar con expiración corta, sin exponer el bucket. |
| Retención | Job de purga y anonimización según el tipo de documento. |
| Antivirus | Validar archivos antes de persistirlos. |
| Auditoría | Registrar quién sube o descarga cada documento. |
| SharePoint | Copiar plantillas y carpetas vía Microsoft Graph. |

## 3. Integración M365 (hoja de ruta)

La integración real se diseña en [`docs/producto-m365/PRODUCTO_M365.md`](../producto-m365/PRODUCTO_M365.md). Allí se definen:

- SharePoint como biblioteca documental y Graph como API.
- Worker de sincronización e idempotencia.
- Copia de plantillas Word/Excel por familia de cargo.
- Permisos y auditoría del tenant.

No forma parte del MVP desplegado ni de la evaluación del Parcial 2.

## 4. Reglas

1. No subir CV, informes ni antecedentes reales.
2. No desactivar la validación TLS ni exponer documentos sin sesión.
3. No usar `service_role` ni claves privilegiadas en el frontend.
4. Mantener los límites de tamaño y formato en backend y frontend.
