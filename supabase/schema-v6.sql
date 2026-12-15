-- Qrew schema v6: mejores amigos (close friends)
create table if not exists public.close_friends (
  owner_id  uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id),
  check (owner_id <> friend_id)
);
alter table public.stories add column if not exists close_friends boolean not null default false;
alter table public.close_friends enable row level security;
drop policy if exists "close_friends: ver los propios" on public.close_friends;
drop policy if exists "close_friends: gestionar los propios" on public.close_friends;
create policy "close_friends: ver los propios" on public.close_friends
  for select using (owner_id = auth.uid());
create policy "close_friends: gestionar los propios" on public.close_friends
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, insert, delete on public.close_friends to authenticated;
drop policy if exists "stories: ver según privacidad" on public.stories;
create policy "stories: ver según privacidad" on public.stories
  for select using (
    public.can_view_user(user_id)
    and (expires_at > now() or auth.uid() = user_id or public.is_story_highlighted(stories.id))
    and (
      not close_friends
      or user_id = auth.uid()
      or exists (select 1 from public.close_friends cf
                 where cf.owner_id = stories.user_id and cf.friend_id = auth.uid())
    )
  );
