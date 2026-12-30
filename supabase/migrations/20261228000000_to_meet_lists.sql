-- People to meet, and lists.
-- 1. people.stage: someone you want to meet lives in the same table as your network, so their
--    notes, follow-ups and history stay with them when you do meet. joined_at records that moment
--    (null: was in the network from the start).
-- 2. lists: any set of people ("Ljubljana", "Lisbon", "Investors"), optionally with the days you're
--    there. While a list is on, the people on it come up in the app and the daily e-mail.
-- Additive only; safe to re-run.

do $$ begin
  create type person_stage as enum ('network', 'to_meet');
exception when duplicate_object then null; end $$;

alter table people add column if not exists stage person_stage not null default 'network';
alter table people add column if not exists meet_reason text;
alter table people add column if not exists joined_at timestamptz;

create table if not exists lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  emoji text,
  -- First and last day you're there. No start: not scheduled. No end: open-ended.
  starts_on date,
  ends_on date,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lists_dates_check check (ends_on is null or (starts_on is not null and ends_on >= starts_on))
);
create unique index if not exists lists_owner_lower_name_uidx on lists (owner_id, lower(name));

create table if not exists person_lists (
  person_id uuid not null references people (id) on delete cascade,
  list_id uuid not null references lists (id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  constraint person_lists_pkey primary key (person_id, list_id)
);
create index if not exists person_lists_list_idx on person_lists (list_id);

do $$
declare t text;
begin
  foreach t in array array['lists', 'person_lists']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format('create policy owner_all on %I for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;

drop trigger if exists touch_updated_at on lists;
create trigger touch_updated_at before update on lists for each row execute function public.touch_updated_at();
