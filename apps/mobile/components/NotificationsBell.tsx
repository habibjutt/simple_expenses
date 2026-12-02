import { useState } from "react";
import { Alert, FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { notifications } from "@simple-expenses/api";
import { formatCurrency, formatShortDateUTC } from "@simple-expenses/utils";
import { colors, fonts, shadow } from "../lib/theme";
import { qk } from "../lib/query-keys";

type Bill = Awaited<ReturnType<typeof notifications.bills>>["bills"][number];

function dueText(bill: Bill): string {
  const d = bill.daysUntilDue;
  if (d < 0) return `Overdue by ${-d} day${d === -1 ? "" : "s"}`;
  if (d === 0) return "Due today";
  return `Due in ${d} day${d === 1 ? "" : "s"}`;
}

/** The dashboard header bell: a badge with the bills needing attention and a list to dismiss them from. */
export default function NotificationsBell() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: qk.notifications.bills,
    queryFn: () => notifications.bills(),
  });
  const bills = data?.bills ?? [];
  const count = data?.count ?? 0;

  const dismiss = useMutation({
    mutationFn: (target: { id: string } | { all: true }) => notifications.dismiss(target),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications.all }),
    onError: (e: Error) => Alert.alert("Error", e.message),
  });

  function openBill(bill: Bill) {
    setOpen(false);
    // A stored bill opens its detail screen. One with no invoice row yet has no
    // period end in the notification, so it opens the card, which shows the bill owed.
    if (bill.invoiceId) {
      router.push({
        pathname: "/(app)/invoices/[id]",
        params: { id: bill.invoiceId, cardId: bill.creditCardId },
      });
    } else {
      router.push({ pathname: "/(app)/credit-cards/[id]", params: { id: bill.creditCardId } });
    }
  }

  return (
    <>
      <TouchableOpacity
        style={s.btn}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={() => {
          setOpen(true);
          refetch();
        }}
        accessibilityLabel={count > 0 ? `Notifications, ${count} new` : "Notifications"}
      >
        <Ionicons name="notifications-outline" size={20} color={colors.onPrimaryAlpha.a90} />
        {count > 0 && (
          <View style={s.badge}>
            <Text style={s.badgeText}>{count > 9 ? "9+" : count}</Text>
          </View>
        )}
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={s.overlay}>
          <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Notifications</Text>
              <View style={s.headerActions}>
                {bills.length > 0 && (
                  <TouchableOpacity onPress={() => dismiss.mutate({ all: true })} disabled={dismiss.isPending}>
                    <Text style={s.clearAll}>Dismiss all</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setOpen(false)} hitSlop={12} accessibilityLabel="Close">
                  <Ionicons name="close" size={22} color={colors.textSub} />
                </TouchableOpacity>
              </View>
            </View>

            {isError ? (
              <View style={s.empty}>
                <Text style={s.emptyText}>Couldn't load notifications.</Text>
                <TouchableOpacity onPress={() => refetch()}>
                  <Text style={s.retry}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={bills}
                keyExtractor={(b) => b.notificationKey}
                ListEmptyComponent={
                  <View style={s.empty}>
                    <Ionicons name="checkmark-circle-outline" size={36} color={colors.textMuted} />
                    <Text style={s.emptyText}>{isLoading ? "Loading…" : "You're all caught up"}</Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <TouchableOpacity style={[s.item, shadow.card]} onPress={() => openBill(item)} activeOpacity={0.7}>
                    <View style={[s.itemIcon, item.daysUntilDue < 0 && { backgroundColor: colors.dangerDim }]}>
                      <Ionicons
                        name="card-outline"
                        size={18}
                        color={item.daysUntilDue < 0 ? colors.danger : colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemTitle}>{item.creditCardName}</Text>
                      <Text style={s.itemSub}>
                        {formatCurrency(item.totalAmount, item.currency)} · {dueText(item)} (
                        {formatShortDateUTC(item.paymentDueDate)})
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => dismiss.mutate({ id: item.notificationKey })}
                      hitSlop={10}
                      accessibilityLabel={`Dismiss ${item.creditCardName}`}
                    >
                      <Ionicons name="close-circle-outline" size={22} color={colors.textMuted} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
              />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  btn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.onPrimaryAlpha.a15,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 3,
    right: 2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: colors.onPrimary, fontSize: 10, fontFamily: fonts.bold },
  overlay: { flex: 1, backgroundColor: colors.scrimHeavy, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 24,
    maxHeight: "80%",
  },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  sheetTitle: { fontSize: 18, fontFamily: fonts.extrabold, color: colors.text },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 16 },
  clearAll: { fontSize: 13, fontFamily: fonts.semibold, color: colors.primary },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.bg,
    borderRadius: 16,
    padding: 12,
  },
  itemIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primaryDim,
    alignItems: "center",
    justifyContent: "center",
  },
  itemTitle: { fontSize: 15, fontFamily: fonts.bold, color: colors.text },
  itemSub: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  empty: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyText: { fontFamily: fonts.regular, color: colors.textSub, fontSize: 14 },
  retry: { fontFamily: fonts.bold, color: colors.primary, fontSize: 14 },
});
