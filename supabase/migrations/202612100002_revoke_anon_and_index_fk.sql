-- Defense-in-depth: revoke default table privileges from anon/public and index daily_plan_overrides(work_item_id).

revoke all on table
  public.work_items,
  public.weekly_plans,
  public.weekly_plan_items,
  public.daily_logs,
  public.daily_plan_overrides
from anon, public;

create index if not exists daily_plan_overrides_work_item_idx
  on public.daily_plan_overrides(work_item_id);
