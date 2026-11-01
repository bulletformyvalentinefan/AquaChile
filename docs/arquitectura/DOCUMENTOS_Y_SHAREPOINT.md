# Documentos, CV y SharePoint — estado y plan

> **Estado:** pendiente de implementación.
> **Fecha:** 2026-10-31.
> **Objetivo:** dejar explícito qué falta para subir CVs, crear documentos, extraer texto y, más adelante, integrar SharePoint/Microsoft Graph.

## 1. Lo que existe hoy

| Funcionalidad | Estado |
|---|---|
| Subir CV como archivo | ❌ No existe |
| Guardar CV en Storage | ❌ No existe |
| Tabla `documentos` | ❌ No existe |
| Extraer texto del CV | ❌ No existe |
| Carpetas por candidato | ❌ No existe |
| Copiar plantillas Word/Excel | ❌ No existe |
| Planner / Teams / Exchange | ❌ No existe |
| SharePoint / Microsoft Graph | ❌ No existe |
| Asistente con CV real | ⚠️ Solo fixture sintético de Lucas |

El formulario público pide un **enlace opcional** al CV (`cvUrl`); no sube archivos.
El backend guarda `postulaciones.cv_url`, no un documento.
El asistente usa `backend/src/modules/asistente/cvDemo.ts`, un CV ficticio para la demo.

## 2. Capa A — Documentos en la app actual

Se puede implementar sin SharePoint.

### Flujo

```
Formulario
  → POST multipart /api/documentos
  → validar MIME, extensión y tamaño
  → guardar en bucket privado
  → registrar metadata en documentos
  → extraer texto (PDF/DOCX)
  → guardar texto_extraido
  → el asistente lee texto_extraido
```

### Tabla propuesta

```sql
create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid null references public.solicitudes(id),
  postulacion_id uuid null references public.postulaciones(id),
  candidato_id uuid null references public.candidatos(id),
  tipo text not null check (tipo in ('cv', 'descriptor', 'informe', 'transcripcion', 'notas')),
  storage_provider text not null default 'supabase',
  storage_path text not null,
  nombre_original text not null,
  mime text not null,
  bytes integer not null,
  texto_extraido text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'procesado', 'error')),
  creado_por uuid null references public.usuarios(id),
  creado_en timestamptz not null default now(),
  deleted_at timestamptz
);
```

### Almacenamiento

Abstracción:

```ts
interface DocumentoStorage {
  subir(archivo: Buffer, ruta: string, mime: string): Promise<void>;
  urlFirmada(ruta: string, segundos: number): Promise<string>;
  descargar(ruta: string): Promise<Buffer>;
  eliminar(ruta: string): Promise<void>;
  crearCarpeta?(ruta: string): Promise<void>;
  copiarPlantilla?(origen: string, destino: string): Promise<void>;
}
```

Implementaciones:

- `SupabaseStorage` → demo y primera versión.
- `SharePointStorage` → Vía 2, con Microsoft Graph.

### Extracción de texto

- PDF: `pdf-parse`.
- DOCX: `mammoth`.
- DOC binario antiguo: rechazar o convertir; no prometer soporte.
- Guardar `texto_extraido` y `estado`.

### Asistente

El contexto debe salir de `documentos`, no del fixture:

```ts
const cv = await repoDocumentos.obtenerTexto(solicitudId, 'cv');
```

El fixture `cvDemo.ts` queda solo para tests y demo.

### Seguridad

- Bucket privado, sin URLs públicas.
- URLs firmadas de corta duración.
- Límite de tamaño y tipo.
- Validación real del MIME (no confiar en la extensión).
- Antivirus/ClamAV en producción.
- RLS y alcance por rol.
- Retención y borrado lógico.
- Logs sin contenido del CV.

## 3. Capa B — SharePoint / Microsoft Graph

### Alcance

- Crear carpeta `/Reclutamiento/[Año-Mes]/[Candidato_Cargo]/`.
- Subir CV y descriptor.
- Copiar plantillas Excel/Word por familia.
- Crear tarea en Planner.
- Crear evento de Teams con reunión online.
- Leer transcripción VTT.
- Escribir celdas del Excel del informe.
- Enviar correo por Exchange.
- Registrar IDs y auditoría.

### Requisitos

- Tenant de Microsoft 365 de AquaChile.
- App registration en Entra ID.
- Consentimiento de administrador.
- Permisos mínimos:
  - `Sites.Selected` o `Files.ReadWrite.All`/`Sites.ReadWrite.All`.
  - `Tasks.ReadWrite.All`.
  - `Calendars.ReadWrite`.
  - `OnlineMeetingTranscript.Read.All` + application access policy.
  - `Mail.Send` + application access policy.
- Sandbox para validar Graph, Conditional Access y DLP.
- Revisión de seguridad de AquaChile.

### Restricciones conocidas

- Excel no acepta app-only para escribir rangos; requiere OBO delegado o edición server-side del `.xlsx`.
- Planner no tiene change notifications ni delta de tareas en v1.0; sync por polling.
- Las transcripciones de Teams solo existen después de la reunión.
- `Sites.Selected` puede no cubrir todos los endpoints; validar en sandbox.

## 4. Fases

| Fase | Entregable | Dependencia |
|---|---|---|
| F1 | Subida de CV a Supabase Storage + tabla `documentos` | Ninguna |
| F2 | Extracción de texto y uso en el asistente | F1 |
| F3 | UI de documentos en la ficha | F1 |
| F4 | Adaptador SharePoint/Graph: carpetas, CV, plantillas | Tenant + app registration |
| F5 | Planner, Teams, Exchange, Excel | F4 |
| F6 | RLS, antivirus, retención, auditoría | F1–F5 |

## 5. Decisiones pendientes

1. ¿Supabase Storage ahora o esperar SharePoint?
2. ¿Aceptamos PDF/DOCX y rechazamos `.doc` binario?
3. ¿Quién aprueba la retención y el borrado de CVs?
4. ¿La subida de CV será obligatoria en la postulación o se mantiene el enlace opcional?
5. ¿El asistente podrá leer CVs reales en demo o solo fixtures hasta tener ZDR?
