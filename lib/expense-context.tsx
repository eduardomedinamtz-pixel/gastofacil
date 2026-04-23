import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Expense, CategoryId } from "./expense-types";
import { trpc } from "./trpc";
import { useSharedAuth } from "@/lib/auth-context";
import * as Auth from "@/lib/_core/auth";
import { Platform } from "react-native";

const STORAGE_KEY = "@gastofacil_expenses";

interface ExpenseState {
  expenses: Expense[];
  loading: boolean;
  syncing: boolean;
}

type ExpenseAction =
  | { type: "SET_EXPENSES"; payload: Expense[] }
  | { type: "ADD_EXPENSE"; payload: Expense }
  | { type: "DELETE_EXPENSE"; payload: string }
  | { type: "UPDATE_EXPENSE"; payload: Expense }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_SYNCING"; payload: boolean };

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
    case "SET_SYNCING":
      return { ...state, syncing: action.payload };
    default:
      return state;
  }
}

interface ExpenseContextValue {
  expenses: Expense[];
  loading: boolean;
  syncing: boolean;
  isCloud: boolean;
  addExpense: (expense: Omit<Expense, "id" | "createdAt">) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  updateExpense: (id: string, data: Omit<Expense, "id" | "createdAt">) => Promise<void>;
  getExpenseById: (id: string) => Expense | undefined;
  getExpensesByPeriod: (startDate: string, endDate: string) => Expense[];
  getTotalByPeriod: (startDate: string, endDate: string) => number;
  getExpensesByCategory: (startDate: string, endDate: string) => Record<CategoryId, number>;
  getExpensesByDay: (startDate: string, endDate: string) => Record<string, number>;
  refetchCloud: () => void;
  forceMigrate: () => Promise<void>;
}

const ExpenseContext = createContext<ExpenseContextValue | null>(null);

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function mapCloudToExpense(r: any): Expense {
  return {
    id: r.id,
    amount: r.amount,
    currency: (r.currency as "MXN" | "USD") ?? "MXN",
    amountMXN: r.amountMXN,
    exchangeRate: r.exchangeRate,
    description: r.description,
    categoryId: r.categoryId as any,
    date: r.date,
    paymentMethod: (r.paymentMethod as any) ?? "cash",
    receiptImageUrl: r.receiptImageUrl,
    createdAt: r.createdAt ?? new Date().toISOString(),
  };
}

export function ExpenseProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(expenseReducer, { expenses: [], loading: true, syncing: false });
  const { user, isAuthenticated } = useSharedAuth();
  const isCloud = isAuthenticated && !!user;

  // Track local expenses loaded from AsyncStorage (for migration)
  const [localExpenses, setLocalExpenses] = useState<Expense[] | null>(null);
  const migrationDoneRef = useRef(false);

  // tRPC queries/mutations
  const cloudQuery = trpc.expensesSync.getAll.useQuery(undefined, {
    enabled: isCloud,
    staleTime: 30_000,
    retry: (failureCount, error: any) => {
      // Don't retry on auth errors
      if (error?.data?.code === "UNAUTHORIZED" || error?.message?.includes("Please login")) {
        return false;
      }
      return failureCount < 1;
    },
  });

  // Detect auth errors and clear invalid session token
  useEffect(() => {
    const error = cloudQuery.error as any;
    if (!error) return;
    const isAuthError =
      error?.data?.code === "UNAUTHORIZED" ||
      error?.message?.includes("Please login") ||
      error?.message?.includes("10001");
    if (isAuthError && Platform.OS !== "web") {
      console.warn("[ExpenseContext] Auth error detected — clearing invalid session");
      Auth.getSessionToken().then((token) => {
        if (token) {
          Auth.removeSessionToken();
          Auth.clearUserInfo();
        }
      });
    }
  }, [cloudQuery.error]);
  const createMutation = trpc.expensesSync.create.useMutation();
  const updateMutation = trpc.expensesSync.update.useMutation();
  const deleteMutation = trpc.expensesSync.delete.useMutation();
  const bulkCreateMutation = trpc.expensesSync.bulkCreate.useMutation();

  // Always load local expenses into state for reference
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      const parsed: Expense[] = stored ? JSON.parse(stored) : [];
      setLocalExpenses(parsed);
      // If not in cloud mode, show local data
      if (!isCloud) {
        dispatch({ type: "SET_EXPENSES", payload: parsed });
      }
    });
  }, []);

  // When switching to local mode, show local data
  useEffect(() => {
    if (!isCloud && localExpenses !== null) {
      dispatch({ type: "SET_EXPENSES", payload: localExpenses });
    }
  }, [isCloud, localExpenses]);

  // When cloud data arrives, update state
  useEffect(() => {
    if (!isCloud || !cloudQuery.data) return;
    const cloudExpenses = cloudQuery.data.map(mapCloudToExpense);
    dispatch({ type: "SET_EXPENSES", payload: cloudExpenses });
  }, [isCloud, cloudQuery.data]);

  // Migration: run once when BOTH cloud data AND local data are available
  useEffect(() => {
    if (!isCloud) return;
    if (migrationDoneRef.current) return;
    if (cloudQuery.isLoading || cloudQuery.data === undefined) return;
    if (localExpenses === null) return;

    // Both are ready — attempt migration
    migrationDoneRef.current = true;
    const cloudExpenses = cloudQuery.data.map(mapCloudToExpense);
    runMigration(cloudExpenses, localExpenses);
  }, [isCloud, cloudQuery.isLoading, cloudQuery.data, localExpenses]);

  // Reset migration flag when user logs out
  useEffect(() => {
    if (!isCloud) {
      migrationDoneRef.current = false;
    }
  }, [isCloud]);

  const runMigration = async (cloudExpenses: Expense[], local: Expense[]) => {
    if (local.length === 0) return;

    const cloudIds = new Set(cloudExpenses.map((e) => e.id));
    const toMigrate = local.filter((e) => !cloudIds.has(e.id));

    if (toMigrate.length === 0) {
      console.log("[Migration] No hay gastos nuevos para migrar.");
      return;
    }

    console.log(`[Migration] Migrando ${toMigrate.length} gastos locales a la nube...`);
    dispatch({ type: "SET_SYNCING", payload: true });

    try {
      await bulkCreateMutation.mutateAsync(
        toMigrate.map((e) => ({
          id: e.id,
          amount: e.amount,
          currency: e.currency ?? "MXN",
          amountMXN: e.amountMXN ?? e.amount,
          exchangeRate: e.exchangeRate,
          description: e.description,
          categoryId: e.categoryId,
          date: e.date,
          paymentMethod: e.paymentMethod ?? "cash",
          receiptImageUrl: e.receiptImageUrl,
        }))
      );
      console.log(`[Migration] Completada: ${toMigrate.length} gastos subidos.`);
      cloudQuery.refetch();
    } catch (err) {
      console.warn("[Migration] Error:", err);
      // Allow retry on next session
      migrationDoneRef.current = false;
    } finally {
      dispatch({ type: "SET_SYNCING", payload: false });
    }
  };

  // Manual force migration (for the "Sincronizar ahora" button)
  const forceMigrate = useCallback(async () => {
    if (!isCloud) return;
    migrationDoneRef.current = false;
    dispatch({ type: "SET_SYNCING", payload: true });
    try {
      const result = await cloudQuery.refetch();
      const cloudExpenses = (result.data ?? []).map(mapCloudToExpense);
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      const local: Expense[] = stored ? JSON.parse(stored) : [];
      migrationDoneRef.current = true;
      await runMigration(cloudExpenses, local);
    } finally {
      dispatch({ type: "SET_SYNCING", payload: false });
    }
  }, [isCloud, cloudQuery]);

  const loadLocal = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      const parsed: Expense[] = stored ? JSON.parse(stored) : [];
      setLocalExpenses(parsed);
      dispatch({ type: "SET_EXPENSES", payload: parsed });
    } catch {
      dispatch({ type: "SET_LOADING", payload: false });
    }
  };

  const saveLocal = async (expenses: Expense[]) => {
    setLocalExpenses(expenses);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  };

  const addExpense = useCallback(
    async (expenseData: Omit<Expense, "id" | "createdAt">) => {
      const newExpense: Expense = {
        ...expenseData,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: "ADD_EXPENSE", payload: newExpense });

      if (isCloud) {
        try {
          await createMutation.mutateAsync({
            id: newExpense.id,
            amount: newExpense.amount,
            currency: newExpense.currency ?? "MXN",
            amountMXN: newExpense.amountMXN ?? newExpense.amount,
            exchangeRate: newExpense.exchangeRate,
            description: newExpense.description,
            categoryId: newExpense.categoryId,
            date: newExpense.date,
            paymentMethod: newExpense.paymentMethod ?? "cash",
            receiptImageUrl: newExpense.receiptImageUrl,
          });
        } catch (err) {
          console.warn("[Cloud] Error creando gasto, guardando localmente:", err);
          const stored = await AsyncStorage.getItem(STORAGE_KEY);
          const current: Expense[] = stored ? JSON.parse(stored) : [];
          await saveLocal([newExpense, ...current]);
        }
      } else {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const current: Expense[] = stored ? JSON.parse(stored) : [];
        await saveLocal([newExpense, ...current]);
      }
    },
    [isCloud, createMutation]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      dispatch({ type: "DELETE_EXPENSE", payload: id });

      if (isCloud) {
        try {
          await deleteMutation.mutateAsync({ id });
        } catch (err) {
          console.warn("[Cloud] Error eliminando gasto:", err);
        }
      } else {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const current: Expense[] = stored ? JSON.parse(stored) : [];
        await saveLocal(current.filter((e) => e.id !== id));
      }
    },
    [isCloud, deleteMutation]
  );

  const updateExpense = useCallback(
    async (id: string, data: Omit<Expense, "id" | "createdAt">) => {
      const existing = state.expenses.find((e) => e.id === id);
      if (!existing) return;
      const updated: Expense = { ...existing, ...data };
      dispatch({ type: "UPDATE_EXPENSE", payload: updated });

      if (isCloud) {
        try {
          await updateMutation.mutateAsync({
            id,
            amount: data.amount,
            currency: data.currency ?? "MXN",
            amountMXN: data.amountMXN ?? data.amount,
            exchangeRate: data.exchangeRate,
            description: data.description,
            categoryId: data.categoryId,
            date: data.date,
            paymentMethod: data.paymentMethod ?? "cash",
            receiptImageUrl: data.receiptImageUrl,
          });
        } catch (err) {
          console.warn("[Cloud] Error actualizando gasto:", err);
        }
      } else {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const current: Expense[] = stored ? JSON.parse(stored) : [];
        await saveLocal(current.map((e) => (e.id === id ? updated : e)));
      }
    },
    [isCloud, updateMutation, state.expenses]
  );

  const getExpenseById = useCallback(
    (id: string): Expense | undefined => state.expenses.find((e) => e.id === id),
    [state.expenses]
  );

  const getExpensesByPeriod = useCallback(
    (startDate: string, endDate: string): Expense[] =>
      state.expenses.filter((e) => e.date >= startDate && e.date <= endDate),
    [state.expenses]
  );

  const getTotalByPeriod = useCallback(
    (startDate: string, endDate: string): number =>
      getExpensesByPeriod(startDate, endDate).reduce((sum, e) => sum + (e.amountMXN ?? e.amount), 0),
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

  const refetchCloud = useCallback(() => {
    if (isCloud) cloudQuery.refetch();
  }, [isCloud, cloudQuery]);

  return (
    <ExpenseContext.Provider
      value={{
        expenses: state.expenses,
        loading: state.loading || (isCloud && cloudQuery.isLoading),
        syncing: state.syncing,
        isCloud,
        addExpense,
        deleteExpense,
        updateExpense,
        getExpenseById,
        getExpensesByPeriod,
        getTotalByPeriod,
        getExpensesByCategory,
        getExpensesByDay,
        refetchCloud,
        forceMigrate,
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
