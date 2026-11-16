import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Menu, X, Calendar as CalendarIcon } from 'lucide-react';
import { useData } from '../../context/DataContext';

export const AppLayout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { navigateToToday } = useData();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-paper-bg dark:bg-charcoal-bg font-sans">
      {/* Desktop Sidebar */}
      <div className="hidden md:block shrink-0 h-full">
        <Sidebar />
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-paper-card dark:bg-charcoal-card transform transition-transform duration-200 ease-in-out md:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar onCloseMobile={() => setMobileMenuOpen(false)} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-paper-border dark:border-charcoal-border bg-paper-card dark:bg-charcoal-card">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-md text-ink-secondary dark:text-gray-300 hover:bg-paper-subtle dark:hover:bg-charcoal-subtle"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <span className="font-serif font-semibold text-lg text-ink-primary dark:text-white">Daymark</span>

          <button
            onClick={navigateToToday}
            className="text-xs font-medium px-2.5 py-1 rounded bg-accent/10 text-accent dark:bg-white/10 dark:text-white flex items-center space-x-1"
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Today</span>
          </button>
        </header>

        {/* Content Viewport */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

