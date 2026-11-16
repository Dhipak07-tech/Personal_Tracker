import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDurationMinutes } from '@daymark/shared';
import { useMobileTheme } from '../context/MobileThemeContext';
import { useMobileData } from '../context/MobileDataContext';

export const DailySummaryCard: React.FC = () => {
  const { colors } = useMobileTheme();
  const { selectedDayMetrics } = useMobileData();

  const {
    totalPlannedActivities,
    completedActivities,
    unfinishedActivities,
    totalDurationMinutes,
    completionPercentage,
    hasPlannedActivities
  } = selectedDayMetrics;

  if (!hasPlannedActivities) {
    return (
      <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="calendar-outline" size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
          No activities planned for this date.
        </Text>
      </View>
    );
  }

  const pct = completionPercentage ?? 0;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.topRow}>
        <View style={styles.leftMetrics}>
          <Text style={[styles.pctValue, { color: colors.textPrimary }]}>{pct}%</Text>
          <Text style={[styles.pctLabel, { color: colors.textSecondary }]}>Completion</Text>
        </View>

        <View style={styles.badgesRow}>
          <View style={[styles.metricBadge, { backgroundColor: colors.cardSubtle, borderColor: colors.border }]}>
            <Ionicons name="checkmark-circle-outline" size={14} color={colors.completed} />
            <Text style={[styles.metricText, { color: colors.textPrimary }]}>
              {completedActivities}/{totalPlannedActivities}
            </Text>
          </View>

          <View style={[styles.metricBadge, { backgroundColor: colors.cardSubtle, borderColor: colors.border }]}>
            <Ionicons name="time-outline" size={14} color={colors.accent} />
            <Text style={[styles.metricText, { color: colors.textPrimary }]}>
              {formatDurationMinutes(totalDurationMinutes)}
            </Text>
          </View>

          {unfinishedActivities > 0 && (
            <View style={[styles.metricBadge, { backgroundColor: colors.incompleteBg, borderColor: colors.incomplete }]}>
              <Ionicons name="alert-circle-outline" size={14} color={colors.incomplete} />
              <Text style={[styles.metricText, { color: colors.incomplete }]}>
                {unfinishedActivities} left
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Progress Bar */}
      <View style={[styles.progressBarTrack, { backgroundColor: colors.cardSubtle, borderColor: colors.border }]}>
        <View
          style={[
            styles.progressBarFill,
            {
              width: `${Math.min(100, Math.max(0, pct))}%`,
              backgroundColor: pct === 100 ? colors.completed : colors.accent
            }
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12
  },
  emptyText: {
    fontSize: 13
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  leftMetrics: {
    flexDirection: 'row',
    alignItems: 'baseline'
  },
  pctValue: {
    fontSize: 26,
    fontWeight: '700',
    marginRight: 6
  },
  pctLabel: {
    fontSize: 12,
    fontWeight: '500'
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  metricBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4
  },
  metricText: {
    fontSize: 11,
    fontWeight: '600'
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4
  }
});

