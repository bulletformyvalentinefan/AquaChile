-- Vista global de auditoría: ordenar por fecha sin recorrer toda la tabla.
create index if not exists eventos_auditoria_creado_idx
  on public.eventos_auditoria (creado_en desc);
