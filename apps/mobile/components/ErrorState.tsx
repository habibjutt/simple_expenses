import { Pressable, Text, View } from "react-native";
import { colors, fonts } from "../lib/theme";

/** Shown when a screen's query failed: a message and a Retry button. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 }}>
      <Text
        style={{ color: colors.textSub, fontFamily: fonts.medium, fontSize: 15, textAlign: "center" }}
      >
        {message}
      </Text>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel="Retry"
        style={{
          backgroundColor: colors.primary,
          paddingHorizontal: 24,
          paddingVertical: 12,
          borderRadius: 14,
        }}
      >
        <Text style={{ color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 15 }}>Retry</Text>
      </Pressable>
    </View>
  );
}
