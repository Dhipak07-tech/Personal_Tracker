-- Daymark private work tracker schema. Run in Supabase SQL Editor or with `supabase db push`.
create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create table public.work_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  description text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index work_items_user_id_idx on public.work_items(user_id);
create trigger work_items_set_updated_at before update on public.work_items for each row execute function public.set_updated_at();

create table public.weekly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, week_start),
  unique(id, user_id)
);
create trigger weekly_plans_set_updated_at before update on public.weekly_plans for each row execute function public.set_updated_at();

create table public.weekly_plan_items (
  id uuid primary key default gen_random_uuid(),
  weekly_plan_id uuid not null references public.weekly_plans(id) on delete cascade,
  work_item_id uuid not null references public.work_items(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(weekly_plan_id, work_item_id)
);
create index weekly_plan_items_work_item_idx on public.weekly_plan_items(work_item_id);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  work_item_id uuid not null references public.work_items(id) on delete restrict,
  log_date date not null,
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  status text not null default 'not_started' check (status in ('not_started','in_progress','completed','not_completed')),
  reason text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, log_date, work_item_id)
);
create index daily_logs_user_date_idx on public.daily_logs(user_id, log_date);
create trigger daily_logs_set_updated_at before update on public.daily_logs for each row execute function public.set_updated_at();

alter table public.work_items enable row level security;
alter table public.weekly_plans enable row level security;
alter table public.weekly_plan_items enable row level security;
alter table public.daily_logs enable row level security;

create policy "Users manage their own work items" on public.work_items
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users manage their own weekly plans" on public.weekly_plans
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users read their own planned items" on public.weekly_plan_items
  for select to authenticated using (exists (
    select 1 from public.weekly_plans p where p.id = weekly_plan_id and p.user_id = (select auth.uid())
  ));
create policy "Users add their own planned items" on public.weekly_plan_items
  for insert to authenticated with check (
    exists (select 1 from public.weekly_plans p where p.id = weekly_plan_id and p.user_id = (select auth.uid()))
    and exists (select 1 from public.work_items w where w.id = work_item_id and w.user_id = (select auth.uid()))
  );
create policy "Users remove their own planned items" on public.weekly_plan_items
  for delete to authenticated using (exists (
    select 1 from public.weekly_plans p where p.id = weekly_plan_id and p.user_id = (select auth.uid())
  ));
create policy "Users manage their own daily logs" on public.daily_logs
  for all to authenticated using (user_id = (select auth.uid())) with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.work_items w where w.id = work_item_id and w.user_id = (select auth.uid())
    )
  );

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.work_items, public.weekly_plans, public.weekly_plan_items, public.daily_logs to authenticated;
