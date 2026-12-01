import { useEffect, useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { bankAccounts, invoices } from "@simple-expenses/api";
import type { Invoice } from "@simple-expenses/types";
import { formatCurrency } from "@simple-expenses/utils";
import { colors, fonts } from "../lib/theme";

/** The queries a payment changes: balances, bills and the dashboard. */
export function invalidateAfterBillChange(qc: ReturnType<typeof useQueryClient>) {
  // "notifications" is the dashboard bell's bill list
  for (const key of [
    "credit-cards", "bank-accounts", "dashboard", "all-invoices", "invoices", "transactions",
    "reports-summary", "reports-trend", "reports-budget", "notifications",
  ]) {
    qc.invalidateQueries({ queryKey: [key] });
  }
}

/** True for a stored bill that has a payment on it, which can be undone. */
export function canUnpay(bill: Invoice): boolean {
  return !!bill.id && bill.paidAmount > 0;
}

/** Asks first, then undoes the payments on a bill; server errors are shown. */
export function useUnpayBill() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (id: string) => invoices.unpay(id),
    onSuccess: () => invalidateAfterBillChange(qc),
    onError: (e: Error) => Alert.alert("Couldn't undo payment", e.message),
  });
  function confirmUnpay(bill: Invoice) {
    if (!bill.id) return;
    const id = bill.id;
    Alert.alert(
      "Undo payment",
      `Undo the ${formatCurrency(bill.paidAmount, bill.creditCard.currency)} paid on this bill? The money returns to the account it was paid from and the bill is open again.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Undo payment", style: "destructive", onPress: () => mutation.mutate(id) },
      ],
    );
  }
  return { confirmUnpay, isPending: mutation.isPending };
}

/**
 * Pays a bill: pick the account (only ones in the card's currency) and the
 * amount, prefilled with what is still owed. The server works out the total.
 */
export default function PayBillModal({ bill, onClose }: { bill: Invoice | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: accounts = [] } = useQuery({
    queryKey: ["bank-accounts"],
    queryFn: () => bankAccounts.list(),
    enabled: !!bill,
  });
  const currency = bill?.creditCard.currency ?? "";
  const usable = accounts.filter((a) => a.currency === currency);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bill) return;
    setAmount(String(bill.remainingAmount));
    setError(null);
    setAccountId(null);
  }, [bill]);
  const selected = accountId ?? usable[0]?.id ?? null;

  const pay = useMutation({
    mutationFn: () => {
      const value = Number(amount.replace(",", "."));
      if (!selected) throw new Error("Choose an account to pay from");
      if (!Number.isFinite(value) || value <= 0) throw new Error("Enter an amount greater than 0");
      return invoices.pay({
        creditCardId: bill!.creditCardId,
        periodEnd: bill!.billEndDate,
        bankAccountId: selected,
        amount: value,
      });
    },
    onSuccess: () => {
      invalidateAfterBillChange(qc);
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <Modal visible={!!bill} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.title}>Pay {bill?.creditCard.name}</Text>
          <Text style={s.sub}>
            Still owed: {bill ? formatCurrency(bill.remainingAmount, currency) : ""}
          </Text>

          <Text style={s.label}>Pay from</Text>
          {usable.length === 0 ? (
            <Text style={s.hint}>You have no account in {currency}. Add one to pay this bill.</Text>
          ) : (
            usable.map((a) => (
              <TouchableOpacity
                key={a.id}
                style={[s.account, selected === a.id && s.accountOn]}
                onPress={() => setAccountId(a.id)}
              >
                <Text style={s.accountName}>{a.name}</Text>
                <Text style={s.accountBal}>{formatCurrency(a.currentBalance, a.currency)}</Text>
              </TouchableOpacity>
            ))
          )}

          <Text style={s.label}>Amount</Text>
          <TextInput
            style={s.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
          />
          {error && <Text style={s.error}>{error}</Text>}

          <View style={s.row}>
            <TouchableOpacity style={[s.btn, s.cancel]} onPress={onClose}>
              <Text style={s.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btn, s.ok, (pay.isPending || usable.length === 0) && { opacity: 0.6 }]}
              disabled={pay.isPending || usable.length === 0}
              onPress={() => {
                setError(null);
                pay.mutate();
              }}
            >
              <Text style={s.okText}>{pay.isPending ? "Paying…" : "Pay"}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 24 },
  sheet: { backgroundColor: colors.surface, borderRadius: 22, padding: 20 },
  title: { fontSize: 18, fontFamily: fonts.bold, color: colors.text },
  sub: { fontSize: 13, fontFamily: fonts.regular, color: colors.textSub, marginTop: 4 },
  label: { fontSize: 11, fontFamily: fonts.medium, color: colors.textSub, textTransform: "uppercase", letterSpacing: 0.8, marginTop: 16, marginBottom: 6 },
  hint: { fontSize: 13, fontFamily: fonts.regular, color: colors.warning },
  account: { flexDirection: "row", justifyContent: "space-between", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, marginBottom: 6 },
  accountOn: { borderColor: colors.primary, backgroundColor: colors.successDim },
  accountName: { fontSize: 14, fontFamily: fonts.medium, color: colors.text },
  accountBal: { fontSize: 13, fontFamily: fonts.regular, color: colors.textSub },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  error: { color: colors.danger, fontSize: 13, fontFamily: fonts.regular, marginTop: 10 },
  row: { flexDirection: "row", gap: 10, marginTop: 20 },
  btn: { flex: 1, borderRadius: 14, padding: 13, alignItems: "center" },
  cancel: { backgroundColor: colors.surface2 },
  cancelText: { color: colors.text, fontFamily: fonts.bold, fontSize: 14 },
  ok: { backgroundColor: colors.primary },
  okText: { color: "#fff", fontFamily: fonts.bold, fontSize: 14 },
});
