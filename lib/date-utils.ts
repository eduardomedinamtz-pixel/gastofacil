/**
 * Utilidades de fecha que siempre operan en hora LOCAL del dispositivo.
 *
 * Problema: `new Date().toISOString()` devuelve la fecha en UTC.
 * En zonas UTC-5/UTC-6 (América), si son las 11pm del día 21,
 * toISOString() devuelve el día 22, causando que el historial
 * muestre el día incorrecto.
 *
 * Solución: usar año/mes/día locales directamente.
 */

/** Devuelve la fecha local de hoy en formato YYYY-MM-DD */
export function todayLocal(): string {
  const now = new Date();
  return formatLocalDate(now);
}

/** Convierte un objeto Date a YYYY-MM-DD usando la hora local */
export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Parsea una cadena YYYY-MM-DD como fecha LOCAL (no UTC).
 * `new Date("2026-04-21")` interpreta medianoche UTC → día anterior en América.
 * Esta función evita ese problema.
 */
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0); // mediodía local
}

/** Primer día del mes actual en formato YYYY-MM-DD (hora local) */
export function firstDayOfCurrentMonth(): string {
  const now = new Date();
  return formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1));
}

/** Último día del mes actual en formato YYYY-MM-DD (hora local) */
export function lastDayOfCurrentMonth(): string {
  const now = new Date();
  return formatLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
}

/** Primer día del año actual en formato YYYY-MM-DD (hora local) */
export function firstDayOfCurrentYear(): string {
  const now = new Date();
  return formatLocalDate(new Date(now.getFullYear(), 0, 1));
}

/** Fecha de hace N días en formato YYYY-MM-DD (hora local) */
export function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return formatLocalDate(d);
}

/** Últimos N días como array de strings YYYY-MM-DD (hora local) */
export function lastNDays(n: number): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    days.push(daysAgo(i));
  }
  return days;
}

/** Formatea una fecha YYYY-MM-DD para mostrar al usuario (ej: "miércoles, 22 de abril") */
export function formatDisplayDate(
  dateStr: string,
  options?: Intl.DateTimeFormatOptions
): string {
  const date = parseLocalDate(dateStr);
  return date.toLocaleDateString("es-MX", options ?? {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** Formatea una fecha YYYY-MM-DD de forma corta (ej: "22 abr") */
export function formatShortDate(dateStr: string): string {
  return formatDisplayDate(dateStr, { day: "numeric", month: "short" });
}
