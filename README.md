# Daymark — Cross-Platform Personal Work & Time Tracker

> A simple, classic, elegant personal productivity journal and calendar-based work and time tracker.

---

## 1. Overview & Architecture

Daymark is built as an npm monorepo providing a unified codebase with shared types, calculations, and database interfaces across web and mobile platforms:

```
daymark/
│
├── apps/
│   ├── web/                     # React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, React Router
│   └── mobile/                  # React Native, Expo, TypeScript, Expo Router, Ionicons
│
├── packages/
│   ├── shared/                  # Pure TypeScript business logic, validation, date utils, calculations
│   │   ├── src/calculations/    # Daily completion %, previous-day comparison, weekly stats
│   │   ├── src/date-utils/      # Local date (YYYY-MM-DD), Monday week-starts, duration formatting
│   │   ├── src/validation/      # Integer duration checks, activity name & reason validators
│   │   ├── src/constants/       # Reasons, statuses, day names
│   │   └── src/types/           # WorkItem, WeeklyPlan, DailyLog, Metric models
│   │
│   └── database/                # Supabase schema, RLS policies, and service adapter
│       ├── migrations/          # 001_initial_schema.sql (PostgreSQL + RLS)
│       └── src/                 # Dual-mode service (Live Supabase + Local storage fallback)
│
├── package.json
└── README.md
```

---

## 2. Core Features & Business Logic

### A. Calendar (Central Landing Module)
- **Weekly View by Default**: Monday through Sunday navigation with completion percentages and indicators on each day pill.
- **Month Navigation**: Mini-month calendar popup allows jumping to any calendar date instantly.
- **Independent Daily Logging**: Changing dates never overwrites or bleeds into other days.
- **Timezone Safety**: Dates are handled strictly as calendar date strings (`YYYY-MM-DD`), preventing timezone shifts from altering recorded dates.

### B. Weekly Plan Management
- Create, rename, describe, and archive master work items (e.g., *Java Development*, *Dance*, *Reading Book*, *College Work*).
- Select which activities are scheduled for each week.
- Historical records are preserved when items are archived or excluded from future weekly plans.

### C. Daily Work Logging
- **Time Entry**: Duration recorded via hours and minutes, stored as nonnegative integer minutes, and rendered in human-readable format (e.g. `2h 30m`).
- **Completion Statuses**: `not_started`, `in_progress`, `completed`, and `not_completed`.
- **Reason for Incomplete Work**: Selecting `not_completed` displays a reason selector with presets (*Lack of time*, *Unexpected work*, *Personal commitment*, *Difficult task*, *Other*) and custom text input.
- **Data Integrity**: Changing completion status **never erases time spent**. Completed activities count even if time spent is 0 minutes.

### D. Completion Percentage Formula
$$\text{Completion Percentage} = \left(\frac{\text{Completed Planned Activities}}{\text{Total Planned Activities}}\right) \times 100$$
- Unplanned activities or zero-planned days show clean empty states (`null`), avoiding division by zero.

### E. Previous-Day Comparison
- Compares the selected day with the immediately preceding calendar day (`selectedDate - 1 day`).
- Displays:
  - Completion percentage-point difference ($\Delta \text{pp}$).
  - Completed activities difference.
  - Duration difference.
  - List of unfinished activities and reasons from the previous day.
  - Neutral indicators: `Improved`, `Unchanged`, `Decreased`, or `No previous-day data`.

### F. Weekly Performance Summary
- **Daily Completion Trend**: Minimal SVG trend chart across the 7 days.
- **Average Daily Completion %**: True average across days with recorded plans (excludes days with missing plans).
- **Aggregate Completion Rate**: $\left(\frac{\text{Total Completed Across Week}}{\text{Total Planned Across Week}}\right) \times 100$.
- **Unfinished Activities Registry**: Full log of incomplete tasks and recorded reasons.

---

## 3. Database Schema & Row Level Security

The full SQL migration script is located in `packages/database/migrations/001_initial_schema.sql`.

### Tables:
1. `work_items`: `(id UUID, user_id UUID, name TEXT, description TEXT, is_archived BOOLEAN, created_at, updated_at)`
2. `weekly_plans`: `(id UUID, user_id UUID, week_start DATE, created_at, updated_at)` — *Unique constraint on `(user_id, week_start)`*
3. `weekly_plan_items`: `(id UUID, weekly_plan_id UUID, work_item_id UUID, created_at)` — *Unique constraint on `(weekly_plan_id, work_item_id)`*
4. `daily_logs`: `(id UUID, user_id UUID, work_item_id UUID, log_date DATE, duration_minutes INT CHECK >= 0, status TEXT, reason TEXT, notes TEXT, created_at, updated_at)` — *Unique constraint on `(user_id, log_date, work_item_id)`*

### Security:
- Row Level Security (RLS) is enabled on all tables.
- Strict isolation policies ensure users can only query, insert, update, and delete their own records via `auth.uid() = user_id`.

---

## 4. Getting Started

### Prerequisites
- Node.js >= 18 (Tested on Node.js v24)
- npm >= 9

### Installation
Clone the repository and install all workspace dependencies:
```bash
npm install
```

### Running the Test Suite
Run the 100% passing shared business logic and calculation tests:
```bash
npm test
```

### Running the Web Application
```bash
npm run dev:web
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### Running the Mobile Application
```bash
npm run dev:mobile
```
This starts Expo Metro bundler. Press `a` for Android Emulator, `i` for iOS Simulator, or scan the QR code with the Expo Go app.

---

## 5. Deployment

### Web Deployment (Vercel)
1. Push this repository to GitHub or GitLab.
2. In Vercel, import the repository and set:
   - **Root Directory**: `apps/web`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variables:
   - `VITE_SUPABASE_URL`: Your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY`: Your Supabase Anon Key
4. `apps/web/vercel.json` includes the SPA routing fallback rewrite:
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```

### Mobile Deployment (Expo EAS Build)
1. Install EAS CLI: `npm install -g eas-cli`
2. Log into Expo: `eas login`
3. Build Android APK for direct testing:
   ```bash
   cd apps/mobile
   eas build -p android --profile preview
   ```
4. Build Android App Bundle (AAB) for Google Play:
   ```bash
   eas build -p android --profile production
   ```
5. Build iOS App for App Store / TestFlight:
   ```bash
   eas build -p ios --profile production
   ```

---

## 6. Verification of the 17 Specification Test Scenarios

The suite verified in `packages/shared/src/calculations/__tests__/calculations.test.ts` covers:
1. Four activities planned for the week: *Java Development*, *Dance*, *Reading Book*, *College Work*.
2. Monday selection displays all four activities.
3. 120 minutes recorded for *Java Development* (`completed`).
4. *Dance* marked `not_completed` with reason *"Unexpected work"*, 0 minutes.
5. 60 minutes recorded for *Reading Book* (`completed`).
6. 30 minutes recorded for *College Work* (`completed`).
7. 3 completed out of 4 planned yields exactly **75% completion**.
8. Tuesday records are completely independent of Monday.
9. Completing all four Tuesday activities produces **100% completion**.
10. Previous-day comparison correctly reports **+25 percentage points** improvement, +1 completed activity, +30m time diff, and lists *Dance* as previous unfinished activity with reason.
11. Zero planned activities cleanly renders `null` / empty state without NaN or division errors.
12. Missing previous day data is reported as `no_data` instead of incorrectly interpreting it as zero performance.
13. Duration validation strictly rejects negative values and floats.
14. Timezone safety: Monday of week and previous/next day computations operate purely on calendar dates without UTC day shifts.

