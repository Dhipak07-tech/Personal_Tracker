-- Additive hardening & per-date plan overrides for Daymark.
-- Safe to run after 202610230001_initial_schema.sql on a fresh or existing database.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.daily_plan_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  work_item_id uuid not null references public.work_items(id) on delete restrict,
  plan_date date not null,
  included boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, plan_date, work_item_id)
);

create index if not exists daily_plan_overrides_user_date_idx
  on public.daily_plan_overrides(user_id, plan_date);

create index if not exists daily_logs_work_item_idx
  on public.daily_logs(work_item_id);

drop trigger if exists daily_plan_overrides_set_updated_at on public.daily_plan_overrides;
create trigger daily_plan_overrides_set_updated_at
  before update on public.daily_plan_overrides
  for each row execute function public.set_updated_at();

alter table public.daily_plan_overrides enable row level security;

drop policy if exists "Users manage their own daily plan overrides" on public.daily_plan_overrides;
create policy "Users manage their own daily plan overrides"
  on public.daily_plan_overrides
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.work_items w
      where w.id = work_item_id
        and w.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.daily_plan_overrides to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'daily_logs_completed_duration_chk'
  ) then
    alter table public.daily_logs
      add constraint daily_logs_completed_duration_chk
      check (status <> 'completed' or duration_minutes > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'daily_logs_unfinished_reason_chk'
  ) then
    alter table public.daily_logs
      add constraint daily_logs_unfinished_reason_chk
      check (status <> 'not_completed' or length(trim(coalesce(reason, ''))) > 0) not valid;
  end if;
end $$;
