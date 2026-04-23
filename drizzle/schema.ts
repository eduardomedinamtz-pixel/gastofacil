import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Tabla de gastos personales
export const expenses = mysqlTable("expenses", {
  id: varchar("id", { length: 64 }).primaryKey(), // UUID generado en cliente
  userId: int("userId").notNull(),
  amount: text("amount").notNull(), // Guardado como string para evitar pérdida de precisión
  currency: varchar("currency", { length: 8 }).notNull().default("MXN"),
  amountMXN: text("amountMXN").notNull(),
  exchangeRate: text("exchangeRate"),
  description: varchar("description", { length: 255 }).notNull(),
  categoryId: varchar("categoryId", { length: 32 }).notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  paymentMethod: varchar("paymentMethod", { length: 16 }).notNull().default("cash"),
  receiptImageUrl: text("receiptImageUrl"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ExpenseRow = typeof expenses.$inferSelect;
export type InsertExpense = typeof expenses.$inferInsert;
