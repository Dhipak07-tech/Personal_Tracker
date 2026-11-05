import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ListTodo,
  TrendingUp,
  Settings as SettingsIcon,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Clock
} from 'lucide-react';
import { useData } from '../../context/DataContext';

interface SidebarProps {
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onCloseMobile }) => {
  const { saveStatus, lastSavedAt } = useData();

  const navItems = [
    { to: '/', label: 'Calendar', icon: CalendarIcon },
    { to: '/weekly-plan', label: 'Weekly Plan', icon: ListTodo },
    { to: '/performance', label: 'Performance', icon: TrendingUp },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <aside className="w-64 h-full flex flex-col justify-between border-r border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card select-none">
      <div>
        {/* Brand Header */}
        <div className="p-6 border-b border-paper-border dark:border-charcoal-border flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-accent text-white flex items-center justify-center font-serif text-lg font-bold shadow-sm">
              D
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold tracking-tight text-ink-primary dark:text-white">
                Daymark
              </h1>
              <p className="text-xs text-ink-secondary dark:text-gray-400">Personal Work Tracker</p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-accent/10 text-accent dark:bg-white/10 dark:text-white font-semibold shadow-xs'
                      : 'text-ink-secondary dark:text-gray-400 hover:text-ink-primary dark:hover:text-gray-200 hover:bg-paper-subtle dark:hover:bg-charcoal-subtle'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Sync / Saving Status Footer */}
      <div className="p-4 border-t border-paper-border dark:border-charcoal-border bg-paper-bg/50 dark:bg-charcoal-bg/30">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            {saveStatus === 'saving' && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-accent dark:text-accent-light animate-spin" />
                <span className="text-ink-secondary dark:text-gray-400">Saving...</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-status-completed" />
                <span className="text-status-completed font-medium">All changes saved</span>
              </>
            )}
            {saveStatus === 'error' && (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                <span className="text-red-500 font-medium">Save failed</span>
              </>
            )}
            {saveStatus === 'idle' && (
              <>
                <Clock className="w-3.5 h-3.5 text-ink-muted dark:text-gray-500" />
                <span className="text-ink-muted dark:text-gray-500">
                  {lastSavedAt
                    ? `Saved at ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Ready'}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
