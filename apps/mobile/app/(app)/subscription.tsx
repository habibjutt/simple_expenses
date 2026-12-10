import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { formatShortDateUTC } from "@simple-expenses/utils";

import { ErrorState } from "../../components/ErrorState";
import { LegalLinks } from "../../components/LegalLinks";
import { colors, fonts, shadow } from "../../lib/theme";
import { openStoreManagement, purchasesAvailable } from "../../lib/revenuecat";
import {
  canPurchase,
  canUpgradeToPremium,
  isStoreSubscriber,
  isStoreTrial,
  isStripeManaged,
  isPastDue,
  isEntitled,
  showActiveBadge,
  showPeriodLine,
  isTrialEndingSoon,
  paymentProblemText,
  periodText,
  trialDaysText,
} from "../../lib/subscription-state";
import {
  paywallCompleted,
  useActivationPoll,
  usePresentPaywall,
  useRestorePurchases,
  useSubscription,
} from "../../hooks/useSubscription";

const PLAN_DISPLAY: Record<string, { label: string; color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  free: { label: "Free", color: colors.textMuted, icon: "lock-closed-outline" },
  trial: { label: "Free Trial", color: colors.warning, icon: "time-outline" },
  pro: { label: "Pro", color: colors.primary, icon: "star" },
  premium: { label: "Premium", color: colors.premium, icon: "diamond" },
};

type FeatureTier = "free" | "pro" | "premium";

// Pro: unlimited cards, accounts and transactions. Premium: everything in Pro plus CSV export.
const PLAN_FEATURES: { label: string; tier: FeatureTier }[] = [
  { label: "Reports & insights", tier: "free" },
  { label: "Bill reminders", tier: "free" },
  { label: "Unlimited credit cards", tier: "pro" },
  { label: "Unlimited bank accounts", tier: "pro" },
  { label: "Unlimited transactions", tier: "pro" },
  { label: "CSV export", tier: "premium" },
];

/** The trial grants Premium limits; Stripe and store plans carry their own tier. */
function hasTier(planTier: string | undefined, needed: FeatureTier): boolean {
  if (needed === "free") return true;
  if (planTier === "premium" || planTier === "trial") return true;
  return planTier === "pro" && needed === "pro";
}

export default function SubscriptionScreen() {
  const insets = useSafeAreaInsets();
  const { data: subscription, isLoading, isError, refetch, isRefetching } = useSubscription();
  const presentPaywall = usePresentPaywall();
  const restorePurchases = useRestorePurchases();
  const activation = useActivationPoll();
  // null while checking; false when this build can't make store purchases
  const [storeReady, setStoreReady] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    purchasesAvailable().then((ok) => alive && setStoreReady(ok));
    return () => {
      alive = false;
    };
  }, []);

  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  const plan = PLAN_DISPLAY[subscription?.planTier ?? "free"] ?? PLAN_DISPLAY.free;
  const stripeManaged = isStripeManaged(subscription);
  const storeSubscriber = isStoreSubscriber(subscription);
  const storeTrial = isStoreTrial(subscription);
  const pastDue = isPastDue(subscription);
  const entitled = isEntitled(subscription);
  const showPurchase = canPurchase(subscription);
  const showPremiumUpgrade = canUpgradeToPremium(subscription);
  const waiting = activation.state === "waiting";
  const provider = subscription?.provider;

  async function handleSubscribe() {
    // A Stripe subscriber must never start a store purchase.
    if ((!showPurchase && !showPremiumUpgrade) || storeReady === false) return;
    try {
      const result = await presentPaywall.mutateAsync();
      if (paywallCompleted(result)) activation.start();
    } catch {
      Alert.alert("Couldn't complete the purchase", "Nothing was charged. Please try again.");
    }
  }

  async function handleRestore() {
    if (stripeManaged || storeReady === false) return;
    try {
      const restored = await restorePurchases.mutateAsync();
      if (restored) {
        activation.start();
      } else {
        Alert.alert("Nothing to Restore", "No previous purchases were found for this account.");
      }
    } catch {
      Alert.alert("Error", "Failed to restore purchases. Please try again.");
    }
  }

  async function handleManageSubscription() {
    if (provider !== "apple" && provider !== "google") return;
    try {
      await openStoreManagement(provider);
    } catch {
      Alert.alert("Error", "Could not open subscription management.");
    }
  }

  if (isLoading) {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (isError && !subscription) {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <ErrorState message="Couldn't load your subscription." onRetry={() => void refetch()} />
      </View>
    );
  }

  return (
    <View style={s.root}>
      {/* Header */}
      <LinearGradient
        colors={[colors.primaryLight, colors.primary, colors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.header, { paddingTop: insets.top + 16 }]}
      >
        <View style={s.headerBubble} />
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.onPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Subscription</Text>
        <Text style={s.headerSub}>Manage your plan</Text>
      </LinearGradient>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefetching && !waiting} onRefresh={() => refetch()} tintColor={colors.primary} />}
      >
        {/* Waiting for the server to learn about a purchase */}
        {waiting && (
          <View style={s.section}>
            <View style={[s.card, s.noticeCard, shadow.sm]}>
              <ActivityIndicator color={colors.primary} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.noticeTitle}>Activating your subscription…</Text>
              </View>
            </View>
          </View>
        )}
        {activation.state === "timeout" && (
          <View style={s.section}>
            <View style={[s.card, s.noticeCard, shadow.sm]}>
              <Ionicons name="checkmark-circle-outline" size={22} color={colors.success} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.noticeBody}>
                  Your purchase went through. It can take a minute to show up. Pull to refresh.
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Current Plan Card */}
        <View style={s.section}>
          <View style={[s.card, shadow.md]}>
            <View style={s.planRow}>
              <View style={[s.planIconWrap, { backgroundColor: `${plan.color}18` }]}>
                <Ionicons name={plan.icon} size={24} color={plan.color} />
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={s.planLabel}>Current Plan</Text>
                <Text style={[s.planValue, { color: plan.color }]}>{plan.label}</Text>
              </View>
              {showActiveBadge(subscription) && (
                <View style={[s.badge, { backgroundColor: `${plan.color}18` }]}>
                  <Text style={[s.badgeText, { color: plan.color }]}>Active</Text>
                </View>
              )}
            </View>

            {/* Trial info */}
            {(subscription?.planTier === "trial" || storeTrial) && subscription?.trialDaysRemaining != null && (
              <View style={s.infoRow}>
                <Ionicons name="time-outline" size={16} color={colors.warning} />
                <Text style={s.infoText}>
                  {trialDaysText(subscription.trialDaysRemaining)}
                  {isTrialEndingSoon(subscription.trialDaysRemaining) && subscription.trialDaysRemaining > 0 ? ". Ending soon" : ""}
                </Text>
              </View>
            )}

            {/* Renewal / end date */}
            {subscription && showPeriodLine(subscription) && (
              <View style={s.infoRow}>
                <Ionicons name="calendar-outline" size={16} color={colors.textSub} />
                <Text style={s.infoText}>
                  {periodText(subscription, formatShortDateUTC(subscription.currentPeriodEnd!))}
                </Text>
              </View>
            )}

            {/* Provider info: only while that provider still holds the plan (not after it lapsed) */}
            {subscription?.provider && (entitled || isPastDue(subscription)) && (
              <View style={s.infoRow}>
                <Ionicons
                  name={subscription.provider === "apple" ? "logo-apple" : subscription.provider === "google" ? "logo-google" : "globe-outline"}
                  size={16}
                  color={colors.textSub}
                />
                <Text style={s.infoText}>
                  {subscription.provider === "apple" ? "Managed via App Store" : subscription.provider === "google" ? "Managed via Google Play" : "Billed through your Fixpenses account"}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Billed outside the stores (Stripe subscribers): plain text only, no purchase */}
        {stripeManaged && (
          <View style={s.section}>
            <View style={[s.card, s.noticeCard, shadow.sm]}>
              <Ionicons name="checkmark-circle-outline" size={22} color={colors.success} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.noticeBody}>
                  Your plan is active. It's billed through your Fixpenses account.
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Billing problem (store or Stripe) */}
        {pastDue && subscription && (
          <View style={s.section}>
            <View style={[s.card, s.noticeCard, shadow.sm]}>
              <Ionicons name="warning-outline" size={22} color={colors.warning} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.noticeTitle}>Payment problem</Text>
                <Text style={s.noticeBody}>{paymentProblemText(subscription)}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Upgrade: Free/trial users (Pro or Premium) and store Pro users (Premium) */}
        {(showPurchase || showPremiumUpgrade) && !waiting && storeReady === false && (
          <View style={s.section}>
            <View style={[s.card, s.noticeCard, shadow.sm]}>
              <Ionicons name="information-circle-outline" size={22} color={colors.textSub} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.noticeBody}>
                  Subscriptions can't be loaded right now. Check your connection and try again later.
                </Text>
              </View>
            </View>
          </View>
        )}
        {(showPurchase || showPremiumUpgrade) && !waiting && storeReady === true && (
          <View style={s.section}>
            <TouchableOpacity
              style={s.subscribeBtn}
              onPress={handleSubscribe}
              disabled={presentPaywall.isPending}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[colors.primary, colors.primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.subscribeBtnGrad}
              >
                {presentPaywall.isPending ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <>
                    <Ionicons name={showPremiumUpgrade ? "diamond" : "star"} size={20} color={colors.onPrimary} />
                    <Text style={s.subscribeBtnText}>{showPremiumUpgrade ? "Upgrade to Premium" : "Upgrade"}</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {/* Manage subscription (store subscribers, including store trials) */}
        {storeSubscriber && (
          <View style={s.section}>
            <TouchableOpacity
              style={[s.card, s.manageBtn, shadow.sm]}
              onPress={handleManageSubscription}
              activeOpacity={0.7}
            >
              <Ionicons name="settings-outline" size={20} color={colors.primary} />
              <Text style={s.manageBtnText}>Manage subscription</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        {/* What each paid plan adds (keep in sync with apps/web/lib/plans.ts) */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>WHAT'S INCLUDED</Text>
          <View style={[s.card, shadow.sm]}>
            {PLAN_FEATURES.map((feature, idx) => {
              const has = hasTier(subscription?.planTier, feature.tier);
              return (
                <View key={idx} style={[s.featureRow, idx > 0 && s.featureBorder]}>
                  <Ionicons
                    name={has ? "checkmark-circle" : "lock-closed"}
                    size={18}
                    color={has ? colors.success : colors.textMuted}
                  />
                  <Text style={s.featureLabel}>{feature.label}</Text>
                  {feature.tier !== "free" && (
                    <Text style={s.featureTier}>{feature.tier === "pro" ? "Pro" : "Premium"}</Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Restore Purchases (not for Stripe subscribers) */}
        {!stripeManaged && storeReady === true && <View style={s.section}>
          <TouchableOpacity
            style={s.restoreBtn}
            onPress={handleRestore}
            disabled={restorePurchases.isPending}
          >
            {restorePurchases.isPending ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={s.restoreBtnText}>Restore Purchases</Text>
            )}
          </TouchableOpacity>
        </View>}

        {/* Subscription terms and legal links (App Store 3.1.2, Google Play subscriptions policy) */}
        <View style={s.section}>
          <Text style={s.legalText}>
            Pro and Premium are auto-renewing monthly or yearly subscriptions. Payment is charged to your{" "}
            {Platform.OS === "ios" ? "Apple ID" : "Google Play"} account when you confirm the purchase. A
            subscription renews automatically at the same price unless it is cancelled at least 24 hours
            before the end of the current period. Manage or cancel it in your{" "}
            {Platform.OS === "ios" ? "App Store account settings" : "Google Play subscriptions"}.
          </Text>
          <View style={{ height: 8 }} />
          <LegalLinks prefix="See our" />
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  header: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    borderBottomLeftRadius: 38,
    borderBottomRightRadius: 38,
    overflow: "hidden",
  },
  headerBubble: {
    position: "absolute", width: 180, height: 180, borderRadius: 90,
    backgroundColor: colors.onPrimaryFaint, top: -40, right: -30,
  },
  backBtn: { marginBottom: 12, width: 36 },
  headerTitle: { fontSize: 28, fontFamily: fonts.extrabold, color: colors.onPrimary, letterSpacing: -0.5, marginBottom: 4 },
  headerSub: { fontSize: 13, color: colors.onPrimaryDim, fontFamily: fonts.medium },

  scroll: { flex: 1 },
  section: { marginTop: 24, paddingHorizontal: 20 },
  sectionTitle: {
    fontSize: 12, fontFamily: fonts.semibold, color: colors.textMuted,
    letterSpacing: 0.8, marginBottom: 10, marginLeft: 4,
  },

  card: {
    backgroundColor: colors.surface, borderRadius: 18, padding: 18,
  },
  planRow: { flexDirection: "row", alignItems: "center" },
  planIconWrap: {
    width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center",
  },
  planLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.textSub },
  planValue: { fontSize: 22, fontFamily: fonts.bold, marginTop: 2 },

  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
  badgeText: { fontSize: 12, fontFamily: fonts.semibold },

  infoRow: { flexDirection: "row", alignItems: "center", marginTop: 14, gap: 8 },
  infoText: { fontSize: 13, fontFamily: fonts.regular, color: colors.textSub, flex: 1 },

  noticeCard: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 16 },
  noticeTitle: { fontSize: 14, fontFamily: fonts.semibold, color: colors.text, marginBottom: 4 },
  noticeBody: { fontSize: 13, fontFamily: fonts.regular, color: colors.textSub, lineHeight: 18 },

  subscribeBtn: { borderRadius: 16, overflow: "hidden" },
  subscribeBtnGrad: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: 16, gap: 10, borderRadius: 16,
  },
  subscribeBtnText: { fontSize: 17, fontFamily: fonts.bold, color: colors.onPrimary },

  manageBtn: { flexDirection: "row", alignItems: "center", gap: 10 },
  manageBtnText: { flex: 1, fontSize: 15, fontFamily: fonts.semibold, color: colors.primary },

  featureRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 12 },
  featureBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  featureTier: { fontSize: 11, fontFamily: fonts.semibold, color: colors.textMuted },
  featureLabel: { fontSize: 14, fontFamily: fonts.medium, color: colors.text, flex: 1 },

  restoreBtn: { alignItems: "center", paddingVertical: 14 },
  restoreBtnText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.primary },

  legalText: {
    fontSize: 11, fontFamily: fonts.regular, color: colors.textMuted,
    textAlign: "center", lineHeight: 16, paddingHorizontal: 8,
  },
});
