-- ========================================================================
-- Daymark: Migration 002 - Date-Based Planning & Scheduled Activities
-- Replaces weekly-based planning with flexible date-based planning
-- ========================================================================

-- 1. CREATE PLANS TABLE (DAILY or DATE_RANGE)
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  plan_type TEXT NOT NULL CHECK (plan_type IN ('DAILY', 'DATE_RANGE')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT check_date_order CHECK (end_date >= start_date)
);

-- 2. CREATE PLAN ITEMS TABLE (Work items attached to a plan)
CREATE TABLE IF NOT EXISTS public.plan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  work_item_id UUID NOT NULL REFERENCES public.work_items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unique_plan_item UNIQUE (plan_id, work_item_id)
);

-- 3. CREATE SCHEDULED ACTIVITIES TABLE (Date-specific activity schedule)
CREATE TABLE IF NOT EXISTS public.scheduled_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.plans(id) ON DELETE CASCADE,
  work_item_id UUID NOT NULL REFERENCES public.work_items(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT unique_user_date_work_item UNIQUE (user_id, scheduled_date, work_item_id)
);

-- ========================================================================
-- INDEXES
-- ========================================================================
CREATE INDEX IF NOT EXISTS idx_plans_user_date ON public.plans(user_id, start_date);
CREATE INDEX IF NOT EXISTS idx_plan_items_plan ON public.plan_items(plan_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_activities_user_date ON public.scheduled_activities(user_id, scheduled_date);

-- ========================================================================
-- AUTO-UPDATE TIMESTAMP TRIGGER FOR PLANS
-- ========================================================================
DROP TRIGGER IF EXISTS trg_plans_updated_at ON public.plans;
CREATE TRIGGER trg_plans_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- ========================================================================
-- ROW LEVEL SECURITY (RLS)
-- ========================================================================
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_activities ENABLE ROW LEVEL SECURITY;

-- plans RLS
CREATE POLICY "Users can view own plans"
  ON public.plans FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own plans"
  ON public.plans FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own plans"
  ON public.plans FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own plans"
  ON public.plans FOR DELETE
  USING (auth.uid() = user_id);

-- plan_items RLS
CREATE POLICY "Users can view own plan items"
  ON public.plan_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.plans p
      WHERE p.id = plan_items.plan_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own plan items"
  ON public.plan_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.plans p
      WHERE p.id = plan_items.plan_id
        AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own plan items"
  ON public.plan_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.plans p
      WHERE p.id = plan_items.plan_id
        AND p.user_id = auth.uid()
    )
  );

-- scheduled_activities RLS
CREATE POLICY "Users can view own scheduled activities"
  ON public.scheduled_activities FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own scheduled activities"
  ON public.scheduled_activities FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own scheduled activities"
  ON public.scheduled_activities FOR DELETE
  USING (auth.uid() = user_id);

-- ========================================================================
-- DATA MIGRATION: Convert existing weekly plans to date range plans
-- ========================================================================
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'weekly_plans') THEN
    -- Migrate weekly_plans to plans
    INSERT INTO public.plans (id, user_id, name, plan_type, start_date, end_date, created_at, updated_at)
    SELECT 
      wp.id,
      wp.user_id,
      'Weekly Plan (' || wp.week_start::text || ')',
      'DATE_RANGE',
      wp.week_start,
      (wp.week_start + INTERVAL '6 days')::DATE,
      wp.created_at,
      wp.updated_at
    FROM public.weekly_plans wp
    ON CONFLICT (id) DO NOTHING;

    -- Migrate weekly_plan_items to plan_items
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'weekly_plan_items') THEN
      INSERT INTO public.plan_items (id, plan_id, work_item_id, created_at)
      SELECT wpi.id, wpi.weekly_plan_id, wpi.work_item_id, wpi.created_at
      FROM public.weekly_plan_items wpi
      ON CONFLICT (id) DO NOTHING;

      -- Generate scheduled_activities for each of the 7 days
      INSERT INTO public.scheduled_activities (user_id, plan_id, work_item_id, scheduled_date)
      SELECT 
        wp.user_id,
        wp.id,
        wpi.work_item_id,
        (wp.week_start + (s.d || ' days')::INTERVAL)::DATE
      FROM public.weekly_plans wp
      JOIN public.weekly_plan_items wpi ON wpi.weekly_plan_id = wp.id
      CROSS JOIN generate_series(0, 6) AS s(d)
      ON CONFLICT (user_id, scheduled_date, work_item_id) DO NOTHING;
    END IF;
  END IF;
END $$;

