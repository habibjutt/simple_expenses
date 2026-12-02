import { useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import type { Invoice } from "@simple-expenses/types";
import PayBillModal, { canUnpay, useUnpayBill } from "../../../components/PayBillModal";
import { invoices, creditCards } from "@simple-expenses/api";
import { formatCurrency, formatMonthYear, toUTCISODate } from "@simple-expenses/utils";
import { InvoiceSkeleton } from "../../../components/ScreenLoader";
import { ErrorState } from "../../../components/ErrorState";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, gradients } from "../../../lib/theme";
import { qk } from "../../../lib/query-keys";
import { billHref } from "../../../lib/bill-route";
import { billStatus, isBillDue, isStatementIssued } from "../../../lib/bill-payment";
import { useCurrency } from "../../../hooks/useCurrency";

/** "Jan 2025" for a bill start date, which is a UTC-midnight calendar day. */
function billMonth(date: string | Date): string {
  const d = new Date(date);
  return formatMonthYear(new Date(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export default function InvoicesScreen() {
  const preferredCurrency = useCurrency();
  const { data: cards = [], isLoading: cardsLoading, isError: cardsError, refetch: refetchCards } = useQuery({ queryKey: qk.creditCards.all, queryFn: () => creditCards.list(), select: (d) => [...d].sort((a, b) => a.name.localeCompare(b.name)) });

  const { data: allInvoices = [], isLoading, isError: invoicesError, refetch: refetchInvoices } = useQuery({
    queryKey: qk.invoices.list(),
    queryFn: async () => {
      // One card failing shouldn't hide the others' bills
      const settled = await Promise.allSettled(cards.map((c) => invoices.list(c.id)));
      const ok = settled.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      if (ok.length === 0) {
        const failed = settled.find((r) => r.status === "rejected");
        throw failed && failed.status === "rejected" ? failed.reason : new Error("Couldn't load bills");
      }
      return ok.flat().sort((a, b) => {
        if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
        return new Date(b.billStartDate).getTime() - new Date(a.billStartDate).getTime();
      });
    },
    enabled: cards.length > 0,
  });

  const isError = (cardsError || invoicesError) && allInvoices.length === 0;
  const retry = () => { if (cardsError) refetchCards(); if (invoicesError) refetchInvoices(); };
  const isInitialLoad = (isLoading || cardsLoading) && allInvoices.length === 0;

  const [paying, setPaying] = useState<Invoice | null>(null);
  const { confirmUnpay, isPending: unpaying } = useUnpayBill();

  // Due = statement out (its purchase window has ended) and still owing; a bill
  // before that is "Open". Same rule as the dashboard banner and notifications.
  const todayISO = toUTCISODate(new Date());
  const unpaid = allInvoices.filter((i) => isBillDue(i, todayISO));
  const currencyOf = (i: (typeof allInvoices)[number]) =>
    i.creditCard.currency ?? cards.find((c) => c.id === i.creditCardId)?.currency ?? preferredCurrency;
  // Amounts in different currencies are not added: one total per currency,
  // the preferred currency first.
  const totalsByCurrency = new Map<string, number>();
  for (const i of unpaid) {
    const cur = currencyOf(i);
    totalsByCurrency.set(cur, (totalsByCurrency.get(cur) ?? 0) + i.remainingAmount);
  }
  const totalDueText = [...totalsByCurrency.entries()]
    .sort(([a], [b]) => (a === preferredCurrency ? -1 : b === preferredCurrency ? 1 : a.localeCompare(b)))
    .map(([cur, amount]) => formatCurrency(amount, cur))
    .join(" · ");
  const insets = useSafeAreaInsets();

  return (
    <View style={s.root}>
      <LinearGradient
        colors={gradients.heroSoft}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.heroGradient, { paddingTop: insets.top + 16 }]}
      >
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={18} color={colors.onPrimary} />
        </TouchableOpacity>
        <View style={s.heroContent}>
          <Text style={s.title}>Invoices & Bills</Text>
          <Text style={s.subtitle}>
            {unpaid.length > 0
              ? `${unpaid.length} invoice${unpaid.length > 1 ? "s" : ""} pending`
              : "No bills due"}
          </Text>
          {unpaid.length > 0 && (
            <View style={s.totalDueBadge}>
              <Text style={s.totalDueText}>Total due: {totalDueText}</Text>
            </View>
          )}
        </View>
      </LinearGradient>

      {isInitialLoad ? <InvoiceSkeleton /> : isError ? (
        <ErrorState message="Couldn't load your bills." onRetry={retry} />
      ) : (
      <FlatList
        data={allInvoices}
        keyExtractor={(i) => i.id ?? `${i.creditCardId}:${i.billEndDate}`}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshing={false}
        ListHeaderComponent={
          allInvoices.length > 0 && !unpaid.length && !allInvoices.some((i) => !i.isPaid && i.remainingAmount > 0) ? (
            <View style={[s.alert, { borderColor: colors.successBorder, backgroundColor: colors.successDim }]}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={[s.alertTitle, { color: colors.success }]}>All invoices paid 🎉</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="receipt-outline" size={40} color={colors.textMuted} />
            <Text style={s.emptyText}>No invoices yet</Text>
          </View>
        }
        renderItem={({ item: inv }) => {
          const remaining = inv.remainingAmount;
          const currency = currencyOf(inv);
          const issued = isStatementIssued(inv, todayISO);
          const status = billStatus(inv, todayISO);
          const cardName = inv.creditCard?.name ?? cards.find((c) => c.id === inv.creditCardId)?.name ?? "Card";
          return (
            <View style={[s.card, inv.isPaid && s.cardPaid]}>
              <TouchableOpacity style={s.cardTop} activeOpacity={0.7} onPress={() => router.push(billHref(inv))} accessibilityLabel={`Open ${cardName} bill`}>
                <View style={[s.statusDot, { backgroundColor: inv.isPaid ? colors.success : remaining > 0 && issued ? colors.warning : colors.textMuted }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{cardName}</Text>
                  <Text style={s.cardPeriod}>{billMonth(inv.billStartDate)}</Text>
                </View>
                <View style={[s.statusPill, { backgroundColor: status.bg }]}>
                  <Text style={[s.statusText, { color: status.color }]}>{status.label}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>

              <View style={s.amounts}>
                <View>
                  <Text style={s.amtLabel}>Total</Text>
                  <Text style={s.amtVal}>{formatCurrency(inv.totalAmount, currency)}</Text>
                </View>
                {inv.paidAmount > 0 && (
                  <View>
                    <Text style={s.amtLabel}>Paid</Text>
                    <Text style={[s.amtVal, { color: colors.success }]}>{formatCurrency(inv.paidAmount, currency)}</Text>
                  </View>
                )}
                {!inv.isPaid && remaining > 0 && (
                  <View>
                    <Text style={s.amtLabel}>{issued ? "Remaining" : "So far this period"}</Text>
                    <Text style={[s.amtVal, { color: issued ? colors.warning : colors.textSub }]}>{formatCurrency(remaining, currency)}</Text>
                  </View>
                )}
              </View>

              {!inv.isPaid && remaining > 0 && issued && (
                <TouchableOpacity
                  style={s.payBtn}
                  onPress={() => setPaying(inv)}
                >
                  <Text style={s.payBtnText}>{`Pay ${formatCurrency(remaining, currency)}`}</Text>
                </TouchableOpacity>
              )}
              {canUnpay(inv) && (
                <TouchableOpacity
                  style={[s.undoBtn, unpaying && { opacity: 0.6 }]}
                  disabled={unpaying}
                  onPress={() => confirmUnpay(inv)}
                >
                  <Text style={s.undoText}>Undo payment</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
      )}
      <PayBillModal bill={paying} onClose={() => setPaying(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  heroGradient: { paddingHorizontal: 24, paddingBottom: 28, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  backBtn: { width: 36, height: 36, borderRadius: 20, backgroundColor: colors.onPrimaryAlpha.a20, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  heroContent: {},
  title: { fontSize: 28, fontFamily: fonts.extrabold, color: colors.onPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontFamily: fonts.regular, color: colors.onPrimaryAlpha.a75, marginTop: 4 },
  totalDueBadge: { marginTop: 12, backgroundColor: colors.onPrimaryAlpha.a20, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, alignSelf: "flex-start" },
  totalDueText: { color: colors.onPrimary, fontSize: 14, fontFamily: fonts.bold },
  list: { padding: 20, paddingBottom: 40 },
  alert: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.warningDim, borderRadius: 18, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: colors.warningBorder },
  alertTitle: { fontSize: 13, fontFamily: fonts.bold, color: colors.warning },
  alertSub: { fontSize: 11, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  cardPaid: { borderColor: colors.borderSubtle, opacity: 0.7 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  cardTitle: { fontSize: 14, fontFamily: fonts.bold, color: colors.text },
  cardPeriod: { fontSize: 11, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  statusText: { fontSize: 11, fontFamily: fonts.bold },
  amounts: { flexDirection: "row", gap: 24, marginBottom: 14 },
  amtLabel: { fontSize: 10, color: colors.textSub, fontFamily: fonts.medium, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 3 },
  amtVal: { fontSize: 16, fontFamily: fonts.extrabold, color: colors.text },
  payBtn: { backgroundColor: colors.primary, borderRadius: 14, padding: 12, alignItems: "center" },
  payBtnText: { color: colors.onPrimary, fontSize: 14, fontFamily: fonts.bold },
  undoBtn: { borderRadius: 14, padding: 12, alignItems: "center", marginTop: 10, borderWidth: 1, borderColor: colors.danger },
  undoText: { color: colors.danger, fontSize: 14, fontFamily: fonts.bold },
  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyText: { color: colors.textSub, fontSize: 14, fontFamily: fonts.regular },
});
