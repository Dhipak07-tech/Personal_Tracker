import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { parseLocalDate, formatLocalDate } from '@daymark/shared';
import { useMobileTheme } from '../context/MobileThemeContext';

interface MiniMonthModalProps {
  visible: boolean;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onClose: () => void;
}

export const MiniMonthModal: React.FC<MiniMonthModalProps> = ({
  visible,
  selectedDate,
  onSelectDate,
  onClose
}) => {
  const { colors } = useMobileTheme();
  const initial = parseLocalDate(selectedDate);
  const [currentYear, setCurrentYear] = useState(initial.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(initial.getMonth());

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const startingDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const days: (string | null)[] = [];
  for (let i = 0; i < startingDayOfWeek; i++) {
    days.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(formatLocalDate(new Date(currentYear, currentMonth, d)));
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
              {monthNames[currentMonth]} {currentYear}
            </Text>
            <View style={styles.headerControls}>
              <TouchableOpacity onPress={prevMonth} style={styles.iconBtn}>
                <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={nextMonth} style={styles.iconBtn}>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={[styles.iconBtn, { marginLeft: 8 }]}>
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.weekLabelsRow}>
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <Text key={d} style={[styles.weekLabel, { color: colors.textMuted }]}>
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {days.map((dayStr, idx) => {
              if (!dayStr) {
                return <View key={`empty-${idx}`} style={styles.dayCell} />;
              }
              const isSelected = dayStr === selectedDate;
              const dayNum = parseInt(dayStr.split('-')[2], 10);

              return (
                <TouchableOpacity
                  key={dayStr}
                  onPress={() => {
                    onSelectDate(dayStr);
                    onClose();
                  }}
                  style={[
                    styles.dayCell,
                    isSelected && { backgroundColor: colors.accent, borderRadius: 8 }
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                      isSelected && { fontWeight: '700' }
                    ]}
                  >
                    {dayNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600'
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  iconBtn: {
    padding: 4
  },
  weekLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 10
  },
  weekLabel: {
    width: 36,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500'
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center'
  },
  dayText: {
    fontSize: 13,
    fontWeight: '500'
  }
});

