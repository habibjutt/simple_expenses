import { DEFAULT_CURRENCY } from "@simple-expenses/types";
import { useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { auth, bankAccounts, creditCards } from "@simple-expenses/api";
import { SUPPORTED_CURRENCIES, type User } from "@simple-expenses/types";
import { colors, fonts } from "../../lib/theme";
import { qk } from "../../lib/query-keys";

/**
 * First run: pick the currency, then add a first account or card (using the
 * normal forms) or skip. Finishing or skipping marks onboarding done.
 */
export default function OnboardingScreen() {
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const { data: me } = useQuery({ queryKey: qk.me, queryFn: () => auth.me() });
  const [step, setStep] = useState<0 | 1>(0);
  const [currency, setCurrency] = useState<string | null>(null);
  const chosen = currency ?? me?.preferredCurrency ?? DEFAULT_CURRENCY;

  const { data: accounts = [] } = useQuery({ queryKey: qk.bankAccounts.all, queryFn: () => bankAccounts.list(), enabled: step === 1 });
  const { data: cards = [] } = useQuery({ queryKey: qk.creditCards.all, queryFn: () => creditCards.list(), enabled: step === 1 });

  const saveCurrency = useMutation({
    mutationFn: async () => {
      // Saved now so the account and card forms start in this currency
      if (chosen !== me?.preferredCurrency) await auth.updateCurrency(chosen);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.me });
      setStep(1);
    },
    onError: (e: Error) => Alert.alert("Couldn't save currency", e.message),
  });

  const finish = useMutation({
    mutationFn: () => auth.completeOnboarding(chosen),
    onSuccess: async () => {
      // Set it locally first so a failed refetch can't send the user back here
      qc.setQueryData<User>(qk.me, (old) => (old ? { ...old, onboardingCompleted: true } : old));
      await qc.invalidateQueries({ queryKey: qk.me }).catch(() => {});
      router.replace("/(app)/dashboard");
    },
    onError: (e: Error) => Alert.alert("Couldn't finish setup", e.message),
  });

  const added = accounts.length + cards.length > 0;

  return (
    <ScrollView style={s.root} contentContainerStyle={[s.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}>
      <View style={s.icon}>
        <Ionicons name={step === 0 ? "globe-outline" : "wallet-outline"} size={32} color={colors.primary} />
      </View>

      {step === 0 ? (
        <>
          <Text style={s.title}>Welcome{me?.name ? `, ${me.name.split(" ")[0]}` : ""}</Text>
          <Text style={s.sub}>Let's set up your account. First, choose your default currency.</Text>
          <View style={s.chips}>
            {SUPPORTED_CURRENCIES.map((c) => (
              <TouchableOpacity key={c.code} style={[s.chip, chosen === c.code && s.chipOn]} onPress={() => setCurrency(c.code)}>
                <Text style={[s.chipText, chosen === c.code && s.chipTextOn]}>{c.code}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={[s.primary, saveCurrency.isPending && { opacity: 0.6 }]} disabled={saveCurrency.isPending} onPress={() => saveCurrency.mutate()}>
            {saveCurrency.isPending ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.primaryText}>Continue</Text>}
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={s.title}>Add your first account or card</Text>
          <Text style={s.sub}>Track a bank account or a credit card to start. You can add more later.</Text>
          <TouchableOpacity style={s.option} onPress={() => router.push("/(app)/bank-accounts/form")}>
            <Ionicons name="business-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={s.optionTitle}>Bank account</Text>
              <Text style={s.optionSub}>{accounts.length > 0 ? `${accounts.length} added` : "Cash, checking or savings"}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={s.option} onPress={() => router.push("/(app)/credit-cards/form")}>
            <Ionicons name="card-outline" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={s.optionTitle}>Credit card</Text>
              <Text style={s.optionSub}>{cards.length > 0 ? `${cards.length} added` : "Track purchases and bills"}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[s.primary, finish.isPending && { opacity: 0.6 }]} disabled={finish.isPending} onPress={() => finish.mutate()}>
            {finish.isPending ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.primaryText}>{added ? "Done" : "Skip for now"}</Text>}
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24 },
  icon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.successDim, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  title: { fontSize: 26, fontFamily: fonts.extrabold, color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 14, fontFamily: fonts.regular, color: colors.textSub, marginTop: 8, marginBottom: 24, lineHeight: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 28 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  chipText: { fontSize: 14, fontFamily: fonts.bold, color: colors.text },
  chipTextOn: { color: colors.onPrimary },
  option: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.surface, borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  optionTitle: { fontSize: 15, fontFamily: fonts.bold, color: colors.text },
  optionSub: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSub, marginTop: 2 },
  primary: { backgroundColor: colors.primary, borderRadius: 16, padding: 15, alignItems: "center", marginTop: 16 },
  primaryText: { color: colors.onPrimary, fontSize: 15, fontFamily: fonts.bold },
});
