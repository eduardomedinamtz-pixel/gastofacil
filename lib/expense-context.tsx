import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Expense, CategoryId } from "./expense-types";
import { trpc } from "./trpc";
import { useSharedAuth } from "@/lib/auth-context";

const STORAGE_KEY = "@gastofacil_expenses";
// Eliminamos la llave de migración para que siempre intente migrar al autenticarse
// La deduplicación se hace por ID en el servidor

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
}

const ExpenseContext = createContext<ExpenseContextValue | null>(null);

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ExpenseProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(expenseReducer, { expenses: [], loading: true, syncing: false });
  const { user, isAuthenticated } = useSharedAuth();
  const isCloud = isAuthenticated && !!user;
  const migrationAttemptedRef = useRef(false);

  // tRPC queries/mutations
  const cloudQuery = trpc.expensesSync.getAll.useQuery(undefined, {
    enabled: isCloud,
    staleTime: 30_000,
  });
  const createMutation = trpc.expensesSync.create.useMutation();
  const updateMutation = trpc.expensesSync.update.useMutation();
  const deleteMutation = trpc.expensesSync.delete.useMutation();
  const bulkCreateMutation = trpc.expensesSync.bulkCreate.useMutation();

  // Cargar datos locales cuando NO está autenticado
  useEffect(() => {
    if (!isCloud) {
      loadLocal();
    }
  }, [isCloud]);

  // Cuando llegan datos de la nube, actualizar estado y migrar si es necesario
  useEffect(() => {
    if (!isCloud || !cloudQuery.data) return;

    const cloudExpenses: Expense[] = cloudQuery.data.map((r) => ({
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
      createdAt: new Date().toISOString(),
    }));

    dispatch({ type: "SET_EXPENSES", payload: cloudExpenses });

    // Intentar migración solo una vez por sesión
    if (!migrationAttemptedRef.current) {
      migrationAttemptedRef.current = true;
      migrateLocalToCloud(cloudExpenses);
    }
  }, [isCloud, cloudQuery.data]);

  // Migrar datos locales a la nube — sin llave de bloqueo permanente
  // La deduplicación se hace comparando IDs con los que ya están en la nube
  const migrateLocalToCloud = async (cloudExpenses: Expense[]) => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (!stored) return;

      const localExpenses: Expense[] = JSON.parse(stored);
      if (localExpenses.length === 0) return;

      // Solo migrar los que NO existen en la nube (deduplicación por ID)
      const cloudIds = new Set(cloudExpenses.map((e) => e.id));
      const toMigrate = localExpenses.filter((e) => !cloudIds.has(e.id));

      if (toMigrate.length === 0) return;

      console.log(`[Migration] Migrando ${toMigrate.length} gastos locales a la nube...`);
      dispatch({ type: "SET_SYNCING", payload: true });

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

      console.log(`[Migration] Migración completada: ${toMigrate.length} gastos subidos.`);
      dispatch({ type: "SET_SYNCING", payload: false });

      // Refrescar datos de la nube para mostrar los recién migrados
      cloudQuery.refetch();
    } catch (err) {
      console.warn("[Migration] Error migrando datos locales:", err);
      dispatch({ type: "SET_SYNCING", payload: false });
    }
  };

  const loadLocal = async () => {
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

  const saveLocal = async (expenses: Expense[]) => {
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
