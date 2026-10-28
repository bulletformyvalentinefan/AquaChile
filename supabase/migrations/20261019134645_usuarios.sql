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
CREATE OR REPLACE FUNCTION public.provisionar_usuario(
  p_email text,
  p_nombre text,
  p_rol rol_usuario
) RETURNS public.usuarios
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE
  v_id uuid;
  v_usuario public.usuarios;
BEGIN
  SELECT id INTO v_id FROM auth.users WHERE email = p_email;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'No existe usuario de Auth con email %', p_email USING errcode = 'P0002';
  END IF;

  INSERT INTO public.usuarios (id, email, nombre, rol, activo)
  VALUES (v_id, p_email, p_nombre, p_rol, true)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        nombre = EXCLUDED.nombre,
        rol = EXCLUDED.rol,
        activo = true
  RETURNING * INTO v_usuario;

  RETURN v_usuario;
END;
$$;