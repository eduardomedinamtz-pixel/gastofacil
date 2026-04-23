import React, { useState, useMemo } from "react";
import { formatDisplayDate, todayLocal } from "@/lib/date-utils";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useExpenses } from "@/lib/expense-context";
import {
  getCategoryById,
  CATEGORIES,
  CategoryId,
  Expense,
  PAYMENT_METHODS,
  PaymentMethod,
  getPaymentMethodById,
} from "@/lib/expense-types";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import DateTimePicker from "@react-native-community/datetimepicker";

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatCurrency(amount: number, currency = "MXN") {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(amount);
}

function formatExpenseAmount(expense: Expense): string {
  if (!expense.currency || expense.currency === "MXN") {
    return formatCurrency(expense.amount, "MXN");
  }
  const usdStr = `$${expense.amount.toFixed(2)} USD`;
  const mxnStr = expense.amountMXN ? ` (≈${formatCurrency(expense.amountMXN, "MXN")})` : "";
  return usdStr + mxnStr;
}

function groupByDate(expenses: Expense[]): { date: string; items: Expense[] }[] {
  const groups: Record<string, Expense[]> = {};
  for (const expense of expenses) {
    if (!groups[expense.date]) groups[expense.date] = [];
    groups[expense.date].push(expense);
  }
  return Object.entries(groups)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({ date, items }));
}

// Convierte "YYYY-MM-DD" a Date local sin desfase UTC
function localDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function isSameDay(a: string, b: string) {
  return a === b;
}
function isSameMonth(dateStr: string, year: number, month: number) {
  const [y, m] = dateStr.split("-").map(Number);
  return y === year && m === month + 1;
}
function isSameYear(dateStr: string, year: number) {
  return Number(dateStr.split("-")[0]) === year;
}

type PeriodMode = "day" | "month" | "year";

// ─── Component ──────────────────────────────────────────────────────────────

export default function HistoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const { expenses, deleteExpense } = useExpenses();

  // Filtros de texto y categoría
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<CategoryId | "all">("all");
  const [filterPayment, setFilterPayment] = useState<PaymentMethod | "all">("all");

  // Navegador de período
  const [periodMode, setPeriodMode] = useState<PeriodMode>("month");
  const today = todayLocal(); // "YYYY-MM-DD"
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const [y, m, d] = today.split("-").map(Number);
    return new Date(y, m - 1, d);
  });
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Etiqueta del período seleccionado
  const periodLabel = useMemo(() => {
    if (periodMode === "day") {
      return selectedDate.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }
    if (periodMode === "month") {
      return selectedDate.toLocaleDateString("es-MX", { month: "long", year: "numeric" });
    }
    return selectedDate.getFullYear().toString();
  }, [periodMode, selectedDate]);

  // Navegar al período anterior
  const goPrev = () => {
    const d = new Date(selectedDate);
    if (periodMode === "day") d.setDate(d.getDate() - 1);
    else if (periodMode === "month") d.setMonth(d.getMonth() - 1);
    else d.setFullYear(d.getFullYear() - 1);
    setSelectedDate(d);
  };

  // Navegar al período siguiente
  const goNext = () => {
    const d = new Date(selectedDate);
    if (periodMode === "day") d.setDate(d.getDate() + 1);
    else if (periodMode === "month") d.setMonth(d.getMonth() + 1);
    else d.setFullYear(d.getFullYear() + 1);
    setSelectedDate(d);
  };

  // Ir a hoy / mes actual / año actual
  const goToday = () => {
    const [y, m, day] = today.split("-").map(Number);
    setSelectedDate(new Date(y, m - 1, day));
  };

  // Filtrado combinado: período + búsqueda + categoría + pago
  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      // Filtro de período
      let matchPeriod = true;
      if (periodMode === "day") {
        matchPeriod = isSameDay(e.date, `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`);
      } else if (periodMode === "month") {
        matchPeriod = isSameMonth(e.date, selectedDate.getFullYear(), selectedDate.getMonth());
      } else {
        matchPeriod = isSameYear(e.date, selectedDate.getFullYear());
      }

      const matchSearch =
        !search ||
        e.description.toLowerCase().includes(search.toLowerCase()) ||
        getCategoryById(e.categoryId).name.toLowerCase().includes(search.toLowerCase());
      const matchCategory = filterCategory === "all" || e.categoryId === filterCategory;
      const matchPayment = filterPayment === "all" || e.paymentMethod === filterPayment;

      return matchPeriod && matchSearch && matchCategory && matchPayment;
    });
  }, [expenses, search, filterCategory, filterPayment, periodMode, selectedDate]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const periodTotal = useMemo(
    () => filtered.reduce((sum, e) => sum + (e.amountMXN ?? e.amount), 0),
    [filtered]
  );

  const handleDelete = (expense: Expense) => {
    Alert.alert(
      "Eliminar gasto",
      `¿Seguro que deseas eliminar "${expense.description || getCategoryById(expense.categoryId).name}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Eliminar", style: "destructive", onPress: () => deleteExpense(expense.id) },
      ]
    );
  };

  const handleExportCSV = async () => {
    try {
      const headers = "Fecha,Descripción,Categoría,Monto,Moneda,Equivalente MXN,Tipo de Cambio,Método de Pago\n";
      const rows = expenses
        .map((e) => {
          const cat = getCategoryById(e.categoryId);
          const pm = getPaymentMethodById(e.paymentMethod ?? "cash");
          const cur = e.currency ?? "MXN";
          const mxn = e.amountMXN ?? e.amount;
          const rate = e.exchangeRate ? e.exchangeRate.toFixed(4) : "";
          return `${e.date},"${e.description}","${cat.name}",${e.amount},${cur},${mxn.toFixed(2)},${rate},"${pm.name}"`;
        })
        .join("\n");
      const csv = headers + rows;
      const fileUri = FileSystem.documentDirectory + "gastofacil_gastos.csv";
      await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, { mimeType: "text/csv", dialogTitle: "Exportar gastos", UTI: "public.comma-separated-values-text" });
      } else {
        Alert.alert("Exportado", `Archivo guardado en: ${fileUri}`);
      }
    } catch {
      Alert.alert("Error", "No se pudo exportar el archivo.");
    }
  };

  const styles = StyleSheet.create({
    header: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerTitle: { fontSize: 20, fontWeight: "800", color: colors.foreground },
    exportButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.primary + "15",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
    },
    exportText: { fontSize: 13, fontWeight: "600", color: colors.primary },
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 12,
      marginHorizontal: 16,
      marginTop: 12,
      marginBottom: 8,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: { flex: 1, paddingVertical: 10, paddingLeft: 8, fontSize: 14, color: colors.foreground },
    // Período
    periodRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: colors.surface,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
    },
    periodModeRow: {
      flexDirection: "row",
      paddingHorizontal: 16,
      paddingVertical: 8,
      gap: 8,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
    },
    periodModeChip: {
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: 14,
      borderWidth: 1.5,
    },
    periodModeText: { fontSize: 12, fontWeight: "700" },
    periodLabel: { fontSize: 14, fontWeight: "700", color: colors.foreground, flex: 1, textAlign: "center", textTransform: "capitalize" },
    periodNav: { padding: 6 },
    periodTotal: { fontSize: 13, color: colors.muted, textAlign: "center", paddingBottom: 4 },
    // Filtros
    filterChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 14,
      marginRight: 6,
      borderWidth: 1.5,
    },
    filterChipText: { fontSize: 11, fontWeight: "600" },
    filterSection: {
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
      paddingVertical: 6,
    },
    filterSectionLabel: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.muted,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      paddingHorizontal: 16,
      marginBottom: 4,
    },
    // Lista
    dateHeader: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 6,
      backgroundColor: colors.background,
    },
    dateText: { fontSize: 13, fontWeight: "700", color: colors.muted, textTransform: "capitalize" },
    dateTotalText: { fontSize: 12, color: colors.muted },
    expenseItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: colors.surface,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
    },
    categoryIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    expenseDescription: { fontSize: 14, fontWeight: "600", color: colors.foreground },
    expenseCategoryName: { fontSize: 12, color: colors.muted, marginTop: 2 },
    expenseAmount: { fontSize: 14, fontWeight: "700", color: colors.foreground },
    editButton: { padding: 8 },
    deleteButton: { padding: 8, marginLeft: 2 },
    emptyContainer: { alignItems: "center", paddingVertical: 60 },
    emptyText: { fontSize: 15, color: colors.muted, marginTop: 12 },
    todayBtn: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      backgroundColor: colors.primary + "20",
    },
    todayBtnText: { fontSize: 11, fontWeight: "700", color: colors.primary },
  });

  return (
    <ScreenContainer containerClassName="bg-background">
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Historial</Text>
        <TouchableOpacity style={styles.exportButton} onPress={handleExportCSV} activeOpacity={0.7}>
          <IconSymbol name="arrow.down.doc.fill" size={14} color={colors.primary} />
          <Text style={styles.exportText}>Exportar CSV</Text>
        </TouchableOpacity>
      </View>

      {/* Selector de modo de período */}
      <View style={styles.periodModeRow}>
        {(["day", "month", "year"] as PeriodMode[]).map((mode) => {
          const label = mode === "day" ? "Día" : mode === "month" ? "Mes" : "Año";
          const active = periodMode === mode;
          return (
            <TouchableOpacity
              key={mode}
              style={[
                styles.periodModeChip,
                {
                  backgroundColor: active ? colors.primary + "22" : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setPeriodMode(mode)}
              activeOpacity={0.7}
            >
              <Text style={[styles.periodModeText, { color: active ? colors.primary : colors.muted }]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={styles.todayBtn} onPress={goToday} activeOpacity={0.7}>
          <Text style={styles.todayBtnText}>Hoy</Text>
        </TouchableOpacity>
      </View>

      {/* Navegador de período */}
      <View style={styles.periodRow}>
        <TouchableOpacity style={styles.periodNav} onPress={goPrev} activeOpacity={0.7}>
          <MaterialIcons name="chevron-left" size={26} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={{ flex: 1, alignItems: "center" }}
          onPress={() => setShowDatePicker(true)}
          activeOpacity={0.7}
        >
          <Text style={styles.periodLabel}>{periodLabel}</Text>
          <Text style={styles.periodTotal}>{formatCurrency(periodTotal)} total</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.periodNav} onPress={goNext} activeOpacity={0.7}>
          <MaterialIcons name="chevron-right" size={26} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Date Picker (al tocar el período) */}
      {showDatePicker && (
        <DateTimePicker
          value={selectedDate}
          mode={periodMode === "day" ? "date" : "date"}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_, date) => {
            setShowDatePicker(Platform.OS === "ios");
            if (date) setSelectedDate(date);
            if (Platform.OS !== "ios") setShowDatePicker(false);
          }}
          maximumDate={new Date()}
        />
      )}

      {/* Search */}
      <View style={styles.searchContainer}>
        <IconSymbol name="magnifyingglass" size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar gastos..."
          placeholderTextColor={colors.muted}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <IconSymbol name="xmark.circle.fill" size={18} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtro de método de pago */}
      <View style={styles.filterSection}>
        <Text style={styles.filterSectionLabel}>Método de pago</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 4 }}>
          <TouchableOpacity
            style={[styles.filterChip, { backgroundColor: filterPayment === "all" ? colors.primary + "22" : colors.surface, borderColor: filterPayment === "all" ? colors.primary : colors.border }]}
            onPress={() => setFilterPayment("all")}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterChipText, { color: filterPayment === "all" ? colors.primary : colors.muted }]}>Todos</Text>
          </TouchableOpacity>
          {PAYMENT_METHODS.map((pm) => (
            <TouchableOpacity
              key={pm.id}
              style={[styles.filterChip, { backgroundColor: filterPayment === pm.id ? pm.color + "22" : colors.surface, borderColor: filterPayment === pm.id ? pm.color : colors.border }]}
              onPress={() => setFilterPayment(pm.id)}
              activeOpacity={0.7}
            >
              <Text style={[styles.filterChipText, { color: filterPayment === pm.id ? pm.color : colors.muted }]}>
                {pm.id === "cash" ? "Efectivo" : pm.id === "credit" ? "Crédito" : "Débito"}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Filtro de categoría */}
      <View style={[styles.filterSection, { marginBottom: 4 }]}>
        <Text style={styles.filterSectionLabel}>Categoría</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 4 }}>
          <TouchableOpacity
            style={[styles.filterChip, { backgroundColor: filterCategory === "all" ? colors.primary + "22" : colors.surface, borderColor: filterCategory === "all" ? colors.primary : colors.border }]}
            onPress={() => setFilterCategory("all")}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterChipText, { color: filterCategory === "all" ? colors.primary : colors.muted }]}>Todas</Text>
          </TouchableOpacity>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.filterChip, { backgroundColor: filterCategory === cat.id ? cat.color + "22" : colors.surface, borderColor: filterCategory === cat.id ? cat.color : colors.border }]}
              onPress={() => setFilterCategory(cat.id)}
              activeOpacity={0.7}
            >
              <Text style={[styles.filterChipText, { color: filterCategory === cat.id ? cat.color : colors.muted }]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Lista de gastos */}
      <FlatList
        data={grouped}
        keyExtractor={(item) => item.date}
        renderItem={({ item: group }) => {
          const dayTotal = group.items.reduce((sum, e) => sum + (e.amountMXN ?? e.amount), 0);
          return (
            <View>
              <View style={styles.dateHeader}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={styles.dateText}>{formatDisplayDate(group.date)}</Text>
                  <Text style={styles.dateTotalText}>{formatCurrency(dayTotal)}</Text>
                </View>
              </View>
              {group.items.map((expense) => {
                const category = getCategoryById(expense.categoryId);
                return (
                  <View key={expense.id} style={styles.expenseItem}>
                    <View style={[styles.categoryIcon, { backgroundColor: category.color + "22" }]}>
                      <MaterialIcons name={category.icon as any} size={22} color={category.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.expenseDescription} numberOfLines={1}>
                        {expense.description || category.name}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                        <Text style={styles.expenseCategoryName}>{category.name}</Text>
                        <Text style={{ fontSize: 10, color: colors.muted }}>·</Text>
                        <Text style={[styles.expenseCategoryName, { color: getPaymentMethodById(expense.paymentMethod ?? "cash").color, fontWeight: "600" }]}>
                          {expense.paymentMethod === "cash" ? "Efectivo" : expense.paymentMethod === "credit" ? "Crédito" : "Débito"}
                        </Text>
                      </View>
                    </View>
                    <Text numberOfLines={2} style={[styles.expenseAmount, { textAlign: "right", maxWidth: 120 }]}>
                      {formatExpenseAmount(expense)}
                    </Text>
                    <TouchableOpacity style={styles.editButton} onPress={() => router.push(`/edit/${expense.id}`)} activeOpacity={0.7}>
                      <IconSymbol name="pencil" size={18} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.deleteButton} onPress={() => handleDelete(expense)} activeOpacity={0.7}>
                      <IconSymbol name="trash.fill" size={18} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <IconSymbol name="list.bullet" size={48} color={colors.border} />
            <Text style={styles.emptyText}>
              {search || filterCategory !== "all" || filterPayment !== "all"
                ? "No se encontraron gastos"
                : `Sin gastos en este ${periodMode === "day" ? "día" : periodMode === "month" ? "mes" : "año"}`}
            </Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 40 }}
      />
    </ScreenContainer>
  );
}
