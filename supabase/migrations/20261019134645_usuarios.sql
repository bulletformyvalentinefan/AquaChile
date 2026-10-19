-- 0002 · Usuarios internos y helpers de rol
-- El rol se resuelve siempre desde esta tabla, nunca desde user_metadata.
-- ============================================================================

create table if not exists public.usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  nombre text not null,
  rol rol_usuario not null default 'analista',
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists usuarios_updated on public.usuarios;
create trigger usuarios_updated
before update on public.usuarios
for each row execute function public.set_updated_at();

-- Rol real de la sesión. SECURITY DEFINER evita recursión en las políticas.
create or replace function public.rol_actual() returns rol_usuario
language sql stable security definer set search_path = public as $$
  select rol from public.usuarios where id = auth.uid() and activo
$$;

create or replace function public.tiene_rol(variadic roles rol_usuario[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select rol = any(roles) from public.usuarios where id = auth.uid() and activo),
    false
  )
$$;

-- Provisiona el perfil interno cuando el usuario ya existe en Supabase Auth.
-- No crea el usuario en Auth (eso lo hace la administración o un job).
create or replace function public.provisionar_usuario(
  p_email text,
  p_nombre text,
  p_rol rol_usuario
) returns public.usuarios
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_usuario public.usuarios;
begin
  select id into v_id from auth.users where email = p_email;
  if v_id is null then
    raise exception 'No existe usuario de Auth con email %', p_email using errcode = 'P0002';
  end if;

  insert into public.usuarios (id, email, nombre, rol, activo)
  values (v_id, p_email, p_nombre, p_rol, true)
  on conflict (id) do update
    set email = excluded.email,
        nombre = excluded.nombre,
        rol = excluded.rol,
        activo = true
  returning * into v_usuario;

  return v_usuario;
end;
$$;
