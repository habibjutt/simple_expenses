import { useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, auth, bankAccounts } from "@simple-expenses/api";
import { SUPPORTED_CURRENCIES } from "@simple-expenses/types";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import AuthButton from "../../../components/AuthButton";
import { ErrorState } from "../../../components/ErrorState";
import { colors, fonts } from "../../../lib/theme";
import { invalidateMoney, qk } from "../../../lib/query-keys";

// Add an account, or edit one when opened with ?id=
export default function BankAccountFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;
  const qc = useQueryClient();

  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [currency, setCurrency] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  const { data: account, isError: loadFailed, refetch } = useQuery({
    queryKey: qk.bankAccounts.detail(id),
    queryFn: () => bankAccounts.get(id!),
    enabled: isEdit,
  });
  const { data: me } = useQuery({ queryKey: qk.me, queryFn: () => auth.me(), enabled: !isEdit });

  // Fill the form once, when the account first arrives, so a refetch in the
  // background doesn't overwrite what's being typed. (When adding, the
  // user's currency is the starting point.)
  const filled = useRef(false);
  useEffect(() => {
    if (!account || filled.current) return;
    filled.current = true;
    setName(account.name);
    setBalance(String(account.initialBalance));
    setCurrency(account.currency);
  }, [account]);
  useEffect(() => {
    if (!isEdit && me && !currency) setCurrency(me.preferredCurrency);
  }, [isEdit, me, currency]);

  const mutation = useMutation({
    mutationFn: (input: {
      name: string;
      initialBalance: number;
      currency: string;
    }) => (isEdit ? bankAccounts.update(id!, input) : bankAccounts.create(input)),
    onSuccess: () => {
      invalidateMoney(qc);
      router.back();
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.status === 403) {
        Alert.alert("Plan limit reached", e.message, [
          { text: "Not now", style: "cancel" },
          { text: "Upgrade", onPress: () => router.push("/(app)/subscription" as never) },
        ]);
      } else {
        Alert.alert("Error", e.message);
      }
    },
  });

  function onSave() {
    const initialBalance = Number(balance);
    const trimmed = name.trim();
    let problem: string | null = null;
    if (!trimmed) problem = "Please enter a name";
    else if (trimmed.length > 100) problem = "Name must be 100 characters or fewer";
    else if (balance.trim() === "" || !isFinite(initialBalance) || initialBalance < 0) problem = "Initial balance must be 0 or more";
    else if (initialBalance > 1e12) problem = "Initial balance is too large";
    else if (!currency) problem = "Please choose a currency";
    if (problem) {
      Alert.alert("Validation Error", problem);
      return;
    }
    mutation.mutate({ name: trimmed, initialBalance, currency });
  }

  // A failed load would otherwise leave a blank form with Save disabled
  if (isEdit && !account && loadFailed) {
    return (
      <SafeAreaView style={s.root} edges={["top"]}>
        <ErrorState message="Couldn't load this account." onRetry={() => void refetch()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 48 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={s.header}>
            <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
              <Ionicons name="arrow-back" size={18} color={colors.primary} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>{isEdit ? "Edit Account" : "Add Account"}</Text>
          </View>

          <View style={s.form}>
            <Field label="Account name">
              <TextInput style={s.input} value={name} onChangeText={setName} placeholder="e.g. Main Checking" placeholderTextColor={colors.textMuted} maxLength={100} />
            </Field>
            <Field label="Initial balance">
              <TextInput style={s.input} value={balance} onChangeText={setBalance} placeholder="0.00" placeholderTextColor={colors.textMuted} keyboardType="decimal-pad" />
            </Field>
            <Field label="Currency">
              {/* Fixed on edit, as on web: an account's transactions are in its currency */}
              <TouchableOpacity style={[s.input, isEdit && s.inputReadOnly]} onPress={() => setPickerOpen(true)} activeOpacity={0.7} disabled={isEdit}>
                <Text style={[s.inputText, !currency && { color: colors.textMuted }]}>
                  {currency ? `${currency} — ${SUPPORTED_CURRENCIES.find((c) => c.code === currency)?.name ?? ""}` : "Select a currency"}
                </Text>
                {isEdit ? <Ionicons name="lock-closed" size={16} color={colors.textMuted} /> : <Ionicons name="chevron-down" size={18} color={colors.textSub} />}
              </TouchableOpacity>
              {isEdit && <Text style={s.hint}>The currency can't be changed once an account is added.</Text>}
            </Field>

            <View style={{ marginTop: 12 }}>
              <AuthButton label={isEdit ? "Save Changes" : "Add Account"} loading={mutation.isPending} onPress={onSave} disabled={isEdit && !account} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={() => setPickerOpen(false)}>
          <View style={s.sheet}>
            <View style={s.handle} />
            <Text style={s.sheetTitle}>Currency</Text>
            <FlatList
              data={SUPPORTED_CURRENCIES as readonly { code: string; name: string }[]}
              keyExtractor={(c) => c.code}
              renderItem={({ item }) => {
                const active = item.code === currency;
                return (
                  <TouchableOpacity style={[s.option, active && s.optionActive]} onPress={() => { setCurrency(item.code); setPickerOpen(false); }}>
                    <Text style={[s.optionCode, active && { color: colors.primary }]}>{item.code}</Text>
                    <Text style={[s.optionName, active && { color: colors.primary }]}>{item.name}</Text>
                    {active && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  backBtn: { width: 36, height: 36, borderRadius: 20, backgroundColor: colors.primaryDim, alignItems: "center", justifyContent: "center", marginRight: 12 },
  headerTitle: { fontSize: 20, fontFamily: fonts.bold, color: colors.text },
  form: { paddingHorizontal: 20, paddingTop: 8 },
  field: { marginBottom: 16 },
  label: { fontSize: 12, fontFamily: fonts.bold, letterSpacing: 0.5, textTransform: "uppercase", color: colors.textSub, marginBottom: 6 },
  input: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 14, borderWidth: 1, borderColor: colors.border, fontSize: 15, fontFamily: fonts.medium, color: colors.text },
  inputReadOnly: { opacity: 0.6 },
  hint: { fontSize: 12, fontFamily: fonts.regular, color: colors.textSub, marginTop: 6 },
  inputText: { flex: 1, fontSize: 15, fontFamily: fonts.medium, color: colors.text },
  overlay: { flex: 1, backgroundColor: colors.scrimLight, justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingBottom: 40, paddingTop: 12, maxHeight: "70%" },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.textMuted, alignSelf: "center", marginBottom: 16, opacity: 0.4 },
  sheetTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.text, marginBottom: 12 },
  option: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 12, borderRadius: 14, gap: 12 },
  optionActive: { backgroundColor: colors.primaryDim },
  optionCode: { fontSize: 15, fontFamily: fonts.bold, color: colors.text, width: 44 },
  optionName: { flex: 1, fontSize: 14, fontFamily: fonts.regular, color: colors.textSub },
});
