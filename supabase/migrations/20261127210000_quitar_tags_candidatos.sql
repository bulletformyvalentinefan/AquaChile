-- El banco de talentos se retiró: los tags de candidatos ya no tienen uso.
drop index if exists public.candidatos_tags_idx;
alter table public.candidatos drop column if exists tags;
