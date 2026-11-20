-- Fase 3: sync (delta SharePoint) y texto de transcripción para la IA.
alter table public.solicitudes add column transcript_text text;
alter table public.workspace_m365 add column delta_link text;
