-- Fase 2 M365: los documentos viven en SharePoint; Postgres guarda solo metadatos.
-- `url` reutiliza el enlace (SharePoint o externo); `item_id` referencia el item de Graph.
alter table public.documentos
  add column proveedor text not null default 'base' check (proveedor in ('base', 'sharepoint')),
  add column item_id text;

alter table public.documentos drop column contenido;
