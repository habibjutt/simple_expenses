import { useMemo, useState } from "react";
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { creditCards, invoices, transactions as txApi } from "@simple-expenses/api";
import type { Invoice, Transaction } from "@simple-expenses/types";
import { formatCurrency, formatDate, formatShortDateUTC, toUTCISODate } from "@simple-expenses/utils";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import PayBillModal, { canUnpay, useUnpayBill } from "../../../components/PayBillModal";
import { billHref } from "../../../lib/bill-route";
import { BILL_PAYMENT_NOTE, isBillPayment, billStatus } from "../../../lib/bill-payment";
import { LinearGradient } from "expo-linear-gradient";
import { ErrorState } from "../../../components/ErrorState";
import { colors, fonts, shadow, gradients } from "../../../lib/theme";
import { invalidateMoney, qk } from "../../../lib/query-keys";

function getOrdinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

// Bill dates are stored as UTC midnight, so show their UTC day (as local
// midnight, like formatShortDateUTC) instead of the day before west of UTC
function formatDateUTC(date: string) {
  const d = new Date(date);
  return formatDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

// Either leg of a transfer, which the server refuses to edit (same rule as the transactions list)
function isTransfer(tx: { type: string; category?: string | null }) {
  return tx.type === "transfer" || tx.category === "Transfer";
}

export default function CreditCardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();

  // Bills are navigated by period, not calendar month: a bill spans two months
  const [selectedEnd, setSelectedEnd] = useState<string | null>(null);

  /* ── Data queries ── */
  const { data: card, isError: cardError, refetch: refetchCard } = useQuery({
    queryKey: qk.creditCards.detail(id),
    queryFn: () => creditCards.get(id),
    enabled: !!id,
  });

  const { data: allInvoices = [], isLoading: allInvoicesLoading, isError: invoicesError, refetch: refetchInvoices } = useQuery({
    queryKey: qk.invoices.list(id),
    queryFn: () => invoices.list(id),
    enabled: !!id,
  });

  /* ── Derived data ── */
  const bills = useMemo(
    () => [...allInvoices].sort((x, y) => new Date(x.billStartDate).getTime() - new Date(y.billStartDate).getTime()),
    [allInvoices],
  );
  const todayISO = toUTCISODate(new Date());
  // What web shows by default: the earliest bill still owing, else the
  // current period's bill, else the latest
  const defaultIndex = useMemo(() => {
    if (bills.length === 0) return -1;
    const owing = bills.findIndex((b) => b.remainingAmount > 0);
    if (owing >= 0) return owing;
    // The bill today's purchases go on: the first whose statement day is today or later
    const current = bills.findIndex((b) => toUTCISODate(b.billStartDate) >= todayISO);
    return current >= 0 ? current : bills.length - 1;
  }, [bills, todayISO]);
  const selectedIndex = useMemo(() => {
    const i = selectedEnd ? bills.findIndex((b) => b.billEndDate === selectedEnd) : -1;
    return i >= 0 ? i : defaultIndex;
  }, [bills, selectedEnd, defaultIndex]);
  const activeInvoice: Invoice | null = selectedIndex >= 0 ? bills[selectedIndex] : null;
  const hasPrev = selectedIndex > 0;
  const hasNext = selectedIndex >= 0 && selectedIndex < bills.length - 1;
  function goPrev() { if (hasPrev) setSelectedEnd(bills[selectedIndex - 1].billEndDate); }
  function goNext() { if (hasNext) setSelectedEnd(bills[selectedIndex + 1].billEndDate); }

  // A bill's purchases are the previous window (decision D1, as the server's
  // getCardBill): dates after the previous period's start, up to and including
  // this bill's start day. A bill day a month lacks (29-31) is that month's last day.
  const billWindow = useMemo(() => {
    if (!activeInvoice || !card) return null;
    const start = new Date(activeInvoice.billStartDate);
    const y = start.getUTCFullYear();
    const m = start.getUTCMonth();
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); // days in the previous month
    const after = new Date(Date.UTC(y, m - 1, Math.min(card.billGenerationDate, last)));
    return { after: toUTCISODate(after), upTo: toUTCISODate(start), firstDay: toUTCISODate(new Date(after.getTime() + 86400000)) };
  }, [activeInvoice, card]);

  // What the user recognises: the days whose purchases are on this bill (e.g.
  // Nov 23 – Dec 22 for a bill issued on Dec 22 and due Jan 14). The stored
  // row's own dates (statement day to next statement day) read as the wrong month.
  const purchaseWindow = billWindow
    ? `${formatShortDateUTC(billWindow.firstDay)} – ${formatShortDateUTC(billWindow.upTo)}`
    : "";

  // The transactions list is per calendar month, so fetch the one or two
  // months the window spans and keep what falls inside it
  const { data: periodTx = [] } = useQuery<Transaction[]>({
    queryKey: qk.transactions.cardWindow(id, billWindow?.after ?? null, billWindow?.upTo ?? null),
    queryFn: async () => {
      if (!billWindow) {
        const n = new Date();
        return txApi.list({ creditCardId: id, month: n.getMonth() + 1, year: n.getFullYear() });
      }
      const months = new Map<string, { month: number; year: number }>();
      for (const iso of [billWindow.firstDay, billWindow.upTo]) {
        const [y, m] = iso.split("-").map(Number);
        months.set(`${y}-${m}`, { month: m, year: y });
      }
      const lists = await Promise.all(
        [...months.values()].map(({ month, year }) => txApi.list({ creditCardId: id, month, year })),
      );
      return lists.flat().filter((t) => {
        const d = toUTCISODate(t.date);
        // Installment parents (number 0) are the plan, not a purchase
        return d > billWindow.after && d <= billWindow.upTo && t.installmentNumber !== 0;
      });
    },
    enabled: !!id && !allInvoicesLoading && !!card,
  });
  const monthTx = periodTx;
  const [paying, setPaying] = useState<Invoice | null>(null);
  const { confirmUnpay, isPending: unpaying } = useUnpayBill();


  const monthExpenses = useMemo(() => monthTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0), [monthTx]);
  const monthPayments = useMemo(() => monthTx.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0), [monthTx]);

  const deleteMutation = useMutation({
    mutationFn: (txId: string) => txApi.delete(txId),
    onSuccess: () => {
      invalidateMoney(qc);
    },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  function confirmDelete(tx: { id: string; name: string; type: string; category?: string | null; paidInvoiceId?: string | null }) {
    if (isBillPayment(tx)) {
      Alert.alert("Bill payment", BILL_PAYMENT_NOTE);
      return;
    }
    // A transfer is two transactions; the API deletes only the one that was
    // asked for and refunds that account
    const message = isTransfer(tx)
      ? `Delete "${tx.name}"? This is one side of a transfer. Only this side is deleted and this account's balance is refunded; the other account keeps its side.`
      : `Delete "${tx.name}"?`;
    Alert.alert("Delete", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(tx.id) },
    ]);
  }

  const deleteParentMutation = useMutation({
    mutationFn: () => creditCards.delete(id),
    onSuccess: () => {
      router.canGoBack() ? router.back() : router.replace("/(app)/credit-cards");
      // Its transactions and bills went with it
      qc.removeQueries({ queryKey: qk.creditCards.detail(id) });
      invalidateMoney(qc);
    },
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  function confirmDeleteParent() {
    Alert.alert(
      "Delete card",
      `Delete "${card?.name}"? All of its transactions and bills are deleted too, and this can't be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => deleteParentMutation.mutate() },
      ],
    );
  }

  function handleEdit(tx: Transaction) {
    router.push({
      pathname: "/edit-transaction",
      params: {
        id:       tx.id,
        name:     tx.name,
        amount:   String(Math.abs(tx.amount)),
        date:     tx.date,
        category: tx.category ?? "",
        type:     tx.type,
        notes:    tx.notes ?? "",
      },
    });
  }

  if (!card || (invoicesError && allInvoices.length === 0)) {
    if (!cardError && !invoicesError) return null;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <ErrorState
          message="Couldn't load this card."
          onRetry={() => { if (cardError) refetchCard(); if (invoicesError) refetchInvoices(); }}
        />
      </View>
    );
  }

  const usedPercent = Math.min(100, ((card.cardLimit - card.availableBalance) / card.cardLimit) * 100);
  const availPercent = Math.max(0, 100 - usedPercent);

  /* ── Header Component for FlatList ── */
  const ListHeader = (
    <>
      {/* Card summary hero */}
      <LinearGradient
        colors={gradients.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={st.hero}
      >
        <Text style={st.heroLabel}>Available Balance</Text>
        <Text style={st.heroBalance}>{formatCurrency(card.availableBalance, card.currency)}</Text>

        <View style={st.progressRow}>
          <View style={st.progressBg}>
            <View style={[st.progressFill, { width: `${availPercent}%` as any }]} />
          </View>
          <Text style={st.progressPct}>{Math.round(availPercent)}%</Text>
        </View>
        <View style={st.heroRow}>
          <Text style={st.heroMeta}>Outstanding: {formatCurrency(card.cardLimit - card.availableBalance, card.currency)}</Text>
          <Text style={st.heroMeta}>Limit: {formatCurrency(card.cardLimit, card.currency)}</Text>
        </View>

        <View style={st.heroStats}>
          <View style={st.heroPill}>
            <Text style={st.heroStatLabel}>Bill Day</Text>
            <Text style={st.heroStatValue}>{card.billGenerationDate}{getOrdinal(card.billGenerationDate)}</Text>
          </View>
          <View style={st.heroPill}>
            <Text style={st.heroStatLabel}>Due Day</Text>
            <Text style={st.heroStatValue}>{card.paymentDate}{getOrdinal(card.paymentDate)}</Text>
          </View>
          <View style={st.heroPill}>
            <Text style={st.heroStatLabel}>Currency</Text>
            <Text style={st.heroStatValue}>{card.currency}</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── Bill navigator ── */}
      {activeInvoice && (
        <View style={st.monthNav}>
          <TouchableOpacity
            onPress={goPrev}
            style={[st.monthBtn, !hasPrev && { opacity: 0.3 }]}
            disabled={!hasPrev}
            activeOpacity={0.6}
            accessibilityLabel="Previous bill"
          >
            <Ionicons name="chevron-back" size={20} color={colors.primary} />
          </TouchableOpacity>
          <View style={st.monthCenter}>
            <Text style={st.monthText}>
              {purchaseWindow}
            </Text>
            {selectedIndex === defaultIndex && <View style={st.currentDot} />}
          </View>
          <TouchableOpacity
            onPress={goNext}
            style={[st.monthBtn, !hasNext && { opacity: 0.3 }]}
            disabled={!hasNext}
            activeOpacity={0.6}
            accessibilityLabel="Next bill"
          >
            <Ionicons name="chevron-forward" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Selected bill ── */}
      {activeInvoice ? (
        <View style={[st.invoiceCard, shadow.card]}>
          <View style={st.invoiceHeader}>
            <View style={[st.invoiceIcon, { backgroundColor: activeInvoice.isPaid ? colors.successDim : colors.warningDim }]}>
              <Ionicons
                name={activeInvoice.isPaid ? "checkmark-circle" : "alert-circle"}
                size={22}
                color={activeInvoice.isPaid ? colors.success : colors.warning}
              />
            </View>
            <View style={{ flex: 1 }}>
              <View style={[st.statusPill, { backgroundColor: billStatus(activeInvoice, todayISO).bg }]}>
                <Text style={[st.statusText, { color: billStatus(activeInvoice, todayISO).color }]}>{billStatus(activeInvoice, todayISO).label}</Text>
              </View>
              <Text style={st.invoicePeriod}>Purchases {purchaseWindow}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[st.invoiceTotal, !activeInvoice.isPaid && { color: colors.warning }]}>
                {formatCurrency(activeInvoice.totalAmount, card.currency)}
              </Text>
              <Text style={st.invoiceTotalLabel}>Total</Text>
            </View>
          </View>

          <View style={st.invoiceDivider} />

          <View style={st.invoiceGrid}>
            <InvoiceStat
              icon="document-text-outline"
              label="Bill Date"
              value={formatDateUTC(activeInvoice.billStartDate)}
              color={colors.textSub}
            />
            <InvoiceStat
              icon="calendar-outline"
              label="Due Date"
              value={formatDateUTC(activeInvoice.paymentDueDate)}
              color={!activeInvoice.isPaid && new Date(activeInvoice.paymentDueDate) < new Date() ? colors.danger : colors.textSub}
            />
            <InvoiceStat
              icon="cash-outline"
              label="Paid"
              value={formatCurrency(activeInvoice.paidAmount, card.currency)}
              color={activeInvoice.isPaid ? colors.success : colors.textSub}
            />
            <InvoiceStat
              icon="receipt-outline"
              label="Remaining"
              value={formatCurrency(activeInvoice.remainingAmount, card.currency)}
              color={activeInvoice.isPaid ? colors.textMuted : colors.warning}
            />
            {activeInvoice.previousBalanceOwed > 0 && (
              <InvoiceStat
                icon="return-down-forward-outline"
                label="Carried from previous bill"
                value={formatCurrency(activeInvoice.previousBalanceOwed, card.currency)}
                color={colors.warning}
              />
            )}
            {activeInvoice.creditFromPreviousMonth > 0 && (
              <InvoiceStat
                icon="arrow-undo-outline"
                label="Credit"
                value={formatCurrency(activeInvoice.creditFromPreviousMonth, card.currency)}
                color={colors.primary}
              />
            )}
          </View>
          <TouchableOpacity
            style={{ alignItems: "center", paddingTop: 14 }}
            onPress={() => router.push(billHref(activeInvoice))}
          >
            <Text style={{ color: colors.primary, fontSize: 13, fontFamily: fonts.bold }}>Bill details</Text>
          </TouchableOpacity>
          {!activeInvoice.isPaid && activeInvoice.remainingAmount > 0 && (
            <TouchableOpacity
              style={{ backgroundColor: colors.primary, borderRadius: 14, padding: 12, alignItems: "center", marginTop: 16 }}
              onPress={() => setPaying(activeInvoice)}
            >
              <Text style={{ color: colors.onPrimary, fontSize: 14, fontFamily: fonts.bold }}>
                Pay {formatCurrency(activeInvoice.remainingAmount, card.currency)}
              </Text>
            </TouchableOpacity>
          )}
          {canUnpay(activeInvoice) && (
            <TouchableOpacity
              style={[st.undoBtn, unpaying && { opacity: 0.6 }]}
              disabled={unpaying}
              onPress={() => confirmUnpay(activeInvoice)}
            >
              <Text style={st.undoText}>Undo payment</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <View style={st.noInvoice}>
          <Ionicons name="document-outline" size={24} color={colors.textMuted} />
          <Text style={st.noInvoiceText}>No bills yet</Text>
        </View>
      )}

      {/* ── Monthly summary pills ── */}
      <View style={st.summaryRow}>
        <View style={[st.summaryPill, { backgroundColor: colors.dangerDim }]}>
          <Text style={[st.summaryLabel, { color: colors.danger }]}>Charges</Text>
          <Text style={[st.summaryValue, { color: colors.danger }]}>{formatCurrency(monthExpenses, card.currency)}</Text>
        </View>
        <View style={[st.summaryPill, { backgroundColor: colors.successDim }]}>
          <Text style={[st.summaryLabel, { color: colors.success }]}>Payments</Text>
          <Text style={[st.summaryValue, { color: colors.success }]}>{formatCurrency(monthPayments, card.currency)}</Text>
        </View>
      </View>

      {/* ── Transactions header ── */}
      <View style={st.txHeader}>
        <Text style={st.sectionTitle}>Transactions</Text>
        <Text style={st.txCount}>{monthTx.length} items</Text>
      </View>
    </>
  );

  return (
    <SafeAreaView style={st.root} edges={["top"]}>
      {/* Header bar */}
      <View style={st.header}>
        <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace("/(app)/credit-cards")} style={st.backBtn} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={18} color={colors.primary} />
        </TouchableOpacity>
        <Text style={st.headerTitle} numberOfLines={1}>{card.name}</Text>
        <TouchableOpacity onPress={() => router.push({ pathname: "/(app)/credit-cards/form" as never, params: { id } })} style={st.headerBtn} activeOpacity={0.7} accessibilityLabel="Edit card">
          <Ionicons name="create-outline" size={18} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={confirmDeleteParent} style={[st.headerBtn, { backgroundColor: colors.dangerDim }]} activeOpacity={0.7} accessibilityLabel="Delete card">
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={monthTx}
        keyExtractor={(tx) => tx.id}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={st.empty}>
            <Ionicons name="card-outline" size={40} color={colors.textMuted} />
            <Text style={st.emptyTitle}>No transactions</Text>
            <Text style={st.emptyText}>
              No charges or payments in this bill period
            </Text>
          </View>
        }
        renderItem={({ item: tx }) => {
          const isPayment = tx.amount < 0;
          // A transfer moves money between accounts: neutral, not a gain or a spend
          const tone = isTransfer(tx) ? colors.textSub : isPayment ? colors.success : colors.danger;
          const toneBg = isTransfer(tx) ? colors.surface2 : isPayment ? colors.successDim : colors.dangerDim;
          return (
            <View style={[st.txRow, shadow.card]}>
              <View style={[st.txIcon, { backgroundColor: toneBg }]}>
                <Ionicons
                  name={isPayment ? "arrow-down-circle" : "arrow-up-circle"}
                  size={18}
                  color={tone}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.txName} numberOfLines={1}>{tx.name}</Text>
                <Text style={st.txDate}>
                  {formatShortDateUTC(tx.date)}
                  {tx.category ? ` · ${tx.category}` : ""}
                  {tx.installmentNumber && tx.installments && tx.installments > 1
                    ? ` · ${tx.installmentNumber}/${tx.installments}`
                    : ""}
                </Text>
              </View>
              <Text style={[st.txAmount, { color: tone }]}>
                {isPayment ? "+" : "−"}{formatCurrency(Math.abs(tx.amount), card.currency)}
              </Text>
              {!isTransfer(tx) && !isBillPayment(tx) && (
                <TouchableOpacity onPress={() => handleEdit(tx)} style={st.action} hitSlop={8}>
                  <Ionicons name="create-outline" size={14} color={colors.textMuted} />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => confirmDelete(tx)} style={st.action} hitSlop={8}>
                <Ionicons name={isBillPayment(tx) ? "information-circle-outline" : "trash-outline"} size={14} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          );
        }}
      />
      <PayBillModal bill={paying} onClose={() => setPaying(null)} />
    </SafeAreaView>
  );
}

/* ── Small stat component for invoice card ── */
function InvoiceStat({ icon, label, value, color }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View style={st.invStat}>
      <Ionicons name={icon} size={16} color={color} style={{ marginRight: 6 }} />
      <View>
        <Text style={st.invStatLabel}>{label}</Text>
        <Text style={[st.invStatValue, { color }]}>{value}</Text>
      </View>
    </View>
  );
}

/* ── Styles ── */
const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14 },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.primaryDim, alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  headerTitle: { flex: 1, fontSize: 22, fontFamily: fonts.bold, color: colors.text },
  headerBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryDim, alignItems: "center", justifyContent: "center", marginLeft: 8 },

  /* Hero */
  hero: { marginHorizontal: 20, marginBottom: 20, borderRadius: 28, padding: 28 },
  heroLabel: { color: colors.onPrimaryAlpha.a75, fontSize: 14, fontFamily: fonts.medium, marginBottom: 6 },
  heroBalance: { color: colors.onPrimary, fontFamily: fonts.extrabold, fontSize: 36, letterSpacing: -0.5, marginBottom: 20 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 6 },
  progressBg: { flex: 1, backgroundColor: colors.onPrimaryAlpha.a25, borderRadius: 99, height: 8 },
  progressFill: { backgroundColor: colors.onPrimary, borderRadius: 99, height: 8 },
  progressPct: { fontSize: 13, fontFamily: fonts.bold, color: colors.onPrimaryAlpha.a85, minWidth: 36, textAlign: "right" },
  heroRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  heroMeta: { color: colors.onPrimaryAlpha.a75, fontSize: 13, fontFamily: fonts.medium },
  heroStats: { flexDirection: "row", gap: 10 },
  heroPill: { flex: 1, backgroundColor: colors.onPrimaryAlpha.a15, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 10, alignItems: "center" },
  heroStatLabel: { color: colors.onPrimaryAlpha.a65, fontSize: 11, fontFamily: fonts.medium, marginBottom: 4 },
  heroStatValue: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 15 },

  /* Month navigator */
  monthNav: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    marginHorizontal: 20, marginBottom: 16,
    backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 6, paddingHorizontal: 6,
    borderWidth: 1, borderColor: colors.border,
  },
  monthBtn: {
    width: 40, height: 40, borderRadius: 14,
    backgroundColor: colors.primaryDim,
    alignItems: "center", justifyContent: "center",
  },
  monthCenter: { flexDirection: "row", alignItems: "center", gap: 6 },
  monthText: { fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  currentDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },

  /* Invoice card */
  invoiceCard: {
    marginHorizontal: 20, marginBottom: 16, backgroundColor: colors.surface,
    borderRadius: 22, padding: 20, borderWidth: 1, borderColor: colors.borderSubtle,
  },
  invoiceHeader: { flexDirection: "row", alignItems: "center" },
  invoiceIcon: {
    width: 48, height: 48, borderRadius: 16,
    alignItems: "center", justifyContent: "center", marginRight: 14,
  },
  invoiceTitle: { fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  invoicePeriod: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  invoiceTotal: { fontSize: 20, fontFamily: fonts.extrabold, color: colors.text },
  invoiceTotalLabel: { fontSize: 11, fontFamily: fonts.medium, color: colors.textMuted, marginTop: 1 },
  invoiceDivider: { height: 1, backgroundColor: colors.border, marginVertical: 16 },
  invoiceGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  invStat: { flexDirection: "row", alignItems: "center", width: "46%" as any },
  invStatLabel: { fontSize: 11, fontFamily: fonts.medium, color: colors.textMuted },
  invStatValue: { fontSize: 13, fontFamily: fonts.bold, marginTop: 1 },
  statusPill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  statusText: { fontSize: 12, fontFamily: fonts.bold },
  undoBtn: { borderRadius: 14, padding: 12, alignItems: "center", marginTop: 12, borderWidth: 1, borderColor: colors.danger },
  undoText: { color: colors.danger, fontSize: 14, fontFamily: fonts.bold },
  noInvoice: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    marginHorizontal: 20, marginBottom: 16, paddingVertical: 20,
    backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border,
  },
  noInvoiceText: { fontSize: 14, fontFamily: fonts.medium, color: colors.textMuted },

  /* Summary pills */
  summaryRow: { flexDirection: "row", gap: 10, paddingHorizontal: 20, marginBottom: 16 },
  summaryPill: { flex: 1, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 14 },
  summaryLabel: { fontSize: 12, fontFamily: fonts.medium, marginBottom: 4 },
  summaryValue: { fontSize: 16, fontFamily: fonts.bold },

  /* Transactions */
  txHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.text },
  txCount: { fontSize: 13, fontFamily: fonts.medium, color: colors.textMuted },
  txRow: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.surface,
    borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14,
    marginHorizontal: 20, marginBottom: 8,
    borderWidth: 1, borderColor: colors.borderSubtle,
  },
  txIcon: {
    width: 40, height: 40, borderRadius: 14,
    alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  txName: { fontSize: 15, fontFamily: fonts.semibold, color: colors.text },
  txDate: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  txAmount: { fontSize: 15, fontFamily: fonts.bold },
  action: { padding: 4 },

  /* Empty state */
  empty: { alignItems: "center", paddingVertical: 40, gap: 8, paddingHorizontal: 20 },
  emptyTitle: { fontFamily: fonts.bold, color: colors.text, fontSize: 17 },
  emptyText: { fontFamily: fonts.regular, color: colors.textSub, fontSize: 14, textAlign: "center" },
});