import React from 'react';
import {
  Sun,
  Moon,
  Monitor,
  Database,
  User,
  LogOut,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { ThemePreference } from '@daymark/shared';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { user, isConfigured, signOut } = useAuth();
  const { seedDemoScenario } = useData();

  const themes: { id: ThemePreference; label: string; icon: any; desc: string }[] = [
    {
      id: 'light',
      label: 'Light Mode',
      icon: Sun,
      desc: 'Warm off-white background with charcoal text'
    },
    {
      id: 'dark',
      label: 'Dark Mode',
      icon: Moon,
      desc: 'Deep charcoal background with soft white surfaces'
    },
    {
      id: 'system',
      label: 'System Preference',
      icon: Monitor,
      desc: 'Synchronizes automatically with your OS theme'
    }
  ];

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto w-full space-y-6">
      {/* Title */}
      <div className="pb-4 border-b border-paper-border dark:border-charcoal-border">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-gray-400">
          Preferences & System
        </span>
        <h1 className="font-serif text-2xl font-bold text-ink-primary dark:text-white tracking-tight">
          Settings
        </h1>
      </div>

      {/* Theme Appearance Section */}
      <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
        <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white mb-1">
          Appearance & Theme
        </h2>
        <p className="text-xs text-ink-secondary dark:text-gray-400 mb-4">
          Choose your visual style. Selected preference is saved locally.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {themes.map((t) => {
            const Icon = t.icon;
            const isSelected = theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`flex flex-col items-start p-3.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-accent bg-accent/5 dark:bg-accent-dark/20 text-accent dark:text-white shadow-xs font-medium'
                    : 'border-paper-border dark:border-charcoal-border bg-paper-bg dark:bg-charcoal-bg text-ink-secondary dark:text-gray-400 hover:border-ink-muted/50'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <Icon className="w-4 h-4 shrink-0" />
                  {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-accent dark:text-accent-light" />}
                </div>
                <span className="text-xs font-semibold text-ink-primary dark:text-white mb-0.5">
                  {t.label}
                </span>
                <span className="text-[11px] text-ink-muted dark:text-gray-500 leading-snug">
                  {t.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Supabase & Database Architecture Section */}
      <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white">
            Backend & Storage Status
          </h2>
          <span
            className={`text-xs px-2.5 py-0.5 rounded-full font-medium flex items-center space-x-1.5 ${
              isConfigured
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-status-completed border border-emerald-200 dark:border-emerald-900/50'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
            }`}
          >
            <Database className="w-3 h-3" />
            <span>{isConfigured ? 'Supabase Connected' : 'Local Storage Mode'}</span>
          </span>
        </div>

        <p className="text-xs text-ink-secondary dark:text-gray-400 mb-3 leading-relaxed">
          {isConfigured
            ? 'Connected to live Supabase PostgreSQL backend with Row Level Security (RLS) enforcement.'
            : 'Operating in local offline persistence mode. All entries and changes are saved to browser storage and fully preserved across page reloads. Connect Supabase by configuring VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'}
        </p>

        <div className="p-3 rounded-lg bg-paper-bg dark:bg-charcoal-bg border border-paper-border dark:border-charcoal-border text-xs text-ink-muted dark:text-gray-400 font-mono">
          SQL Migrations: packages/database/migrations/001_initial_schema.sql
        </div>
      </div>

      {/* Verification / Demo Seed Tool */}
      <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white">
            Requirement Test Scenario
          </h2>
          <Sparkles className="w-4 h-4 text-accent dark:text-accent-light" />
        </div>
        <p className="text-xs text-ink-secondary dark:text-gray-400 mb-3 leading-relaxed">
          Reset and populate data with the prompt's exact test case: 4 planned activities (Java Development, Dance, Reading Book, College Work) with Monday set to 75% completion (3 of 4 done).
        </p>
        <button
          onClick={seedDemoScenario}
          className="px-3.5 py-2 rounded-lg bg-accent/10 hover:bg-accent/20 text-accent dark:text-white text-xs font-medium transition-colors inline-flex items-center space-x-2"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reset to Test Scenario Data</span>
        </button>
      </div>

      {/* User Session Section */}
      <div className="bg-paper-card dark:bg-charcoal-card border border-paper-border dark:border-charcoal-border rounded-xl p-5 shadow-xs">
        <h2 className="font-serif font-semibold text-base text-ink-primary dark:text-white mb-2">
          Account Session
        </h2>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-paper-subtle dark:bg-charcoal-subtle border border-paper-border dark:border-charcoal-border flex items-center justify-center text-ink-secondary dark:text-gray-300">
              <User className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-ink-primary dark:text-white">
                {user?.email || 'Guest User'}
              </p>
              <span className="text-[11px] text-ink-muted dark:text-gray-500">
                {user?.isDemo ? 'Local Journal Account' : 'Authenticated User'}
              </span>
            </div>
          </div>

          <button
            onClick={() => signOut()}
            className="px-3 py-1.5 rounded-lg border border-paper-border dark:border-charcoal-border hover:bg-paper-subtle dark:hover:bg-charcoal-subtle text-ink-secondary dark:text-gray-300 text-xs font-medium flex items-center space-x-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
