-- Daymark v2.0.0: Estimated activity duration, weekday-specific weekly plans, and day-wise planning.
-- Backward-compatible, additive migration. Preserves all existing records and RLS policies.

alter table public.work_items
  add column if not exists estimated_minutes integer not null default 30,
  add column if not exists planning_scope text not null default 'weekly';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'work_items_estimated_minutes_chk'
  ) then
    alter table public.work_items
      add constraint work_items_estimated_minutes_chk
      check (estimated_minutes > 0);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'work_items_planning_scope_chk'
  ) then
    alter table public.work_items
      add constraint work_items_planning_scope_chk
      check (planning_scope in ('weekly', 'daily'));
  end if;
end $$;

alter table public.weekly_plan_items
  add column if not exists weekdays smallint[] not null default array[1,2,3,4,5,6,7]::smallint[];

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'weekly_plan_items_weekdays_chk'
  ) then
    alter table public.weekly_plan_items
      add constraint weekly_plan_items_weekdays_chk
      check (weekdays <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(weekdays) >= 1);
  end if;
end $$;

drop policy if exists "Users update their own planned items" on public.weekly_plan_items;
create policy "Users update their own planned items"
  on public.weekly_plan_items
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.weekly_plans p
      where p.id = weekly_plan_id
        and p.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.weekly_plans p
      where p.id = weekly_plan_id
        and p.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.work_items w
      where w.id = work_item_id
        and w.user_id = (select auth.uid())
    )
  );

alter table public.daily_plan_overrides
  add column if not exists estimated_minutes integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'daily_plan_overrides_estimated_minutes_chk'
  ) then
    alter table public.daily_plan_overrides
      add constraint daily_plan_overrides_estimated_minutes_chk
      check (estimated_minutes is null or estimated_minutes > 0);
  end if;
end $$;

alter table public.daily_logs
  add column if not exists estimated_minutes integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'daily_logs_estimated_minutes_chk'
  ) then
    alter table public.daily_logs
      add constraint daily_logs_estimated_minutes_chk
      check (estimated_minutes is null or estimated_minutes > 0);
  end if;
end $$;
