import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { auth } from "@simple-expenses/api";
import { Ionicons } from "@expo/vector-icons";
import AuthButton from "../../components/AuthButton";
import { colors, fonts } from "../../lib/theme";

export default function VerifyEmailScreen() {
  const { email, from } = useLocalSearchParams<{ email?: string; from?: string }>();
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onResend() {
    if (!email) return;
    setSending(true); setError(null); setResent(false);
    try { await auth.resendVerification(email); setResent(true); }
    catch (e: unknown) { setError(e instanceof Error ? e.message : "Could not send the email. Try again."); }
    finally { setSending(false); }
  }

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.form}>
          <View style={s.box}>
            <View style={s.icon}><Ionicons name="mail-outline" size={40} color={colors.primary} /></View>
            <Text style={s.title}>Check your inbox</Text>
            <Text style={s.sub}>
              {from === "login" ? "Your email isn't verified yet. " : ""}
              {email ? `We sent a verification link to ${email}. ` : "We sent you a verification link. "}
              Open it, then come back here and sign in.
            </Text>

            {resent && (
              <View style={s.okBox}>
                <Ionicons name="checkmark-circle-outline" size={16} color={colors.success} />
                <Text style={s.okText}>If that email is waiting for verification, we sent the link again.</Text>
              </View>
            )}
            {error && (
              <View style={s.errBox}>
                <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
                <Text style={s.errText}>{error}</Text>
              </View>
            )}

            <View style={s.actions}>
              <AuthButton label="Resend email" loading={sending} disabled={!email} onPress={onResend} />
              <AuthButton label="Back to Sign In" variant="ghost" onPress={() => router.replace("/(auth)/login")} />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1, justifyContent: "flex-end" },
  form: { backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 28, paddingTop: 36, paddingBottom: 40, borderTopWidth: 1, borderTopColor: colors.border },
  box: { alignItems: "center", gap: 12 },
  icon: { width: 80, height: 80, borderRadius: 26, backgroundColor: colors.primaryDim, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  title: { fontSize: 22, fontFamily: fonts.extrabold, color: colors.text },
  sub: { fontSize: 14, fontFamily: fonts.regular, color: colors.textSub, textAlign: "center", lineHeight: 20 },
  okBox: { flexDirection: "row", alignItems: "center", backgroundColor: colors.successDim, borderRadius: 14, padding: 12, gap: 8, alignSelf: "stretch" },
  okText: { color: colors.success, fontSize: 13, fontFamily: fonts.medium, flex: 1 },
  errBox: { flexDirection: "row", alignItems: "center", backgroundColor: colors.dangerDim, borderRadius: 14, padding: 12, gap: 8, alignSelf: "stretch" },
  errText: { color: colors.danger, fontSize: 13, fontFamily: fonts.regular, flex: 1 },
  actions: { alignSelf: "stretch", marginTop: 12 },
});
