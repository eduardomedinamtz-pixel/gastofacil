import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import Svg, { G, Path, Circle, Rect, Text as SvgText } from "react-native-svg";
import { ScreenContainer } from "@/components/screen-container";
import { useExpenses } from "@/lib/expense-context";
import { getCategoryById, CATEGORIES, CategoryId, PAYMENT_METHODS, PaymentMethod, getPaymentMethodById } from "@/lib/expense-types";
import { useColors } from "@/hooks/use-colors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CHART_WIDTH = SCREEN_WIDTH - 32;

type ViewMode = "category" | "day";
type Period = "week" | "month" | "year";

function getPeriodRange(period: Period): { start: string; end: string; label: string } {
  const now = new Date();
  const end = now.toISOString().split("T")[0];

  if (period === "week") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { start: start.toISOString().split("T")[0], end, label: "Últimos 7 días" };
  } else if (period === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: start.toISOString().split("T")[0], end, label: "Este mes" };
  } else {
    const start = new Date(now.getFullYear(), 0, 1);
    return { start: start.toISOString().split("T")[0], end, label: "Este año" };
  }
}

function formatCurrency(amount: number) {
  if (amount >= 1000) {
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(amount);
  }
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);
}

// Simple donut chart using SVG
function DonutChart({ data, total }: { data: { color: string; value: number; label: string }[]; total: number }) {
  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = 70;
  const innerR = 45;

  let cumulativeAngle = -Math.PI / 2;
  const slices = data
    .filter((d) => d.value > 0)
    .map((d) => {
      const angle = (d.value / total) * 2 * Math.PI;
      const startAngle = cumulativeAngle;
      cumulativeAngle += angle;
      const endAngle = cumulativeAngle;

      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const xi1 = cx + innerR * Math.cos(endAngle);
      const yi1 = cy + innerR * Math.sin(endAngle);
      const xi2 = cx + innerR * Math.cos(startAngle);
      const yi2 = cy + innerR * Math.sin(startAngle);

      const largeArc = angle > Math.PI ? 1 : 0;

      const path = [
        `M ${x1} ${y1}`,
        `A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`,
        `L ${xi1} ${yi1}`,
        `A ${innerR} ${innerR} 0 ${largeArc} 0 ${xi2} ${yi2}`,
        "Z",
      ].join(" ");

      return { path, color: d.color, label: d.label, value: d.value };
    });

  return (
    <Svg width={size} height={size}>
      <G>
        {slices.map((slice, i) => (
          <Path key={i} d={slice.path} fill={slice.color} />
        ))}
        <Circle cx={cx} cy={cy} r={innerR - 2} fill="white" />
      </G>
    </Svg>
  );
}

// Bar chart using SVG
function BarChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const chartHeight = 140;
  const barWidth = Math.max(Math.floor((CHART_WIDTH - 40) / data.length) - 4, 8);
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <Svg width={CHART_WIDTH} height={chartHeight + 30}>
      {data.map((item, i) => {
        const barH = Math.max((item.value / maxVal) * chartHeight, item.value > 0 ? 4 : 2);
        const x = 20 + i * (barWidth + 4);
        const y = chartHeight - barH;
        return (
          <G key={i}>
            <Rect
              x={x}
              y={y}
              width={barWidth}
              height={barH}
              fill={item.value > 0 ? item.color : "#E5E7EB"}
              rx={3}
            />
            <SvgText
              x={x + barWidth / 2}
              y={chartHeight + 16}
              fontSize={9}
              fill="#687076"
              textAnchor="middle"
            >
              {item.label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function DashboardScreen() {
  const colors = useColors();
  const [viewMode, setViewMode] = useState<ViewMode>("category");
  const [period, setPeriod] = useState<Period>("month");
  const { getExpensesByCategory, getExpensesByDay, getTotalByPeriod, getExpensesByPeriod } = useExpenses();

  const { start, end, label } = getPeriodRange(period);
  const total = getTotalByPeriod(start, end);
  const categoryTotals = getExpensesByCategory(start, end);
  const dayTotals = getExpensesByDay(start, end);
  const periodExpenses = getExpensesByPeriod(start, end);

  const paymentTotals = useMemo(() => {
    const result = {} as Record<PaymentMethod, number>;
    for (const e of periodExpenses) {
      const pm = (e.paymentMethod ?? "cash") as PaymentMethod;
      result[pm] = (result[pm] ?? 0) + e.amount;
    }
    return result;
  }, [periodExpenses]);

  // Category data for donut
  const categoryData = useMemo(() => {
    return CATEGORIES.filter((cat) => (categoryTotals[cat.id] ?? 0) > 0)
      .map((cat) => ({
        id: cat.id,
        label: cat.name,
        value: categoryTotals[cat.id] ?? 0,
        color: cat.color,
        percentage: total > 0 ? ((categoryTotals[cat.id] ?? 0) / total) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [categoryTotals, total]);

  // Day data for bar chart
  const dayData = useMemo(() => {
    const days: string[] = [];
    const current = new Date(start + "T12:00:00");
    const endDate = new Date(end + "T12:00:00");

    while (current <= endDate) {
      days.push(current.toISOString().split("T")[0]);
      current.setDate(current.getDate() + 1);
    }

    // For year view, group by month
    if (period === "year") {
      const monthGroups: Record<string, number> = {};
      for (const day of days) {
        const month = day.substring(0, 7);
        monthGroups[month] = (monthGroups[month] ?? 0) + (dayTotals[day] ?? 0);
      }
      return Object.entries(monthGroups).map(([month, value]) => ({
        label: new Date(month + "-15").toLocaleDateString("es-MX", { month: "short" }),
        value,
        color: colors.primary,
      }));
    }

    return days.map((day) => ({
      label: new Date(day + "T12:00:00").toLocaleDateString("es-MX", { weekday: "narrow", day: "numeric" }),
      value: dayTotals[day] ?? 0,
      color: colors.primary,
    }));
  }, [dayTotals, start, end, period, colors.primary]);

  const avgDaily = useMemo(() => {
    const days = Object.keys(dayTotals).length;
    return days > 0 ? total / days : 0;
  }, [dayTotals, total]);

  const topCategory = useMemo(() => {
    return categoryData[0] ?? null;
  }, [categoryData]);

  const styles = StyleSheet.create({
    header: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
    },
    headerTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.foreground,
    },
    periodSelector: {
      flexDirection: "row",
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 4,
      marginHorizontal: 16,
      marginVertical: 12,
    },
    periodButton: {
      flex: 1,
      paddingVertical: 8,
      alignItems: "center",
      borderRadius: 10,
    },
    periodButtonText: {
      fontSize: 13,
      fontWeight: "600",
    },
    viewToggle: {
      flexDirection: "row",
      marginHorizontal: 16,
      marginBottom: 16,
      gap: 8,
    },
    viewButton: {
      flex: 1,
      paddingVertical: 10,
      alignItems: "center",
      borderRadius: 12,
      borderWidth: 1.5,
    },
    viewButtonText: {
      fontSize: 13,
      fontWeight: "700",
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      marginHorizontal: 16,
      marginBottom: 16,
      padding: 16,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.muted,
      marginBottom: 12,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    totalText: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.foreground,
    },
    statRow: {
      flexDirection: "row",
      gap: 12,
      marginHorizontal: 16,
      marginBottom: 16,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
    },
    statLabel: {
      fontSize: 11,
      color: colors.muted,
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 0.3,
    },
    statValue: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.foreground,
      marginTop: 4,
    },
    categoryRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 8,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
    },
    categoryDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      marginRight: 10,
    },
    categoryName: {
      flex: 1,
      fontSize: 14,
      color: colors.foreground,
      fontWeight: "500",
    },
    categoryPercent: {
      fontSize: 12,
      color: colors.muted,
      marginRight: 8,
    },
    categoryAmount: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.foreground,
    },
    emptyText: {
      textAlign: "center",
      color: colors.muted,
      fontSize: 14,
      paddingVertical: 32,
    },
  });

  return (
    <ScreenContainer containerClassName="bg-background">
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Análisis</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Period Selector */}
        <View style={styles.periodSelector}>
          {(["week", "month", "year"] as Period[]).map((p) => {
            const labels = { week: "Semana", month: "Mes", year: "Año" };
            const isActive = period === p;
            return (
              <TouchableOpacity
                key={p}
                style={[
                  styles.periodButton,
                  { backgroundColor: isActive ? colors.primary : "transparent" },
                ]}
                onPress={() => setPeriod(p)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.periodButtonText,
                    { color: isActive ? "#FFFFFF" : colors.muted },
                  ]}
                >
                  {labels[p]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* View Toggle */}
        <View style={styles.viewToggle}>
          <TouchableOpacity
            style={[
              styles.viewButton,
              {
                backgroundColor: viewMode === "category" ? colors.primary + "15" : colors.surface,
                borderColor: viewMode === "category" ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setViewMode("category")}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.viewButtonText,
                { color: viewMode === "category" ? colors.primary : colors.muted },
              ]}
            >
              Por Categoría
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.viewButton,
              {
                backgroundColor: viewMode === "day" ? colors.primary + "15" : colors.surface,
                borderColor: viewMode === "day" ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setViewMode("day")}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.viewButtonText,
                { color: viewMode === "day" ? colors.primary : colors.muted },
              ]}
            >
              Por Día
            </Text>
          </TouchableOpacity>
        </View>

        {/* Total Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Total — {label}</Text>
          <Text style={styles.totalText}>{formatCurrency(total)}</Text>
        </View>

        {/* Stats Row */}
        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Promedio diario</Text>
            <Text style={styles.statValue}>{formatCurrency(avgDaily)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Mayor categoría</Text>
            <Text style={styles.statValue} numberOfLines={1}>
              {topCategory ? topCategory.label : "—"}
            </Text>
          </View>
        </View>

        {/* Payment Method Breakdown */}
        {total > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Por método de pago</Text>
            {PAYMENT_METHODS.map((pm) => {
              const pmTotal = paymentTotals[pm.id] ?? 0;
              const pct = total > 0 ? (pmTotal / total) * 100 : 0;
              return (
                <View key={pm.id} style={styles.categoryRow}>
                  <View style={[styles.categoryDot, { backgroundColor: pm.color }]} />
                  <Text style={styles.categoryName}>
                    {pm.id === "cash" ? "Efectivo" : pm.id === "credit" ? "Tarjeta de crédito" : "Tarjeta de débito"}
                  </Text>
                  <Text style={styles.categoryPercent}>{pct.toFixed(1)}%</Text>
                  <Text style={styles.categoryAmount}>{formatCurrency(pmTotal)}</Text>
                </View>
              );
            })}
          </View>
        )}

        {total === 0 ? (
          <Text style={styles.emptyText}>No hay gastos en este período</Text>
        ) : viewMode === "category" ? (
          /* Category View */
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Distribución por categoría</Text>
            {categoryData.length > 0 && (
              <View style={{ alignItems: "center", marginBottom: 16 }}>
                <DonutChart data={categoryData} total={total} />
              </View>
            )}
            {categoryData.map((cat) => (
              <View key={cat.id} style={styles.categoryRow}>
                <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                <Text style={styles.categoryName}>{cat.label}</Text>
                <Text style={styles.categoryPercent}>{cat.percentage.toFixed(1)}%</Text>
                <Text style={styles.categoryAmount}>{formatCurrency(cat.value)}</Text>
              </View>
            ))}
          </View>
        ) : (
          /* Day View */
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Gastos por día</Text>
            {dayData.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <BarChart data={dayData} />
              </ScrollView>
            )}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}
