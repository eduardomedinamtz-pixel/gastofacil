import React, { useState, useMemo } from "react";
import { formatDisplayDate, formatShortDate } from "@/lib/date-utils";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useExpenses } from "@/lib/expense-context";
import { getCategoryById, CATEGORIES, CategoryId, Expense, PAYMENT_METHODS, PaymentMethod, getPaymentMethodById } from "@/lib/expense-types";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";

function formatCurrency(amount: number, currency = "MXN") {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(amount);
}

function formatExpenseAmount(expense: Expense): string {
  if (!expense.currency || expense.currency === "MXN") {
    return formatCurrency(expense.amount, "MXN");
  }
  // USD: mostrar monto original + equivalente MXN
  const usdStr = `$${expense.amount.toFixed(2)} USD`;
  const mxnStr = expense.amountMXN ? ` (≈${formatCurrency(expense.amountMXN, "MXN")})` : "";
  return usdStr + mxnStr;
}

function formatDate(dateStr: string) {
  return formatDisplayDate(dateStr);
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

export default function HistoryScreen() {
  const colors = useColors();
  const router = useRouter();
  const { expenses, deleteExpense } = useExpenses();
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<CategoryId | "all">("all");
  const [filterPayment, setFilterPayment] = useState<PaymentMethod | "all">("all");

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      const matchSearch =
        !search ||
        e.description.toLowerCase().includes(search.toLowerCase()) ||
        getCategoryById(e.categoryId).name.toLowerCase().includes(search.toLowerCase());
      const matchCategory = filterCategory === "all" || e.categoryId === filterCategory;
      const matchPayment = filterPayment === "all" || e.paymentMethod === filterPayment;
      return matchSearch && matchCategory && matchPayment;
    });
  }, [expenses, search, filterCategory, filterPayment]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const handleDelete = (expense: Expense) => {
    Alert.alert(
      "Eliminar gasto",
      `¿Seguro que deseas eliminar "${expense.description || getCategoryById(expense.categoryId).name}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: () => deleteExpense(expense.id),
        },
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
        await Sharing.shareAsync(fileUri, {
          mimeType: "text/csv",
          dialogTitle: "Exportar gastos",
          UTI: "public.comma-separated-values-text",
        });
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
    headerTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.foreground,
    },
    exportButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.primary + "15",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
    },
    exportText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.primary,
    },
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 12,
      marginHorizontal: 16,
      marginVertical: 12,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 10,
      paddingLeft: 8,
      fontSize: 14,
      color: colors.foreground,
    },
    filterChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      marginRight: 8,
      borderWidth: 1.5,
    },
    filterChipText: {
      fontSize: 12,
      fontWeight: "600",
    },
    dateHeader: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 6,
      backgroundColor: colors.background,
    },
    dateText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.muted,
      textTransform: "capitalize",
    },
    dateTotalText: {
      fontSize: 12,
      color: colors.muted,
    },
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
    expenseDescription: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.foreground,
    },
    expenseCategoryName: {
      fontSize: 12,
      color: colors.muted,
      marginTop: 2,
    },
    expenseAmount: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.foreground,
    },
    editButton: {
      padding: 8,
    },
    deleteButton: {
      padding: 8,
      marginLeft: 4,
    },
    emptyContainer: {
      alignItems: "center",
      paddingVertical: 60,
    },
    emptyText: {
      fontSize: 16,
      color: colors.muted,
      marginTop: 12,
    },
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

      {/* Payment Method Filters */}
      <View style={{ flexDirection: "row", paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
        <TouchableOpacity
          style={[
            styles.filterChip,
            {
              backgroundColor: filterPayment === "all" ? colors.primary + "22" : colors.surface,
              borderColor: filterPayment === "all" ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setFilterPayment("all")}
          activeOpacity={0.7}
        >
          <Text style={[styles.filterChipText, { color: filterPayment === "all" ? colors.primary : colors.muted }]}>
            Todos
          </Text>
        </TouchableOpacity>
        {PAYMENT_METHODS.map((pm) => (
          <TouchableOpacity
            key={pm.id}
            style={[
              styles.filterChip,
              {
                backgroundColor: filterPayment === pm.id ? pm.color + "22" : colors.surface,
                borderColor: filterPayment === pm.id ? pm.color : colors.border,
              },
            ]}
            onPress={() => setFilterPayment(pm.id)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterChipText, { color: filterPayment === pm.id ? pm.color : colors.muted }]}>
              {pm.id === "cash" ? "Efectivo" : pm.id === "credit" ? "Crédito" : "Débito"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Category Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
      >
        <TouchableOpacity
          style={[
            styles.filterChip,
            {
              backgroundColor: filterCategory === "all" ? colors.primary + "22" : colors.surface,
              borderColor: filterCategory === "all" ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setFilterCategory("all")}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.filterChipText,
              { color: filterCategory === "all" ? colors.primary : colors.muted },
            ]}
          >
            Todos
          </Text>
        </TouchableOpacity>
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.filterChip,
              {
                backgroundColor: filterCategory === cat.id ? cat.color + "22" : colors.surface,
                borderColor: filterCategory === cat.id ? cat.color : colors.border,
              },
            ]}
            onPress={() => setFilterCategory(cat.id)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.filterChipText,
                { color: filterCategory === cat.id ? cat.color : colors.muted },
              ]}
            >
              {cat.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Expense List */}
      <FlatList
        data={grouped}
        keyExtractor={(item) => item.date}
        renderItem={({ item: group }) => {
          const dayTotal = group.items.reduce((sum, e) => sum + (e.amountMXN ?? e.amount), 0);
          return (
            <View>
              <View style={styles.dateHeader}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={styles.dateText}>{formatDate(group.date)}</Text>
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
                    <Text numberOfLines={2} style={[styles.expenseAmount, { textAlign: "right", maxWidth: 120 }]}>{formatExpenseAmount(expense)}</Text>
                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() => router.push(`/edit/${expense.id}`)}
                      activeOpacity={0.7}
                    >
                      <IconSymbol name="pencil" size={18} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.deleteButton}
                      onPress={() => handleDelete(expense)}
                      activeOpacity={0.7}
                    >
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
              {search || filterCategory !== "all" ? "No se encontraron gastos" : "No hay gastos registrados"}
            </Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 40 }}
      />
    </ScreenContainer>
  );
}
