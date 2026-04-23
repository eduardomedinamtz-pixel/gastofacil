// Types for GastoFácil expense tracking

export type Currency = "MXN" | "USD";

export interface CurrencyInfo {
  code: Currency;
  symbol: string;
  name: string;
  flag: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: "MXN", symbol: "$", name: "Peso mexicano", flag: "🇲🇽" },
  { code: "USD", symbol: "$", name: "Dólar americano", flag: "🇺🇸" },
];

export function getCurrencyInfo(code: Currency): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export type PaymentMethod = "cash" | "credit" | "debit";

export interface PaymentMethodInfo {
  id: PaymentMethod;
  name: string;
  icon: string;
  color: string;
}

export const PAYMENT_METHODS: PaymentMethodInfo[] = [
  { id: "cash", name: "Efectivo", icon: "payments", color: "#2ECC71" },
  { id: "credit", name: "Tarjeta de crédito", icon: "credit-card", color: "#E74C3C" },
  { id: "debit", name: "Tarjeta de débito", icon: "account-balance-wallet", color: "#3498DB" },
];

export function getPaymentMethodById(id: PaymentMethod): PaymentMethodInfo {
  return PAYMENT_METHODS.find((p) => p.id === id) ?? PAYMENT_METHODS[0];
}

export type CategoryId =
  | "food"
  | "transport"
  | "home"
  | "health"
  | "entertainment"
  | "shopping"
  | "education"
  | "work"
  | "travel"
  | "tech"
  | "other";

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  color: string;
}

export interface Expense {
  id: string;
  amount: number;        // Monto en la moneda original
  currency: Currency;    // Moneda del gasto (MXN o USD)
  amountMXN: number;     // Equivalente en MXN (para cálculos y comparaciones)
  exchangeRate?: number; // Tipo de cambio usado al guardar (solo si currency=USD)
  description: string;
  categoryId: CategoryId;
  date: string; // ISO date string YYYY-MM-DD
  receiptImageUrl?: string;
  paymentMethod: PaymentMethod;
  createdAt: string; // ISO date string
}

export interface ReceiptOCRResult {
  amount: number | null;
  description: string | null;
  categoryId: CategoryId | null;
  date: string | null;
  confidence: number;
}

export const CATEGORIES: Category[] = [
  { id: "food", name: "Comida", icon: "restaurant", color: "#FF6B6B" },
  { id: "transport", name: "Transporte", icon: "directions-car", color: "#4ECDC4" },
  { id: "home", name: "Hogar", icon: "home", color: "#45B7D1" },
  { id: "health", name: "Salud", icon: "local-hospital", color: "#96CEB4" },
  { id: "entertainment", name: "Entretenimiento", icon: "movie", color: "#FFEAA7" },
  { id: "shopping", name: "Compras", icon: "shopping-bag", color: "#DDA0DD" },
  { id: "education", name: "Educación", icon: "school", color: "#98D8C8" },
  { id: "work", name: "Trabajo", icon: "work", color: "#F7DC6F" },
  { id: "travel", name: "Viajes", icon: "flight", color: "#82E0AA" },
  { id: "tech", name: "Tecnología", icon: "devices", color: "#5B8DEF" },
  { id: "other", name: "Otros", icon: "category", color: "#AEB6BF" },
];

export function getCategoryById(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
