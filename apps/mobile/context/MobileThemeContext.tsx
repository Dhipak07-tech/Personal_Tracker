import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemePreference } from '@daymark/shared';

export interface ColorScheme {
  background: string;
  card: string;
  cardSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  accent: string;
  accentLight: string;
  completed: string;
  completedBg: string;
  incomplete: string;
  incompleteBg: string;
  inProgress: string;
  inProgressBg: string;
}

export const lightColors: ColorScheme = {
  background: '#FBFBFA',
  card: '#FFFFFF',
  cardSubtle: '#F4F4F1',
  textPrimary: '#1A1A1C',
  textSecondary: '#6E6E75',
  textMuted: '#9E9EA4',
  border: '#E8E8E4',
  accent: '#25354C',
  accentLight: '#EBF1F8',
  completed: '#16A34A',
  completedBg: '#F0FDF4',
  incomplete: '#D97706',
  incompleteBg: '#FFFBEB',
  inProgress: '#2563EB',
  inProgressBg: '#EFF6FF'
};

export const darkColors: ColorScheme = {
  background: '#141416',
  card: '#1C1C1F',
  cardSubtle: '#222226',
  textPrimary: '#EDEDED',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  border: '#2A2A2E',
  accent: '#3A4D6B',
  accentLight: '#1E293B',
  completed: '#22C55E',
  completedBg: '#14532D20',
  incomplete: '#F59E0B',
  incompleteBg: '#78350F20',
  inProgress: '#3B82F6',
  inProgressBg: '#1E3A8A20'
};

interface MobileThemeContextType {
  theme: ThemePreference;
  setTheme: (t: ThemePreference) => void;
  colors: ColorScheme;
  isDark: boolean;
}

const MobileThemeContext = createContext<MobileThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'daymark_mobile_theme';

export const MobileThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [theme, setThemeState] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setThemeState(saved);
      }
    });
  }, []);

  const setTheme = (t: ThemePreference) => {
    setThemeState(t);
    AsyncStorage.setItem(THEME_STORAGE_KEY, t);
  };

  const isDark = theme === 'system' ? systemScheme === 'dark' : theme === 'dark';
  const colors = isDark ? darkColors : lightColors;

  return (
    <MobileThemeContext.Provider value={{ theme, setTheme, colors, isDark }}>
      {children}
    </MobileThemeContext.Provider>
  );
};

export const useMobileTheme = () => {
  const context = useContext(MobileThemeContext);
  if (!context) {
    throw new Error('useMobileTheme must be used within MobileThemeProvider');
  }
  return context;
};

