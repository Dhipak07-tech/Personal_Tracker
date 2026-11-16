import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  SHORT_DAYS_OF_WEEK,
  parseLocalDate,
  calculateDailyMetrics
} from '@daymark/shared';
import { useMobileTheme } from '../context/MobileThemeContext';
import { useMobileData } from '../context/MobileDataContext';
import { MiniMonthModal } from './MiniMonthModal';

export const WeekHeader: React.FC = () => {
  const { colors } = useMobileTheme();
  const {
    selectedDate,
    selectedWeekStart,
    weekDays,
    scheduledForWeek,
    dailyLogs,
    setSelectedDate,
    navigateToToday,
    navigateToPreviousWeek,
    navigateToNextWeek
  } = useMobileData();

  const [monthModalVisible, setMonthModalVisible] = useState(false);

  const startDay = parseLocalDate(weekDays[0]);
  const endDay = parseLocalDate(weekDays[6]);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const weekLabel = `${monthNames[startDay.getMonth()]} ${startDay.getDate()} – ${monthNames[endDay.getMonth()]} ${endDay.getDate()}`;

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
      {/* Top Bar with range label & week navigation */}
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={() => setMonthModalVisible(true)}
          style={styles.labelButton}
        >
          <Text style={[styles.weekTitle, { color: colors.textPrimary }]}>{weekLabel}</Text>
          <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} style={{ marginLeft: 6 }} />
        </TouchableOpacity>

        <View style={styles.navControls}>
          <TouchableOpacity
            onPress={navigateToToday}
            style={[styles.todayBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.todayText, { color: colors.textPrimary }]}>Today</Text>
          </TouchableOpacity>

          <View style={[styles.arrowGroup, { borderColor: colors.border }]}>
            <TouchableOpacity onPress={navigateToPreviousWeek} style={styles.arrowBtn}>
              <Ionicons name="chevron-back" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
            <View style={[styles.arrowDivider, { backgroundColor: colors.border }]} />
            <TouchableOpacity onPress={navigateToNextWeek} style={styles.arrowBtn}>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Week Day Pills */}
      <View style={styles.daysRow}>
        {weekDays.map((dateStr, idx) => {
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayStr;
          const dayNum = parseLocalDate(dateStr).getDate();
          const dayName = SHORT_DAYS_OF_WEEK[idx];

          const plannedForDate = scheduledForWeek[dateStr] || [];
          const metrics = calculateDailyMetrics(dateStr, plannedForDate, dailyLogs);
          const hasPct = metrics.completionPercentage !== null;
          const pct = metrics.completionPercentage;

          return (
            <TouchableOpacity
              key={dateStr}
              onPress={() => setSelectedDate(dateStr)}
              style={[
                styles.dayPill,
                {
                  backgroundColor: isSelected ? colors.accentLight : colors.card,
                  borderColor: isSelected ? colors.accent : colors.border
                }
              ]}
            >
              <Text
                style={[
                  styles.dayNameText,
                  { color: isSelected ? colors.accent : colors.textSecondary }
                ]}
              >
                {dayName}
              </Text>

              <View style={styles.numContainer}>
                <Text
                  style={[
                    styles.dayNumText,
                    { color: isSelected ? colors.accent : colors.textPrimary },
                    isSelected && { fontWeight: '700' }
                  ]}
                >
                  {dayNum}
                </Text>
                {isToday && (
                  <View style={[styles.todayDot, { backgroundColor: colors.accent }]} />
                )}
              </View>

              <View style={styles.pctContainer}>
                {hasPct ? (
                  <Text
                    style={[
                      styles.pctText,
                      {
                        color:
                          pct === 100
                            ? colors.completed
                            : isSelected
                            ? colors.accent
                            : colors.textSecondary
                      }
                    ]}
                  >
                    {pct}%
                  </Text>
                ) : (
                  <Text style={[styles.pctText, { color: colors.textMuted }]}>—</Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <MiniMonthModal
        visible={monthModalVisible}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onClose={() => setMonthModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  labelButton: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  weekTitle: {
    fontSize: 16,
    fontWeight: '600'
  },
  navControls: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8
  },
  todayText: {
    fontSize: 12,
    fontWeight: '500'
  },
  arrowGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden'
  },
  arrowBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5
  },
  arrowDivider: {
    width: 1,
    height: 14
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  dayPill: {
    flex: 1,
    marginHorizontal: 2,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  dayNameText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase'
  },
  numContainer: {
    marginVertical: 4,
    alignItems: 'center'
  },
  dayNumText: {
    fontSize: 14,
    fontWeight: '600'
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2
  },
  pctContainer: {
    height: 14,
    justifyContent: 'center'
  },
  pctText: {
    fontSize: 9,
    fontWeight: '600'
  }
});
