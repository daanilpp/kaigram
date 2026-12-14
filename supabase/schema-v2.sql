-- ============================================================
-- Qrew — migración v2 para Supabase (sobre schema.sql v1)
-- Pega todo este archivo en Supabase → SQL Editor → Run.
-- Es idempotente: puede ejecutarse más de una vez sin duplicar
-- tablas, columnas, políticas, triggers ni entradas de realtime.
--
-- Añade: cuentas privadas con solicitudes de seguimiento, tipos
-- de publicación (foto/texto/actividad/reseña/evento), guardados,
-- historias y destacadas, mensajería privada y de grupo,
-- asistentes a eventos, notificaciones y suscripciones push.
-- ============================================================

-- ============================================================
-- 1. Columnas nuevas en tablas existentes
-- ============================================================

alter table public.profiles
  add column if not exists cover_url  text    not null default '',
  add column if not exists website    text    not null default '',
  add column if not exists is_private boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

-- Los follows existentes nacen 'accepted' gracias al default inicial;
-- después el default pasa a 'pending' y un trigger (sección 4) decide
-- el estado real según si la cuenta seguida es privada o no.
alter table public.follows
  add column if not exists status text not null default 'accepted';
alter table public.follows
  alter column status set default 'pending';

alter table public.posts
  alter column image_url drop not null,
  add column if not exists post_type  text        not null default 'photo',
  add column if not exists body       text        not null default '',
  add column if not exists title      text        not null default '',
  add column if not exists location   text        not null default '',
  add column if not exists metadata   jsonb       not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

-- Restricciones de valores (idempotentes vía pg_constraint).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'follows_status_check') then
    alter table public.follows
      add constraint follows_status_check check (status in ('pending', 'accepted'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'posts_post_type_check') then
    alter table public.posts
      add constraint posts_post_type_check
      check (post_type in ('photo', 'text', 'activity', 'review', 'event'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'posts_metadata_object_check') then
    alter table public.posts
      add constraint posts_metadata_object_check
      check (jsonb_typeof(metadata) = 'object');
  end if;
end $$;

create index if not exists profiles_username_idx   on public.profiles (username);
create index if not exists posts_user_created_idx  on public.posts (user_id, created_at desc);
create index if not exists posts_type_created_idx  on public.posts (post_type, created_at desc);
create index if not exists follows_following_idx   on public.follows (following_id, status);
create index if not exists follows_follower_idx    on public.follows (follower_id, status);
create index if not exists likes_post_idx          on public.likes (post_id);

-- ============================================================
-- 2. Tablas nuevas
-- ============================================================

-- Publicaciones guardadas por cada usuario.
create table if not exists public.saves (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id)    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists saves_post_idx on public.saves (post_id);

-- Historias: caducan a las 24 h salvo que estén en una destacada.
create table if not exists public.stories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  image_url  text,
  body       text not null default '',
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (image_url is not null or body <> ''),
  check (jsonb_typeof(metadata) = 'object'),
  check (expires_at > created_at)
);
create index if not exists stories_user_expires_idx on public.stories (user_id, expires_at desc);

-- Destacadas (colecciones permanentes de historias).
create table if not exists public.highlights (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  title      text not null default '',
  cover_url  text not null default '',
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists highlights_user_idx on public.highlights (user_id, position);

create table if not exists public.highlight_stories (
  highlight_id uuid not null references public.highlights (id) on delete cascade,
  story_id     uuid not null references public.stories (id)    on delete cascade,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  primary key (highlight_id, story_id)
);
create index if not exists highlight_stories_story_idx on public.highlight_stories (story_id);

-- Conversaciones privadas (direct) y de grupo (group).
create table if not exists public.conversations (
  id              uuid primary key default gen_random_uuid(),
  type            text not null default 'direct' check (type in ('direct', 'group')),
  title           text not null default '',
  avatar_url      text not null default '',
  created_by      uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  last_message_at timestamptz
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id)      on delete cascade,
  role            text not null default 'member' check (role in ('member', 'admin')),
  joined_at       timestamptz not null default now(),
  last_read_at    timestamptz,
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members (user_id);

create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id)      on delete cascade,
  body            text not null default '',
  image_url       text,
  reply_to_id     uuid references public.messages (id) on delete set null,
  created_at      timestamptz not null default now(),
  edited_at       timestamptz,
  check (body <> '' or image_url is not null)
);
create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at desc);

-- Asistentes a eventos (publicaciones con post_type = 'event').
create table if not exists public.event_attendees (
  post_id    uuid not null references public.posts (id)    on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'going' check (status in ('going', 'interested', 'maybe')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists event_attendees_user_idx on public.event_attendees (user_id);

-- Notificaciones: las crean solo los triggers (security definer);
-- el cliente no tiene permiso de INSERT sobre esta tabla.
create table if not exists public.notifications (
  id              uuid primary key default gen_random_uuid(),
  recipient_id    uuid not null references public.profiles (id)      on delete cascade,
  actor_id        uuid references public.profiles (id)               on delete cascade,
  type            text not null check (type in (
                    'like', 'comment', 'follow', 'follow_request',
                    'follow_accepted', 'event_join', 'message')),
  post_id         uuid references public.posts (id)                   on delete cascade,
  comment_id      uuid references public.comments (id)                on delete cascade,
  conversation_id uuid references public.conversations (id)           on delete cascade,
  message_id      uuid references public.messages (id)                on delete cascade,
  data            jsonb not null default '{}'::jsonb,
  is_read         boolean not null default false,
  read_at         timestamptz,
  created_at      timestamptz not null default now(),
  check (jsonb_typeof(data) = 'object')
);
create index if not exists notifications_recipient_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (recipient_id) where not is_read;

-- Suscripciones Web Push (una por dispositivo/navegador y usuario).
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null,
  p256dh     text not null,
  auth       text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

-- ============================================================
-- 3. Funciones helper (security definer: leen sin pasar por RLS
--    para no crear recursión entre políticas)
-- ============================================================

-- ¿Puede el usuario actual ver el contenido de `target`?
-- Sí si la cuenta es pública, si es él mismo o si es un seguidor aceptado.
create or replace function public.can_view_user(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = target
      and (
        not p.is_private
        or auth.uid() = p.id
        or exists (
          select 1 from public.follows f
          where f.follower_id = auth.uid()
            and f.following_id = p.id
            and f.status = 'accepted'
        )
      )
  );
$$;

-- ¿Puede el usuario actual ver esta publicación?
create or replace function public.can_view_post(target_post uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = target_post
      and public.can_view_user(p.user_id)
  );
$$;

-- ¿Es privada esta cuenta? (para decidir el estado de un follow)
create or replace function public.is_private_user(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_private from public.profiles p where p.id = target), true);
$$;

-- ¿Es esta publicación un evento?
create or replace function public.is_event_post(target_post uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts p
    where p.id = target_post and p.post_type = 'event'
  );
$$;

-- ¿Está esta historia guardada en alguna destacada?
-- (helper para no crear un ciclo de políticas stories ↔ highlight_stories)
create or replace function public.is_story_highlighted(target_story uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.highlight_stories hs where hs.story_id = target_story
  );
$$;

-- ¿Participa el usuario actual en esta conversación?
create or replace function public.is_conversation_member(target_conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members m
    where m.conversation_id = target_conversation
      and m.user_id = auth.uid()
  );
$$;

-- ¿Es admin de la conversación o quien la creó?
create or replace function public.is_conversation_admin(target_conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = target_conversation and c.created_by = auth.uid()
  ) or exists (
    select 1 from public.conversation_members m
    where m.conversation_id = target_conversation
      and m.user_id = auth.uid()
      and m.role = 'admin'
  );
$$;

-- ============================================================
-- 4. Triggers
-- ============================================================

-- updated_at automático.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

drop trigger if exists highlights_set_updated_at on public.highlights;
create trigger highlights_set_updated_at
  before update on public.highlights
  for each row execute function public.set_updated_at();

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

drop trigger if exists push_subscriptions_set_updated_at on public.push_subscriptions;
create trigger push_subscriptions_set_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

-- El estado de un follow lo decide el servidor, no el cliente:
-- cuenta pública → 'accepted'; cuenta privada → 'pending'.
create or replace function public.set_follow_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.status := case when public.is_private_user(new.following_id)
                     then 'pending' else 'accepted' end;
  return new;
end;
$$;

drop trigger if exists follows_set_status on public.follows;
create trigger follows_set_status
  before insert on public.follows
  for each row execute function public.set_follow_status();

-- Un follow solo puede pasar de 'pending' a 'accepted' y sus
-- participantes/fecha son inmutables (evita auto-aceptarse vía UPDATE:
-- la política de UPDATE además exige ser el usuario seguido).
create or replace function public.guard_follow_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.follower_id  <> old.follower_id
     or new.following_id <> old.following_id
     or new.created_at   <> old.created_at then
    raise exception 'follows: campos inmutables';
  end if;
  if not (old.status = 'pending' and new.status = 'accepted') then
    raise exception 'follows: solo se puede aceptar una solicitud pendiente';
  end if;
  return new;
end;
$$;

drop trigger if exists follows_guard_update on public.follows;
create trigger follows_guard_update
  before update on public.follows
  for each row execute function public.guard_follow_update();

-- Si una cuenta pasa de privada a pública, sus solicitudes
-- pendientes se aceptan automáticamente.
create or replace function public.accept_pending_on_public()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_private and not new.is_private then
    update public.follows
       set status = 'accepted'
     where following_id = new.id and status = 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_accept_pending on public.profiles;
create trigger profiles_accept_pending
  after update of is_private on public.profiles
  for each row execute function public.accept_pending_on_public();

-- Inmutabilidad básica en publicaciones y mensajes.
create or replace function public.guard_post_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id or new.created_at <> old.created_at then
    raise exception 'posts: campos inmutables';
  end if;
  return new;
end;
$$;

drop trigger if exists posts_guard_update on public.posts;
create trigger posts_guard_update
  before update on public.posts
  for each row execute function public.guard_post_update();

create or replace function public.guard_message_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.conversation_id <> old.conversation_id
     or new.sender_id     <> old.sender_id
     or new.created_at    <> old.created_at then
    raise exception 'messages: campos inmutables';
  end if;
  if new.body is distinct from old.body
     or new.image_url is distinct from old.image_url then
    new.edited_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists messages_guard_update on public.messages;
create trigger messages_guard_update
  before update on public.messages
  for each row execute function public.guard_message_update();

-- En conversation_members, un miembro normal solo puede tocar su
-- last_read_at; cambiar roles o mover filas exige ser admin/creador.
create or replace function public.guard_member_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.conversation_id <> old.conversation_id
      or new.user_id <> old.user_id
      or new.role    <> old.role)
     and not public.is_conversation_admin(old.conversation_id) then
    raise exception 'conversation_members: solo un admin puede cambiar roles';
  end if;
  return new;
end;
$$;

drop trigger if exists conversation_members_guard_update on public.conversation_members;
create trigger conversation_members_guard_update
  before update on public.conversation_members
  for each row execute function public.guard_member_update();

-- Una notificación solo puede marcarse leída/no leída por su destinatario.
create or replace function public.guard_notification_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.recipient_id    <> old.recipient_id
     or new.actor_id        is distinct from old.actor_id
     or new.type            <> old.type
     or new.post_id         is distinct from old.post_id
     or new.comment_id      is distinct from old.comment_id
     or new.conversation_id is distinct from old.conversation_id
     or new.message_id      is distinct from old.message_id
     or new.data            <> old.data
     or new.created_at      <> old.created_at then
    raise exception 'notifications: solo se puede cambiar el estado de lectura';
  end if;
  if new.is_read and not old.is_read then
    new.read_at := coalesce(new.read_at, now());
  elsif not new.is_read then
    new.read_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_guard_update on public.notifications;
create trigger notifications_guard_update
  before update on public.notifications
  for each row execute function public.guard_notification_update();

-- ---------- Notificaciones automáticas ----------
-- Helper interno: nunca notifica a uno mismo de sus propias acciones.
create or replace function public.create_notification(
  p_recipient uuid,
  p_actor uuid,
  p_type text,
  p_post uuid default null,
  p_comment uuid default null,
  p_conversation uuid default null,
  p_message uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_recipient is null or p_recipient = p_actor then
    return;
  end if;
  insert into public.notifications
    (recipient_id, actor_id, type, post_id, comment_id, conversation_id, message_id)
  values
    (p_recipient, p_actor, p_type, p_post, p_comment, p_conversation, p_message);
end;
$$;

-- Like → dueño de la publicación.
create or replace function public.notify_on_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner from public.posts where id = new.post_id;
  perform public.create_notification(v_owner, new.user_id, 'like', new.post_id);
  return new;
end;
$$;

drop trigger if exists likes_notify on public.likes;
create trigger likes_notify
  after insert on public.likes
  for each row execute function public.notify_on_like();

-- Comentario → dueño de la publicación.
create or replace function public.notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner from public.posts where id = new.post_id;
  perform public.create_notification(v_owner, new.user_id, 'comment', new.post_id, new.id);
  return new;
end;
$$;

drop trigger if exists comments_notify on public.comments;
create trigger comments_notify
  after insert on public.comments
  for each row execute function public.notify_on_comment();

-- Follow nuevo → usuario seguido ('follow' o 'follow_request').
create or replace function public.notify_on_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.create_notification(
    new.following_id, new.follower_id,
    case when new.status = 'pending' then 'follow_request' else 'follow' end);
  return new;
end;
$$;

drop trigger if exists follows_notify on public.follows;
create trigger follows_notify
  after insert on public.follows
  for each row execute function public.notify_on_follow();

-- Solicitud aceptada → quien la pidió.
create or replace function public.notify_on_follow_accepted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'pending' and new.status = 'accepted' then
    perform public.create_notification(new.follower_id, new.following_id, 'follow_accepted');
  end if;
  return new;
end;
$$;

drop trigger if exists follows_notify_accepted on public.follows;
create trigger follows_notify_accepted
  after update of status on public.follows
  for each row execute function public.notify_on_follow_accepted();

-- Unirse a un evento → organizador (dueño de la publicación).
create or replace function public.notify_on_event_join()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner from public.posts where id = new.post_id;
  perform public.create_notification(v_owner, new.user_id, 'event_join', new.post_id);
  return new;
end;
$$;

drop trigger if exists event_attendees_notify on public.event_attendees;
create trigger event_attendees_notify
  after insert on public.event_attendees
  for each row execute function public.notify_on_event_join();

-- Mensaje → resto de participantes; y actualiza la conversación.
create or replace function public.notify_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid;
begin
  update public.conversations
     set last_message_at = new.created_at
   where id = new.conversation_id;

  for v_member in
    select user_id from public.conversation_members
     where conversation_id = new.conversation_id
       and user_id <> new.sender_id
  loop
    perform public.create_notification(
      v_member, new.sender_id, 'message', null, null, new.conversation_id, new.id);
  end loop;
  return new;
end;
$$;

drop trigger if exists messages_notify on public.messages;
create trigger messages_notify
  after insert on public.messages
  for each row execute function public.notify_on_message();

-- ============================================================
-- 5. Row Level Security
--    Regla general: el contenido de una cuenta privada solo lo
--    ven ella misma y sus seguidores aceptados (can_view_user);
--    los mensajes solo los participantes; cada uno modifica
--    solo lo suyo; las notificaciones solo su destinatario.
-- ============================================================

alter table public.profiles             enable row level security;
alter table public.posts                enable row level security;
alter table public.likes                enable row level security;
alter table public.comments             enable row level security;
alter table public.follows              enable row level security;
alter table public.saves                enable row level security;
alter table public.stories              enable row level security;
alter table public.highlights           enable row level security;
alter table public.highlight_stories    enable row level security;
alter table public.conversations        enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages             enable row level security;
alter table public.event_attendees      enable row level security;
alter table public.notifications        enable row level security;
alter table public.push_subscriptions   enable row level security;

-- ---------- profiles ----------
drop policy if exists "profiles: lectura pública" on public.profiles;
drop policy if exists "profiles: crear el propio" on public.profiles;
drop policy if exists "profiles: editar el propio" on public.profiles;
drop policy if exists "profiles: ver según privacidad" on public.profiles;
drop policy if exists "profiles: crear el propio v2" on public.profiles;
drop policy if exists "profiles: editar el propio v2" on public.profiles;
drop policy if exists "profiles: borrar el propio" on public.profiles;

-- La cabecera del perfil (usuario, avatar, bio) es visible para poder
-- encontrar la cuenta y solicitar seguirla, como en Instagram; el
-- contenido de una cuenta privada lo protegen las políticas del resto
-- de tablas (posts, historias, destacadas, likes, comentarios...).
create policy "profiles: ver según privacidad" on public.profiles
  for select using (true);
create policy "profiles: crear el propio v2" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles: editar el propio v2" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles: borrar el propio" on public.profiles
  for delete using (auth.uid() = id);

-- ---------- posts ----------
drop policy if exists "posts: lectura pública" on public.posts;
drop policy if exists "posts: publicar como uno mismo" on public.posts;
drop policy if exists "posts: borrar las propias" on public.posts;
drop policy if exists "posts: ver según privacidad" on public.posts;
drop policy if exists "posts: publicar como uno mismo v2" on public.posts;
drop policy if exists "posts: editar las propias" on public.posts;
drop policy if exists "posts: borrar las propias v2" on public.posts;

create policy "posts: ver según privacidad" on public.posts
  for select using (public.can_view_user(user_id));
create policy "posts: publicar como uno mismo v2" on public.posts
  for insert with check (auth.uid() = user_id);
create policy "posts: editar las propias" on public.posts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "posts: borrar las propias v2" on public.posts
  for delete using (auth.uid() = user_id);

-- ---------- likes ----------
drop policy if exists "likes: lectura pública" on public.likes;
drop policy if exists "likes: dar como uno mismo" on public.likes;
drop policy if exists "likes: quitar los propios" on public.likes;
drop policy if exists "likes: ver según privacidad" on public.likes;
drop policy if exists "likes: dar como uno mismo v2" on public.likes;
drop policy if exists "likes: quitar los propios v2" on public.likes;

create policy "likes: ver según privacidad" on public.likes
  for select using (public.can_view_post(post_id));
create policy "likes: dar como uno mismo v2" on public.likes
  for insert with check (auth.uid() = user_id and public.can_view_post(post_id));
create policy "likes: quitar los propios v2" on public.likes
  for delete using (auth.uid() = user_id);

-- ---------- comments ----------
drop policy if exists "comments: lectura pública" on public.comments;
drop policy if exists "comments: comentar como uno mismo" on public.comments;
drop policy if exists "comments: borrar los propios" on public.comments;
drop policy if exists "comments: ver según privacidad" on public.comments;
drop policy if exists "comments: comentar como uno mismo v2" on public.comments;
drop policy if exists "comments: editar los propios" on public.comments;
drop policy if exists "comments: borrar los propios v2" on public.comments;

create policy "comments: ver según privacidad" on public.comments
  for select using (public.can_view_post(post_id));
create policy "comments: comentar como uno mismo v2" on public.comments
  for insert with check (auth.uid() = user_id and public.can_view_post(post_id));
create policy "comments: editar los propios" on public.comments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "comments: borrar los propios v2" on public.comments
  for delete using (auth.uid() = user_id);

-- ---------- follows ----------
-- Visibles para los dos implicados y, si están aceptados, para quien
-- pueda ver la cuenta seguida. Solo el seguido acepta solicitudes;
-- pueden borrar el seguidor (dejar de seguir/cancelar) y el seguido
-- (eliminar seguidor/rechazar solicitud).
drop policy if exists "follows: lectura pública" on public.follows;
drop policy if exists "follows: seguir como uno mismo" on public.follows;
drop policy if exists "follows: dejar de seguir como uno mismo" on public.follows;
drop policy if exists "follows: ver implicados o aceptados" on public.follows;
drop policy if exists "follows: seguir como uno mismo v2" on public.follows;
drop policy if exists "follows: aceptar solicitudes propias" on public.follows;
drop policy if exists "follows: borrar como implicado" on public.follows;

create policy "follows: ver implicados o aceptados" on public.follows
  for select using (
    auth.uid() in (follower_id, following_id)
    or (status = 'accepted' and public.can_view_user(following_id))
  );
create policy "follows: seguir como uno mismo v2" on public.follows
  for insert with check (auth.uid() = follower_id);
create policy "follows: aceptar solicitudes propias" on public.follows
  for update using (auth.uid() = following_id and status = 'pending')
  with check (auth.uid() = following_id and status = 'accepted');
create policy "follows: borrar como implicado" on public.follows
  for delete using (auth.uid() in (follower_id, following_id));

-- ---------- saves (solo los propios) ----------
drop policy if exists "saves: ver los propios" on public.saves;
drop policy if exists "saves: guardar como uno mismo" on public.saves;
drop policy if exists "saves: quitar los propios" on public.saves;

create policy "saves: ver los propios" on public.saves
  for select using (auth.uid() = user_id);
create policy "saves: guardar como uno mismo" on public.saves
  for insert with check (auth.uid() = user_id and public.can_view_post(post_id));
create policy "saves: quitar los propios" on public.saves
  for delete using (auth.uid() = user_id);

-- ---------- stories ----------
-- Vigentes, o caducadas pero guardadas en una destacada.
drop policy if exists "stories: ver según privacidad" on public.stories;
drop policy if exists "stories: publicar como uno mismo" on public.stories;
drop policy if exists "stories: editar las propias" on public.stories;
drop policy if exists "stories: borrar las propias" on public.stories;

create policy "stories: ver según privacidad" on public.stories
  for select using (
    public.can_view_user(user_id)
    and (
      expires_at > now()
      or auth.uid() = user_id
      or public.is_story_highlighted(stories.id)
    )
  );
create policy "stories: publicar como uno mismo" on public.stories
  for insert with check (auth.uid() = user_id);
create policy "stories: editar las propias" on public.stories
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "stories: borrar las propias" on public.stories
  for delete using (auth.uid() = user_id);

-- ---------- highlights ----------
drop policy if exists "highlights: ver según privacidad" on public.highlights;
drop policy if exists "highlights: crear como uno mismo" on public.highlights;
drop policy if exists "highlights: editar las propias" on public.highlights;
drop policy if exists "highlights: borrar las propias" on public.highlights;

create policy "highlights: ver según privacidad" on public.highlights
  for select using (public.can_view_user(user_id));
create policy "highlights: crear como uno mismo" on public.highlights
  for insert with check (auth.uid() = user_id);
create policy "highlights: editar las propias" on public.highlights
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "highlights: borrar las propias" on public.highlights
  for delete using (auth.uid() = user_id);

-- ---------- highlight_stories ----------
drop policy if exists "highlight_stories: ver según privacidad" on public.highlight_stories;
drop policy if exists "highlight_stories: añadir a las propias" on public.highlight_stories;
drop policy if exists "highlight_stories: reordenar las propias" on public.highlight_stories;
drop policy if exists "highlight_stories: quitar de las propias" on public.highlight_stories;

create policy "highlight_stories: ver según privacidad" on public.highlight_stories
  for select using (exists (
    select 1 from public.highlights h
    where h.id = highlight_id and public.can_view_user(h.user_id)
  ));
create policy "highlight_stories: añadir a las propias" on public.highlight_stories
  for insert with check (
    exists (select 1 from public.highlights h
            where h.id = highlight_id and h.user_id = auth.uid())
    and exists (select 1 from public.stories s
                where s.id = story_id and s.user_id = auth.uid())
  );
create policy "highlight_stories: reordenar las propias" on public.highlight_stories
  for update using (exists (
    select 1 from public.highlights h
    where h.id = highlight_id and h.user_id = auth.uid()
  )) with check (exists (
    select 1 from public.highlights h
    where h.id = highlight_id and h.user_id = auth.uid()
  ));
create policy "highlight_stories: quitar de las propias" on public.highlight_stories
  for delete using (exists (
    select 1 from public.highlights h
    where h.id = highlight_id and h.user_id = auth.uid()
  ));

-- ---------- conversations ----------
drop policy if exists "conversations: ver las propias" on public.conversations;
drop policy if exists "conversations: crear como uno mismo" on public.conversations;
drop policy if exists "conversations: editar siendo admin" on public.conversations;
drop policy if exists "conversations: borrar siendo creador" on public.conversations;

create policy "conversations: ver las propias" on public.conversations
  for select using (public.is_conversation_member(id) or auth.uid() = created_by);
create policy "conversations: crear como uno mismo" on public.conversations
  for insert with check (auth.uid() = created_by);
create policy "conversations: editar siendo admin" on public.conversations
  for update using (public.is_conversation_admin(id))
  with check (public.is_conversation_admin(id));
create policy "conversations: borrar siendo creador" on public.conversations
  for delete using (auth.uid() = created_by);

-- ---------- conversation_members ----------
-- Los añade el creador (al crearla) o un admin; cada uno puede
-- salir, y un admin puede expulsar. Actualizar: uno mismo
-- (last_read_at) o un admin (roles, protegido por trigger).
drop policy if exists "conversation_members: ver participantes" on public.conversation_members;
drop policy if exists "conversation_members: añadir siendo admin" on public.conversation_members;
drop policy if exists "conversation_members: actualizar propio o admin" on public.conversation_members;
drop policy if exists "conversation_members: salir o expulsar" on public.conversation_members;

create policy "conversation_members: ver participantes" on public.conversation_members
  for select using (
    public.is_conversation_member(conversation_id)
    or public.is_conversation_admin(conversation_id)
    or auth.uid() = user_id
  );
create policy "conversation_members: añadir siendo admin" on public.conversation_members
  for insert with check (public.is_conversation_admin(conversation_id));
create policy "conversation_members: actualizar propio o admin" on public.conversation_members
  for update using (auth.uid() = user_id or public.is_conversation_admin(conversation_id))
  with check (auth.uid() = user_id or public.is_conversation_admin(conversation_id));
create policy "conversation_members: salir o expulsar" on public.conversation_members
  for delete using (auth.uid() = user_id or public.is_conversation_admin(conversation_id));

-- ---------- messages (solo participantes) ----------
drop policy if exists "messages: ver participantes" on public.messages;
drop policy if exists "messages: enviar como uno mismo" on public.messages;
drop policy if exists "messages: editar los propios" on public.messages;
drop policy if exists "messages: borrar propio o admin" on public.messages;

create policy "messages: ver participantes" on public.messages
  for select using (public.is_conversation_member(conversation_id));
create policy "messages: enviar como uno mismo" on public.messages
  for insert with check (
    auth.uid() = sender_id and public.is_conversation_member(conversation_id)
  );
create policy "messages: editar los propios" on public.messages
  for update using (auth.uid() = sender_id) with check (auth.uid() = sender_id);
create policy "messages: borrar propio o admin" on public.messages
  for delete using (
    auth.uid() = sender_id or public.is_conversation_admin(conversation_id)
  );

-- ---------- event_attendees ----------
drop policy if exists "event_attendees: ver según privacidad" on public.event_attendees;
drop policy if exists "event_attendees: unirse como uno mismo" on public.event_attendees;
drop policy if exists "event_attendees: cambiar estado propio" on public.event_attendees;
drop policy if exists "event_attendees: salir como uno mismo" on public.event_attendees;

create policy "event_attendees: ver según privacidad" on public.event_attendees
  for select using (auth.uid() = user_id or public.can_view_post(post_id));
create policy "event_attendees: unirse como uno mismo" on public.event_attendees
  for insert with check (
    auth.uid() = user_id
    and public.can_view_post(post_id)
    and public.is_event_post(post_id)
  );
create policy "event_attendees: cambiar estado propio" on public.event_attendees
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "event_attendees: salir como uno mismo" on public.event_attendees
  for delete using (auth.uid() = user_id);

-- ---------- notifications (solo el destinatario; sin INSERT) ----------
drop policy if exists "notifications: ver las propias" on public.notifications;
drop policy if exists "notifications: marcar leídas las propias" on public.notifications;
drop policy if exists "notifications: borrar las propias" on public.notifications;

create policy "notifications: ver las propias" on public.notifications
  for select using (auth.uid() = recipient_id);
create policy "notifications: marcar leídas las propias" on public.notifications
  for update using (auth.uid() = recipient_id) with check (auth.uid() = recipient_id);
create policy "notifications: borrar las propias" on public.notifications
  for delete using (auth.uid() = recipient_id);

-- ---------- push_subscriptions (solo las propias) ----------
drop policy if exists "push_subscriptions: ver las propias" on public.push_subscriptions;
drop policy if exists "push_subscriptions: crear como uno mismo" on public.push_subscriptions;
drop policy if exists "push_subscriptions: editar las propias" on public.push_subscriptions;
drop policy if exists "push_subscriptions: borrar las propias" on public.push_subscriptions;

create policy "push_subscriptions: ver las propias" on public.push_subscriptions
  for select using (auth.uid() = user_id);
create policy "push_subscriptions: crear como uno mismo" on public.push_subscriptions
  for insert with check (auth.uid() = user_id);
create policy "push_subscriptions: editar las propias" on public.push_subscriptions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "push_subscriptions: borrar las propias" on public.push_subscriptions
  for delete using (auth.uid() = user_id);

-- ============================================================
-- 6. Grants (permisos de tabla; RLS decide fila a fila)
--    Primero se retiran los permisos amplios que pudieran
--    existir de la v1 y se conceden solo los necesarios.
-- ============================================================

revoke all on public.profiles, public.posts, public.likes, public.comments,
  public.follows, public.saves, public.stories, public.highlights,
  public.highlight_stories, public.conversations, public.conversation_members,
  public.messages, public.event_attendees, public.notifications,
  public.push_subscriptions
from anon, authenticated;

-- Visitantes sin sesión: solo lectura de contenido público
-- (can_view_user devuelve false para cuentas privadas sin sesión).
grant select on public.profiles, public.posts, public.likes, public.comments,
  public.follows, public.stories, public.highlights, public.highlight_stories,
  public.event_attendees
to anon;

-- Usuarios con sesión.
grant select, insert, update, delete on public.profiles, public.posts,
  public.comments, public.follows, public.stories, public.highlights,
  public.highlight_stories, public.conversations, public.conversation_members,
  public.messages, public.event_attendees, public.push_subscriptions
to authenticated;

grant select, insert, delete on public.likes, public.saves to authenticated;

-- Notificaciones: leer, marcar leídas y borrar; nunca crearlas a mano.
grant select, update, delete on public.notifications to authenticated;

-- Helpers usados por las políticas.
grant execute on function public.can_view_user(uuid) to anon, authenticated;
grant execute on function public.can_view_post(uuid) to anon, authenticated;
grant execute on function public.is_private_user(uuid) to anon, authenticated;
grant execute on function public.is_event_post(uuid) to anon, authenticated;
grant execute on function public.is_story_highlighted(uuid) to anon, authenticated;
grant execute on function public.is_conversation_member(uuid) to anon, authenticated;
grant execute on function public.is_conversation_admin(uuid) to anon, authenticated;

-- Funciones internas/de trigger: nadie las llama directamente.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.set_follow_status() from public, anon, authenticated;
revoke execute on function public.guard_follow_update() from public, anon, authenticated;
revoke execute on function public.accept_pending_on_public() from public, anon, authenticated;
revoke execute on function public.guard_post_update() from public, anon, authenticated;
revoke execute on function public.guard_message_update() from public, anon, authenticated;
revoke execute on function public.guard_member_update() from public, anon, authenticated;
revoke execute on function public.guard_notification_update() from public, anon, authenticated;
revoke execute on function public.create_notification(uuid, uuid, text, uuid, uuid, uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.notify_on_like() from public, anon, authenticated;
revoke execute on function public.notify_on_comment() from public, anon, authenticated;
revoke execute on function public.notify_on_follow() from public, anon, authenticated;
revoke execute on function public.notify_on_follow_accepted() from public, anon, authenticated;
revoke execute on function public.notify_on_event_join() from public, anon, authenticated;
revoke execute on function public.notify_on_message() from public, anon, authenticated;

-- ============================================================
-- 7. Realtime (publicación supabase_realtime, idempotente)
--    push_subscriptions queda fuera a propósito: es privada y
--    nadie necesita escucharla en directo.
-- ============================================================

-- Para que UPDATE/DELETE lleguen con la fila anterior y Realtime
-- pueda aplicar RLS sobre ellos.
alter table public.follows              replica identity full;
alter table public.likes                replica identity full;
alter table public.conversation_members replica identity full;
alter table public.messages             replica identity full;
alter table public.event_attendees      replica identity full;
alter table public.notifications        replica identity full;

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array[
      'profiles', 'posts', 'likes', 'comments', 'follows', 'saves',
      'stories', 'highlights', 'highlight_stories', 'conversations',
      'conversation_members', 'messages', 'event_attendees', 'notifications'
    ] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- ============================================================
-- Fin de la migración v2.
-- Nota: el bucket 'post-images' de la v1 sigue siendo público,
-- así que quien conozca la URL de una foto puede abrirla aunque
-- la cuenta sea privada. Para privacidad total de imágenes hará
-- falta un bucket privado con URLs firmadas (cambio de app).
-- ============================================================
