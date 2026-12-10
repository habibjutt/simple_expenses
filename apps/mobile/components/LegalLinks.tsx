import { StyleSheet, Text } from "react-native";
import { colors, fonts } from "../lib/theme";
import { openLegal } from "../lib/legal";

/** "By continuing, you agree to our Terms of Use and Privacy Policy." with both links. */
export function LegalLinks({ prefix = "By continuing, you agree to our" }: { prefix?: string }) {
  return (
    <Text style={s.text}>
      {prefix}{" "}
      <Text style={s.link} onPress={() => openLegal("terms")} accessibilityRole="link">
        Terms of Use
      </Text>{" "}
      and{" "}
      <Text style={s.link} onPress={() => openLegal("privacy")} accessibilityRole="link">
        Privacy Policy
      </Text>
      .
    </Text>
  );
}

const s = StyleSheet.create({
  text: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: fonts.regular,
    color: colors.textSub,
    textAlign: "center",
  },
  link: { fontFamily: fonts.semibold, color: colors.primary },
});
