import { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { goals } from "@simple-expenses/api";
import DateTimePicker from "@react-native-community/datetimepicker";
import { formatCurrency, formatDate, toLocalISODate, toUTCISODate } from "@simple-expenses/utils";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { CardSkeleton } from "../../components/ScreenLoader";
import { colors, fonts, shadow } from "../../lib/theme";
import { ErrorState } from "../../components/ErrorState";
import { qk } from "../../lib/query-keys";
import { useCurrency } from "../../hooks/useCurrency";
import type { SavingsGoal } from "@simple-expenses/types";

/** Colors a user can pick for a goal: data stored with the goal, not UI theme. */
const PRESET_COLORS = [
  colors.primary,
  "#0ea5e9",
  "#f43f5e",
  colors.success,
  "#d97706",
  "#8b5cf6",
  "#ec4899",
  "#14B8A6", // teal (this was "#1A9E5C", the same as colors.primary, which gave two swatches one key)
];

/** A stored deadline is the UTC midnight of the chosen day, so read that day, not the local one. */
function formatDeadline(deadline: string): string {
  const [y, m, d] = toUTCISODate(deadline).split("-").map(Number);
  return formatDate(new Date(y, m - 1, d));
}

/** A stored deadline as a local date on the same calendar day, for the picker. */
function deadlineToLocalDate(deadline: string): Date {
  const [y, m, d] = toUTCISODate(deadline).split("-").map(Number);
  return new Date(y, m - 1, d);
}

// ---------------------------------------------------------------------------
// Create / edit goal modal
// ---------------------------------------------------------------------------
function CreateGoalModal({
  visible,
  goal,
  onClose,
  onSubmit,
  isPending,
  error,
}: {
  visible: boolean;
  /** The goal being edited; null creates a new one */
  goal: SavingsGoal | null;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: { name: string; targetAmount: number; color: string; deadline?: string }) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  // The deadline as a local calendar day; null for none
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [pickingDate, setPickingDate] = useState(false);

  // Prefill when the modal opens for a goal (or blank for a new one)
  const [seeded, setSeeded] = useState<string | null>(null);
  const seedKey = visible ? (goal?.id ?? "new") : null;
  if (seedKey !== seeded) {
    setSeeded(seedKey);
    if (visible) {
      setName(goal?.name ?? "");
      setTarget(goal ? String(goal.targetAmount) : "");
      setColor(goal?.color ?? PRESET_COLORS[0]);
      setDeadline(goal?.deadline ? deadlineToLocalDate(goal.deadline) : null);
      setPickingDate(false);
    }
  }

  function reset() {
    setName("");
    setTarget("");
    setColor(PRESET_COLORS[0]);
    setDeadline(null);
    setPickingDate(false);
  }

  function handleSubmit() {
    const trimmed = name.trim();
    if (!trimmed) { Alert.alert("Validation", "Name is required."); return; }
    const amount = parseFloat(target);
    if (!amount || amount <= 0) { Alert.alert("Validation", "Target amount must be positive."); return; }
    const payload: { name: string; targetAmount: number; color: string; deadline?: string } = {
      name: trimmed,
      targetAmount: amount,
      color,
    };
    if (deadline) payload.deadline = toLocalISODate(deadline);
    onSubmit(payload);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={s.modalOverlay}
      >
        <View style={s.modalCard}>
          {/* Header */}
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>{goal ? "Edit Goal" : "New Goal"}</Text>
            <TouchableOpacity
              onPress={() => { reset(); onClose(); }}
              hitSlop={12}
            >
              <Ionicons name="close" size={22} color={colors.textSub} />
            </TouchableOpacity>
          </View>

          {/* Name */}
          <Text style={s.label}>Name</Text>
          <TextInput
            style={s.input}
            placeholder="e.g. Emergency Fund"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          {/* Target amount */}
          <Text style={s.label}>Target Amount</Text>
          <TextInput
            style={s.input}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            value={target}
            onChangeText={setTarget}
          />

          {/* Color */}
          <Text style={s.label}>Color</Text>
          <View style={s.colorRow}>
            {PRESET_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => setColor(c)}
                style={[
                  s.colorDot,
                  { backgroundColor: c },
                  c === color && s.colorDotActive,
                ]}
              />
            ))}
          </View>

          {/* Deadline */}
          <Text style={s.label}>Deadline (optional)</Text>
          <View style={s.deadlineRow}>
            <TouchableOpacity
              style={[s.input, s.deadlineField]}
              onPress={() => setPickingDate((v) => !v)}
              activeOpacity={0.7}
            >
              <Ionicons name="calendar-outline" size={18} color={colors.primary} />
              <Text style={[s.deadlineText, !deadline && { color: colors.textMuted }]}>
                {deadline ? formatDate(deadline) : "No deadline"}
              </Text>
            </TouchableOpacity>
            {deadline && (
              <TouchableOpacity
                onPress={() => { setDeadline(null); setPickingDate(false); }}
                hitSlop={10}
                accessibilityLabel="Clear deadline"
              >
                <Ionicons name="close-circle" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
          {pickingDate && Platform.OS !== "web" && (
            <DateTimePicker
              // The app is light-only: a dark-mode phone would draw white text on the light sheet
              themeVariant="light"
              accentColor={colors.primary}
              value={deadline ?? new Date()}
              mode="date"
              display={Platform.OS === "ios" ? "inline" : "calendar"}
              minimumDate={new Date()}
              onChange={(_, selected) => {
                if (Platform.OS === "android") setPickingDate(false);
                if (selected) setDeadline(selected);
              }}
              style={{ alignSelf: "center" }}
            />
          )}

          {error && <Text style={s.formError}>{error}</Text>}

          {/* Submit */}
          <TouchableOpacity
            style={[s.submitBtn, isPending && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={isPending}
          >
            <LinearGradient colors={[colors.primary, colors.primaryDark]} style={s.submitGrad}>
              <Text style={s.submitText}>
                {goal ? (isPending ? "Saving…" : "Save Changes") : isPending ? "Creating…" : "Create Goal"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Contribute modal
// ---------------------------------------------------------------------------
function ContributeModal({
  goal,
  onClose,
  onSubmit,
  isPending,
}: {
  goal: SavingsGoal | null;
  onClose: () => void;
  onSubmit: (id: string, amount: number) => void;
  isPending: boolean;
}) {
  const [amount, setAmount] = useState("");
  const currency = useCurrency();

  // Start empty every time the sheet opens. Clearing only on the close button
  // left the last amount in place after a successful contribution.
  const openFor = goal?.id ?? null;
  const [seeded, setSeeded] = useState<string | null>(null);
  if (openFor !== seeded) {
    setSeeded(openFor);
    if (openFor) setAmount("");
  }

  function handleSubmit() {
    if (!goal) return;
    const val = parseFloat(amount);
    if (!val || val <= 0) { Alert.alert("Validation", "Amount must be positive."); return; }
    onSubmit(goal.id, val);
  }

  return (
    <Modal visible={!!goal} animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={s.modalOverlay}
      >
        <View style={[s.modalCard, { paddingBottom: 24 }]}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>Add to "{goal?.name}"</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={22} color={colors.textSub} />
            </TouchableOpacity>
          </View>

          {goal && (
            <Text style={s.contributeHint}>
              {formatCurrency(goal.currentAmount, currency)} of {formatCurrency(goal.targetAmount, currency)} saved
            </Text>
          )}

          <Text style={s.label}>Amount</Text>
          <TextInput
            style={s.input}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            autoFocus
          />

          <TouchableOpacity
            style={[s.submitBtn, isPending && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={isPending}
          >
            <LinearGradient colors={[colors.success, colors.successDark]} style={s.submitGrad}>
              <Text style={s.submitText}>{isPending ? "Saving…" : "Contribute"}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Goal card
// ---------------------------------------------------------------------------
function GoalCard({
  goal,
  onContribute,
  onEdit,
  onDelete,
}: {
  goal: SavingsGoal;
  onContribute: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const currency = useCurrency();
  const pct = Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
  // The stored flag, the same one the web app reads
  const completed = goal.isCompleted;

  return (
    <View style={[s.card, completed && s.cardCompleted]}>
      {/* Top row: color dot + name + badge */}
      <View style={s.cardTop}>
        <View style={[s.goalDot, { backgroundColor: goal.color }]} />
        <View style={{ flex: 1 }}>
          <Text style={s.goalName}>{goal.name}</Text>
          {goal.deadline && (
            <Text style={s.goalDeadline}>
              <Ionicons name="calendar-outline" size={11} color={colors.textMuted} />{" "}
              {formatDeadline(goal.deadline)}
            </Text>
          )}
        </View>
        {completed ? (
          <View style={[s.badge, { backgroundColor: colors.successDim }]}>
            <Ionicons name="checkmark-circle" size={14} color={colors.success} />
            <Text style={[s.badgeText, { color: colors.success }]}>Done</Text>
          </View>
        ) : (
          <Text style={s.pctText}>{Math.round(pct)}%</Text>
        )}
      </View>

      {/* Progress bar */}
      <View style={s.progressTrack}>
        <View
          style={[
            s.progressFill,
            {
              width: `${pct}%` as unknown as number,
              backgroundColor: completed ? colors.success : goal.color,
            },
          ]}
        />
      </View>

      {/* Amounts */}
      <View style={s.amountRow}>
        <Text style={s.amountCurrent}>{formatCurrency(goal.currentAmount, currency)}</Text>
        <Text style={s.amountTarget}>/ {formatCurrency(goal.targetAmount, currency)}</Text>
      </View>

      {/* Actions */}
      <View style={s.actionRow}>
        {!completed && (
          <TouchableOpacity style={s.contributeBtn} onPress={onContribute}>
            <Ionicons name="add-circle-outline" size={16} color={colors.primary} />
            <Text style={s.contributeBtnText}>Contribute</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={s.editBtn} onPress={onEdit} accessibilityLabel={`Edit ${goal.name}`}>
          <Ionicons name="create-outline" size={15} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={s.deleteBtn} onPress={onDelete} accessibilityLabel={`Delete ${goal.name}`}>
          <Ionicons name="trash-outline" size={15} color={colors.danger} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------
export default function GoalsScreen() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editGoal, setEditGoal] = useState<SavingsGoal | null>(null);
  const [contributeGoal, setContributeGoal] = useState<SavingsGoal | null>(null);

  useFocusEffect(
    useCallback(() => {
      qc.invalidateQueries({ queryKey: qk.goals.all });
    }, [qc]),
  );

  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: qk.goals.all,
    queryFn: () => goals.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (input: { name: string; targetAmount: number; color: string; deadline?: string }) =>
      editGoal
        ? // Clearing the deadline sends null so the server removes it
          goals.update(editGoal.id, { ...input, deadline: input.deadline ?? null })
        : goals.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.goals.all });
      qc.invalidateQueries({ queryKey: qk.dashboard });
      closeForm();
    },
  });

  function openForm(goal: SavingsGoal | null) {
    saveMutation.reset();
    setEditGoal(goal);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditGoal(null);
  }

  const contributeMutation = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) => goals.contribute(id, amount),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.goals.all });
      setContributeGoal(null);
    },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => goals.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.goals.all }),
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  function confirmDelete(id: string, name: string) {
    Alert.alert("Delete", `Delete "${name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(id) },
    ]);
  }

  const completed = data.filter((g) => g.isCompleted);
  const inProgress = data.filter((g) => !g.isCompleted);
  const sorted = [...inProgress, ...completed];

  return (
    <View style={s.root}>
      {/* Header */}
      <SafeAreaView style={{ backgroundColor: colors.surface }} edges={["top"]}>
        <View style={s.header}>
          <Text style={s.title}>Goals</Text>
          <Text style={s.sub}>
            {data.length} goal{data.length !== 1 ? "s" : ""}
            {completed.length > 0 ? ` · ${completed.length} completed` : ""}
          </Text>
        </View>
      </SafeAreaView>

      {/* List */}
      {isLoading && data.length === 0 ? <CardSkeleton count={3} /> : isError && data.length === 0 ? (
        <ErrorState message="Couldn't load your goals." onRetry={() => void refetch()} />
      ) : (
      <FlatList
        data={sorted}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshing={false}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="flag-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyTitle}>No goals yet</Text>
            <Text style={s.emptyText}>Tap + to create your first savings goal</Text>
          </View>
        }
        renderItem={({ item }) => (
          <GoalCard
            goal={item}
            onContribute={() => setContributeGoal(item)}
            onEdit={() => openForm(item)}
            onDelete={() => confirmDelete(item.id, item.name)}
          />
        )}
      />
      )}

      {/* FAB */}
      <TouchableOpacity style={s.fab} onPress={() => openForm(null)}>
        <LinearGradient colors={[colors.primary, colors.primaryDark]} style={s.fabGrad}>
          <Ionicons name="add" size={28} color={colors.onPrimary} />
        </LinearGradient>
      </TouchableOpacity>

      {/* Create modal */}
      <CreateGoalModal
        visible={showForm}
        goal={editGoal}
        onClose={closeForm}
        onSubmit={(input) => saveMutation.mutate(input)}
        isPending={saveMutation.isPending}
        error={saveMutation.error?.message ?? null}
      />

      {/* Contribute modal */}
      <ContributeModal
        goal={contributeGoal}
        onClose={() => setContributeGoal(null)}
        onSubmit={(id, amount) => contributeMutation.mutate({ id, amount })}
        isPending={contributeMutation.isPending}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  // Header
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { fontSize: 26, fontFamily: fonts.extrabold, color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 13, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },

  // List
  list: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 100 },

  // Card
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  cardCompleted: { borderColor: colors.success, borderWidth: 1, opacity: 0.85 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  goalDot: { width: 10, height: 10, borderRadius: 5 },
  goalName: { fontSize: 15, fontFamily: fonts.bold, color: colors.text },
  goalDeadline: { fontSize: 11, fontFamily: fonts.regular, color: colors.textMuted, marginTop: 2 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  badgeText: { fontSize: 11, fontFamily: fonts.bold },
  pctText: { fontSize: 13, fontFamily: fonts.extrabold, color: colors.primary },

  // Progress bar
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.borderSubtle,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressFill: { height: 8, borderRadius: 4 },

  // Amounts
  amountRow: { flexDirection: "row", alignItems: "baseline", gap: 4, marginBottom: 10 },
  amountCurrent: { fontSize: 16, fontFamily: fonts.extrabold, color: colors.text },
  amountTarget: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSub },

  // Card actions
  actionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  contributeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.primaryDim,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  contributeBtnText: { fontSize: 13, fontFamily: fonts.semibold, color: colors.primary },
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: colors.primaryDim,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: "auto",
    marginRight: 8,
  },
  formError: { color: colors.danger, fontFamily: fonts.medium, fontSize: 13, marginTop: 14 },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: colors.dangerDim,
    alignItems: "center",
    justifyContent: "center",
  },

  // Empty
  empty: { alignItems: "center", paddingTop: 80, gap: 8 },
  emptyTitle: { fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  emptyText: { fontFamily: fonts.regular, color: colors.textSub, fontSize: 13 },

  // FAB
  fab: {
    position: "absolute",
    bottom: 80,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 20,
    overflow: "hidden",
    ...shadow.glow(colors.primary),
  },
  fabGrad: { flex: 1, alignItems: "center", justifyContent: "center" },

  // Modal shared
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.scrimHeavy,
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 24,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  modalTitle: { fontSize: 18, fontFamily: fonts.extrabold, color: colors.text },

  // Form
  label: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    color: colors.textSub,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: fonts.regular,
    color: colors.text,
  },
  colorRow: { flexDirection: "row", gap: 10, flexWrap: "wrap", marginTop: 4 },
  colorDot: { width: 28, height: 28, borderRadius: 14 },
  deadlineRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  deadlineField: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  deadlineText: { fontSize: 15, fontFamily: fonts.regular, color: colors.text },
  colorDotActive: { borderWidth: 3, borderColor: colors.text },
  contributeHint: { fontSize: 13, fontFamily: fonts.regular, color: colors.textSub, marginBottom: 4 },

  // Submit button
  submitBtn: { marginTop: 20, borderRadius: 16, overflow: "hidden" },
  submitGrad: { paddingVertical: 14, alignItems: "center", justifyContent: "center" },
  submitText: { color: colors.onPrimary, fontSize: 15, fontFamily: fonts.bold },
});
