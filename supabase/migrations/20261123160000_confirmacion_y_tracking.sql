-- Confirmación de asistencia, tracking de entrega de Brevo y deduplicación.

alter table public.solicitudes
  add column if not exists confirmacion text not null default 'pendiente'
    check (confirmacion in ('pendiente', 'confirmada', 'rechazada', 'reagendar'));

alter table public.mensajes
  add column if not exists proveedor_id text,
  add column if not exists entrega_estado text,
  add column if not exists entrega_en timestamptz,
  add column if not exists eventos jsonb not null default '[]'::jsonb,
  add column if not exists clave text;

create index if not exists mensajes_proveedor_idx on public.mensajes (proveedor_id);
create unique index if not exists mensajes_clave_idx on public.mensajes (clave) where clave is not null;

-- Los rebotes duros y las quejas no vuelven a recibir correo.
create table if not exists public.correos_bloqueados (
  correo    text primary key,
  motivo    text not null default '',
  creado_en timestamptz not null default now()
);

alter table public.correos_bloqueados enable row level security;
