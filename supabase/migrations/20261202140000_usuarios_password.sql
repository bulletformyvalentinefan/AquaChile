-- Contraseña local para los usuarios internos (scrypt). Los usuarios demo
-- se eliminan en producción y se crean con backend/scripts/crear-usuario.mjs.

alter table public.usuarios
  add column if not exists password_hash text;
