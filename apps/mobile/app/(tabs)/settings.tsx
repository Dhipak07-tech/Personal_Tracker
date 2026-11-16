import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemePreference } from '@daymark/shared';
import { useMobileTheme } from '../../context/MobileThemeContext';
import { useMobileAuth } from '../../context/MobileAuthContext';
import { useMobileData } from '../../context/MobileDataContext';

export default function SettingsScreen() {
  const { theme, setTheme, colors } = useMobileTheme();
  const { user, isConfigured, signOut } = useMobileAuth();
  const { seedDemoScenario } = useMobileData();

  const themeOptions: { id: ThemePreference; label: string; icon: any }[] = [
    { id: 'light', label: 'Light', icon: 'sunny-outline' },
    { id: 'dark', label: 'Dark', icon: 'moon-outline' },
    { id: 'system', label: 'System', icon: 'phone-portrait-outline' }
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={[styles.subTitle, { color: colors.textSecondary }]}>Preferences</Text>
          <Text style={[styles.mainTitle, { color: colors.textPrimary }]}>Settings</Text>
        </View>

        {/* Theme Preference */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Appearance</Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
            Saved locally on this device.
          </Text>

          <View style={styles.themeRow}>
            {themeOptions.map((t) => {
              const isSelected = theme === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTheme(t.id)}
                  style={[
                    styles.themeBtn,
                    {
                      borderColor: isSelected ? colors.accent : colors.border,
                      backgroundColor: isSelected ? colors.accentLight : colors.cardSubtle
                    }
                  ]}
                >
                  <Ionicons
                    name={t.icon}
                    size={18}
                    color={isSelected ? colors.accent : colors.textSecondary}
                    style={{ marginBottom: 4 }}
                  />
                  <Text
                    style={[
                      styles.themeBtnText,
                      { color: isSelected ? colors.accent : colors.textPrimary },
                      isSelected && { fontWeight: '700' }
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Backend & Offline Mode */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Backend & Sync</Text>
            <View
              style={[
                styles.badge,
                {
                  borderColor: isConfigured ? colors.completed : colors.border,
                  backgroundColor: isConfigured ? colors.completedBg : colors.cardSubtle
                }
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: isConfigured ? colors.completed : colors.textSecondary }
                ]}
              >
                {isConfigured ? 'Supabase Live' : 'Offline / Local'}
              </Text>
            </View>
          </View>
          <Text style={[styles.cardSub, { color: colors.textSecondary, marginTop: 4 }]}>
            {isConfigured
              ? 'Synchronized with Supabase PostgreSQL and Row Level Security.'
              : 'Operating offline with local device persistence. Seamlessly updates when Supabase credentials are configured.'}
          </Text>
        </View>

        {/* Test Scenario Reset Tool */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Prompt Test Scenario
          </Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary, marginBottom: 10 }]}>
            Resets data to 4 standard activities (Java Development, Dance, Reading Book, College Work) with Monday set to 75% completion.
          </Text>
          <TouchableOpacity
            onPress={seedDemoScenario}
            style={[styles.actionBtn, { backgroundColor: colors.accentLight, borderColor: colors.accent }]}
          >
            <Ionicons name="refresh-outline" size={16} color={colors.accent} style={{ marginRight: 6 }} />
            <Text style={[styles.actionBtnText, { color: colors.accent }]}>
              Reset to 75% Test Data
            </Text>
          </TouchableOpacity>
        </View>

        {/* Account Info & Logout */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Session</Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
            {user?.email || 'Guest Journal User'}
          </Text>

          <TouchableOpacity
            onPress={() => signOut()}
            style={[styles.logoutBtn, { borderColor: colors.border }]}
          >
            <Ionicons name="log-out-outline" size={16} color={colors.incomplete} style={{ marginRight: 6 }} />
            <Text style={[styles.logoutText, { color: colors.incomplete }]}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32
  },
  header: {
    marginBottom: 16
  },
  subTitle: {
    fontSize: 11,
    textTransform: 'uppercase',
    fontWeight: '600',
    letterSpacing: 0.5
  },
  mainTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 2
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600'
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12
  },
  themeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  themeBtnText: {
    fontSize: 12,
    fontWeight: '500'
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600'
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600'
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12
  },
  logoutText: {
    fontSize: 12,
    fontWeight: '600'
  }
});

