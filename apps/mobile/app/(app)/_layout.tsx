import { Redirect, Tabs, useSegments } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { auth, bankAccounts, creditCards } from "@simple-expenses/api";
import type { User } from "@simple-expenses/types";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { tokenManager } from "../../lib/auth-token";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { colors, fonts, shadow } from "../../lib/theme";
import { qk } from "../../lib/query-keys";
import { loginRevenueCat } from "../../lib/revenuecat";

function AddTabButton() {
  return (
    <TouchableOpacity
      onPress={() => router.push("/add-transaction")}
      activeOpacity={0.85}
      style={s.addWrap}
    >
      <View style={s.addShadow}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={s.addGrad}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Ionicons name="add" size={28} color={colors.onPrimary} />
        </LinearGradient>
      </View>
    </TouchableOpacity>
  );
}

export default function AppLayout() {
  const [checking, setChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // An unreadable secure store counts as signed out (sign in again) rather
    // than leaving the app on a blank screen.
    let active = true;
    tokenManager
      .isAuthenticated()
      .catch(() => false)
      .then((signedIn) => {
        if (!active) return;
        setIsAuthenticated(signedIn);
        setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // First run: a user who hasn't finished onboarding is sent there when they
  // land on the dashboard (the forms it opens aren't redirected back). Users
  // who already have an account or card (from before onboarding existed on
  // mobile) are marked done silently instead.
  const qc = useQueryClient();
  const segments = useSegments() as string[];
  const atDashboard = segments[segments.length - 1] === "dashboard";
  const { data: me, isPending: meLoading } = useQuery({
    queryKey: qk.me,
    queryFn: () => auth.me(),
    enabled: isAuthenticated,
  });
  const unfinished = me?.onboardingCompleted === false;
  // Link RevenueCat to this account on every launch, not only at sign-in: a
  // session restored from the keychain (e.g. after a reinstall) would
  // otherwise buy as an anonymous RevenueCat user the server can't match.
  const meId = me?.id;
  useEffect(() => {
    if (meId) loginRevenueCat(meId).catch(() => {});
  }, [meId]);
  const accountsQ = useQuery({ queryKey: qk.bankAccounts.all, queryFn: () => bankAccounts.list(), enabled: isAuthenticated && unfinished });
  const cardsQ = useQuery({ queryKey: qk.creditCards.all, queryFn: () => creditCards.list(), enabled: isAuthenticated && unfinished });
  const checked = accountsQ.isSuccess && cardsQ.isSuccess;
  const hasAny = checked && accountsQ.data.length + cardsQ.data.length > 0;

  const autoComplete = useMutation({
    mutationFn: () => auth.completeOnboarding(),
    // Mark it done locally even if refetching the profile fails, so it can't bounce back
    onSuccess: () => qc.setQueryData<User>(qk.me, (old) => (old ? { ...old, onboardingCompleted: true } : old)),
  });
  const autoStarted = useRef(false);
  useEffect(() => {
    if (unfinished && atDashboard && hasAny && !autoStarted.current) {
      autoStarted.current = true;
      autoComplete.mutate(undefined, { onError: () => { autoStarted.current = false; } });
    }
  }, [unfinished, atDashboard, hasAny, autoComplete]);

  // The tab navigator is never swapped out for a spinner or a <Redirect>:
  // unmounting it throws away its state, so it came back on the dashboard and
  // the check ran again — an endless dashboard/onboarding loop after adding a
  // card during onboarding. A cover over the tabs and one replace() instead.
  // Lists being refetched (just after a card or account was added) are not
  // trusted until fresh, so a stale empty list can't send the user back.
  const listsFresh = !accountsQ.isFetching && !cardsQ.isFetching;
  const needsOnboarding = unfinished && checked && listsFresh && !hasAny;
  useEffect(() => {
    if (atDashboard && needsOnboarding) router.replace("/(app)/onboarding");
  }, [atDashboard, needsOnboarding]);

  if (checking) return null;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

  // A plain loading state instead of flashing the dashboard first. A failed
  // check (offline) falls through to the dashboard rather than blocking it.
  const checkingAny = unfinished && (!checked || !listsFresh) && !accountsQ.isError && !cardsQ.isError;
  const completing = unfinished && hasAny && !autoComplete.isError;
  const covered = atDashboard && (meLoading || checkingAny || completing || needsOnboarding);

  return (
    <View style={{ flex: 1 }}>
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: s.tabBar,
        tabBarLabelStyle: s.label,
        tabBarItemStyle: s.item,
        tabBarBackground: () => <View style={s.tabBg} />,
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size} color={color} /> }} />
      <Tabs.Screen name="transactions" options={{ title: "Txns", tabBarIcon: ({ color, size }) => <Ionicons name="swap-horizontal" size={size} color={color} /> }} />
      <Tabs.Screen name="credit-cards" options={{ title: "", tabBarLabel: () => null, tabBarButton: () => <AddTabButton /> }} />
      <Tabs.Screen name="spending-limits" options={{ title: "Budgets", tabBarIcon: ({ color, size }) => <Ionicons name="pie-chart" size={size} color={color} /> }} />
      <Tabs.Screen name="bank-accounts" options={{ href: null }} />
      <Tabs.Screen name="invoices" options={{ href: null }} />
      <Tabs.Screen name="onboarding" options={{ href: null, tabBarStyle: { display: "none" } }} />
      <Tabs.Screen name="goals" options={{ href: null }} />
      <Tabs.Screen name="categories" options={{ href: null }} />
      <Tabs.Screen name="reports" options={{ href: null }} />
      <Tabs.Screen name="subscription" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" size={size} color={color} /> }} />
    </Tabs>
      {covered && (
        <View style={[StyleSheet.absoluteFill, s.cover]}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  cover: { backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  tabBar: {
    backgroundColor: "transparent",
    borderTopWidth: 0,
    height: 80,
    paddingBottom: 12,
    elevation: 0,
    shadowOpacity: 0,
  },
  tabBg: {
    flex: 1,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  label: { fontSize: 11, fontFamily: fonts.semibold, letterSpacing: 0.2 },
  item: { paddingTop: 8 },

  addWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -22,
  },
  addShadow: {
    width: 56,
    height: 56,
    borderRadius: 20,
    ...shadow.glow(colors.primary),
  },
  addGrad: {
    flex: 1,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
