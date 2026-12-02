-- Control diario atómico del worker de correo (hay 2 réplicas de la API).

create table if not exists public.mensajes_control (
  id        integer primary key default 1 check (id = 1),
  dia       date not null default ((now() at time zone 'America/Santiago')::date),
  enviados  integer not null default 0 check (enviados >= 0)
);

insert into public.mensajes_control (id) values (1)
on conflict (id) do nothing;

alter table public.mensajes_control enable row level security;
