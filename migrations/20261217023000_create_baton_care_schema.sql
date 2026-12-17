-- Baton Care — initial schema
-- Three tables: circles (one person being cared for), circle_members (who shares it),
-- entries (the shared timeline). Every table is protected by row-level security so a
-- signed-in caregiver can only read and write the circles they belong to.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Membership check used by the circle_members SELECT policy. It lives in the private
-- schema so the Data API does not serve it, and runs as its owner to avoid the
-- recursive policy a policy on circle_members reading circle_members would create.
-- It always checks auth.uid() and reveals nothing beyond a boolean.
create or replace function private.is_circle_member(p_circle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.circle_members m
    where m.circle_id = p_circle_id
      and m.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_circle_member(uuid) from public;
grant execute on function private.is_circle_member(uuid) to authenticated;

-- ------------------------------------------------------------------ circles

create table public.circles (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 80),
  patient_name text not null check (char_length(patient_name) between 1 and 60),
  hospital     text,
  ward         text,
  invite_code  text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  created_at   timestamptz not null default now()
);
create index circles_owner_id_idx on public.circles (owner_id);

alter table public.circles enable row level security;

create policy "circles_select_member" on public.circles
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    or id in (select circle_id from public.circle_members where user_id = (select auth.uid()))
  );

create policy "circles_insert_owner" on public.circles
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "circles_update_owner" on public.circles
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "circles_delete_owner" on public.circles
  for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.circles to authenticated;
revoke all on public.circles from anon;

-- ----------------------------------------------------------- circle_members

create table public.circle_members (
  circle_id    uuid not null references public.circles(id) on delete cascade,
  user_id      text not null default auth.uid() references auth."user"(id) on delete cascade,
  display_name text not null default 'Caregiver' check (char_length(display_name) between 1 and 40),
  role         text not null default 'member' check (role in ('owner', 'member')),
  last_seen_at timestamptz not null default now(),
  joined_at    timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_id_idx on public.circle_members (user_id);

alter table public.circle_members enable row level security;

-- Any member of a circle can see the other members of that same circle.
create policy "circle_members_select_member" on public.circle_members
  for select to authenticated
  using (private.is_circle_member(circle_id));

-- The owner adds themselves right after creating the circle (join_circle handles invitees).
create policy "circle_members_insert_self" on public.circle_members
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and circle_id in (select id from public.circles where owner_id = (select auth.uid()))
  );

-- A member may only change their own name and last-seen stamp.
create policy "circle_members_update_self" on public.circle_members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- A member may leave a circle themselves.
create policy "circle_members_delete_self" on public.circle_members
  for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, delete on public.circle_members to authenticated;
grant update (display_name, last_seen_at) on public.circle_members to authenticated;
revoke all on public.circle_members from anon;

-- ------------------------------------------------------------------ entries

create table public.entries (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.circles(id) on delete cascade,
  author_id   text not null default auth.uid(),
  author_name text not null default 'Caregiver' check (char_length(author_name) between 1 and 40),
  kind        text not null check (kind in ('med', 'meal', 'symptom', 'instruction', 'question', 'note')),
  title       text not null check (char_length(title) between 1 and 160),
  detail      text check (detail is null or char_length(detail) <= 1200),
  occurred_at timestamptz not null default now(),
  severity    smallint check (severity is null or severity between 1 and 3),
  is_resolved boolean not null default false,
  resolved_at timestamptz,
  resolved_by text,
  created_at  timestamptz not null default now()
);
create index entries_circle_created_idx on public.entries (circle_id, created_at desc);
create index entries_circle_kind_idx on public.entries (circle_id, kind);
create index entries_author_idx on public.entries (author_id);

alter table public.entries enable row level security;

create policy "entries_select_member" on public.entries
  for select to authenticated
  using (circle_id in (select circle_id from public.circle_members where user_id = (select auth.uid())));

create policy "entries_insert_member" on public.entries
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and circle_id in (select circle_id from public.circle_members where user_id = (select auth.uid()))
  );

-- Any member can resolve or reopen a question in their circle.
create policy "entries_update_member" on public.entries
  for update to authenticated
  using (circle_id in (select circle_id from public.circle_members where user_id = (select auth.uid())))
  with check (circle_id in (select circle_id from public.circle_members where user_id = (select auth.uid())));

create policy "entries_delete_member" on public.entries
  for delete to authenticated
  using (circle_id in (select circle_id from public.circle_members where user_id = (select auth.uid())));

grant select, insert, delete on public.entries to authenticated;
grant update (is_resolved, resolved_at, resolved_by) on public.entries to authenticated;
revoke all on public.entries from anon;

-- --------------------------------------------------------------- join_circle
-- An invited caregiver enters the six-character code from the owner. The code is the
-- capability, and the function only ever adds auth.uid() (the caller) as a member of
-- the circle it finds. A wrong code raises invite_not_found; nothing else is exposed.

create or replace function public.join_circle(p_code text, p_name text default 'Caregiver')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       text := (select auth.uid());
  v_circle_id uuid;
  v_name      text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select c.id into v_circle_id
  from public.circles c
  where c.invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
  limit 1;

  if v_circle_id is null then
    raise exception 'invite_not_found' using errcode = 'P0001';
  end if;

  v_name := coalesce(nullif(trim(coalesce(p_name, '')), ''), 'Caregiver');

  insert into public.circle_members (circle_id, user_id, display_name, role, last_seen_at)
  values (v_circle_id, v_uid, left(v_name, 40), 'member', now())
  on conflict (circle_id, user_id) do nothing;

  return v_circle_id;
end;
$$;

revoke all on function public.join_circle(text, text) from public;
grant execute on function public.join_circle(text, text) to authenticated;
