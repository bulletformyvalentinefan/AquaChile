# Documentos, CV y SharePoint — estado actual

> **Estado:** Vigente
> **Tipo:** Explicación
> **Dueño:** Jeremy
> **Última revisión:** 2026-11-24
> **Implementado en:** `backend/src/modules/documentos/`, `backend/src/modules/m365/`, `frontend/src/pages/ArchivosPage.tsx`
> **Reemplaza / Reemplazado por:** —

Este documento describe cómo se guardan y consultan los documentos después de la migración a SharePoint.

## 1. Lo que existe hoy

| Funcionalidad | Estado |
|---|---|
| Subir CV, entrevista e informe desde la consola interna | Implementado. |
| Crear la carpeta de la solicitud en SharePoint | Implementado; se crea automáticamente al aceptar la postulación. |
| Guardar solo metadatos en PostgreSQL | Implementado. |
| Extraer texto de PDF, Word y Excel | Implementado. |
| Descarga con sesión que redirige al enlace de SharePoint | Implementado. |
| Carpeta `Evaluador/Año/Mes/Nombre - Cargo`, visible en `/archivos` | Implementado. |
| Navegador único de la biblioteca real de SharePoint | Implementado. |
| CV en la postulación pública | Implementado: se sube el PDF (obligatorio, máx. 5 MB) a `Postulaciones pendientes/AAAA-MM/<Nombre> - <uuid8>/`. Al aceptar, se mueve a la carpeta del candidato. |
| Informes Excel manuales y asistidos por IA | Implementado; se generan y suben a SharePoint. |
| Retención, anonimización y auditoría de accesos | Pendiente. |

### Flujo actual

1. En el portal público el postulante adjunta su CV en PDF (obligatorio, máximo 5 MB). El backend crea una carpeta `Postulaciones pendientes/AAAA-MM/<Nombre> - <uuid8>/` y deja el CV dentro, vinculado a la postulación.
2. Al aceptar la postulación, el CV se mueve a la carpeta `Evaluador/Año/Mes/Nombre - Cargo` y se registra en `documentos`.
3. El usuario interno abre `/archivos` o `/archivos/:solicitudId`.
4. Sube un archivo por tipo: `.pdf` para CV, `.doc`/`.docx` para entrevista y `.xls`/`.xlsx` para informe.
5. El backend valida extensión, MIME y tamaño máximo de 5 MB.
6. Crea la ruta `Evaluador/Año/Mes/Nombre - Cargo` si no existe y sube el archivo con Microsoft Graph.
7. Extrae el texto cuando el formato lo permite y guarda los metadatos en `documentos`.
8. La descarga exige sesión. Si el documento tiene `item_id`, el backend pide el binario a Graph y lo entrega con `Content-Disposition: attachment`; los documentos antiguos sin `item_id` redirigen a SharePoint.

La carpeta se guarda en `solicitudes.sharepoint_folder_id`, `sharepoint_folder_url` y `sharepoint_folder_path`; el documento guarda `url`, `proveedor = 'sharepoint'` e `item_id` de Graph.

```sql
-- Resumen del modelo vigente
documentos(
  id uuid primary key,
  solicitud_id uuid references solicitudes(id),
  tipo text check (tipo in ('cv', 'entrevista', 'informe')),
  nombre_original text,
  mime text,
  bytes integer,
  url text,
  proveedor text check (proveedor in ('base', 'sharepoint')),
  item_id text,
  texto_extraido text,
  creado_por uuid references usuarios(id),
  creado_en timestamptz,
  actualizado_en timestamptz
)
```

## 2. Qué falta para producción

| Brecha | Criterio de cierre |
|---|---|
| Retención | Job de purga y anonimización según el tipo de documento. |
| Auditoría | Registrar quién sube, descarga o genera cada documento. |
| Antivirus | Validar archivos antes de subirlos a SharePoint. |
| Delta | Importar los cambios de SharePoint a Postgres; hoy solo se avanza el cursor. |
| Permisos | Validar `Sites.Selected` o la excepción aprobada por TI. |

### Datos sintéticos y archivos

`supabase/seed.sql` crea personas, cargos, perfiles, requisiciones, procesos y postulaciones; **no** inserta documentos falsos. Después:

- `backend/scripts/cvs-demo.mjs` genera los CV PDF y los sube por la API real; los CV de postulaciones pendientes/rechazadas van a `Postulaciones pendientes/AAAA-MM/<Nombre> - <uuid8>/`. También genera los informes Excel de los procesos finalizados.
- `backend/scripts/verificar-demo.mjs` comprueba que cada documento tenga `item_id`, URL y bytes, y que los archivos existan en SharePoint.
- `backend/scripts/limpiar-sharepoint.mjs` lista el contenido y lo mueve a la papelera con `--aplicar`.

## 3. Relación con Microsoft 365

La integración completa se diseña en [`docs/producto-m365/PRODUCTO_M365.md`](../producto-m365/PRODUCTO_M365.md) y su estado implementado está en la §22. El pipeline de informes está en [`MOTOR_INFORME_IA.md`](../producto-m365/MOTOR_INFORME_IA.md).

## 4. Reglas

1. No subir CV, informes ni antecedentes reales.
2. No desactivar la validación TLS ni exponer documentos sin sesión.
3. No usar `service_role` ni claves privilegiadas en el frontend.
4. Mantener los límites de tamaño y formato en backend y frontend.
