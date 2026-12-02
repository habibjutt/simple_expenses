import { useCallback, useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { dashboard } from "@simple-expenses/api";
import { formatCurrency, formatShortDateUTC } from "@simple-expenses/utils";
import { Ionicons } from "@expo/vector-icons";
import { DashboardBodySkeleton, Bone } from "../../components/ScreenLoader";
import { router, useFocusEffect } from "expo-router";
import { colors, fonts, shadow, gradients } from "../../lib/theme";
import { qk } from "../../lib/query-keys";
import { useSubscription } from "../../hooks/useSubscription";
import { canPurchase, trialBanner } from "../../lib/subscription-state";
import { useCurrency } from "../../hooks/useCurrency";
import NotificationsBell from "../../components/NotificationsBell";

const CARD_COLORS = colors.cards;

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { data: subscription } = useSubscription();
  const profileCurrency = useCurrency();

  useFocusEffect(
    useCallback(() => {
      qc.invalidateQueries({ queryKey: qk.dashboard });
      qc.invalidateQueries({ queryKey: qk.notifications.all });
    }, [qc])
  );

  // Everything on this screen is calculated by the server, as on web.
  const { data, isLoading, isError, isSuccess, refetch } = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => dashboard.get(),
  });

  const cards = useMemo(
    () => [...(data?.creditCards ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [data]
  );
  const accounts = useMemo(
    () => [...(data?.bankAccounts ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [data]
  );
  const unpaidInvoices = data?.invoices ?? [];
  const totals = data?.totals;
  const currency = data?.preferredCurrency ?? profileCurrency;
  const isDashLoading = isLoading;

  // Per card: the bill due this month, else the next bill's due date
  const billByCard = new Map(unpaidInvoices.map((inv) => [inv.cardId, inv]));
  const nextBillByCard = new Map((data?.nextBills ?? []).map((b) => [b.cardId, b]));

  return (
    <View style={s.root}>
      <ScrollView
        style={s.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scrollContent}
        bounces={false}
      >
        {/* Hero gradient header */}
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[s.heroGrad, { paddingTop: insets.top + 16 }]}
        >
          <View style={s.heroBubble1} />
          <View style={s.heroBubble2} />
          <View style={s.heroTop}>
            <Text style={s.greeting}>{getGreeting()}</Text>
            <NotificationsBell />
          </View>
          {isDashLoading ? (
            <Bone width={160} height={36} borderRadius={10} style={{ alignSelf: "center" }} />
          ) : (
            <Text style={s.netWorth}>{formatCurrency(totals?.netWorth ?? 0, currency)}</Text>
          )}
          <View style={s.netLabelRow}>
            <View style={s.netLabelDot} />
            <Text style={s.netLabel}>
              {totals && totals.excludedCurrencies.length > 0
                ? `Net Worth (${currency} only)`
                : "Net Worth"}
            </Text>
          </View>

          {/* Stat cards — two standalone frosted tiles */}
          <View style={s.statRow}>
            <View style={s.statCard}>
              <View style={s.statIconWrap}>
                <Ionicons name="card-outline" size={16} color={colors.onPrimary} />
              </View>
              <Text style={s.statLabel}>Credit Available</Text>
              <Text style={s.statAmt}>{formatCurrency(totals?.creditAvailable ?? 0, currency)}</Text>
            </View>
            <View style={s.statCard}>
              <View style={s.statIconWrap}>
                <Ionicons name="wallet-outline" size={16} color={colors.onPrimary} />
              </View>
              <Text style={s.statLabel}>Bank Balance</Text>
              <Text style={s.statAmt}>{formatCurrency(totals?.bankBalance ?? 0, currency)}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Body */}
        {isDashLoading ? (
          <DashboardBodySkeleton />
        ) : isError && !data ? (
          <View style={s.section}>
            <View style={[s.emptyAdd, shadow.card]}>
              <Text style={s.emptyAddText}>Couldn't load your dashboard</Text>
              <TouchableOpacity style={s.emptyAddBtn} onPress={() => refetch()} activeOpacity={0.85}>
                <Text style={s.emptyAddBtnText}>Try again</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
        <View style={s.body}>
          {/* Unpaid alert */}
          {unpaidInvoices.length > 0 && (
            <TouchableOpacity onPress={() => router.push("/(app)/invoices")} style={s.alert} activeOpacity={0.8}>
              <View style={s.alertIconWrap}>
                <Ionicons name="warning" size={16} color={colors.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.alertTitle}>{unpaidInvoices.length} unpaid bill{unpaidInvoices.length > 1 ? "s" : ""}</Text>
                <Text style={s.alertSub}>Tap to view and pay</Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color={colors.warning} />
            </TouchableOpacity>
          )}

          {/* Trial banner — gentle nudge to upgrade */}
          {trialBanner(subscription) && (
            <TouchableOpacity
              onPress={() => router.push("/(app)/subscription")}
              style={s.trialBanner}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={gradients.premium}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.trialBannerGrad}
              >
                <View style={s.trialBannerLeft}>
                  <View style={s.trialIconWrap}>
                    <Ionicons name="sparkles" size={18} color={colors.onPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.trialBannerTitle}>{trialBanner(subscription)!.title}</Text>
                    <Text style={s.trialBannerSub}>{trialBanner(subscription)!.subtitle}</Text>
                  </View>
                </View>
                <View style={s.trialBannerArrow}>
                  <Ionicons name="arrow-forward" size={16} color={colors.onPrimary} />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* Free plan nudge — trial expired (not for Stripe subscribers) */}
          {subscription?.planTier === "free" && canPurchase(subscription) && (
            <TouchableOpacity
              onPress={() => router.push("/(app)/subscription")}
              style={s.freeBanner}
              activeOpacity={0.85}
            >
              <View style={s.freeIconWrap}>
                <Ionicons name="lock-closed" size={16} color={colors.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.freeBannerTitle}>Trial expired</Text>
                <Text style={s.freeBannerSub}>Upgrade to unlock all features</Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color={colors.warning} />
            </TouchableOpacity>
          )}

          {/* Quick Actions — horizontal row */}
          <View style={s.section}>
            <View style={s.sectionHeader}>
              <View style={[s.sectionIconWrap, { backgroundColor: colors.primaryDim }]}>
                <Ionicons name="apps" size={15} color={colors.primary} />
              </View>
              <Text style={s.sectionTitle}>Quick Actions</Text>
            </View>
            <View style={s.quickRow}>
              {([
                { icon: "flag" as const, label: "Goals", color: colors.success, bg: colors.successSoft },
                { icon: "bar-chart" as const, label: "Reports", color: colors.primary, bg: colors.successSoft },
                { icon: "speedometer" as const, label: "Budgets", color: colors.warning, bg: colors.warningSoft },
                { icon: "swap-horizontal" as const, label: "Transactions", color: colors.accent, bg: colors.accentSoft },
              ] as const).map((item) => (
                <TouchableOpacity
                  key={item.label}
                  style={s.quickChip}
                  onPress={() => router.push(
                    item.label === "Goals" ? "/(app)/goals" as never :
                    item.label === "Reports" ? "/(app)/reports" as never :
                    item.label === "Budgets" ? "/(app)/spending-limits" as never :
                    "/(app)/transactions" as never
                  )}
                  activeOpacity={0.7}
                >
                  <View style={[s.quickChipIcon, { backgroundColor: item.bg }]}>
                    <Ionicons name={item.icon} size={20} color={item.color} />
                  </View>
                  <Text style={s.quickChipLabel}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Nothing to track yet — start with an account or a card. Not shown while loading or after a failed request, when the list is empty only because it isn't there. */}
          {isSuccess && accounts.length === 0 && (
            <EmptyAdd
              icon="wallet-outline"
              title="Bank Accounts"
              text="Add an account to start recording expenses and income"
              label="Add Account"
              onPress={() => router.push("/(app)/bank-accounts/form" as never)}
            />
          )}
          {isSuccess && cards.length === 0 && (
            <EmptyAdd
              icon="card-outline"
              title="My Cards"
              text="Add a credit card to track spending and bills"
              label="Add Card"
              onPress={() => router.push("/(app)/credit-cards/form" as never)}
            />
          )}

          {/* Bank Accounts — standalone cards */}
          {accounts.length > 0 && (
            <View style={s.section}>
              <View style={s.sectionHeader}>
                <View style={[s.sectionIconWrap, { backgroundColor: colors.successDim }]}>
                  <Ionicons name="wallet" size={15} color={colors.success} />
                </View>
                <Text style={s.sectionTitle}>Bank Accounts</Text>
              </View>
              <View style={{ gap: 12 }}>
                {accounts.map((account) => (
                  <TouchableOpacity
                    key={account.id}
                    onPress={() => router.push(`/(app)/bank-accounts/${account.id}` as never)}
                    style={[s.bankCard, shadow.card]}
                    activeOpacity={0.7}
                  >
                    <View style={s.bankCardIcon}>
                      <Ionicons name="wallet-outline" size={20} color={colors.success} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.bankCardName} numberOfLines={1}>{account.name}</Text>
                      <Text style={s.bankCardCurrency}>{account.currency}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={s.bankCardBal}>{formatCurrency(account.currentBalance, account.currency)}</Text>
                      <Text style={s.bankCardLabel}>Balance</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} style={{ marginLeft: 6 }} />
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={[s.manageBtn, s.manageBtnTeal, shadow.card]} onPress={() => router.push("/(app)/bank-accounts")} activeOpacity={0.85}>
                <Ionicons name="wallet-outline" size={16} color={colors.onPrimary} />
                <Text style={s.manageBtnText}>Manage Accounts</Text>
                <Ionicons name="arrow-forward" size={16} color={colors.onPrimary} />
              </TouchableOpacity>
            </View>
          )}

          {/* Credit Cards */}
          {cards.length > 0 && (
            <View style={s.section}>
              <View style={s.sectionHeader}>
                <View style={[s.sectionIconWrap, { backgroundColor: colors.primaryDim }]}>
                  <Ionicons name="card" size={15} color={colors.primary} />
                </View>
                <Text style={s.sectionTitle}>My Cards</Text>
              </View>
              <View style={{ gap: 14 }}>
                {cards.map((card, i) => {
                  const [c1, c2] = CARD_COLORS[i % CARD_COLORS.length];
                  const availPct = Math.max(0, Math.min(100, (card.availableBalance / card.cardLimit) * 100));
                  const bill = billByCard.get(card.id);
                  const dueDate = bill?.paymentDueDate ?? nextBillByCard.get(card.id)?.nextPaymentDueDate;
                  return (
                    <TouchableOpacity
                      key={card.id}
                      onPress={() => router.push(`/(app)/credit-cards/${card.id}` as never)}
                      style={[s.cardItem, shadow.card]}
                      activeOpacity={0.7}
                    >
                      {/* Card header */}
                      <View style={s.cardItemTop}>
                        <LinearGradient colors={[c1, c2]} style={s.cardItemBadge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                          <Ionicons name="card" size={16} color={colors.onPrimaryAlpha.a90} />
                        </LinearGradient>
                        <View style={{ flex: 1 }}>
                          <Text style={s.cardItemName} numberOfLines={1}>{card.name}</Text>
                          <Text style={s.cardItemLimit}>Limit: {formatCurrency(card.cardLimit, card.currency)}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                      </View>

                      {/* Balance */}
                      <Text style={s.cardItemBal}>{formatCurrency(card.availableBalance, card.currency)}</Text>
                      <Text style={s.cardItemAvailLabel}>available</Text>

                      {/* Progress */}
                      <View style={s.cardItemBarRow}>
                        <View style={s.cardItemBarBg}>
                          <LinearGradient colors={[c1, c2]} style={[s.cardItemBarFill, { width: `${availPct}%` as any }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
                        </View>
                        <Text style={s.cardItemPct}>{Math.round(availPct)}%</Text>
                      </View>

                      {/* Footer */}
                      <View style={s.cardItemFooter}>
                        <View style={s.cardItemFooterLeft}>
                          <Ionicons name="calendar-outline" size={13} color={colors.textSub} />
                          <Text style={s.cardItemBillText}>{dueDate ? `Due ${formatShortDateUTC(dueDate)}` : "No bill due"}</Text>
                        </View>
                        {bill ? (
                          <View style={s.duePill}>
                            <Text style={s.dueAmt}>{formatCurrency(bill.totalAmount, card.currency)} due</Text>
                          </View>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TouchableOpacity style={[s.manageBtn, s.manageBtnViolet, shadow.card]} onPress={() => router.push("/(app)/credit-cards")} activeOpacity={0.85}>
                <Ionicons name="card-outline" size={16} color={colors.onPrimary} />
                <Text style={s.manageBtnText}>Manage Cards</Text>
                <Ionicons name="arrow-forward" size={16} color={colors.onPrimary} />
              </TouchableOpacity>
            </View>
          )}
        </View>
        )}
      </ScrollView>
    </View>
  );
}

function EmptyAdd({ icon, title, text, label, onPress }: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <View style={s.section}>
      <View style={s.sectionHeader}>
        <View style={[s.sectionIconWrap, { backgroundColor: colors.primaryDim }]}>
          <Ionicons name={icon} size={15} color={colors.primary} />
        </View>
        <Text style={s.sectionTitle}>{title}</Text>
      </View>
      <View style={[s.emptyAdd, shadow.card]}>
        <Text style={s.emptyAddText}>{text}</Text>
        <TouchableOpacity style={s.emptyAddBtn} onPress={onPress} activeOpacity={0.85}>
          <Ionicons name="add" size={18} color={colors.onPrimary} />
          <Text style={s.emptyAddBtnText}>{label}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 100, backgroundColor: colors.bg },

  heroGrad: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    overflow: "hidden",
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  heroBubble1: { position: "absolute", width: 220, height: 220, borderRadius: 110, backgroundColor: colors.onPrimaryAlpha.a07, top: -60, right: -50 },
  heroBubble2: { position: "absolute", width: 140, height: 140, borderRadius: 70, backgroundColor: colors.onPrimaryAlpha.a05, bottom: 10, left: -30 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  greeting: { fontSize: 15, fontFamily: fonts.semibold, color: colors.onPrimaryAlpha.a80, letterSpacing: 0.2 },
  netWorth: { fontSize: 40, fontFamily: fonts.extrabold, color: colors.onPrimary, letterSpacing: -1.5 },
  netLabelRow: { flexDirection: "row", alignItems: "center", marginTop: 6, marginBottom: 20, gap: 6 },
  netLabelDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.onPrimaryAlpha.a60 },
  netLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.onPrimaryAlpha.a65 },
  // Hero stat cards
  statRow: { flexDirection: "row", gap: 12 },
  statCard: { flex: 1, backgroundColor: colors.onPrimaryAlpha.a14, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.onPrimaryAlpha.a12 },
  statIconWrap: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.onPrimaryAlpha.a18, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  statLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.onPrimaryAlpha.a65, marginBottom: 4 },
  statAmt: { fontSize: 18, fontFamily: fonts.bold, color: colors.onPrimary },

  body: { backgroundColor: colors.bg, paddingTop: 4 },

  alert: { marginHorizontal: 20, marginTop: 18, backgroundColor: colors.warningDim, borderRadius: 18, padding: 14, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.warningBorder, gap: 10 },
  alertIconWrap: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.warningMid, alignItems: "center", justifyContent: "center" },
  alertTitle: { fontSize: 13, fontFamily: fonts.bold, color: colors.warning },
  alertSub: { fontSize: 11, fontFamily: fonts.medium, color: colors.textSub, marginTop: 1 },

  section: { marginTop: 24, paddingHorizontal: 20 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  sectionIconWrap: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.successDim, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 20, fontFamily: fonts.extrabold, color: colors.text, letterSpacing: -0.3 },

  card: { backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },

  // Bank account cards
  bankCard: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.surface,
    borderRadius: 20, paddingHorizontal: 18, paddingVertical: 18, gap: 14,
    borderWidth: 1, borderColor: colors.borderSubtle,
  },
  bankCardIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.successDim, alignItems: "center", justifyContent: "center" },
  bankCardName: { fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  bankCardCurrency: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSub, marginTop: 2 },
  bankCardBal: { fontSize: 18, fontFamily: fonts.extrabold, color: colors.text },
  bankCardLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.textSub, marginTop: 2 },

  emptyAdd: { alignItems: "center", gap: 14, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.borderSubtle, paddingVertical: 24, paddingHorizontal: 20 },
  emptyAddText: { fontSize: 14, fontFamily: fonts.medium, color: colors.textSub, textAlign: "center" },
  emptyAddBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 22 },
  emptyAddBtnText: { fontSize: 15, fontFamily: fonts.bold, color: colors.onPrimary },

  manageBtn: { flexDirection: "row", alignItems: "center", marginTop: 12, paddingVertical: 15, paddingHorizontal: 22, borderRadius: 20, gap: 8 },
  manageBtnTeal: { backgroundColor: colors.success },
  manageBtnViolet: { backgroundColor: colors.primary },
  manageBtnText: { flex: 1, fontSize: 15, fontFamily: fonts.bold, color: colors.onPrimary, textAlign: "center" },

  cardItem: {
    backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.borderSubtle,
    paddingHorizontal: 20, paddingVertical: 20,
  },
  cardItemTop: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  cardItemBadge: { width: 48, height: 38, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cardItemName: { fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  cardItemLimit: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSub, marginTop: 2 },
  cardItemBal: { fontSize: 24, fontFamily: fonts.extrabold, color: colors.text, letterSpacing: -0.3 },
  cardItemAvailLabel: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSub, marginTop: 2, marginBottom: 14 },
  cardItemBarRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
  cardItemBarBg: { flex: 1, height: 7, backgroundColor: colors.border, borderRadius: 99, overflow: "hidden" },
  cardItemBarFill: { height: 7, borderRadius: 99 },
  cardItemPct: { fontSize: 13, fontFamily: fonts.bold, color: colors.textSub, minWidth: 34, textAlign: "right" },
  cardItemFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardItemFooterLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardItemBillText: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSub },
  cardListLimit: { fontSize: 11, fontFamily: fonts.medium, color: colors.textMuted },
  duePill: { backgroundColor: colors.warningDim, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  dueAmt: { fontSize: 12, fontFamily: fonts.bold, color: colors.warning },

  // Quick actions — horizontal row
  quickRow: { flexDirection: "row", justifyContent: "space-between", paddingBottom: 4 },
  quickChip: { alignItems: "center", gap: 8, flex: 1 },
  quickChipIcon: { width: 56, height: 56, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  quickChipLabel: { fontSize: 13, fontFamily: fonts.semibold, color: colors.text, textAlign: "center" },

  // Trial banner
  trialBanner: { marginHorizontal: 20, marginTop: 18, borderRadius: 18, overflow: "hidden" },
  trialBannerGrad: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  trialBannerLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  trialIconWrap: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.onPrimaryAlpha.a20, alignItems: "center", justifyContent: "center" },
  trialBannerTitle: { fontSize: 13, fontFamily: fonts.bold, color: colors.onPrimary },
  trialBannerSub: { fontSize: 11, fontFamily: fonts.medium, color: colors.onPrimaryAlpha.a75, marginTop: 2 },
  trialBannerArrow: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.onPrimaryAlpha.a18, alignItems: "center", justifyContent: "center" },

  // Free plan expired banner
  freeBanner: { marginHorizontal: 20, marginTop: 18, backgroundColor: colors.warningDim, borderRadius: 18, padding: 14, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.warningBorder, gap: 10 },
  freeIconWrap: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.warningMid, alignItems: "center", justifyContent: "center" },
  freeBannerTitle: { fontSize: 13, fontFamily: fonts.bold, color: colors.warning },
  freeBannerSub: { fontSize: 11, fontFamily: fonts.medium, color: colors.textSub, marginTop: 1 },
});
