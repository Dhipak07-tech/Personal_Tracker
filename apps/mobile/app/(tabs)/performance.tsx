import React from 'react';
import { View, Text, ScrollView, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  formatDurationMinutes,
  formatShortDate,
  parseLocalDate,
  DaySummaryItem
} from '@daymark/shared';
import { useMobileTheme } from '../../context/MobileThemeContext';
import { useMobileData } from '../../context/MobileDataContext';

export default function PerformanceScreen() {
  const { colors } = useMobileTheme();
  const {
    selectedWeekStart,
    weeklyPerformance,
    navigateToPreviousWeek,
    navigateToNextWeek,
    navigateToToday,
    setSelectedDate
  } = useMobileData();

  const {
    days,
    averageDailyCompletionPercentage,
    aggregateCompletionRate,
    totalPlannedActivities,
    totalCompletedActivities,
    totalRecordedMinutes,
    daysWithDataCount,
    unfinishedSummary
  } = weeklyPerformance;

  const startDay = parseLocalDate(selectedWeekStart);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const weekLabel = `Week of ${monthNames[startDay.getMonth()]} ${startDay.getDate()}, ${startDay.getFullYear()}`;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.subTitle, { color: colors.textSecondary }]}>Weekly Summary</Text>
          <Text style={[styles.mainTitle, { color: colors.textPrimary }]}>{weekLabel}</Text>
        </View>

        {/* Primary Metrics 2x2 Grid */}
        <View style={styles.grid2x2}>
          <View style={[styles.metricBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Daily Average</Text>
            <Text style={[styles.metricVal, { color: colors.textPrimary }]}>
              {averageDailyCompletionPercentage !== null ? `${averageDailyCompletionPercentage}%` : '—'}
            </Text>
            <Text style={[styles.metricHint, { color: colors.textMuted }]}>
              {daysWithDataCount} days recorded
            </Text>
          </View>

          <View style={[styles.metricBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Aggregate Rate</Text>
            <Text style={[styles.metricVal, { color: colors.accent }]}>
              {aggregateCompletionRate !== null ? `${aggregateCompletionRate}%` : '—'}
            </Text>
            <Text style={[styles.metricHint, { color: colors.textMuted }]}>
              {totalCompletedActivities}/{totalPlannedActivities} tasks
            </Text>
          </View>

          <View style={[styles.metricBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Total Time</Text>
            <Text style={[styles.metricVal, { color: colors.textPrimary }]}>
              {formatDurationMinutes(totalRecordedMinutes)}
            </Text>
            <Text style={[styles.metricHint, { color: colors.textMuted }]}>all planned work</Text>
          </View>

          <View style={[styles.metricBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Completed</Text>
            <Text style={[styles.metricVal, { color: colors.completed }]}>
              {totalCompletedActivities}
            </Text>
            <Text style={[styles.metricHint, { color: colors.textMuted }]}>activities finished</Text>
          </View>
        </View>

        {/* Daily Completion Chart */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Daily Trend</Text>
          <View style={styles.chartContainer}>
            {days.map((d: DaySummaryItem) => {
              const hasData = d.metrics.completionPercentage !== null;
              const pct = d.metrics.completionPercentage || 0;
              const heightPct = hasData ? Math.max(10, pct) : 0;

              return (
                <TouchableOpacity
                  key={d.date}
                  onPress={() => setSelectedDate(d.date)}
                  style={styles.chartCol}
                >
                  <Text style={[styles.chartValText, { color: colors.textSecondary }]}>
                    {hasData ? `${pct}%` : ''}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.cardSubtle }]}>
                    {hasData && (
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${heightPct}%`,
                            backgroundColor: pct === 100 ? colors.completed : colors.accent
                          }
                        ]}
                      />
                    )}
                  </View>
                  <Text style={[styles.chartDayText, { color: colors.textSecondary }]}>{d.dayOfWeek}</Text>
                  <Text style={[styles.chartDateText, { color: colors.textMuted }]}>
                    {parseLocalDate(d.date).getDate()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Unfinished Registry */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.incomplete }]}>
            Unfinished Activities & Reasons ({unfinishedSummary.length})
          </Text>

          {unfinishedSummary.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              No incomplete work recorded this week.
            </Text>
          ) : (
            unfinishedSummary.map((item, idx: number) => (
              <View
                key={idx}
                style={[
                  styles.unfinishedRow,
                  { backgroundColor: colors.incompleteBg, borderColor: colors.border }
                ]}
              >
                <View style={styles.unfHeader}>
                  <Text style={[styles.unfName, { color: colors.textPrimary }]}>{item.workItemName}</Text>
                  <Text style={[styles.unfDate, { color: colors.textSecondary }]}>
                    {formatShortDate(item.date)} • {formatDurationMinutes(item.durationMinutes)}
                  </Text>
                </View>
                <Text style={[styles.unfReason, { color: colors.incomplete }]}>
                  Reason: {item.reason || 'None specified'}
                </Text>
              </View>
            ))
          )}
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
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16
  },
  metricBox: {
    width: '48%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2
  },
  metricVal: {
    fontSize: 22,
    fontWeight: '700'
  },
  metricHint: {
    fontSize: 10,
    marginTop: 2
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 14
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
    paddingBottom: 8
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end'
  },
  chartValText: {
    fontSize: 8,
    fontWeight: '600',
    marginBottom: 4
  },
  barTrack: {
    width: 22,
    height: 90,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end'
  },
  barFill: {
    width: '100%',
    borderRadius: 6
  },
  chartDayText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 6
  },
  chartDateText: {
    fontSize: 10
  },
  emptyText: {
    fontSize: 12,
    textAlign: 'center',
    marginVertical: 12
  },
  unfinishedRow: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    marginBottom: 8
  },
  unfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2
  },
  unfName: {
    fontSize: 13,
    fontWeight: '600'
  },
  unfDate: {
    fontSize: 10
  },
  unfReason: {
    fontSize: 11,
    fontWeight: '500'
  }
});

