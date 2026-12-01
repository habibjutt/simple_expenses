import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bankAccounts, creditCards, invoices, transactions as txApi } from "@simple-expenses/api";
import type { Invoice, Transaction } from "@simple-expenses/types";
import { formatCurrency, formatDate, formatShortDateUTC, toUTCISODate } from "@simple-expenses/utils";
import PayBillModal, { canUnpay, useUnpayBill } from "../../../components/PayBillModal";
import { colors, fonts, gradients } from "../../../lib/theme";
import { invalidateMoney, qk } from "../../../lib/query-keys";

/** A UTC-midnight bill date shown as its UTC calendar day. */
function formatDateUTC(date: string) {
  const d = new Date(date);
  return formatDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function statusOf(inv: Invoice, todayISO: string): { label: string; color: string; bg: string } {
  if (inv.isPaid) return { label: "Paid", color: colors.success, bg: colors.successDim };
  if (inv.remainingAmount <= 0) return { label: "Open", color: colors.textSub, bg: colors.surface2 };
  if (toUTCISODate(inv.paymentDueDate) < todayISO) return { label: "Overdue", color: colors.danger, bg: colors.dangerDim };
  if (toUTCISODate(inv.billEndDate) >= todayISO) return { label: "Open", color: colors.primary, bg: colors.primaryDim };
  return { label: "Due", color: colors.warning, bg: colors.warningDim };
}

/**
 * One bill. Route: /invoices/<invoice id>, or /invoices/open with cardId and
 * periodEnd for a bill nothing has been paid on yet (it has no stored row).
 */
export default function InvoiceDetailScreen() {
  const { id, cardId, periodEnd } = useLocalSearchParams<{ id: string; cardId?: string; periodEnd?: string }>();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const todayISO = toUTCISODate(new Date());

  const { data: bill, isLoading, error, refetch } = useQuery<Invoice>({
    queryKey: qk.invoices.detail(id, cardId ?? null, periodEnd ?? null),
    queryFn: async () => {
      if (id && id !== "open") {
        try {
          return await invoices.get(id);
        } catch (e) {
          // A stored bill that was just deleted or unpaid may now be an unstored one
          if (!cardId || !periodEnd) throw e;
        }
      }
      if (!cardId || !periodEnd) throw new Error("This bill can't be found.");
      const end = new Date(periodEnd).getTime();
      const found = (await invoices.list(cardId)).find((b) => new Date(b.billEndDate).getTime() === end);
      if (!found) throw new Error("This bill can't be found.");
      return found;
    },
  });

  const cardQuery = useQuery({
    queryKey: qk.creditCards.detail(bill?.creditCardId),
    queryFn: () => creditCards.get(bill!.creditCardId),
    enabled: !!bill,
    retry: (count, e) => count < 2 && !/not found/i.test(e.message),
  });
  const card = cardQuery.data;
  const { data: accounts = [] } = useQuery({
    queryKey: qk.bankAccounts.all,
    queryFn: () => bankAccounts.list(),
    enabled: !!bill?.paidFromBankAccountId,
  });
  const paidFrom = accounts.find((a) => a.id === bill?.paidFromBankAccountId);

  // A bill's purchases are the previous window (decision D1, as the card screen)
  const billWindow = useMemo(() => {
    if (!bill || !card) return null;
    const start = new Date(bill.billStartDate);
    const y = start.getUTCFullYear();
    const m = start.getUTCMonth();
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const after = new Date(Date.UTC(y, m - 1, Math.min(card.billGenerationDate, last)));
    return { after: toUTCISODate(after), upTo: toUTCISODate(start), firstDay: toUTCISODate(new Date(after.getTime() + 86400000)) };
  }, [bill, card]);

  const { data: purchases = [], isLoading: txLoading } = useQuery<Transaction[]>({
    queryKey: qk.transactions.cardWindow(bill?.creditCardId, billWindow?.after ?? null, billWindow?.upTo ?? null),
    queryFn: async () => {
      const w = billWindow!;
      const months = new Map<string, { month: number; year: number }>();
      for (const iso of [w.firstDay, w.upTo]) {
        const [y, m] = iso.split("-").map(Number);
        months.set(`${y}-${m}`, { month: m, year: y });
      }
      const lists = await Promise.all(
        [...months.values()].map(({ month, year }) => txApi.list({ creditCardId: bill!.creditCardId, month, year })),
      );
      return lists.flat().filter((t) => {
        const d = toUTCISODate(t.date);
        return d > w.after && d <= w.upTo && t.installmentNumber !== 0;
      });
    },
    enabled: !!bill && !!billWindow,
  });

  const [paying, setPaying] = useState<Invoice | null>(null);
  const { confirmUnpay, isPending: unpaying } = useUnpayBill();

  const remove = useMutation({
    mutationFn: (invoiceId: string) => invoices.delete(invoiceId),
    onSuccess: () => {
      invalidateMoney(qc);
      router.back();
    },
    onError: (e: Error) => Alert.alert("Couldn't delete invoice", e.message),
  });

  function confirmDelete(b: Invoice) {
    if (!b.id) return;
    const id = b.id;
    const refund = b.paidAmount > 0
      ? `The ${formatCurrency(b.paidAmount, b.creditCard.currency)} paid on it is refunded to the account it was paid from. `
      : "";
    Alert.alert(
      "Delete invoice",
      `${refund}The invoice record is removed; your card purchases stay. A new bill for this period is worked out from them.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete invoice", style: "destructive", onPress: () => remove.mutate(id) },
      ],
    );
  }

  const currency = bill?.creditCard.currency ?? "AED";
  const status = bill ? statusOf(bill, todayISO) : null;
  const busy = unpaying || remove.isPending;

  return (
    <View style={s.root}>
      <LinearGradient
        colors={gradients.heroSoft}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.hero, { paddingTop: insets.top + 16 }]}
      >
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={18} color={colors.onPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>{bill?.creditCard.name ?? "Bill"}</Text>
        {bill && (
          <Text style={s.subtitle}>
            {formatDateUTC(bill.billStartDate)} – {formatDateUTC(bill.billEndDate)}
          </Text>
        )}
      </LinearGradient>

      {isLoading ? (
        <View style={s.center}><ActivityIndicator color={colors.primary} /></View>
      ) : error || !bill ? (
        <View style={s.center}>
          <Text style={s.errorText}>{error instanceof Error ? error.message : "This bill can't be found."}</Text>
          <TouchableOpacity style={s.retry} onPress={() => refetch()}>
            <Text style={s.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
          <View style={s.panel}>
            <View style={s.rowBetween}>
              <View>
                <Text style={s.label}>Payment due</Text>
                <Text style={s.value}>{formatDateUTC(bill.paymentDueDate)}</Text>
              </View>
              {status && (
                <View style={[s.pill, { backgroundColor: status.bg }]}>
                  <Text style={[s.pillText, { color: status.color }]}>{status.label}</Text>
                </View>
              )}
            </View>

            <View style={s.divider} />
            <Line label="Purchases this bill" value={formatCurrency(bill.totalAmount, currency)} />
            {bill.previousBalanceOwed > 0 && (
              <Line label="Carried from previous bill" value={formatCurrency(bill.previousBalanceOwed, currency)} color={colors.warning} />
            )}
            {bill.creditFromPreviousMonth > 0 && (
              <Line label="Credit" value={`−${formatCurrency(bill.creditFromPreviousMonth, currency)}`} color={colors.primary} />
            )}
            <Line label="Paid" value={formatCurrency(bill.paidAmount, currency)} color={bill.paidAmount > 0 ? colors.success : undefined} />
            <Line
              label="Remaining"
              value={formatCurrency(bill.remainingAmount, currency)}
              color={bill.remainingAmount > 0 ? colors.warning : colors.success}
              bold
            />
            {bill.paidAmount > 0 && (
              <Text style={s.paidFrom}>
                Paid from {paidFrom?.name ?? (bill.paidFromBankAccountId ? "an account" : "an account that no longer exists")}
                {bill.paidAt ? ` on ${formatDateUTC(bill.paidAt)}` : ""}
              </Text>
            )}
          </View>

          {!bill.isPaid && bill.remainingAmount > 0 && (
            <TouchableOpacity style={[s.btn, s.payBtn]} disabled={busy} onPress={() => setPaying(bill)}>
              <Text style={s.payText}>Pay {formatCurrency(bill.remainingAmount, currency)}</Text>
            </TouchableOpacity>
          )}
          {canUnpay(bill) && (
            <TouchableOpacity style={[s.btn, s.dangerBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => confirmUnpay(bill)}>
              <Text style={s.dangerText}>Undo payment</Text>
            </TouchableOpacity>
          )}
          {!!bill.id && (
            <TouchableOpacity style={[s.btn, s.dangerBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => confirmDelete(bill)}>
              <Text style={s.dangerText}>{remove.isPending ? "Deleting…" : "Delete invoice"}</Text>
            </TouchableOpacity>
          )}

          <Text style={s.section}>Transactions</Text>
          {cardQuery.isError ? (
            <View style={{ alignItems: "center", gap: 10, marginTop: 12 }}>
              <Text style={s.empty}>
                {/not found/i.test(cardQuery.error.message) ? "This card no longer exists" : cardQuery.error.message}
              </Text>
              {!/not found/i.test(cardQuery.error.message) && (
                <TouchableOpacity style={s.retry} onPress={() => cardQuery.refetch()}>
                  <Text style={s.retryText}>Try again</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : txLoading || !billWindow ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} />
          ) : purchases.length === 0 ? (
            <Text style={s.empty}>No transactions in this bill period</Text>
          ) : (
            purchases.map((tx) => {
              const isPayment = tx.amount < 0;
              return (
                <View key={tx.id} style={s.txRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.txName} numberOfLines={1}>{tx.name}</Text>
                    <Text style={s.txMeta}>
                      {formatShortDateUTC(tx.date)}
                      {tx.category ? ` · ${tx.category}` : ""}
                      {tx.installmentNumber && tx.installments && tx.installments > 1 ? ` · ${tx.installmentNumber}/${tx.installments}` : ""}
                    </Text>
                  </View>
                  <Text style={[s.txAmount, { color: isPayment ? colors.success : colors.danger }]}>
                    {isPayment ? "+" : "−"}{formatCurrency(Math.abs(tx.amount), currency)}
                  </Text>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
      <PayBillModal bill={paying} onClose={() => setPaying(null)} />
    </View>
  );
}

function Line({ label, value, color, bold }: { label: string; value: string; color?: string; bold?: boolean }) {
  return (
    <View style={s.line}>
      <Text style={s.lineLabel}>{label}</Text>
      <Text style={[s.lineValue, bold && { fontFamily: fonts.extrabold, fontSize: 16 }, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: 24, paddingBottom: 24, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  backBtn: { width: 36, height: 36, borderRadius: 20, backgroundColor: colors.onPrimaryAlpha.a20, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { fontSize: 26, fontFamily: fonts.extrabold, color: colors.onPrimary, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontFamily: fonts.regular, color: colors.onPrimaryAlpha.a80, marginTop: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  errorText: { color: colors.danger, fontSize: 14, fontFamily: fonts.regular, textAlign: "center" },
  retry: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.primary },
  retryText: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 14 },
  content: { padding: 20, paddingBottom: 48 },
  panel: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: 10, color: colors.textSub, fontFamily: fonts.medium, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 3 },
  value: { fontSize: 15, fontFamily: fonts.bold, color: colors.text },
  pill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99 },
  pillText: { fontSize: 12, fontFamily: fonts.bold },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 5 },
  lineLabel: { fontSize: 13, fontFamily: fonts.regular, color: colors.textSub },
  lineValue: { fontSize: 14, fontFamily: fonts.bold, color: colors.text },
  paidFrom: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSub, marginTop: 10 },
  btn: { borderRadius: 14, padding: 13, alignItems: "center", marginBottom: 10 },
  payBtn: { backgroundColor: colors.primary },
  payText: { color: colors.onPrimary, fontSize: 14, fontFamily: fonts.bold },
  dangerBtn: { borderWidth: 1, borderColor: colors.danger },
  dangerText: { color: colors.danger, fontSize: 14, fontFamily: fonts.bold },
  section: { fontSize: 16, fontFamily: fonts.bold, color: colors.text, marginTop: 14, marginBottom: 10 },
  empty: { color: colors.textSub, fontSize: 13, fontFamily: fonts.regular, textAlign: "center", marginTop: 12 },
  txRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  txName: { fontSize: 14, fontFamily: fonts.bold, color: colors.text },
  txMeta: { fontSize: 11, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  txAmount: { fontSize: 14, fontFamily: fonts.bold },
});
