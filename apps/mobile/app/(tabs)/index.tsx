import React from 'react';
import { View, Text, FlatList, StyleSheet, SafeAreaView } from 'react-native';
import { formatFullDate, WorkItem } from '@daymark/shared';
import { useMobileTheme } from '../../context/MobileThemeContext';
import { useMobileData } from '../../context/MobileDataContext';
import { WeekHeader } from '../../components/WeekHeader';
import { DailySummaryCard } from '../../components/DailySummaryCard';
import { PreviousDayComparisonCard } from '../../components/PreviousDayComparisonCard';
import { DayActivityCard } from '../../components/DayActivityCard';

export default function CalendarScreen() {
  const { colors } = useMobileTheme();
  const { selectedDate, plannedItems, dailyLogs, isSaving } = useMobileData();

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
        data={plannedItems}
        keyExtractor={(item) => `${selectedDate}-${item.id}`}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={
          <View>
            {/* Selected Date Header */}
            <View style={styles.dateHeaderRow}>
              <View>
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
                Planned Activities ({plannedItems.length})
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }: { item: WorkItem }) => {
          const log = logsMap.get(item.id) || null;
          return <DayActivityCard item={item} log={log} />;
        }}
        ListEmptyComponent={
          <View style={[styles.emptyBox, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Text style={[styles.emptyBoxTitle, { color: colors.textPrimary }]}>
              No activities planned for this week
            </Text>
            <Text style={[styles.emptyBoxSub, { color: colors.textSecondary }]}>
              Go to the Weekly Plan tab to add and schedule your activities.
            </Text>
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
  }
});
