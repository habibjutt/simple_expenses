import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { colors, fonts } from "../lib/theme";
import {
  isAppleSignInAvailable,
  signInWithApple,
  signInWithProvider,
  SocialSignInCancelled,
  type SocialProvider,
} from "../lib/social-auth";

type Busy = SocialProvider | "apple" | null;

/**
 * Apple (iOS), Google and GitHub sign-in, for the login and sign-up screens.
 * A finished sign-in goes to the dashboard (new users land in onboarding from
 * there); a failure is passed to onError, a cancel is silent.
 */
export default function SocialAuthButtons({
  onError,
  disabled,
}: {
  onError: (message: string | null) => void;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState<Busy>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let active = true;
    isAppleSignInAvailable().then((ok) => active && setAppleAvailable(ok));
    return () => {
      active = false;
    };
  }, []);

  async function run(which: Exclude<Busy, null>, signIn: () => Promise<unknown>) {
    if (busy) return;
    onError(null);
    setBusy(which);
    try {
      await signIn();
      router.replace("/(app)/dashboard");
    } catch (e) {
      if (e instanceof SocialSignInCancelled) return;
      onError(e instanceof Error && e.message ? e.message : "Could not sign in. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const locked = disabled || busy !== null;

  return (
    <View style={s.wrap}>
      {appleAvailable && (
        <View style={[s.appleWrap, locked && s.dim]} pointerEvents={locked ? "none" : "auto"}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={28}
            style={s.apple}
            onPress={() => run("apple", signInWithApple)}
          />
          {busy === "apple" && <ActivityIndicator style={s.appleSpinner} color={colors.onPrimary} />}
        </View>
      )}
      <ProviderButton
        label="Continue with Google"
        icon="logo-google"
        loading={busy === "google"}
        disabled={locked}
        onPress={() => run("google", () => signInWithProvider("google"))}
      />
      <ProviderButton
        label="Continue with GitHub"
        icon="logo-github"
        loading={busy === "github"}
        disabled={locked}
        onPress={() => run("github", () => signInWithProvider("github"))}
      />
    </View>
  );
}

function ProviderButton({
  label,
  icon,
  loading,
  disabled,
  onPress,
}: {
  label: string;
  icon: "logo-google" | "logo-github";
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      activeOpacity={0.8}
      onPress={onPress}
      style={[s.btn, disabled && !loading && s.dim]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} size="small" />
      ) : (
        <>
          <Ionicons name={icon} size={20} color={colors.text} />
          <Text style={s.btnText}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  appleWrap: { height: 56, justifyContent: "center" },
  apple: { height: 56, width: "100%" },
  appleSpinner: { position: "absolute", alignSelf: "center" },
  btn: {
    height: 56,
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnText: { color: colors.text, fontSize: 16, fontFamily: fonts.semibold },
  dim: { opacity: 0.55 },
});
