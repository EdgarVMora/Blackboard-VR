-- Pizarra MR: tabla y almacén privados para los bocetos.
-- Ejecutar una sola vez en Supabase → SQL Editor. Si algo falla, no se aplica nada.
begin;

-- 1. Ficha de cada boceto. La imagen vive en el almacén; aquí va su ruta.
create table public.sketches (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  title text not null check (char_length(title) between 1 and 200),
  image_path text not null unique,
  -- La ruta siempre apunta a la carpeta del dueño.
  constraint image_path_matches_owner check (image_path = user_id::text || '/' || id::text || '.png')
);
create index sketches_user_id_idx on public.sketches (user_id);

-- 2. Sin sesión no hay acceso. Con sesión, solo ver y crear (ni editar ni borrar).
alter table public.sketches enable row level security;
revoke all on table public.sketches from anon, authenticated;
grant select, insert on table public.sketches to authenticated;

-- 3. Cada persona ve y crea únicamente lo suyo.
create policy "Ver mis bocetos" on public.sketches
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Crear mis bocetos" on public.sketches
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- 4. Almacén privado: solo PNG de hasta 10 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sketches', 'sketches', false, 10485760, array['image/png']);

-- 5. Los archivos se guardan y se leen solo dentro de la carpeta propia.
create policy "Subir mis imagenes" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'sketches'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Ver mis imagenes" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'sketches'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
