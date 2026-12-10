import { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { transactions } from "@simple-expenses/api";
import type { Transaction } from "@simple-expenses/types";
import { ListSkeleton } from "../../../components/ScreenLoader";
import { ErrorState } from "../../../components/ErrorState";
import { formatCurrency, formatShortDateUTC } from "@simple-expenses/utils";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { colors, fonts, shadow } from "../../../lib/theme";
import { invalidateMoney, qk } from "../../../lib/query-keys";
import { BILL_PAYMENT_NOTE, isBillPayment } from "../../../lib/bill-payment";
import { useCurrency } from "../../../hooks/useCurrency";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const TYPE_CFG = {
  income:   { color: colors.success, icon: "arrow-down"        as const, bg: colors.successDim },
  expense:  { color: colors.danger,  icon: "arrow-up"          as const, bg: colors.dangerDim },
  transfer: { color: colors.textSub, icon: "swap-horizontal"   as const, bg: colors.surface2 },
};

function currencyOf(tx: Transaction) {
  return tx.creditCard?.currency ?? tx.bankAccount?.currency;
}

// What a row is, from its amount's sign (expense positive, income negative),
// as on web; a stored type can disagree (recurring income used to be saved as
// "expense"). Both legs of a transfer are their own kind.
function kindOf(tx: Transaction): "income" | "expense" | "transfer" {
  if (isTransfer(tx)) return "transfer";
  return tx.amount < 0 ? "income" : "expense";
}

// Either leg of a transfer, which the server refuses to edit
function isTransfer(tx: Transaction) {
  return tx.type === "transfer" || tx.category === "Transfer";
}

export default function TransactionsScreen() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear();

  function goPrev() {
    if (month === 1) { setMonth(12); setYear(year - 1); } else setMonth(month - 1);
  }
  function goNext() {
    if (isCurrentMonth) return;
    if (month === 12) { setMonth(1); setYear(year + 1); } else setMonth(month + 1);
  }

  useFocusEffect(
    useCallback(() => {
      qc.invalidateQueries({ queryKey: qk.transactions.all });
    }, [qc])
  );

  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: qk.transactions.month(month, year),
    queryFn: () => transactions.list({ month, year }),
  });

  // The currency for the totals when the rows don't agree on one
  const preferredCurrency = useCurrency();

  const pauseMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => transactions.setRecurringActive(id, active),
    // Pausing or resuming moves no money
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.transactions.all }),
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => transactions.delete(id),
    onSuccess: () => {
      // Deleting restores a card or account balance
      invalidateMoney(qc);
    },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  const visible = useMemo(() =>
    data
      .filter((t) => t.installmentNumber !== 0)
      .filter((t) => !search.trim()
        || t.name.toLowerCase().includes(search.toLowerCase())
        || (t.category ?? "").toLowerCase().includes(search.toLowerCase()))
  , [data, search]);

  const totals = useMemo(() => {
    let income = 0, expense = 0;
    for (const t of visible) {
      const kind = kindOf(t);
      if (kind === "income") income += Math.abs(t.amount);
      else if (kind === "expense") expense += Math.abs(t.amount);
    }
    return { income, expense, net: income - expense };
  }, [visible]);

  // The totals add up the rows' amounts, so show them in the rows' currency
  // when they all share one; with none, or a mix, use the user's currency
  const totalsCurrency = useMemo(() => {
    const currencies = new Set(visible.map(currencyOf));
    const only = currencies.size === 1 ? [...currencies][0] : undefined;
    return only ?? preferredCurrency;
  }, [visible, preferredCurrency]);

  function handleEdit(tx: (typeof visible)[0]) {
    router.push({
      pathname: "/edit-transaction",
      params: {
        id:       tx.id,
        name:     tx.name,
        amount:   String(Math.abs(tx.amount)),
        date:     tx.date,
        category: tx.category ?? "",
        // The sign is what moves the balance, so it decides the type the form
        // starts with; saving would otherwise flip the sign of a row whose
        // stored type disagrees with it
        type:     tx.amount < 0 ? "income" : "expense",
        notes:    tx.notes ?? "",
        isRecurring:        tx.isRecurring ? "1" : "0",
        recurringFrequency: tx.recurringFrequency ?? "",
        recurringEndDate:   tx.recurringEndDate ?? "",
        recurringActive:    tx.isRecurringActive === false ? "0" : "1",
        // Repeats the server made and installment rows can't repeat themselves
        noRecurring: tx.parentRecurringId || tx.parentTransactionId || tx.installments > 1 ? "1" : "0",
      },
    });
  }

  function confirmDelete(tx: (typeof visible)[0]) {
    if (isBillPayment(tx)) {
      Alert.alert("Bill payment", BILL_PAYMENT_NOTE);
      return;
    }
    // Deleting any installment deletes the whole plan
    const message = tx.parentTransactionId
      ? `Delete "${tx.name}"? All ${tx.installments} installments of this purchase will be deleted.`
      : `Delete "${tx.name}"?`;
    Alert.alert("Delete", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(tx.id) },
    ]);
  }

  const ListHeader = (
    <>
      {/* Month navigator */}
      <View style={s.monthNav}>
        <TouchableOpacity onPress={goPrev} style={s.monthBtn} activeOpacity={0.6}>
          <Ionicons name="chevron-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <View style={s.monthCenter}>
          <Text style={s.monthText}>{MONTH_NAMES[month - 1]} {year}</Text>
          {isCurrentMonth && <View style={s.currentDot} />}
        </View>
        <TouchableOpacity
          onPress={goNext}
          style={[s.monthBtn, isCurrentMonth && { opacity: 0.3 }]}
          disabled={isCurrentMonth}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Summary pills */}
      <View style={s.summaryRow}>
        <View style={[s.pill, { backgroundColor: colors.successDim }]}>
          <Text style={[s.pillLabel, { color: colors.success }]}>Income</Text>
          <Text style={[s.pillValue, { color: colors.success }]}>{formatCurrency(totals.income, totalsCurrency)}</Text>
        </View>
        <View style={[s.pill, { backgroundColor: colors.dangerDim }]}>
          <Text style={[s.pillLabel, { color: colors.danger }]}>Expense</Text>
          <Text style={[s.pillValue, { color: colors.danger }]}>{formatCurrency(totals.expense, totalsCurrency)}</Text>
        </View>
        <View style={[s.pill, { backgroundColor: totals.net >= 0 ? colors.successDim : colors.dangerDim }]}>
          <Text style={[s.pillLabel, { color: totals.net >= 0 ? colors.success : colors.danger }]}>Net</Text>
          <Text style={[s.pillValue, { color: totals.net >= 0 ? colors.success : colors.danger }]}>{formatCurrency(Math.abs(totals.net), totalsCurrency)}</Text>
        </View>
      </View>

      {/* Results count */}
      <View style={s.listHeader}>
        <Text style={s.sectionTitle}>Transactions</Text>
        <Text style={s.count}>{visible.length} items</Text>
      </View>
    </>
  );

  return (
    <View style={s.root}>
      <SafeAreaView style={{ backgroundColor: colors.surface }} edges={["top"]}>
        <View style={s.header}>
          <Text style={s.title}>Transactions</Text>
          <View style={s.searchRow}>
            <Ionicons name="search-outline" size={16} color={colors.textSub} />
            <TextInput
              style={s.searchInput}
              placeholder="Search name or category..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={colors.textSub} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </SafeAreaView>

      {isLoading && data.length === 0 ? (
        <ListSkeleton count={8} />
      ) : isError && data.length === 0 ? (
        <ErrorState message="Couldn't load your transactions." onRetry={() => refetch()} />
      ) : (
      <FlatList
        data={visible}
        keyExtractor={(t) => t.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshing={false}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="swap-horizontal-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyTitle}>{search ? "No matches" : "No transactions"}</Text>
            <Text style={s.emptyText}>
              {search
                ? `No results for "${search}"`
                : `Nothing recorded in ${MONTH_NAMES[month - 1]} ${year}`
              }
            </Text>
          </View>
        }
        renderItem={({ item: tx }) => {
          const kind = kindOf(tx);
          const cfg = TYPE_CFG[kind];
          const accountName = tx.creditCard?.name ?? tx.bankAccount?.name;
          return (
            <View style={[s.row, shadow.card]}>
              <View style={[s.icon, { backgroundColor: cfg.bg }]}>
                <Ionicons name={cfg.icon} size={17} color={cfg.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>{tx.name}</Text>
                <Text style={s.meta}>
                  {formatShortDateUTC(tx.date)}
                  {tx.category ? ` · ${tx.category}` : ""}
                  {accountName ? ` · ${accountName}` : ""}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[s.amt, { color: kind === "income" ? colors.success : kind === "transfer" ? colors.textSub : colors.text }]}>
                  {kind === "transfer" ? (tx.amount < 0 ? "+" : "−") : kind === "income" ? "+" : "−"}{formatCurrency(Math.abs(tx.amount), currencyOf(tx) ?? preferredCurrency)}
                </Text>
                {tx.installments > 1 && (
                  <Text style={s.installment}>{tx.installmentNumber}/{tx.installments}</Text>
                )}
                {tx.isRecurring && (
                  <View style={[s.badge, tx.isRecurringActive === false && s.badgePaused]}>
                    <Ionicons name={tx.isRecurringActive === false ? "pause" : "repeat"} size={10} color={tx.isRecurringActive === false ? colors.textMuted : colors.primary} />
                    <Text style={[s.badgeText, tx.isRecurringActive === false && { color: colors.textMuted }]}>
                      {tx.isRecurringActive === false ? "Paused" : tx.recurringFrequency}
                    </Text>
                  </View>
                )}
                {!!tx.parentRecurringId && (
                  <View style={[s.badge, s.badgePaused]}>
                    <Ionicons name="repeat" size={10} color={colors.textMuted} />
                    <Text style={[s.badgeText, { color: colors.textMuted }]}>Auto</Text>
                  </View>
                )}
              </View>
              {tx.isRecurring && (
                <TouchableOpacity
                  onPress={() => pauseMutation.mutate({ id: tx.id, active: tx.isRecurringActive === false })}
                  style={s.action}
                  hitSlop={8}
                  accessibilityLabel={tx.isRecurringActive === false ? "Resume recurring" : "Pause recurring"}
                >
                  <Ionicons name={tx.isRecurringActive === false ? "play-outline" : "pause-outline"} size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
              {isTransfer(tx) || isBillPayment(tx) ? (
                <View style={s.actionSpacer} />
              ) : (
                <TouchableOpacity onPress={() => handleEdit(tx)} style={s.action} hitSlop={8}>
                  <Ionicons name="create-outline" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
              {isBillPayment(tx) ? (
                <TouchableOpacity onPress={() => confirmDelete(tx)} style={s.action} hitSlop={8} accessibilityLabel="Bill payment info">
                  <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={() => confirmDelete(tx)} style={s.action} hitSlop={8}>
                  <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  /* Header */
  header: {
    paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  title: { fontSize: 26, fontFamily: fonts.extrabold, color: colors.text, letterSpacing: -0.5, marginBottom: 12 },
  searchRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: colors.surface2, borderRadius: 14, paddingHorizontal: 12, height: 44, gap: 8,
    borderWidth: 1, borderColor: colors.borderSubtle,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: fonts.regular, color: colors.text },

  /* Month nav */
  monthNav: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginHorizontal: 20, marginTop: 16, marginBottom: 14,
    backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 6, paddingHorizontal: 6,
    borderWidth: 1, borderColor: colors.border,
  },
  monthBtn: {
    width: 40, height: 40, borderRadius: 14,
    backgroundColor: colors.primaryDim, alignItems: "center", justifyContent: "center",
  },
  monthCenter: { flexDirection: "row", alignItems: "center", gap: 6 },
  monthText: { fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  currentDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },

  /* Summary */
  summaryRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginBottom: 16 },
  pill: { flex: 1, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 10, alignItems: "center" },
  pillLabel: { fontSize: 11, fontFamily: fonts.medium, marginBottom: 3 },
  pillValue: { fontSize: 14, fontFamily: fonts.bold },

  /* List header */
  listHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.text },
  count: { fontSize: 13, fontFamily: fonts.medium, color: colors.textMuted },

  badge: {
    flexDirection: "row", alignItems: "center", gap: 3, marginTop: 3,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, backgroundColor: colors.primaryDim,
  },
  badgePaused: { backgroundColor: colors.surface2 },
  badgeText: { fontSize: 10, fontFamily: fonts.medium, color: colors.primary, textTransform: "capitalize" },

  /* List */
  list: { paddingBottom: 100 },
  row: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: colors.surface, borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 14, marginHorizontal: 20, marginBottom: 8, gap: 12,
    borderWidth: 1, borderColor: colors.borderSubtle,
  },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 15, fontFamily: fonts.semibold, color: colors.text },
  meta: { fontSize: 11, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  amt: { fontSize: 15, fontFamily: fonts.bold },
  installment: { fontSize: 10, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  del: { padding: 4 },
  action: { padding: 4 },
  // Takes the place of Edit on a transfer, so the delete buttons stay in line
  actionSpacer: { width: 22 },

  /* Empty */
  empty: { alignItems: "center", paddingVertical: 48, gap: 8, paddingHorizontal: 20 },
  emptyTitle: { fontFamily: fonts.bold, color: colors.text, fontSize: 17 },
  emptyText: { fontFamily: fonts.regular, color: colors.textSub, fontSize: 14, textAlign: "center" },
});
