import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  WorkItem,
  DailyLog,
  CompletionStatus,
  UNFINISHED_REASONS,
  minutesToHoursAndMinutes,
  hoursAndMinutesToMinutes
} from '@daymark/shared';
import { useMobileTheme } from '../context/MobileThemeContext';
import { useMobileData } from '../context/MobileDataContext';

interface DayActivityCardProps {
  item: WorkItem;
  log: DailyLog | null;
}

export const DayActivityCard: React.FC<DayActivityCardProps> = ({ item, log }) => {
  const { colors } = useMobileTheme();
  const { logWork } = useMobileData();

  const currentStatus: CompletionStatus = log?.status || 'not_started';
  const currentDuration = log?.duration_minutes || 0;
  const currentReason = log?.reason || '';
  const currentNotes = log?.notes || '';

  const initialTime = minutesToHoursAndMinutes(currentDuration);
  const [hours, setHours] = useState<string>(initialTime.hours ? String(initialTime.hours) : '');
  const [minutes, setMinutes] = useState<string>(initialTime.minutes ? String(initialTime.minutes) : '');

  const [selectedReason, setSelectedReason] = useState<string>(() => {
    if (!currentReason) return '';
    return (UNFINISHED_REASONS as readonly string[]).includes(currentReason) ? currentReason : 'Other';
  });
  const [customReason, setCustomReason] = useState<string>(() => {
    if (!currentReason) return '';
    return (UNFINISHED_REASONS as readonly string[]).includes(currentReason) ? '' : currentReason;
  });

  const [notes, setNotes] = useState<string>(currentNotes);
  const [showNotes, setShowNotes] = useState<boolean>(!!currentNotes);

  useEffect(() => {
    const t = minutesToHoursAndMinutes(log?.duration_minutes || 0);
    setHours(t.hours ? String(t.hours) : '');
    setMinutes(t.minutes ? String(t.minutes) : '');
    const r = log?.reason || '';
    if ((UNFINISHED_REASONS as readonly string[]).includes(r)) {
      setSelectedReason(r);
      setCustomReason('');
    } else if (r) {
      setSelectedReason('Other');
      setCustomReason(r);
    } else {
      setSelectedReason('');
      setCustomReason('');
    }
    setNotes(log?.notes || '');
    if (log?.notes) setShowNotes(true);
  }, [log]);

  const handleStatusChange = async (newStatus: CompletionStatus) => {
    let effectiveReason: string | null = null;
    if (newStatus === 'not_completed') {
      effectiveReason = selectedReason === 'Other' ? customReason : selectedReason || 'Other';
    }
    const h = parseInt(hours, 10) || 0;
    const m = parseInt(minutes, 10) || 0;
    const totalMinutes = hoursAndMinutesToMinutes(h, m);
    await logWork(item.id, totalMinutes, newStatus, effectiveReason, notes);
  };

  const handleTimeBlur = async () => {
    const h = parseInt(hours, 10) || 0;
    const m = parseInt(minutes, 10) || 0;
    const totalMinutes = hoursAndMinutesToMinutes(h, m);
    let effectiveReason: string | null = null;
    if (currentStatus === 'not_completed') {
      effectiveReason = selectedReason === 'Other' ? customReason : selectedReason;
    }
    await logWork(item.id, totalMinutes, currentStatus, effectiveReason, notes);
  };

  const handleReasonSelect = async (r: string) => {
    setSelectedReason(r);
    const effective = r === 'Other' ? customReason : r;
    const h = parseInt(hours, 10) || 0;
    const m = parseInt(minutes, 10) || 0;
    await logWork(item.id, hoursAndMinutesToMinutes(h, m), 'not_completed', effective, notes);
  };

  const handleCustomReasonBlur = async () => {
    const h = parseInt(hours, 10) || 0;
    const m = parseInt(minutes, 10) || 0;
    await logWork(item.id, hoursAndMinutesToMinutes(h, m), 'not_completed', customReason, notes);
  };

  const handleNotesBlur = async () => {
    const h = parseInt(hours, 10) || 0;
    const m = parseInt(minutes, 10) || 0;
    let effectiveReason: string | null = null;
    if (currentStatus === 'not_completed') {
      effectiveReason = selectedReason === 'Other' ? customReason : selectedReason;
    }
    await logWork(item.id, hoursAndMinutesToMinutes(h, m), currentStatus, effectiveReason, notes);
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor:
            currentStatus === 'completed'
              ? colors.completed
              : currentStatus === 'not_completed'
              ? colors.incomplete
              : colors.border
        }
      ]}
    >
      {/* Activity Header */}
      <View style={styles.topRow}>
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{item.name}</Text>
          {item.description ? (
            <Text style={[styles.desc, { color: colors.textSecondary }]}>{item.description}</Text>
          ) : null}
        </View>

        {/* Duration input */}
        <View style={[styles.durationRow, { borderColor: colors.border, backgroundColor: colors.cardSubtle }]}>
          <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
          <TextInput
            style={[styles.timeInput, { color: colors.textPrimary }]}
            value={hours}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={2}
            onChangeText={setHours}
            onBlur={handleTimeBlur}
          />
          <Text style={[styles.timeUnit, { color: colors.textSecondary }]}>h</Text>
          <TextInput
            style={[styles.timeInput, { color: colors.textPrimary }]}
            value={minutes}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={2}
            onChangeText={setMinutes}
            onBlur={handleTimeBlur}
          />
          <Text style={[styles.timeUnit, { color: colors.textSecondary }]}>m</Text>
        </View>
      </View>

      {/* Status Picker Buttons */}
      <View style={styles.statusButtonsRow}>
        <TouchableOpacity
          onPress={() => handleStatusChange('not_started')}
          style={[
            styles.statusBtn,
            { borderColor: colors.border },
            currentStatus === 'not_started' && { backgroundColor: colors.cardSubtle }
          ]}
        >
          <Text
            style={[
              styles.statusBtnText,
              { color: currentStatus === 'not_started' ? colors.textPrimary : colors.textSecondary }
            ]}
          >
            Not started
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleStatusChange('in_progress')}
          style={[
            styles.statusBtn,
            { borderColor: colors.border },
            currentStatus === 'in_progress' && { backgroundColor: colors.inProgressBg }
          ]}
        >
          <Text
            style={[
              styles.statusBtnText,
              { color: currentStatus === 'in_progress' ? colors.inProgress : colors.textSecondary }
            ]}
          >
            In progress
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleStatusChange('completed')}
          style={[
            styles.statusBtn,
            { borderColor: colors.border },
            currentStatus === 'completed' && { backgroundColor: colors.completedBg }
          ]}
        >
          <Text
            style={[
              styles.statusBtnText,
              { color: currentStatus === 'completed' ? colors.completed : colors.textSecondary }
            ]}
          >
            Completed
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleStatusChange('not_completed')}
          style={[
            styles.statusBtn,
            { borderColor: colors.border },
            currentStatus === 'not_completed' && { backgroundColor: colors.incompleteBg }
          ]}
        >
          <Text
            style={[
              styles.statusBtnText,
              { color: currentStatus === 'not_completed' ? colors.incomplete : colors.textSecondary }
            ]}
          >
            Not completed
          </Text>
        </TouchableOpacity>
      </View>

      {/* Reason for unfinished work */}
      {currentStatus === 'not_completed' && (
        <View style={[styles.reasonContainer, { borderTopColor: colors.border }]}>
          <Text style={[styles.reasonHeading, { color: colors.incomplete }]}>
            Reason for incomplete work:
          </Text>
          <View style={styles.reasonPillsRow}>
            {UNFINISHED_REASONS.map((r) => {
              const isRSelected = selectedReason === r;
              return (
                <TouchableOpacity
                  key={r}
                  onPress={() => handleReasonSelect(r)}
                  style={[
                    styles.reasonPill,
                    {
                      borderColor: isRSelected ? colors.incomplete : colors.border,
                      backgroundColor: isRSelected ? colors.incompleteBg : colors.cardSubtle
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.reasonPillText,
                      { color: isRSelected ? colors.incomplete : colors.textSecondary }
                    ]}
                  >
                    {r}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedReason === 'Other' && (
            <TextInput
              style={[
                styles.customReasonInput,
                { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle }
              ]}
              placeholder="Specify custom reason..."
              placeholderTextColor={colors.textMuted}
              value={customReason}
              onChangeText={setCustomReason}
              onBlur={handleCustomReasonBlur}
            />
          )}
        </View>
      )}

      {/* Notes Toggle & Input */}
      <View style={styles.footerRow}>
        <TouchableOpacity
          onPress={() => setShowNotes(!showNotes)}
          style={styles.notesToggleBtn}
        >
          <Ionicons name="document-text-outline" size={14} color={colors.textSecondary} />
          <Text style={[styles.notesToggleText, { color: colors.textSecondary }]}>
            {notes ? 'Edit note' : '+ Add note'}
          </Text>
        </TouchableOpacity>
      </View>

      {showNotes && (
        <TextInput
          style={[
            styles.notesInput,
            { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle }
          ]}
          placeholder="Daily activity note..."
          placeholderTextColor={colors.textMuted}
          value={notes}
          onChangeText={setNotes}
          onBlur={handleNotesBlur}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10
  },
  titleContainer: {
    flex: 1,
    marginRight: 10
  },
  title: {
    fontSize: 15,
    fontWeight: '600'
  },
  desc: {
    fontSize: 12,
    marginTop: 2
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1
  },
  timeInput: {
    width: 24,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    padding: 0
  },
  timeUnit: {
    fontSize: 11,
    marginHorizontal: 1
  },
  statusButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 8
  },
  statusBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  statusBtnText: {
    fontSize: 10,
    fontWeight: '600'
  },
  reasonContainer: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1
  },
  reasonHeading: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6
  },
  reasonPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6
  },
  reasonPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1
  },
  reasonPillText: {
    fontSize: 10,
    fontWeight: '500'
  },
  customReasonInput: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    marginTop: 4
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4
  },
  notesToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  notesToggleText: {
    fontSize: 11,
    fontWeight: '500'
  },
  notesInput: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    marginTop: 6
  }
});
