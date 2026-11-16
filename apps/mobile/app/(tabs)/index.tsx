import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatFullDate, WorkItem } from '@daymark/shared';
import { useMobileTheme } from '../../context/MobileThemeContext';
import { useMobileData } from '../../context/MobileDataContext';
import { WeekHeader } from '../../components/WeekHeader';
import { DailySummaryCard } from '../../components/DailySummaryCard';
import { PreviousDayComparisonCard } from '../../components/PreviousDayComparisonCard';
import { DayActivityCard } from '../../components/DayActivityCard';
import { useRouter } from 'expo-router';

export default function CalendarScreen() {
  const { colors } = useMobileTheme();
  const {
    selectedDate,
    scheduledForSelectedDate,
    dailyLogs,
    isSaving,
    removeActivityFromDate
  } = useMobileData();

  const router = useRouter();
  const fullDateLabel = formatFullDate(selectedDate);

  const logsMap = new Map();
  for (const log of dailyLogs) {
    if (log.log_date === selectedDate) {
      logsMap.set(log.work_item_id, log);
    }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <WeekHeader />

      <FlatList
        data={scheduledForSelectedDate}
        keyExtractor={(item) => `${selectedDate}-${item.id}`}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={
          <View>
            {/* Selected Date Header */}
            <View style={styles.dateHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dateSub, { color: colors.textSecondary }]}>Selected Date</Text>
                <Text style={[styles.dateTitle, { color: colors.textPrimary }]}>{fullDateLabel}</Text>
              </View>
              {isSaving && (
                <Text style={[styles.savingBadge, { color: colors.accent }]}>Saving...</Text>
              )}
            </View>

            {/* Daily Completion Summary Card */}
            <DailySummaryCard />

            {/* Previous Day Comparison Card */}
            <PreviousDayComparisonCard />

            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Scheduled for This Day ({scheduledForSelectedDate.length})
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }: { item: WorkItem }) => {
          const log = logsMap.get(item.id) || null;
          return (
            <View style={styles.itemWrapper}>
              <DayActivityCard item={item} log={log} />
              <TouchableOpacity
                onPress={() => removeActivityFromDate(selectedDate, item.id)}
                style={styles.removeBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close-circle-outline" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={[styles.emptyBox, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Ionicons name="calendar-outline" size={28} color={colors.textMuted} style={{ marginBottom: 6 }} />
            <Text style={[styles.emptyBoxTitle, { color: colors.textPrimary }]}>
              No activities planned for {fullDateLabel}
            </Text>
            <Text style={[styles.emptyBoxSub, { color: colors.textSecondary, marginBottom: 12 }]}>
              Create a daily plan or schedule a date range in My Plans.
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/weekly-plan')}
              style={[styles.addPlanBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.addPlanBtnText}>Add Plan for This Date</Text>
            </TouchableOpacity>
          </View>
        }
      />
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
  dateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 12
  },
  dateSub: {
    fontSize: 11,
    textTransform: 'uppercase',
    fontWeight: '600',
    letterSpacing: 0.5
  },
  dateTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 2
  },
  savingBadge: {
    fontSize: 12,
    fontWeight: '600'
  },
  sectionHeader: {
    marginVertical: 8
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600'
  },
  itemWrapper: {
    position: 'relative',
    marginBottom: 4
  },
  removeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    padding: 4
  },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    marginTop: 8
  },
  emptyBoxTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4
  },
  emptyBoxSub: {
    fontSize: 12,
    textAlign: 'center'
  },
  addPlanBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8
  },
  addPlanBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600'
  }
});
