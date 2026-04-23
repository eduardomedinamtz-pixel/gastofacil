import { describe, it, expect } from "vitest";
import { CATEGORIES, getCategoryById } from "../lib/expense-types";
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

describe("expense calculations", () => {
  const mockExpenses: Expense[] = [
    { id: "1", amount: 100, description: "Lunch", categoryId: "food", date: "2026-04-01", createdAt: "2026-04-01T12:00:00Z" },
    { id: "2", amount: 50, description: "Taxi", categoryId: "transport", date: "2026-04-01", createdAt: "2026-04-01T14:00:00Z" },
    { id: "3", amount: 200, description: "Groceries", categoryId: "food", date: "2026-04-02", createdAt: "2026-04-02T10:00:00Z" },
    { id: "4", amount: 75, description: "Medicine", categoryId: "health", date: "2026-04-15", createdAt: "2026-04-15T09:00:00Z" },
  ];

  function getExpensesByPeriod(expenses: Expense[], start: string, end: string) {
    return expenses.filter((e) => e.date >= start && e.date <= end);
  }

  function getTotalByPeriod(expenses: Expense[], start: string, end: string) {
    return getExpensesByPeriod(expenses, start, end).reduce((sum, e) => sum + e.amount, 0);
  }

  function getExpensesByCategory(expenses: Expense[], start: string, end: string): Record<CategoryId, number> {
    const filtered = getExpensesByPeriod(expenses, start, end);
    const result = {} as Record<CategoryId, number>;
    for (const expense of filtered) {
      result[expense.categoryId] = (result[expense.categoryId] ?? 0) + expense.amount;
    }
    return result;
  }

  it("should filter expenses by period", () => {
    const filtered = getExpensesByPeriod(mockExpenses, "2026-04-01", "2026-04-01");
    expect(filtered).toHaveLength(2);
  });

  it("should calculate total by period", () => {
    const total = getTotalByPeriod(mockExpenses, "2026-04-01", "2026-04-30");
    expect(total).toBe(425);
  });

  it("should calculate expenses by category", () => {
    const byCategory = getExpensesByCategory(mockExpenses, "2026-04-01", "2026-04-30");
    expect(byCategory.food).toBe(300);
    expect(byCategory.transport).toBe(50);
    expect(byCategory.health).toBe(75);
  });

  it("should return 0 total for empty period", () => {
    const total = getTotalByPeriod(mockExpenses, "2025-01-01", "2025-01-31");
    expect(total).toBe(0);
  });
});
