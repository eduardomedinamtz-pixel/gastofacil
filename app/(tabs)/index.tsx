import React, { useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { useExpenses } from "@/lib/expense-context";
import { getCategoryById, CATEGORIES } from "@/lib/expense-types";
import { useColors } from "@/hooks/use-colors";
import { IconSymbol } from "@/components/ui/icon-symbol";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

function getMonthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    start: start.toISOString().split("T")[0],
    end: end.toISOString().split("T")[0],
  };
}

function getLast7Days() {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split("T")[0]);
  }
  return days;
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr + "T12:00:00");
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

function getMonthName() {
  return new Date().toLocaleDateString("es-MX", { month: "long", year: "numeric" });
}

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const { expenses, loading, getExpensesByPeriod, getTotalByPeriod, getExpensesByDay } = useExpenses();

  const { start, end } = getMonthRange();
  const totalMonth = getTotalByPeriod(start, end);
  const recentExpenses = useMemo(() => expenses.slice(0, 8), [expenses]);

  const last7Days = getLast7Days();
  const dayTotals = getExpensesByDay(last7Days[0], last7Days[6]);
  const maxDayTotal = Math.max(...last7Days.map((d) => dayTotals[d] ?? 0), 1);

  const styles = StyleSheet.create({
    header: {
      backgroundColor: colors.primary,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 24,
      borderBottomLeftRadius: 24,
      borderBottomRightRadius: 24,
    },
    headerTitle: {
      fontSize: 14,
      color: "rgba(255,255,255,0.8)",
      marginBottom: 4,
    },
    headerMonth: {
      fontSize: 18,
      fontWeight: "700",
      color: "#FFFFFF",
      textTransform: "capitalize",
    },
    totalCard: {
      backgroundColor: colors.surface,
      marginHorizontal: 16,
      marginTop: -16,
      borderRadius: 16,
      padding: 20,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
    },
    totalLabel: {
      fontSize: 13,
      color: colors.muted,
      marginBottom: 4,
    },
    totalAmount: {
      fontSize: 32,
      fontWeight: "800",
      color: colors.foreground,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.foreground,
      marginBottom: 12,
    },
    chartContainer: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      height: 60,
      marginTop: 8,
    },
    barWrapper: {
      flex: 1,
      alignItems: "center",
      marginHorizontal: 2,
    },
    barLabel: {
      fontSize: 9,
      color: colors.muted,
      marginTop: 4,
    },
    expenseItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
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
    expenseDate: {
      fontSize: 12,
      color: colors.muted,
      marginTop: 2,
    },
    expenseAmount: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.foreground,
    },
    fab: {
      position: "absolute",
      bottom: 20,
      right: 20,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 8,
    },
    emptyContainer: {
      alignItems: "center",
      paddingVertical: 40,
    },
    emptyText: {
      fontSize: 16,
      color: colors.muted,
      marginTop: 12,
      textAlign: "center",
    },
    emptySubtext: {
      fontSize: 13,
      color: colors.muted,
      marginTop: 4,
      textAlign: "center",
    },
  });

  if (loading) {
    return (
      <ScreenContainer>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer containerClassName="bg-background">
      <FlatList
        data={recentExpenses}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Resumen del mes</Text>
              <Text style={styles.headerMonth}>{getMonthName()}</Text>
            </View>

            {/* Total Card */}
            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>Total de gastos</Text>
              <Text style={styles.totalAmount}>{formatCurrency(totalMonth)}</Text>

              {/* Mini Bar Chart */}
              <View style={{ marginTop: 16 }}>
                <Text style={styles.sectionTitle}>Últimos 7 días</Text>
                <View style={styles.chartContainer}>
                  {last7Days.map((day) => {
                    const total = dayTotals[day] ?? 0;
                    const height = Math.max((total / maxDayTotal) * 50, total > 0 ? 4 : 2);
                    const dayLabel = new Date(day + "T12:00:00").toLocaleDateString("es-MX", { weekday: "narrow" });
                    return (
                      <View key={day} style={styles.barWrapper}>
                        <View
                          style={{
                            width: "80%",
                            height,
                            backgroundColor: total > 0 ? colors.primary : colors.border,
                            borderRadius: 4,
                          }}
                        />
                        <Text style={styles.barLabel}>{dayLabel}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Recent Expenses Header */}
            <View style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4 }}>
              <Text style={styles.sectionTitle}>Gastos recientes</Text>
            </View>
          </>
        }
        renderItem={({ item }) => {
          const category = getCategoryById(item.categoryId);
          return (
            <View style={[styles.expenseItem, { paddingHorizontal: 16 }]}>
              <View style={[styles.categoryIcon, { backgroundColor: category.color + "22" }]}>
                <MaterialIcons name={category.icon as any} size={22} color={category.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.expenseDescription} numberOfLines={1}>
                  {item.description || category.name}
                </Text>
                <Text style={styles.expenseDate}>{formatDate(item.date)}</Text>
              </View>
              <Text style={styles.expenseAmount}>-{formatCurrency(item.amount)}</Text>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <IconSymbol name="list.bullet" size={48} color={colors.border} />
            <Text style={styles.emptyText}>No hay gastos registrados</Text>
            <Text style={styles.emptySubtext}>Toca el botón + para agregar tu primer gasto</Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      />

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push("/add")}
        activeOpacity={0.8}
      >
        <IconSymbol name="plus.circle.fill" size={28} color="#FFFFFF" />
      </TouchableOpacity>
    </ScreenContainer>
  );
}
