-- ============================================================
-- KaiGram — esquema de base de datos para Supabase
-- Pega todo este archivo en Supabase → SQL Editor → Run.
-- Es idempotente: puedes ejecutarlo más de una vez sin romper nada.
-- ============================================================

-- ---------- Tablas ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  full_name text default '',
  bio text default '',
  avatar_url text default '',
  created_at timestamptz default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  image_url text not null,
  caption text default '',
  created_at timestamptz default now()
);

create table if not exists public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  text text not null,
  created_at timestamptz default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists comments_post_id_idx on public.comments (post_id);

-- ---------- Perfil automático al registrarse ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', 'user_' || substr(new.id::text, 1, 8)),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Seguridad (RLS) ----------
alter table public.profiles enable row level security;
alter table public.posts    enable row level security;
alter table public.likes    enable row level security;
alter table public.comments enable row level security;
alter table public.follows  enable row level security;

-- Perfiles: lectura pública; cada uno crea/edita solo el suyo.
drop policy if exists "profiles: lectura pública" on public.profiles;
create policy "profiles: lectura pública" on public.profiles for select using (true);
drop policy if exists "profiles: crear el propio" on public.profiles;
create policy "profiles: crear el propio" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles: editar el propio" on public.profiles;
create policy "profiles: editar el propio" on public.profiles for update using (auth.uid() = id);

-- Publicaciones: lectura pública; publicar/borrar solo las propias.
drop policy if exists "posts: lectura pública" on public.posts;
create policy "posts: lectura pública" on public.posts for select using (true);
drop policy if exists "posts: publicar como uno mismo" on public.posts;
create policy "posts: publicar como uno mismo" on public.posts for insert with check (auth.uid() = user_id);
drop policy if exists "posts: borrar las propias" on public.posts;
create policy "posts: borrar las propias" on public.posts for delete using (auth.uid() = user_id);

-- Me gusta: lectura pública; dar/quitar solo los propios.
drop policy if exists "likes: lectura pública" on public.likes;
create policy "likes: lectura pública" on public.likes for select using (true);
drop policy if exists "likes: dar como uno mismo" on public.likes;
create policy "likes: dar como uno mismo" on public.likes for insert with check (auth.uid() = user_id);
drop policy if exists "likes: quitar los propios" on public.likes;
create policy "likes: quitar los propios" on public.likes for delete using (auth.uid() = user_id);

-- Comentarios: lectura pública; comentar/borrar solo los propios.
drop policy if exists "comments: lectura pública" on public.comments;
create policy "comments: lectura pública" on public.comments for select using (true);
drop policy if exists "comments: comentar como uno mismo" on public.comments;
create policy "comments: comentar como uno mismo" on public.comments for insert with check (auth.uid() = user_id);
drop policy if exists "comments: borrar los propios" on public.comments;
create policy "comments: borrar los propios" on public.comments for delete using (auth.uid() = user_id);

-- Seguidores: lectura pública; seguir/dejar de seguir solo como uno mismo.
drop policy if exists "follows: lectura pública" on public.follows;
create policy "follows: lectura pública" on public.follows for select using (true);
drop policy if exists "follows: seguir como uno mismo" on public.follows;
create policy "follows: seguir como uno mismo" on public.follows for insert with check (auth.uid() = follower_id);
drop policy if exists "follows: dejar de seguir como uno mismo" on public.follows;
create policy "follows: dejar de seguir como uno mismo" on public.follows for delete using (auth.uid() = follower_id);

-- ---------- Storage: bucket público para las fotos ----------
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

drop policy if exists "post-images: lectura pública" on storage.objects;
create policy "post-images: lectura pública" on storage.objects
  for select using (bucket_id = 'post-images');

-- Escritura solo dentro de la carpeta con el UUID del propio usuario:
-- la app sube a rutas del tipo <uuid-del-usuario>/<timestamp>.jpg
drop policy if exists "post-images: subir autenticado" on storage.objects;
create policy "post-images: subir autenticado" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "post-images: borrar las propias" on storage.objects;
create policy "post-images: borrar las propias" on storage.objects
  for delete to authenticated using (bucket_id = 'post-images' and owner = auth.uid());
