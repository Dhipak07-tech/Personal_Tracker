import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDurationMinutes, formatShortDate } from '@daymark/shared';
import { useMobileTheme } from '../context/MobileThemeContext';
import { useMobileData } from '../context/MobileDataContext';

export const PreviousDayComparisonCard: React.FC = () => {
  const { colors } = useMobileTheme();
  const { previousDayComparison } = useMobileData();

  const {
    previousDate,
    hasPreviousData,
    currentCompletionPercentage,
    previousCompletionPercentage,
    percentagePointDiff,
    completedActivitiesDiff,
    durationDiffMinutes,
    status,
    previousUnfinishedItems
  } = previousDayComparison;

  if (!hasPreviousData) {
    return (
      <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} style={{ marginRight: 6 }} />
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
          No previous day records ({formatShortDate(previousDate)}) to compare.
        </Text>
      </View>
    );
  }

  const sign = (val: number | null) => {
    if (val === null || val === 0) return '0';
    return val > 0 ? `+${val}` : `${val}`;
  };

  const deltaDurationStr = (minutes: number | null) => {
    if (minutes === null || minutes === 0) return '0m';
    const absStr = formatDurationMinutes(Math.abs(minutes));
    return minutes > 0 ? `+${absStr}` : `-${absStr}`;
  };

  const statusLabel =
    status === 'improved' ? 'Improved' : status === 'decreased' ? 'Decreased' : 'Unchanged';

  const statusColor =
    status === 'improved'
      ? colors.completed
      : status === 'decreased'
      ? colors.incomplete
      : colors.textSecondary;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.headerRow, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Compared to {formatShortDate(previousDate)}
        </Text>
        <View style={[styles.statusBadge, { borderColor: statusColor }]}>
          <Text style={[styles.statusBadgeText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricItem}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Completion Diff</Text>
          <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
            {sign(percentagePointDiff)} pp
          </Text>
          <Text style={[styles.metricSub, { color: colors.textMuted }]}>
            {previousCompletionPercentage}% → {currentCompletionPercentage}%
          </Text>
        </View>

        <View style={styles.metricItem}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Completed Diff</Text>
          <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
            {sign(completedActivitiesDiff)}
          </Text>
          <Text style={[styles.metricSub, { color: colors.textMuted }]}>activities</Text>
        </View>

        <View style={styles.metricItem}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Time Diff</Text>
          <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
            {deltaDurationStr(durationDiffMinutes)}
          </Text>
          <Text style={[styles.metricSub, { color: colors.textMuted }]}>recorded</Text>
        </View>
      </View>

      {previousUnfinishedItems.length > 0 && (
        <View style={[styles.unfinishedSection, { borderTopColor: colors.border }]}>
          <Text style={[styles.unfinishedTitle, { color: colors.incomplete }]}>
            Unfinished on {formatShortDate(previousDate)}:
          </Text>
          {previousUnfinishedItems.map((item) => (
            <Text key={item.workItemId} style={[styles.unfinishedItemText, { color: colors.textSecondary }]}>
              • {item.workItemName} {item.reason ? `(${item.reason})` : ''}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12
  },
  emptyText: {
    fontSize: 12
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    marginBottom: 10
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: '600'
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  metricItem: {
    flex: 1
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '500',
    marginBottom: 2
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '700'
  },
  metricSub: {
    fontSize: 10,
    marginTop: 1
  },
  unfinishedSection: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1
  },
  unfinishedTitle: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4
  },
  unfinishedItemText: {
    fontSize: 11,
    marginLeft: 4,
    marginBottom: 2
  }
});

