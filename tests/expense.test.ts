import { describe, it, expect } from "vitest";
import { CATEGORIES, getCategoryById, PAYMENT_METHODS, getPaymentMethodById } from "../lib/expense-types";
import type { Expense, CategoryId } from "../lib/expense-types";

describe("expense-types", () => {
  it("should have 10 categories", () => {
    expect(CATEGORIES).toHaveLength(10);
  });

  it("should return correct category by id", () => {
    const food = getCategoryById("food");
    expect(food.id).toBe("food");
    expect(food.name).toBe("Comida");
  });

  it("should return 'other' for unknown category", () => {
    const unknown = getCategoryById("unknown" as CategoryId);
    expect(unknown.id).toBe("other");
  });

  it("all categories should have required fields", () => {
    for (const cat of CATEGORIES) {
      expect(cat.id).toBeTruthy();
      expect(cat.name).toBeTruthy();
      expect(cat.icon).toBeTruthy();
      expect(cat.color).toBeTruthy();
    }
  });
});

describe("payment-methods", () => {
  it("should have 3 payment methods", () => {
    expect(PAYMENT_METHODS).toHaveLength(3);
  });

  it("should return correct payment method by id", () => {
    const cash = getPaymentMethodById("cash");
    expect(cash.id).toBe("cash");
    expect(cash.name).toBe("Efectivo");

    const credit = getPaymentMethodById("credit");
    expect(credit.id).toBe("credit");

    const debit = getPaymentMethodById("debit");
    expect(debit.id).toBe("debit");
  });

  it("should fallback to cash for unknown method", () => {
    const unknown = getPaymentMethodById("unknown" as any);
    expect(unknown.id).toBe("cash");
  });

  it("all payment methods should have required fields", () => {
    for (const pm of PAYMENT_METHODS) {
      expect(pm.id).toBeTruthy();
      expect(pm.name).toBeTruthy();
      expect(pm.icon).toBeTruthy();
      expect(pm.color).toBeTruthy();
    }
  });
});

describe("date-utils", () => {
  it("todayLocal should return YYYY-MM-DD format", async () => {
    const { todayLocal } = await import("../lib/date-utils");
    const today = todayLocal();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("parseLocalDate should parse YYYY-MM-DD without UTC shift", async () => {
    const { parseLocalDate } = await import("../lib/date-utils");
    const date = parseLocalDate("2026-04-21");
    // Should be April 21, not April 20 (UTC shift)
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(3); // 0-indexed, April = 3
    expect(date.getDate()).toBe(21);
  });

  it("formatLocalDate should return correct local date string", async () => {
    const { formatLocalDate } = await import("../lib/date-utils");
    const date = new Date(2026, 3, 21, 12, 0, 0); // April 21, 2026 local noon
    expect(formatLocalDate(date)).toBe("2026-04-21");
  });

  it("daysAgo(0) should equal todayLocal", async () => {
    const { daysAgo, todayLocal } = await import("../lib/date-utils");
    expect(daysAgo(0)).toBe(todayLocal());
  });

  it("lastNDays should return correct count", async () => {
    const { lastNDays } = await import("../lib/date-utils");
    expect(lastNDays(7)).toHaveLength(7);
    expect(lastNDays(30)).toHaveLength(30);
  });
});

describe("expense calculations", () => {
  const mockExpenses: Expense[] = [
    { id: "1", amount: 100, currency: "MXN", amountMXN: 100, description: "Lunch", categoryId: "food", date: "2026-04-01", createdAt: "2026-04-01T12:00:00Z", paymentMethod: "cash" },
    { id: "2", amount: 50, currency: "MXN", amountMXN: 50, description: "Taxi", categoryId: "transport", date: "2026-04-01", createdAt: "2026-04-01T14:00:00Z", paymentMethod: "credit" },
    { id: "3", amount: 200, currency: "MXN", amountMXN: 200, description: "Groceries", categoryId: "food", date: "2026-04-02", createdAt: "2026-04-02T10:00:00Z", paymentMethod: "debit" },
    { id: "4", amount: 75, currency: "MXN", amountMXN: 75, description: "Medicine", categoryId: "health", date: "2026-04-15", createdAt: "2026-04-15T09:00:00Z", paymentMethod: "cash" },
    // USD expense: $10 USD ≈ $173.30 MXN
    { id: "5", amount: 10, currency: "USD", amountMXN: 173.30, exchangeRate: 17.33, description: "Netflix", categoryId: "entertainment", date: "2026-04-10", createdAt: "2026-04-10T10:00:00Z", paymentMethod: "credit" },
  ];

  function getExpensesByPeriod(expenses: Expense[], start: string, end: string) {
    return expenses.filter((e) => e.date >= start && e.date <= end);
  }

  function getTotalByPeriod(expenses: Expense[], start: string, end: string) {
    return getExpensesByPeriod(expenses, start, end).reduce((sum, e) => sum + (e.amountMXN ?? e.amount), 0);
  }

  function getExpensesByCategory(expenses: Expense[], start: string, end: string): Record<CategoryId, number> {
    const filtered = getExpensesByPeriod(expenses, start, end);
    const result = {} as Record<CategoryId, number>;
    for (const expense of filtered) {
      result[expense.categoryId] = (result[expense.categoryId] ?? 0) + (expense.amountMXN ?? expense.amount);
    }
    return result;
  }

  it("should filter expenses by period", () => {
    const filtered = getExpensesByPeriod(mockExpenses, "2026-04-01", "2026-04-01");
    expect(filtered).toHaveLength(2);
  });

  it("should calculate total by period in MXN", () => {
    // 100+50+200+75 MXN + 173.30 MXN (10 USD) = 598.30
    const total = getTotalByPeriod(mockExpenses, "2026-04-01", "2026-04-30");
    expect(total).toBeCloseTo(598.30, 1);
  });

  it("should calculate expenses by category in MXN", () => {
    const byCategory = getExpensesByCategory(mockExpenses, "2026-04-01", "2026-04-30");
    expect(byCategory.food).toBe(300);
    expect(byCategory.transport).toBe(50);
    expect(byCategory.health).toBe(75);
    // entertainment: 10 USD = 173.30 MXN
    expect(byCategory.entertainment).toBeCloseTo(173.30, 1);
  });

  it("should return 0 total for empty period", () => {
    const total = getTotalByPeriod(mockExpenses, "2025-01-01", "2025-01-31");
    expect(total).toBe(0);
  });

  it("should update an expense correctly", () => {
    const updated = mockExpenses.map((e) =>
      e.id === "1" ? { ...e, amount: 150, description: "Updated Lunch" } : e
    );
    const expense = updated.find((e) => e.id === "1");
    expect(expense?.amount).toBe(150);
    expect(expense?.description).toBe("Updated Lunch");
    // Other expenses should remain unchanged
    expect(updated.find((e) => e.id === "2")?.amount).toBe(50);
  });

  it("should find expense by id", () => {
    const found = mockExpenses.find((e) => e.id === "3");
    expect(found?.amount).toBe(200);
    expect(found?.categoryId).toBe("food");
  });

  it("should return undefined for non-existent id", () => {
    const notFound = mockExpenses.find((e) => e.id === "999");
    expect(notFound).toBeUndefined();
  });
});
