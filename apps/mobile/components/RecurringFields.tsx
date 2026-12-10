import { useState } from "react";
import { Platform, StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import type { RecurringFrequency } from "@simple-expenses/types";
import { colors, fonts } from "../lib/theme";

export const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

/**
 * "Repeat" switch, frequency chips and an optional end date. The end date is a
 * local Date for the calendar day (the picker works in local time); callers
 * save it with toLocalISODate.
 */
export default function RecurringFields({
  enabled,
  onEnabledChange,
  frequency,
  onFrequencyChange,
  endDate,
  onEndDateChange,
}: {
  enabled: boolean;
  onEnabledChange: (on: boolean) => void;
  frequency: RecurringFrequency;
  onFrequencyChange: (f: RecurringFrequency) => void;
  endDate: Date | null;
  onEndDateChange: (d: Date | null) => void;
}) {
  const [picking, setPicking] = useState(false);

  return (
    <View style={s.wrap}>
      <View style={s.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.label}>Repeat this transaction</Text>
          <Text style={s.hint}>Added again automatically on the same day</Text>
        </View>
        <Switch
          value={enabled}
          onValueChange={onEnabledChange}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel="Repeat this transaction"
        />
      </View>

      {enabled && (
        <>
          <View style={s.chips}>
            {FREQUENCIES.map((f) => {
              const active = frequency === f.value;
              return (
                <TouchableOpacity
                  key={f.value}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => onFrequencyChange(f.value)}
                  activeOpacity={0.7}
                >
                  <Text style={[s.chipText, active && s.chipTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[s.label, { marginTop: 14 }]}>Ends (optional)</Text>
          <View style={s.endRow}>
            <TouchableOpacity style={s.endBtn} onPress={() => setPicking(true)} activeOpacity={0.7}>
              <Ionicons name="calendar-outline" size={16} color={colors.textSub} />
              <Text style={endDate ? s.endText : s.endPlaceholder}>
                {endDate
                  ? endDate.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
                  : "No end date"}
              </Text>
            </TouchableOpacity>
            {endDate && (
              <TouchableOpacity onPress={() => onEndDateChange(null)} hitSlop={8} accessibilityLabel="Clear end date">
                <Ionicons name="close-circle" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
          {picking && Platform.OS !== "web" && (
            <DateTimePicker
              // The app is light-only: a dark-mode phone would draw white text on the light sheet
              themeVariant="light"
              accentColor={colors.primary}
              value={endDate ?? new Date()}
              mode="date"
              onChange={(_, d) => {
                setPicking(Platform.OS === "ios");
                if (d) onEndDateChange(d);
              }}
            />
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: 4 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSub },
  hint: { fontSize: 12, fontFamily: fonts.regular, color: colors.textMuted, marginTop: 2 },
  chips: { flexDirection: "row", gap: 8, marginTop: 12 },
  chip: {
    flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center",
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.borderSubtle,
  },
  chipActive: { backgroundColor: colors.primaryDim, borderColor: colors.primary },
  chipText: { fontSize: 13, fontFamily: fonts.medium, color: colors.textSub },
  chipTextActive: { color: colors.primary, fontFamily: fonts.bold },
  endRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  endBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.borderSubtle,
    paddingHorizontal: 16, paddingVertical: 13,
  },
  endText: { fontSize: 15, fontFamily: fonts.regular, color: colors.text },
  endPlaceholder: { fontSize: 15, fontFamily: fonts.regular, color: colors.textMuted },
});
