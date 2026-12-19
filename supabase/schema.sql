-- Opening trainer sync. Paste into Supabase > SQL Editor > New query and press Run.
-- Safe to run again.

create table if not exists public.docs (
  user_id    uuid        not null default auth.uid() references auth.users on delete cascade,
  id         text        not null,
  kind       text        not null check (kind in ('card','course','meta','log')),
  body       jsonb       not null,
  t          bigint      not null default 0,   -- when the device made the change (ms)
  updated_at timestamptz not null default now(), -- when the server got it, for incremental pulls
  primary key (user_id, id)
);
create index if not exists docs_user_updated on public.docs (user_id, updated_at);

alter table public.docs enable row level security;
drop policy if exists "own rows" on public.docs;
create policy "own rows" on public.docs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Write many rows at once. A row only replaces the stored one if it is newer,
-- so a device that was offline for a week can't undo reviews done elsewhere.
create or replace function public.push_docs(items jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.docs (user_id, id, kind, body, t, updated_at)
  select auth.uid(), x->>'id', x->>'kind', x->'body', (x->>'t')::bigint, now()
  from jsonb_array_elements(items) as x
  on conflict (user_id, id) do update
    set kind = excluded.kind, body = excluded.body, t = excluded.t, updated_at = now()
    where public.docs.t < excluded.t;
$$;

revoke all on public.docs from anon, public;
grant select, insert, update, delete on public.docs to authenticated;
revoke execute on function public.push_docs(jsonb) from anon, public;
grant execute on function public.push_docs(jsonb) to authenticated;
