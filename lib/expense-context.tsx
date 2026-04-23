import React, { createContext, useCallback, useContext, useEffect, useReducer } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Expense, CategoryId, PaymentMethod } from "./expense-types";

const STORAGE_KEY = "@gastofacil_expenses";

interface ExpenseState {
  expenses: Expense[];
  loading: boolean;
}

type ExpenseAction =
  | { type: "SET_EXPENSES"; payload: Expense[] }
  | { type: "ADD_EXPENSE"; payload: Expense }
  | { type: "DELETE_EXPENSE"; payload: string }
  | { type: "UPDATE_EXPENSE"; payload: Expense }
  | { type: "SET_LOADING"; payload: boolean };

function expenseReducer(state: ExpenseState, action: ExpenseAction): ExpenseState {
  switch (action.type) {
    case "SET_EXPENSES":
      return { ...state, expenses: action.payload, loading: false };
    case "ADD_EXPENSE":
      return { ...state, expenses: [action.payload, ...state.expenses] };
    case "DELETE_EXPENSE":
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.payload) };
    case "UPDATE_EXPENSE":
      return {
        ...state,
        expenses: state.expenses.map((e) => (e.id === action.payload.id ? action.payload : e)),
      };
    case "SET_LOADING":
      return { ...state, loading: action.payload };
    default:
      return state;
  }
}

interface ExpenseContextValue {
  expenses: Expense[];
  loading: boolean;
  addExpense: (expense: Omit<Expense, "id" | "createdAt">) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  updateExpense: (id: string, data: Omit<Expense, "id" | "createdAt">) => Promise<void>;
  getExpenseById: (id: string) => Expense | undefined;
  getExpensesByPeriod: (startDate: string, endDate: string) => Expense[];
  getTotalByPeriod: (startDate: string, endDate: string) => number;
  getExpensesByCategory: (startDate: string, endDate: string) => Record<CategoryId, number>;
  getExpensesByDay: (startDate: string, endDate: string) => Record<string, number>;
}

const ExpenseContext = createContext<ExpenseContextValue | null>(null);

export function ExpenseProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(expenseReducer, { expenses: [], loading: true });

  useEffect(() => {
    loadExpenses();
  }, []);

  const loadExpenses = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        dispatch({ type: "SET_EXPENSES", payload: JSON.parse(stored) });
      } else {
        dispatch({ type: "SET_LOADING", payload: false });
      }
    } catch {
      dispatch({ type: "SET_LOADING", payload: false });
    }
  };

  const saveExpenses = async (expenses: Expense[]) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  };

  const addExpense = useCallback(async (expenseData: Omit<Expense, "id" | "createdAt">) => {
    const newExpense: Expense = {
      ...expenseData,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: "ADD_EXPENSE", payload: newExpense });
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    const current: Expense[] = stored ? JSON.parse(stored) : [];
    await saveExpenses([newExpense, ...current]);
  }, []);

  const deleteExpense = useCallback(async (id: string) => {
    dispatch({ type: "DELETE_EXPENSE", payload: id });
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    const current: Expense[] = stored ? JSON.parse(stored) : [];
    await saveExpenses(current.filter((e) => e.id !== id));
  }, []);

  const updateExpense = useCallback(async (id: string, data: Omit<Expense, "id" | "createdAt">) => {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    const current: Expense[] = stored ? JSON.parse(stored) : [];
    const existing = current.find((e) => e.id === id);
    if (!existing) return;
    const updated: Expense = { ...existing, ...data };
    dispatch({ type: "UPDATE_EXPENSE", payload: updated });
    await saveExpenses(current.map((e) => (e.id === id ? updated : e)));
  }, []);

  const getExpenseById = useCallback(
    (id: string): Expense | undefined => {
      return state.expenses.find((e) => e.id === id);
    },
    [state.expenses]
  );

  const getExpensesByPeriod = useCallback(
    (startDate: string, endDate: string): Expense[] => {
      return state.expenses.filter((e) => e.date >= startDate && e.date <= endDate);
    },
    [state.expenses]
  );

  const getTotalByPeriod = useCallback(
    (startDate: string, endDate: string): number => {
      // Siempre suma en MXN para comparaciones consistentes
      return getExpensesByPeriod(startDate, endDate).reduce((sum, e) => sum + (e.amountMXN ?? e.amount), 0);
    },
    [getExpensesByPeriod]
  );

  const getExpensesByCategory = useCallback(
    (startDate: string, endDate: string): Record<CategoryId, number> => {
      const filtered = getExpensesByPeriod(startDate, endDate);
      const result = {} as Record<CategoryId, number>;
      for (const expense of filtered) {
        result[expense.categoryId] = (result[expense.categoryId] ?? 0) + (expense.amountMXN ?? expense.amount);
      }
      return result;
    },
    [getExpensesByPeriod]
  );

  const getExpensesByDay = useCallback(
    (startDate: string, endDate: string): Record<string, number> => {
      const filtered = getExpensesByPeriod(startDate, endDate);
      const result: Record<string, number> = {};
      for (const expense of filtered) {
        result[expense.date] = (result[expense.date] ?? 0) + (expense.amountMXN ?? expense.amount);
      }
      return result;
    },
    [getExpensesByPeriod]
  );

  return (
    <ExpenseContext.Provider
      value={{
        expenses: state.expenses,
        loading: state.loading,
        addExpense,
        deleteExpense,
        updateExpense,
        getExpenseById,
        getExpensesByPeriod,
        getTotalByPeriod,
        getExpensesByCategory,
        getExpensesByDay,
      }}
    >
      {children}
    </ExpenseContext.Provider>
  );
}

export function useExpenses(): ExpenseContextValue {
  const ctx = useContext(ExpenseContext);
  if (!ctx) throw new Error("useExpenses must be used within ExpenseProvider");
  return ctx;
}
