-- Schema for the Today to-do app.

create type public.task_section as enum ('daily', 'long_term', 'reminders');

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  timezone text not null default 'UTC',
  stale_after_days integer not null default 7 check (stale_after_days between 1 and 365),
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0 and length(title) <= 500),
  notes text check (notes is null or length(notes) <= 5000),
  section public.task_section not null default 'daily',
  day date not null,
  due_date date,
  rollover_count integer not null default 0 check (rollover_count >= 0),
  position double precision not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index tasks_user_open_idx on public.tasks (user_id, day) where completed_at is null;
create index tasks_user_completed_idx on public.tasks (user_id, completed_at) where completed_at is not null;

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;

create policy "profiles: own row" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "tasks: own rows" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Create a profile row on first sign-in.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Move every incomplete task from an earlier day onto `today` (the caller's local date),
-- keeping its section and counting how many days it was carried. Idempotent.
create function public.roll_over(today date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  moved integer;
begin
  -- Local dates are at most ~14h ahead of / ~12h behind UTC.
  if today > (now() at time zone 'utc')::date + 1 or today < (now() at time zone 'utc')::date - 1 then
    raise exception 'roll_over: % is not a plausible local date', today;
  end if;

  update public.tasks
     set rollover_count = rollover_count + (today - day),
         day = today
   where user_id = (select auth.uid())
     and completed_at is null
     and day < today;

  get diagnostics moved = row_count;
  return moved;
end;
$$;

revoke execute on function public.roll_over(date) from public, anon;
grant execute on function public.roll_over(date) to authenticated;
