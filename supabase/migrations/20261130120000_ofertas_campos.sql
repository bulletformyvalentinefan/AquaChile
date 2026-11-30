-- Campos de publicación de la oferta que exige el portal público.
alter table public.requisiciones
  add column ubicacion text not null default '',
  add column modalidad text not null default 'presencial'
    check (modalidad in ('presencial', 'hibrida', 'remota')),
  add column funciones text not null default '',
  add column requisitos text not null default '',
  add column beneficios text not null default '',
  add column sueldo_rango text not null default '',
  add column fecha_publicacion timestamptz;

-- Las ofertas ya publicadas conservan su fecha de creación como fecha de publicación.
update public.requisiciones
   set fecha_publicacion = creado_en
 where estado = 'publicada';
