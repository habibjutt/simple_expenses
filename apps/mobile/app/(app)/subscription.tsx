import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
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
import { colors, fonts, shadow } from "../../lib/theme";
import { WEB_BILLING_URL } from "../../lib/api";
import { openStoreManagement, purchasesAvailable } from "../../lib/revenuecat";
import {
  canPurchase,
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
  storeNameWithArticle,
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
  const waiting = activation.state === "waiting";
  const provider = subscription?.provider;

  async function handleSubscribe() {
    // A Stripe subscriber must never start a store purchase.
    if (!showPurchase || storeReady === false) return;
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

  async function handleOpenWeb() {
    try {
      await Linking.openURL(WEB_BILLING_URL);
    } catch {
      Alert.alert("Error", "Could not open the web billing page.");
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
                  Managed via {subscription.provider === "apple" ? "App Store" : subscription.provider === "google" ? "Google Play" : "Web (Stripe)"}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Managed on the web (Stripe subscribers) */}
        {stripeManaged && (
          <View style={s.section}>
            <View style={[s.card, s.noticeCard, shadow.sm]}>
              <Ionicons name="globe-outline" size={22} color={colors.primary} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.noticeTitle}>Managed on the web</Text>
                <Text style={s.noticeBody}>
                  Your {plan.label} plan is billed through our website. Change or cancel it there.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[s.card, s.manageBtn, shadow.sm, { marginTop: 12 }]}
              onPress={handleOpenWeb}
              activeOpacity={0.7}
            >
              <Ionicons name="open-outline" size={20} color={colors.primary} />
              <Text style={s.manageBtnText}>Manage on the web</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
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

        {/* Subscribe button: only when nothing is bought and nothing is managed elsewhere */}
        {showPurchase && !waiting && storeReady === false && (
          <View style={s.section}>
            <View style={[s.card, s.noticeCard, shadow.sm]}>
              <Ionicons name="information-circle-outline" size={22} color={colors.textSub} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.noticeTitle}>In-app purchases aren't available here</Text>
                <Text style={s.noticeBody}>
                  This version of the app can't reach {Platform.OS === "ios" ? "the App Store" : "Google Play"}. You can upgrade on the web instead.
                </Text>
              </View>
            </View>
            <TouchableOpacity style={s.restoreBtn} onPress={handleOpenWeb}>
              <Text style={s.restoreBtnText}>Upgrade on the web</Text>
            </TouchableOpacity>
          </View>
        )}
        {showPurchase && !waiting && storeReady === true && (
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
                    <Ionicons name="star" size={20} color={colors.onPrimary} />
                    <Text style={s.subscribeBtnText}>Upgrade to Pro</Text>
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
              <Text style={s.manageBtnText}>Manage in {storeNameWithArticle(provider)}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        {/* Features */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>WHAT'S INCLUDED</Text>
          <View style={[s.card, shadow.sm]}>
            {[
              { icon: "card-outline" as const, label: "Unlimited credit cards", pro: true },
              { icon: "wallet-outline" as const, label: "Unlimited bank accounts", pro: true },
              { icon: "swap-horizontal-outline" as const, label: "Unlimited transactions", pro: true },
              // Included on every plan. Exports are Premium, which the stores don't sell yet (D2).
              { icon: "stats-chart-outline" as const, label: "Reports & insights", pro: false },
              { icon: "notifications-outline" as const, label: "Bill reminders", pro: false },
            ].map((feature, idx) => (
              <View key={idx} style={[s.featureRow, idx > 0 && s.featureBorder]}>
                <Ionicons
                  name={entitled ? "checkmark-circle" : feature.pro ? "lock-closed" : "checkmark-circle"}
                  size={18}
                  color={entitled ? colors.success : colors.textMuted}
                />
                <Text style={s.featureLabel}>{feature.label}</Text>
              </View>
            ))}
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

        {/* Legal Links */}
        <View style={s.section}>
          <Text style={s.legalText}>
            Subscriptions auto-renew unless canceled at least 24 hours before the end of the current period. Manage subscriptions in your device settings.
          </Text>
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
  featureLabel: { fontSize: 14, fontFamily: fonts.medium, color: colors.text, flex: 1 },

  restoreBtn: { alignItems: "center", paddingVertical: 14 },
  restoreBtnText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.primary },

  legalText: {
    fontSize: 11, fontFamily: fonts.regular, color: colors.textMuted,
    textAlign: "center", lineHeight: 16, paddingHorizontal: 8,
  },
});
