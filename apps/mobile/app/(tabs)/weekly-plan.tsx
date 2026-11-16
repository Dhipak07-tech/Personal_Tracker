import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  StyleSheet,
  SafeAreaView,
  ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Plan,
  PlanType,
  PlanFilter,
  WorkItem,
  validateDateRange,
  validateWorkItemName,
  getTodayDateString,
  formatShortDate
} from '@daymark/shared';
import { useMobileTheme } from '../../context/MobileThemeContext';
import { useMobileData } from '../../context/MobileDataContext';

export default function MyPlansScreen() {
  const { colors } = useMobileTheme();
  const {
    plans,
    workItems,
    selectedDate,
    createPlan,
    deletePlan,
    createWorkItem,
    seedDemoScenario
  } = useMobileData();

  const [activeFilter, setActiveFilter] = useState<PlanFilter>('all');
  const [modalType, setModalType] = useState<'DAILY' | 'DATE_RANGE' | null>(null);

  // Form states
  const [planName, setPlanName] = useState('');
  const [startDate, setStartDate] = useState(selectedDate || getTodayDateString());
  const [endDate, setEndDate] = useState(selectedDate || getTodayDateString());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Quick activity creation
  const [newActName, setNewActName] = useState('');
  const [showAddAct, setShowAddAct] = useState(false);

  const openCreateModal = (type: 'DAILY' | 'DATE_RANGE') => {
    setModalType(type);
    setPlanName('');
    const baseDate = selectedDate || getTodayDateString();
    setStartDate(baseDate);
    setEndDate(baseDate);
    setSelectedIds([]);
    setFormError(null);
    setShowAddAct(false);
  };

  const closeModal = () => {
    setModalType(null);
    setFormError(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleQuickAdd = async () => {
    const val = validateWorkItemName(newActName);
    if (!val.isValid) {
      setFormError(val.error || 'Invalid name');
      return;
    }
    setFormError(null);
    try {
      const created = await createWorkItem(newActName.trim());
      setSelectedIds((prev) => [...prev, created.id]);
      setNewActName('');
      setShowAddAct(false);
    } catch (e: any) {
      setFormError(e.message || 'Failed to add activity');
    }
  };

  const handleSavePlan = async () => {
    if (modalType === 'DATE_RANGE') {
      const rangeCheck = validateDateRange(startDate, endDate);
      if (!rangeCheck.isValid) {
        setFormError(rangeCheck.error || 'Invalid date range');
        return;
      }
    }

    if (selectedIds.length === 0) {
      setFormError('Please select at least one activity.');
      return;
    }

    try {
      await createPlan({
        name: planName.trim() || null,
        plan_type: modalType!,
        start_date: startDate,
        end_date: modalType === 'DAILY' ? startDate : endDate,
        work_item_ids: selectedIds
      });
      closeModal();
    } catch (e: any) {
      setFormError(e.message || 'Failed to save plan');
    }
  };

  const today = getTodayDateString();
  const filteredPlans = plans.filter((p) => {
    if (activeFilter === 'daily') return p.plan_type === 'DAILY';
    if (activeFilter === 'date_range') return p.plan_type === 'DATE_RANGE';
    if (activeFilter === 'upcoming') return p.end_date >= today;
    if (activeFilter === 'past') return p.end_date < today;
    return true;
  });

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredPlans}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={[styles.subTitle, { color: colors.textSecondary }]}>Flexible Scheduling</Text>
              <Text style={[styles.mainTitle, { color: colors.textPrimary }]}>My Plans</Text>
              <Text style={[styles.explanation, { color: colors.textSecondary }]}>
                Create daily plans for specific dates or date-range plans.
              </Text>
            </View>

            {/* Quick Action Buttons */}
            <View style={styles.actionButtonsRow}>
              <TouchableOpacity
                onPress={() => openCreateModal('DAILY')}
                style={[styles.actionBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
              >
                <Ionicons name="calendar-outline" size={15} color={colors.accent} style={{ marginRight: 6 }} />
                <Text style={[styles.actionBtnText, { color: colors.textPrimary }]}>+ Daily Plan</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => openCreateModal('DATE_RANGE')}
                style={[styles.actionBtn, { backgroundColor: colors.accent, borderColor: colors.accent }]}
              >
                <Ionicons name="layers-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>+ Date Range</Text>
              </TouchableOpacity>
            </View>

            {/* Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
              {[
                { id: 'all', label: `All (${plans.length})` },
                { id: 'daily', label: 'Daily' },
                { id: 'date_range', label: 'Date Range' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'past', label: 'Past' }
              ].map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => setActiveFilter(tab.id as PlanFilter)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: isActive ? colors.accentLight : colors.card,
                        borderColor: isActive ? colors.accent : colors.border
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        { color: isActive ? colors.accent : colors.textSecondary },
                        isActive && { fontWeight: '700' }
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {plans.length === 0 && (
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
                Created Plans ({filteredPlans.length})
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }: { item: Plan }) => {
          const isDaily = item.plan_type === 'DAILY';
          const items = item.items || [];

          return (
            <View style={[styles.planCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.planCardTop}>
                <View style={styles.planCardTitleCol}>
                  <View style={styles.typeBadgeRow}>
                    <View
                      style={[
                        styles.typeBadge,
                        {
                          backgroundColor: isDaily ? colors.inProgressBg : colors.completedBg,
                          borderColor: isDaily ? colors.inProgress : colors.completed
                        }
                      ]}
                    >
                      <Text
                        style={[
                          styles.typeBadgeText,
                          { color: isDaily ? colors.inProgress : colors.completed }
                        ]}
                      >
                        {isDaily ? 'DAILY' : 'RANGE'}
                      </Text>
                    </View>
                    <Text style={[styles.planName, { color: colors.textPrimary }]}>
                      {item.name || (isDaily ? `Plan for ${item.start_date}` : `Plan ${item.start_date} to ${item.end_date}`)}
                    </Text>
                  </View>

                  <Text style={[styles.planDates, { color: colors.textSecondary }]}>
                    {isDaily
                      ? formatShortDate(item.start_date)
                      : `${formatShortDate(item.start_date)} → ${formatShortDate(item.end_date)}`}
                    {' • '}
                    {items.length} {items.length === 1 ? 'activity' : 'activities'}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => deletePlan(item.id)}
                  style={styles.deleteBtn}
                >
                  <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Activity Chips */}
              <View style={styles.activityChipsRow}>
                {items.map((act) => (
                  <View
                    key={act.id}
                    style={[styles.activityChip, { backgroundColor: colors.cardSubtle, borderColor: colors.border }]}
                  >
                    <Text style={[styles.activityChipText, { color: colors.textPrimary }]}>
                      {act.name}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={[styles.emptyBox, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Text style={[styles.emptyBoxText, { color: colors.textSecondary }]}>
              No plans found. Tap "+ Daily Plan" or "+ Date Range" to create one.
            </Text>
          </View>
        }
      />

      {/* Create Plan Modal */}
      {modalType && (
        <Modal visible transparent animationType="fade" onRequestClose={closeModal}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                  {modalType === 'DAILY' ? 'Create Daily Plan' : 'Create Date Range Plan'}
                </Text>
                <TouchableOpacity onPress={closeModal} style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              {formError && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              )}

              <ScrollView style={{ maxHeight: 380 }}>
                {/* Plan Name */}
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Plan Name (Optional)</Text>
                <TextInput
                  style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle }]}
                  placeholder={modalType === 'DAILY' ? 'e.g. Focus Day, Exam Day...' : 'e.g. Sprint, Workout Cycle...'}
                  placeholderTextColor={colors.textMuted}
                  value={planName}
                  onChangeText={setPlanName}
                />

                {/* Dates */}
                {modalType === 'DAILY' ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Plan Date (YYYY-MM-DD)</Text>
                    <TextInput
                      style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle }]}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={colors.textMuted}
                      value={startDate}
                      onChangeText={(t) => {
                        setStartDate(t);
                        setEndDate(t);
                      }}
                    />
                  </View>
                ) : (
                  <View style={styles.dateInputsRow}>
                    <View style={{ flex: 1, marginRight: 6 }}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Start Date</Text>
                      <TextInput
                        style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle }]}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor={colors.textMuted}
                        value={startDate}
                        onChangeText={setStartDate}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: 6 }}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>End Date</Text>
                      <TextInput
                        style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.cardSubtle }]}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor={colors.textMuted}
                        value={endDate}
                        onChangeText={setEndDate}
                      />
                    </View>
                  </View>
                )}

                {/* Activity Selection */}
                <View style={styles.selectHeaderRow}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Select Activities *</Text>
                  <TouchableOpacity onPress={() => setShowAddAct(!showAddAct)}>
                    <Text style={[styles.addActLink, { color: colors.accent }]}>
                      {showAddAct ? 'Cancel' : '+ New'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {showAddAct && (
                  <View style={[styles.quickAddActBox, { backgroundColor: colors.cardSubtle, borderColor: colors.border }]}>
                    <TextInput
                      style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.card, marginBottom: 6 }]}
                      placeholder="Activity name (e.g. Java Development)..."
                      placeholderTextColor={colors.textMuted}
                      value={newActName}
                      onChangeText={setNewActName}
                    />
                    <TouchableOpacity
                      onPress={handleQuickAdd}
                      style={[styles.quickAddBtn, { backgroundColor: colors.accent }]}
                    >
                      <Text style={styles.quickAddBtnText}>Add</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <View style={[styles.activityListContainer, { borderColor: colors.border, backgroundColor: colors.cardSubtle }]}>
                  {workItems.filter((w) => !w.is_archived).map((item) => {
                    const isSelected = selectedIds.includes(item.id);
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => toggleSelect(item.id)}
                        style={[
                          styles.actSelectItem,
                          {
                            backgroundColor: isSelected ? colors.accentLight : 'transparent'
                          }
                        ]}
                      >
                        <Ionicons
                          name={isSelected ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isSelected ? colors.accent : colors.textMuted}
                          style={{ marginRight: 8 }}
                        />
                        <Text
                          style={[
                            styles.actSelectName,
                            { color: isSelected ? colors.accent : colors.textPrimary },
                            isSelected && { fontWeight: '700' }
                          ]}
                        >
                          {item.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <View style={[styles.modalActions, { borderTopColor: colors.border }]}>
                <TouchableOpacity onPress={closeModal} style={styles.modalCancelBtn}>
                  <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSavePlan}
                  style={[styles.modalSaveBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={styles.modalSaveText}>Save Plan</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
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
    marginBottom: 14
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
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600'
  },
  filterRow: {
    marginBottom: 14
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 6
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '500'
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
  planCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10
  },
  planCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start'
  },
  planCardTitleCol: {
    flex: 1,
    marginRight: 8
  },
  typeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    marginRight: 6
  },
  typeBadgeText: {
    fontSize: 9,
    fontWeight: '700'
  },
  planName: {
    fontSize: 14,
    fontWeight: '600'
  },
  planDates: {
    fontSize: 11,
    marginTop: 2
  },
  deleteBtn: {
    padding: 6
  },
  activityChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10
  },
  activityChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1
  },
  activityChipText: {
    fontSize: 11
  },
  emptyBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center'
  },
  emptyBoxText: {
    fontSize: 12,
    textAlign: 'center'
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    marginBottom: 12
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700'
  },
  closeBtn: {
    padding: 4
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    padding: 8,
    borderRadius: 8,
    marginBottom: 10
  },
  errorText: {
    color: '#EF4444',
    fontSize: 11
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12
  },
  dateInputsRow: {
    flexDirection: 'row',
    marginTop: 10
  },
  selectHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 4
  },
  addActLink: {
    fontSize: 11,
    fontWeight: '600'
  },
  quickAddActBox: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 8,
    marginBottom: 8
  },
  quickAddBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6
  },
  quickAddBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600'
  },
  activityListContainer: {
    borderRadius: 8,
    borderWidth: 1,
    maxHeight: 140,
    padding: 4
  },
  actSelectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  actSelectName: {
    fontSize: 12
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8
  },
  modalCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  modalCancelText: {
    fontSize: 12,
    fontWeight: '500'
  },
  modalSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600'
  }
});
