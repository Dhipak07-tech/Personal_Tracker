import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MobileThemeProvider, useMobileTheme } from '../context/MobileThemeContext';
import { MobileAuthProvider } from '../context/MobileAuthContext';
import { MobileDataProvider } from '../context/MobileDataContext';

function RootNavigation() {
  const { isDark } = useMobileTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <MobileThemeProvider>
      <MobileAuthProvider>
        <MobileDataProvider>
          <RootNavigation />
        </MobileDataProvider>
      </MobileAuthProvider>
    </MobileThemeProvider>
  );
}

