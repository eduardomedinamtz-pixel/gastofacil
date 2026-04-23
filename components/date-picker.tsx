import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Platform,
  StyleSheet,
} from "react-native";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useColors } from "@/hooks/use-colors";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (date: string) => void;
  label?: string;
  maxDate?: Date;
}

function parseLocalDate(dateStr: string): Date {
  // Parse YYYY-MM-DD as local date (not UTC) to avoid off-by-one issues
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function DatePicker({ value, onChange, label, maxDate }: DatePickerProps) {
  const colors = useColors();
  const [showPicker, setShowPicker] = useState(false);
  const selectedDate = parseLocalDate(value);

  // iOS / Android native picker
  const handleNativeChange = (_event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowPicker(false);
    }
    if (date) {
      onChange(formatLocalDate(date));
    }
  };

  // Web: use native <input type="date">
  if (Platform.OS === "web") {
    return (
      <View>
        {label && <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>}
        <View
          style={[
            styles.webContainer,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <MaterialIcons name="calendar-today" size={18} color={colors.primary} />
          {/* @ts-ignore – web-only input */}
          <input
            type="date"
            value={value}
            max={maxDate ? formatLocalDate(maxDate) : undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
            style={{
              flex: 1,
              border: "none",
              background: "transparent",
              fontSize: 15,
              color: colors.foreground,
              outline: "none",
              marginLeft: 8,
              fontFamily: "inherit",
            }}
          />
        </View>
      </View>
    );
  }

  // iOS: inline picker inside a modal
  if (Platform.OS === "ios") {
    return (
      <View>
        {label && <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>}
        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => setShowPicker(true)}
          activeOpacity={0.7}
        >
          <MaterialIcons name="calendar-today" size={18} color={colors.primary} />
          <Text style={[styles.buttonText, { color: colors.foreground }]}>
            {formatDisplayDate(value)}
          </Text>
          <MaterialIcons name="expand-more" size={20} color={colors.muted} />
        </TouchableOpacity>

        <Modal
          visible={showPicker}
          transparent
          animationType="slide"
          onRequestClose={() => setShowPicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.modalContent,
                { backgroundColor: colors.surface },
              ]}
            >
              <View
                style={[styles.modalHeader, { borderBottomColor: colors.border }]}
              >
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                  Fecha de la operación
                </Text>
                <TouchableOpacity
                  onPress={() => setShowPicker(false)}
                  style={styles.doneButton}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.doneText, { color: colors.primary }]}>
                    Listo
                  </Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={selectedDate}
                mode="date"
                display="spinner"
                onChange={handleNativeChange}
                maximumDate={maxDate ?? new Date()}
                locale="es-MX"
                style={{ width: "100%" }}
              />
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // Android: native dialog
  return (
    <View>
      {label && <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>}
      <TouchableOpacity
        style={[
          styles.button,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
        onPress={() => setShowPicker(true)}
        activeOpacity={0.7}
      >
        <MaterialIcons name="calendar-today" size={18} color={colors.primary} />
        <Text style={[styles.buttonText, { color: colors.foreground }]}>
          {formatDisplayDate(value)}
        </Text>
        <MaterialIcons name="expand-more" size={20} color={colors.muted} />
      </TouchableOpacity>

      {showPicker && (
        <DateTimePicker
          value={selectedDate}
          mode="date"
          display="default"
          onChange={handleNativeChange}
          maximumDate={maxDate ?? new Date()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  buttonText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
  },
  webContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 34,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  doneButton: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  doneText: {
    fontSize: 16,
    fontWeight: "700",
  },
});
