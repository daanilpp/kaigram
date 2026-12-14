-- Qrew — migración v3: encuestas y reacciones en historias.
-- Idempotente. Pega todo en Supabase → SQL Editor → Run.

create table if not exists public.poll_votes (
  post_id      uuid not null references public.posts (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  option_index integer not null check (option_index >= 0 and option_index < 10),
  created_at   timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.story_reactions (
  story_id   uuid not null references public.stories (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  reaction   text not null check (char_length(reaction) <= 8),
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);

alter table public.poll_votes enable row level security;
alter table public.story_reactions enable row level security;

drop policy if exists "poll_votes: ver según publicación" on public.poll_votes;
drop policy if exists "poll_votes: votar como uno mismo" on public.poll_votes;
drop policy if exists "poll_votes: cambiar mi voto" on public.poll_votes;
drop policy if exists "poll_votes: quitar mi voto" on public.poll_votes;
create policy "poll_votes: ver según publicación" on public.poll_votes
  for select using (public.can_view_post(post_id));
create policy "poll_votes: votar como uno mismo" on public.poll_votes
  for insert with check (auth.uid() = user_id and public.can_view_post(post_id));
create policy "poll_votes: cambiar mi voto" on public.poll_votes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "poll_votes: quitar mi voto" on public.poll_votes
  for delete using (auth.uid() = user_id);

drop policy if exists "story_reactions: ver las mías y las de mis historias" on public.story_reactions;
drop policy if exists "story_reactions: reaccionar como uno mismo" on public.story_reactions;
drop policy if exists "story_reactions: cambiar mi reacción" on public.story_reactions;
drop policy if exists "story_reactions: quitar mi reacción" on public.story_reactions;
create policy "story_reactions: ver las mías y las de mis historias" on public.story_reactions
  for select using (
    auth.uid() = user_id
    or exists (select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid())
  );
create policy "story_reactions: reaccionar como uno mismo" on public.story_reactions
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.stories s
                where s.id = story_id and public.can_view_user(s.user_id))
  );
create policy "story_reactions: cambiar mi reacción" on public.story_reactions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "story_reactions: quitar mi reacción" on public.story_reactions
  for delete using (auth.uid() = user_id);

revoke all on public.poll_votes, public.story_reactions from anon;
grant select, insert, update, delete on public.poll_votes, public.story_reactions to authenticated;

-- Notificar al autor de la historia cuando alguien reacciona.
create or replace function public.notify_story_reaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner from public.stories where id = new.story_id;
  if v_owner is not null and v_owner <> new.user_id then
    insert into public.notifications (recipient_id, actor_id, type, data)
    values (v_owner, new.user_id, 'like', jsonb_build_object('body', 'ha reaccionado a tu historia ' || new.reaction));
  end if;
  return new;
end;
$$;

drop trigger if exists story_reactions_notify on public.story_reactions;
create trigger story_reactions_notify
  after insert on public.story_reactions
  for each row execute function public.notify_story_reaction();

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'poll_votes') then
    alter publication supabase_realtime add table public.poll_votes;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'story_reactions') then
    alter publication supabase_realtime add table public.story_reactions;
  end if;
end $$;
