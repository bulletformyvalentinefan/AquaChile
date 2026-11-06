-- Búsquedas insensibles a tildes (ej: "perez" encuentra "Pérez").
create extension if not exists unaccent with schema extensions;
