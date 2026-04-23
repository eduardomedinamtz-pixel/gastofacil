// Types for GastoFácil expense tracking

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
  | "other";

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  color: string;
}

export interface Expense {
  id: string;
  amount: number;
  description: string;
  categoryId: CategoryId;
  date: string; // ISO date string YYYY-MM-DD
  receiptImageUrl?: string;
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
  { id: "other", name: "Otros", icon: "category", color: "#AEB6BF" },
];

export function getCategoryById(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
