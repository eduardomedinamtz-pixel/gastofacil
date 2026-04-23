import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";
import { useExpenses } from "@/lib/expense-context";
import {
  CATEGORIES,
  CategoryId,
  getCategoryById,
  PAYMENT_METHODS,
  PaymentMethod,
} from "@/lib/expense-types";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { IconSymbol } from "@/components/ui/icon-symbol";
import DateTimePicker from "@react-native-community/datetimepicker";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface PreviewItem {
  id: string;
  amount: number;
  description: string;
  categoryId: CategoryId;
  date: string;
  paymentMethod: PaymentMethod;
  included: boolean; // si el usuario quiere guardarlo
  editing: boolean;  // si está expandido para editar
}

function localDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);
}

// ─── Componente ──────────────────────────────────────────────────────────────

export default function ReviewReceiptScreen() {
  const colors = useColors();
  const router = useRouter();
  const { addExpense } = useExpenses();

  // Parámetros recibidos desde la pantalla de agregar
  const params = useLocalSearchParams<{
    itemsJson: string;
    receiptImageUrl: string;
    receiptTotal: string;
  }>();

  const initialItems: PreviewItem[] = JSON.parse(params.itemsJson ?? "[]").map(
    (item: any) => ({ ...item, included: true, editing: false })
  );

  const [items, setItems] = useState<PreviewItem[]>(initialItems);
  const [saving, setSaving] = useState(false);
  const [activeDatePickerId, setActiveDatePickerId] = useState<string | null>(null);

  const receiptImageUrl = params.receiptImageUrl ?? null;
  const receiptTotal = params.receiptTotal ? Number(params.receiptTotal) : null;

  // ── Helpers de edición ────────────────────────────────────────────────────

  const updateItem = useCallback((id: string, patch: Partial<PreviewItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const toggleIncluded = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, included: !it.included } : it))
    );
  };

  const toggleEditing = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, editing: !it.editing } : it))
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  // ── Guardar todos ─────────────────────────────────────────────────────────

  const handleSaveAll = async () => {
    const toSave = items.filter((it) => it.included);
    if (toSave.length === 0) {
      Alert.alert("Sin gastos", "Selecciona al menos un gasto para guardar.");
      return;
    }
    setSaving(true);
    try {
      for (const item of toSave) {
        await addExpense({
          amount: item.amount,
          description: item.description,
          categoryId: item.categoryId,
          date: item.date,
          paymentMethod: item.paymentMethod,
          currency: "MXN",
          amountMXN: item.amount,
          receiptImageUrl: receiptImageUrl ?? undefined,
        });
      }
      Alert.alert(
        "¡Guardado!",
        `Se registraron ${toSave.length} gasto${toSave.length > 1 ? "s" : ""} correctamente.`,
        [{ text: "OK", onPress: () => router.replace("/(tabs)/history") }]
      );
    } catch {
      Alert.alert("Error", "No se pudieron guardar los gastos.");
    } finally {
      setSaving(false);
    }
  };

  // ── Estilos ───────────────────────────────────────────────────────────────

  const styles = StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
      gap: 12,
    },
    headerTitle: { fontSize: 18, fontWeight: "800", color: colors.foreground, flex: 1 },
    receiptPreview: {
      margin: 16,
      borderRadius: 12,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
      height: 120,
    },
    receiptImage: { width: "100%", height: "100%", resizeMode: "cover" },
    summaryBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: colors.surface,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
    },
    summaryText: { fontSize: 13, color: colors.muted },
    summaryAmount: { fontSize: 14, fontWeight: "700", color: colors.foreground },
    card: {
      marginHorizontal: 16,
      marginTop: 10,
      borderRadius: 14,
      borderWidth: 1,
      overflow: "hidden",
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      gap: 10,
    },
    categoryDot: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    cardDescription: { fontSize: 14, fontWeight: "700", color: colors.foreground, flex: 1 },
    cardAmount: { fontSize: 15, fontWeight: "800" },
    cardSubtext: { fontSize: 12, color: colors.muted, marginTop: 1 },
    editSection: {
      paddingHorizontal: 12,
      paddingBottom: 12,
      borderTopWidth: 0.5,
      borderTopColor: colors.border,
      gap: 10,
    },
    label: { fontSize: 11, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontSize: 14,
      color: colors.foreground,
    },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    chip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      borderWidth: 1.5,
    },
    chipText: { fontSize: 11, fontWeight: "600" },
    saveBtn: {
      margin: 16,
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    saveBtnText: { fontSize: 16, fontWeight: "800", color: "#fff" },
    dateBtn: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    dateBtnText: { fontSize: 14, color: colors.foreground, flex: 1 },
  });

  const includedCount = items.filter((it) => it.included).length;
  const includedTotal = items
    .filter((it) => it.included)
    .reduce((sum, it) => sum + it.amount, 0);

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7}>
          <MaterialIcons name="arrow-back" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Revisar gastos detectados</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Vista previa del recibo */}
        {receiptImageUrl && (
          <View style={styles.receiptPreview}>
            <Image source={{ uri: receiptImageUrl }} style={styles.receiptImage} />
          </View>
        )}

        {/* Barra de resumen */}
        <View style={styles.summaryBar}>
          <Text style={styles.summaryText}>
            {includedCount} de {items.length} gasto{items.length !== 1 ? "s" : ""} seleccionado{includedCount !== 1 ? "s" : ""}
          </Text>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.summaryAmount}>{formatCurrency(includedTotal)}</Text>
            {receiptTotal && (
              <Text style={[styles.summaryText, { fontSize: 11 }]}>
                Total recibo: {formatCurrency(receiptTotal)}
              </Text>
            )}
          </View>
        </View>

        {/* Instrucción */}
        <Text style={{ fontSize: 13, color: colors.muted, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
          Revisa y ajusta cada gasto. Desmarca los que no quieras guardar.
        </Text>

        {/* Tarjetas de gastos */}
        {items.map((item) => {
          const cat = getCategoryById(item.categoryId);
          const pm = PAYMENT_METHODS.find((p) => p.id === item.paymentMethod) ?? PAYMENT_METHODS[0];
          const isIncluded = item.included;
          const isEditing = item.editing;

          return (
            <View
              key={item.id}
              style={[
                styles.card,
                {
                  borderColor: isIncluded ? cat.color + "66" : colors.border,
                  backgroundColor: isIncluded ? colors.surface : colors.background,
                  opacity: isIncluded ? 1 : 0.5,
                },
              ]}
            >
              {/* Cabecera de la tarjeta */}
              <View style={styles.cardHeader}>
                {/* Checkbox */}
                <TouchableOpacity onPress={() => toggleIncluded(item.id)} activeOpacity={0.7}>
                  <MaterialIcons
                    name={isIncluded ? "check-box" : "check-box-outline-blank"}
                    size={24}
                    color={isIncluded ? colors.primary : colors.muted}
                  />
                </TouchableOpacity>

                {/* Ícono de categoría */}
                <View style={[styles.categoryDot, { backgroundColor: cat.color + "22" }]}>
                  <MaterialIcons name={cat.icon as any} size={20} color={cat.color} />
                </View>

                {/* Descripción y subcategoría */}
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardDescription} numberOfLines={1}>
                    {item.description || cat.name}
                  </Text>
                  <Text style={styles.cardSubtext}>
                    {cat.name} · {pm.id === "cash" ? "Efectivo" : pm.id === "credit" ? "Crédito" : "Débito"} · {item.date}
                  </Text>
                </View>

                {/* Monto */}
                <Text style={[styles.cardAmount, { color: isIncluded ? colors.primary : colors.muted }]}>
                  {formatCurrency(item.amount)}
                </Text>

                {/* Botón editar */}
                <TouchableOpacity onPress={() => toggleEditing(item.id)} activeOpacity={0.7} style={{ padding: 4 }}>
                  <MaterialIcons
                    name={isEditing ? "expand-less" : "edit"}
                    size={20}
                    color={colors.muted}
                  />
                </TouchableOpacity>

                {/* Botón eliminar */}
                <TouchableOpacity onPress={() => removeItem(item.id)} activeOpacity={0.7} style={{ padding: 4 }}>
                  <MaterialIcons name="close" size={20} color={colors.error} />
                </TouchableOpacity>
              </View>

              {/* Sección de edición expandible */}
              {isEditing && (
                <View style={styles.editSection}>
                  {/* Descripción */}
                  <View>
                    <Text style={styles.label}>Descripción</Text>
                    <TextInput
                      style={styles.input}
                      value={item.description}
                      onChangeText={(v) => updateItem(item.id, { description: v })}
                      placeholder="Descripción del gasto"
                      placeholderTextColor={colors.muted}
                    />
                  </View>

                  {/* Monto */}
                  <View>
                    <Text style={styles.label}>Monto (MXN)</Text>
                    <TextInput
                      style={styles.input}
                      value={item.amount > 0 ? String(item.amount) : ""}
                      onChangeText={(v) => {
                        const n = parseFloat(v.replace(",", "."));
                        updateItem(item.id, { amount: isNaN(n) ? 0 : n });
                      }}
                      keyboardType="decimal-pad"
                      placeholder="0.00"
                      placeholderTextColor={colors.muted}
                    />
                  </View>

                  {/* Fecha */}
                  <View>
                    <Text style={styles.label}>Fecha de la operación</Text>
                    <TouchableOpacity
                      style={styles.dateBtn}
                      onPress={() => setActiveDatePickerId(activeDatePickerId === item.id ? null : item.id)}
                      activeOpacity={0.7}
                    >
                      <MaterialIcons name="calendar-today" size={18} color={colors.muted} />
                      <Text style={styles.dateBtnText}>{item.date}</Text>
                    </TouchableOpacity>
                    {activeDatePickerId === item.id && (
                      <DateTimePicker
                        value={localDate(item.date)}
                        mode="date"
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        maximumDate={new Date()}
                        onChange={(_, date) => {
                          if (date) {
                            const y = date.getFullYear();
                            const m = String(date.getMonth() + 1).padStart(2, "0");
                            const d = String(date.getDate()).padStart(2, "0");
                            updateItem(item.id, { date: `${y}-${m}-${d}` });
                          }
                          if (Platform.OS !== "ios") setActiveDatePickerId(null);
                        }}
                      />
                    )}
                  </View>

                  {/* Categoría */}
                  <View>
                    <Text style={styles.label}>Categoría</Text>
                    <View style={styles.chipRow}>
                      {CATEGORIES.map((c) => {
                        const active = item.categoryId === c.id;
                        return (
                          <TouchableOpacity
                            key={c.id}
                            style={[styles.chip, { backgroundColor: active ? c.color + "22" : colors.background, borderColor: active ? c.color : colors.border }]}
                            onPress={() => updateItem(item.id, { categoryId: c.id })}
                            activeOpacity={0.7}
                          >
                            <Text style={[styles.chipText, { color: active ? c.color : colors.muted }]}>{c.name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  {/* Método de pago */}
                  <View>
                    <Text style={styles.label}>Método de pago</Text>
                    <View style={styles.chipRow}>
                      {PAYMENT_METHODS.map((p) => {
                        const active = item.paymentMethod === p.id;
                        const label = p.id === "cash" ? "Efectivo" : p.id === "credit" ? "Crédito" : "Débito";
                        return (
                          <TouchableOpacity
                            key={p.id}
                            style={[styles.chip, { backgroundColor: active ? p.color + "22" : colors.background, borderColor: active ? p.color : colors.border }]}
                            onPress={() => updateItem(item.id, { paymentMethod: p.id })}
                            activeOpacity={0.7}
                          >
                            <Text style={[styles.chipText, { color: active ? p.color : colors.muted }]}>{label}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Botón guardar fijo al fondo */}
      <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: colors.background, borderTopWidth: 0.5, borderTopColor: colors.border, padding: 16 }}>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveAll} activeOpacity={0.8} disabled={saving}>
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <MaterialIcons name="save" size={20} color="#fff" />
              <Text style={styles.saveBtnText}>
                Guardar {includedCount} gasto{includedCount !== 1 ? "s" : ""} · {formatCurrency(includedTotal)}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}
