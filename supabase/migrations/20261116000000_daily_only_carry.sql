-- Only Daily tasks count days carried; Long-term and Reminders just move to today.
create or replace function public.roll_over(today date)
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
     set rollover_count = case when section = 'daily' then rollover_count + (today - day) else 0 end,
         day = today
   where user_id = (select auth.uid())
     and completed_at is null
     and day < today;

  get diagnostics moved = row_count;
  return moved;
end;
$$;

update public.tasks set rollover_count = 0 where section <> 'daily' and rollover_count <> 0;
