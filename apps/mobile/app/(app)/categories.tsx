import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { categories as categoriesApi } from "@simple-expenses/api";
import type { Category, CreateCategoryInput } from "@simple-expenses/types";
import { colors, fonts, shadow } from "../../lib/theme";
import { CATEGORY_COLORS, CATEGORY_ICON_GROUPS, categoryIcon } from "../../lib/category-icons";

const TYPES: { value: CreateCategoryInput["type"]; label: string }[] = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "both", label: "Both" },
];

/** Every category query: the pickers on the transaction screens key on "categories". */
const isCategoryKey = (q: { queryKey: readonly unknown[] }) => String(q.queryKey[0]).startsWith("categor");

// ---------------------------------------------------------------------------
// Create / edit form
// ---------------------------------------------------------------------------
function CategoryFormModal({
  visible,
  category,
  onClose,
}: {
  visible: boolean;
  category: Category | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [type, setType] = useState<CreateCategoryInput["type"]>("expense");
  const [icon, setIcon] = useState("tag");
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [seeded, setSeeded] = useState<string | null>(null);

  // Prefill when the modal opens for a category (or blank for a new one)
  const seedKey = visible ? (category?.id ?? "new") : null;
  if (seedKey !== seeded) {
    setSeeded(seedKey);
    if (visible) {
      setName(category?.name ?? "");
      setType(category?.type ?? "expense");
      setIcon(category?.icon ?? "tag");
      setColor(category?.color ?? CATEGORY_COLORS[0]);
      setError(null);
    }
  }

  const save = useMutation({
    mutationFn: (input: CreateCategoryInput) =>
      category ? categoriesApi.update(category.id, input) : categoriesApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ predicate: isCategoryKey });
      // A rename also renames the category on transactions and budgets
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["spending-limits"] });
      onClose();
    },
    // The server's message: a taken name, the reserved "Transfer", and so on
    onError: (e: Error) => setError(e.message),
  });

  function submit() {
    const trimmed = name.trim();
    if (!trimmed) { setError("Name is required."); return; }
    setError(null);
    save.mutate({ name: trimmed, type, icon, color });
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle}>{category ? "Edit Category" : "New Category"}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={colors.textSub} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={s.label}>Name</Text>
            <TextInput
              style={s.input}
              placeholder="e.g. Groceries"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
              maxLength={50}
            />

            <Text style={s.label}>Type</Text>
            <View style={s.segment}>
              {TYPES.map((t) => (
                <TouchableOpacity
                  key={t.value}
                  style={[s.segBtn, type === t.value && s.segBtnActive]}
                  onPress={() => setType(t.value)}
                >
                  <Text style={[s.segText, type === t.value && s.segTextActive]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.label}>Color</Text>
            <View style={s.wrapRow}>
              {CATEGORY_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setColor(c)}
                  accessibilityLabel={`Color ${c}`}
                  style={[s.colorDot, { backgroundColor: c }, c === color && s.colorDotActive]}
                />
              ))}
            </View>

            <Text style={s.label}>Icon</Text>
            {CATEGORY_ICON_GROUPS.map((g) => (
              <View key={g.label}>
                <Text style={s.groupLabel}>{g.label}</Text>
                <View style={s.wrapRow}>
                  {g.icons.map(([lucide, ion]) => {
                    const active = lucide === icon;
                    return (
                      <TouchableOpacity
                        key={lucide}
                        onPress={() => setIcon(lucide)}
                        accessibilityLabel={lucide}
                        style={[s.iconCell, active && { backgroundColor: color, borderColor: color }]}
                      >
                        <Ionicons name={ion} size={20} color={active ? "#fff" : colors.textSub} />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}

            {error && <Text style={s.error}>{error}</Text>}

            <TouchableOpacity
              style={[s.submitBtn, save.isPending && { opacity: 0.6 }]}
              onPress={submit}
              disabled={save.isPending}
            >
              <LinearGradient colors={[colors.primary, "#15803D"]} style={s.submitGrad}>
                {save.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={s.submitText}>{category ? "Save Changes" : "Create Category"}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
export default function CategoriesScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Category | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["categories", "all"],
    queryFn: () => categoriesApi.list(),
  });
  const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name));

  const remove = useMutation({
    mutationFn: (id: string) => categoriesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ predicate: isCategoryKey }),
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  async function confirmDelete(cat: Category) {
    // Transfers between accounts are filed under it
    if (cat.name === "Transfer") {
      Alert.alert("Can't delete", 'The "Transfer" category is used by transfers between your accounts.');
      return;
    }
    // The server's count of what uses it, as on web; the confirmation shows without it if unreadable
    let used = "";
    try {
      const u = await categoriesApi.usage(cat.id);
      used =
        u.transactionCount === 0
          ? "\n\nNo transactions use it."
          : `\n\n${u.transactionCount} transaction${u.transactionCount === 1 ? "" : "s"} use it. They keep its name, but it will no longer be in your category list.`;
      if (u.spendingLimitCount > 0) {
        used += `\n${u.spendingLimitCount} budget${u.spendingLimitCount === 1 ? "" : "s"} use it.`;
      }
    } catch {
      // ignore
    }
    Alert.alert("Delete Category", `Delete "${cat.name}"?${used}`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(cat.id) },
    ]);
  }

  function open(cat: Category | null) {
    setEditing(cat);
    setFormOpen(true);
  }

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.title}>Categories</Text>
        <TouchableOpacity onPress={() => open(null)} hitSlop={12} accessibilityLabel="Add category">
          <Ionicons name="add-circle" size={28} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : isError ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>Couldn't load categories.</Text>
          <TouchableOpacity onPress={() => refetch()}>
            <Text style={s.retry}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(c) => c.id}
          contentContainerStyle={s.list}
          ListEmptyComponent={<Text style={[s.emptyText, { textAlign: "center", marginTop: 40 }]}>No categories yet</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={[s.row, shadow.card]} onPress={() => open(item)} activeOpacity={0.7}>
              <View style={[s.rowIcon, { backgroundColor: `${item.color}22` }]}>
                <Ionicons name={categoryIcon(item.icon)} size={20} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.rowName}>{item.name}</Text>
                <Text style={s.rowType}>{item.type}</Text>
              </View>
              <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={10} accessibilityLabel={`Delete ${item.name}`}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        />
      )}

      <CategoryFormModal visible={formOpen} category={editing} onClose={() => setFormOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { fontSize: 20, fontFamily: fonts.extrabold, color: colors.text },
  list: { padding: 20, paddingBottom: 100, gap: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 12,
  },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowName: { fontSize: 15, fontFamily: fonts.bold, color: colors.text },
  rowType: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSub, textTransform: "capitalize" },
  empty: { alignItems: "center", paddingTop: 60, gap: 8 },
  emptyText: { fontFamily: fonts.regular, color: colors.textSub, fontSize: 14 },
  retry: { fontFamily: fonts.bold, color: colors.primary, fontSize: 14 },

  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 24,
    paddingBottom: 32,
    maxHeight: "90%",
  },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontFamily: fonts.extrabold, color: colors.text },
  label: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    color: colors.textSub,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 6,
    marginTop: 14,
  },
  groupLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.textMuted, marginTop: 8, marginBottom: 6 },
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
  segment: { flexDirection: "row", backgroundColor: colors.bg, borderRadius: 14, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 11 },
  segBtnActive: { backgroundColor: colors.surface, ...shadow.card },
  segText: { fontSize: 13, fontFamily: fonts.semibold, color: colors.textSub },
  segTextActive: { color: colors.primary },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  colorDot: { width: 30, height: 30, borderRadius: 15 },
  colorDotActive: { borderWidth: 3, borderColor: colors.text },
  iconCell: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { color: colors.danger, fontFamily: fonts.medium, fontSize: 13, marginTop: 14 },
  submitBtn: { marginTop: 20, borderRadius: 16, overflow: "hidden" },
  submitGrad: { paddingVertical: 14, alignItems: "center", justifyContent: "center" },
  submitText: { color: "#fff", fontSize: 15, fontFamily: fonts.bold },
});
