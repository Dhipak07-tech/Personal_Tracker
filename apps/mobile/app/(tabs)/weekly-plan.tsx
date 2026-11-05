import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  SafeAreaView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WorkItem, validateWorkItemName, parseLocalDate } from '@daymark/shared';
import { useMobileTheme } from '../../context/MobileThemeContext';
import { useMobileData } from '../../context/MobileDataContext';

export default function WeeklyPlanScreen() {
  const { colors } = useMobileTheme();
  const {
    selectedWeekStart,
    workItems,
    plannedItems,
    createWorkItem,
    updateWorkItem,
    toggleWeeklyPlanItem,
    seedDemoScenario
  } = useMobileData();

  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [error, setError] = useState<string | null>(null);

  const plannedIds = new Set(plannedItems.map((p) => p.id));
  const activeItems = workItems.filter((w) => !w.is_archived);

  const startDay = parseLocalDate(selectedWeekStart);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const weekLabel = `Week of ${monthNames[startDay.getMonth()]} ${startDay.getDate()}, ${startDay.getFullYear()}`;

  const handleCreate = async () => {
    const val = validateWorkItemName(name);
    if (!val.isValid) {
      setError(val.error || 'Invalid name');
      return;
    }
    setError(null);
    try {
      await createWorkItem(name.trim(), desc.trim() || null);
      setName('');
      setDesc('');
    } catch (e: any) {
      setError(e.message || 'Failed to create item');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={activeItems}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={[styles.subTitle, { color: colors.textSecondary }]}>Weekly Planning</Text>
              <Text style={[styles.mainTitle, { color: colors.textPrimary }]}>{weekLabel}</Text>
              <Text style={[styles.explanation, { color: colors.textSecondary }]}>
                Selected activities appear automatically on every day of this week.
              </Text>
            </View>

            {/* Form to add item */}
            <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.formTitle, { color: colors.textPrimary }]}>Add New Activity</Text>
              <TextInput
                style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle }]}
                placeholder="Activity name (e.g. Java Development)..."
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
              />
              {error && <Text style={styles.errorText}>{error}</Text>}

              <TextInput
                style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle, marginTop: 8 }]}
                placeholder="Optional description..."
                placeholderTextColor={colors.textMuted}
                value={desc}
                onChangeText={setDesc}
              />

              <TouchableOpacity
                onPress={handleCreate}
                style={[styles.submitBtn, { backgroundColor: colors.accent }]}
              >
                <Ionicons name="add" size={16} color="#FFFFFF" style={{ marginRight: 4 }} />
                <Text style={styles.submitBtnText}>Add Activity to Plan</Text>
              </TouchableOpacity>
            </View>

            {workItems.length === 0 && (
              <TouchableOpacity
                onPress={seedDemoScenario}
                style={[styles.seedBtn, { backgroundColor: colors.cardSubtle, borderColor: colors.border }]}
              >
                <Ionicons name="sparkles" size={14} color={colors.accent} style={{ marginRight: 6 }} />
                <Text style={[styles.seedBtnText, { color: colors.accent }]}>
                  Load 4 Standard Test Activities
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.listSectionHeader}>
              <Text style={[styles.listSectionTitle, { color: colors.textPrimary }]}>
                Activities in Week ({plannedItems.length} active)
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }: { item: WorkItem }) => {
          const isPlanned = plannedIds.has(item.id);
          return (
            <View
              style={[
                styles.itemRow,
                {
                  backgroundColor: isPlanned ? colors.accentLight : colors.card,
                  borderColor: isPlanned ? colors.accent : colors.border
                }
              ]}
            >
              <TouchableOpacity
                onPress={() => toggleWeeklyPlanItem(item.id)}
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: isPlanned ? colors.accent : 'transparent',
                    borderColor: isPlanned ? colors.accent : colors.border
                  }
                ]}
              >
                {isPlanned && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </TouchableOpacity>

              <View style={styles.itemTextContainer}>
                <Text style={[styles.itemName, { color: colors.textPrimary }]}>{item.name}</Text>
                {item.description ? (
                  <Text style={[styles.itemDesc, { color: colors.textSecondary }]}>{item.description}</Text>
                ) : null}
              </View>

              <TouchableOpacity
                onPress={() => updateWorkItem(item.id, { is_archived: true })}
                style={styles.archiveBtn}
              >
                <Ionicons name="archive-outline" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={[styles.emptyBox, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Text style={[styles.emptyBoxText, { color: colors.textSecondary }]}>
              No activities yet. Use the form above to create your first activity.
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
  explanation: {
    fontSize: 12,
    marginTop: 4
  },
  formCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13
  },
  errorText: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 4
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 12
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600'
  },
  seedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16
  },
  seedBtnText: {
    fontSize: 12,
    fontWeight: '600'
  },
  listSectionHeader: {
    marginBottom: 8
  },
  listSectionTitle: {
    fontSize: 15,
    fontWeight: '600'
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  itemTextContainer: {
    flex: 1
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600'
  },
  itemDesc: {
    fontSize: 11,
    marginTop: 2
  },
  archiveBtn: {
    padding: 6
  },
  emptyBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center'
  },
  emptyBoxText: {
    fontSize: 12
  }
});
