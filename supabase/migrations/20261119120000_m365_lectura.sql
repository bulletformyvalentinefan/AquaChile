-- Fase 1 M365: workspace para lectura de Planner, SharePoint y Teams.
-- Los secretos de la app viven en variables de entorno, nunca en la base.
-- shortcut: una sola fila (id = 1); migrar a workspaces_microsoft cuando
-- exista más de un tenant, sitio o plan.
create table public.workspace_m365 (
  id               smallint primary key default 1 check (id = 1),
  nombre           text not null,
  tenant_dominio   text not null,
  site_id          text not null,
  drive_id         text not null,
  planner_group_id text,
  planner_plan_id  text,
  organizer_id     text,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);

alter table public.workspace_m365 enable row level security;
