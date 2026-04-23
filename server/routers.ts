import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { invokeLLM } from "./_core/llm";
import { storagePut } from "./storage";

// Cache del tipo de cambio (se actualiza cada hora)
let exchangeRateCache: { rate: number; updatedAt: number } | null = null;

async function getUSDtoMXNRate(): Promise<number> {
  const now = Date.now();
  // Usar caché si tiene menos de 1 hora
  if (exchangeRateCache && now - exchangeRateCache.updatedAt < 3600_000) {
    return exchangeRateCache.rate;
  }
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    const data = await res.json();
    const rate = data?.rates?.MXN;
    if (typeof rate === "number" && rate > 0) {
      exchangeRateCache = { rate, updatedAt: now };
      return rate;
    }
  } catch (e) {
    console.error("Error fetching exchange rate:", e);
  }
  // Fallback: tipo de cambio aproximado si falla la API
  return exchangeRateCache?.rate ?? 17.33;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  currency: router({
    getRate: publicProcedure.query(async () => {
      const rate = await getUSDtoMXNRate();
      return {
        usdToMxn: rate,
        updatedAt: exchangeRateCache?.updatedAt ?? Date.now(),
      };
    }),
  }),

  // CRUD de gastos en la nube (requiere autenticación)
  expensesSync: router({
    getAll: protectedProcedure.query(async ({ ctx }) => {
      const rows = await db.getUserExpenses(ctx.user.id);
      return rows.map((r) => ({
        id: r.id,
        amount: parseFloat(r.amount),
        currency: r.currency,
        amountMXN: parseFloat(r.amountMXN),
        exchangeRate: r.exchangeRate ? parseFloat(r.exchangeRate) : undefined,
        description: r.description,
        categoryId: r.categoryId,
        date: r.date,
        paymentMethod: r.paymentMethod,
        receiptImageUrl: r.receiptImageUrl ?? undefined,
      }));
    }),

    create: protectedProcedure
      .input(
        z.object({
          id: z.string(),
          amount: z.number(),
          currency: z.string().default("MXN"),
          amountMXN: z.number(),
          exchangeRate: z.number().optional(),
          description: z.string(),
          categoryId: z.string(),
          date: z.string(),
          paymentMethod: z.string().default("cash"),
          receiptImageUrl: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await db.createExpense({
          id: input.id,
          userId: ctx.user.id,
          amount: String(input.amount),
          currency: input.currency,
          amountMXN: String(input.amountMXN),
          exchangeRate: input.exchangeRate ? String(input.exchangeRate) : null,
          description: input.description,
          categoryId: input.categoryId,
          date: input.date,
          paymentMethod: input.paymentMethod,
          receiptImageUrl: input.receiptImageUrl ?? null,
        });
        return { success: true };
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.string(),
          amount: z.number().optional(),
          currency: z.string().optional(),
          amountMXN: z.number().optional(),
          exchangeRate: z.number().optional(),
          description: z.string().optional(),
          categoryId: z.string().optional(),
          date: z.string().optional(),
          paymentMethod: z.string().optional(),
          receiptImageUrl: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { id, ...rest } = input;
        const patch: Record<string, string | null | undefined> = {};
        if (rest.amount !== undefined) patch.amount = String(rest.amount);
        if (rest.currency !== undefined) patch.currency = rest.currency;
        if (rest.amountMXN !== undefined) patch.amountMXN = String(rest.amountMXN);
        if (rest.exchangeRate !== undefined) patch.exchangeRate = String(rest.exchangeRate);
        if (rest.description !== undefined) patch.description = rest.description;
        if (rest.categoryId !== undefined) patch.categoryId = rest.categoryId;
        if (rest.date !== undefined) patch.date = rest.date;
        if (rest.paymentMethod !== undefined) patch.paymentMethod = rest.paymentMethod;
        if (rest.receiptImageUrl !== undefined) patch.receiptImageUrl = rest.receiptImageUrl;
        await db.updateExpenseById(id, patch);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        await db.deleteExpenseById(input.id);
        return { success: true };
      }),

    bulkCreate: protectedProcedure
      .input(
        z.array(
          z.object({
            id: z.string(),
            amount: z.number(),
            currency: z.string().default("MXN"),
            amountMXN: z.number(),
            exchangeRate: z.number().optional(),
            description: z.string(),
            categoryId: z.string(),
            date: z.string(),
            paymentMethod: z.string().default("cash"),
            receiptImageUrl: z.string().optional(),
          })
        )
      )
      .mutation(async ({ ctx, input }) => {
        await db.bulkCreateExpenses(
          input.map((e) => ({
            id: e.id,
            userId: ctx.user.id,
            amount: String(e.amount),
            currency: e.currency,
            amountMXN: String(e.amountMXN),
            exchangeRate: e.exchangeRate ? String(e.exchangeRate) : null,
            description: e.description,
            categoryId: e.categoryId,
            date: e.date,
            paymentMethod: e.paymentMethod,
            receiptImageUrl: e.receiptImageUrl ?? null,
          }))
        );
        return { success: true };
      }),
  }),

  // Procesamiento de recibos con IA (sin cambios)
  expenses: router({
    processReceipt: publicProcedure
      .input(
        z.object({
          imageBase64: z.string(),
          mimeType: z.string().default("image/jpeg"),
        })
      )
      .mutation(async ({ input }) => {
        try {
          // Upload image to S3 first
          const buffer = Buffer.from(input.imageBase64, "base64");
          const fileName = `receipts/${Date.now()}.jpg`;
          const { url } = await storagePut(fileName, buffer, input.mimeType);

          // Full URL for LLM
          const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
          const imageUrl = url.startsWith("http") ? url : `${baseUrl}${url}`;

          // Call LLM with image for OCR
          const response = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `Eres un asistente experto en analizar recibos y facturas. 
Extrae la información del recibo y devuelve un JSON con estos campos:
- amount: número (monto total del recibo, solo el número sin símbolo de moneda)
- description: string (nombre del establecimiento o descripción del gasto, máximo 50 caracteres)
- categoryId: string (una de: food, transport, home, health, entertainment, shopping, education, work, travel, tech, other)
- date: string (fecha en formato YYYY-MM-DD, si no se puede determinar usa la fecha de hoy)
- paymentMethod: string (uno de: cash, credit, debit - basado en si el recibo menciona efectivo, tarjeta de crédito o débito; si no se puede determinar usa cash)
- confidence: número del 0 al 1 indicando qué tan seguro estás de la extracción

Categorías disponibles:
- food: restaurantes, supermercados, comida, bebidas
- transport: gasolina, taxi, uber, transporte público, estacionamiento
- home: renta, servicios, agua, luz, gas, internet, muebles
- health: farmacia, médico, hospital, laboratorio
- entertainment: cine, streaming, juegos, conciertos
- shopping: ropa, tiendas departamentales, accesorios
- education: libros, cursos, colegiatura
- work: papelaría, herramientas, suministros de oficina
- travel: hotel, avión, turismo
- tech: electrónicos, gadgets, computadoras, teléfonos, software, suscripciones digitales (Netflix, Spotify, Adobe, etc.)
- other: cualquier otra cosa

Si no puedes leer el recibo claramente, devuelve los campos que puedas con confidence bajo.`,
              },
              {
                role: "user",
                content: [
                  { type: "text", text: "Analiza este recibo y extrae la información:" },
                  { type: "image_url", image_url: { url: imageUrl, detail: "high" } },
                ],
              },
            ],
            response_format: { type: "json_object" },
          });

          const content = response.choices[0].message.content;
          const parsed = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));

          return {
            amount: parsed.amount ? Number(parsed.amount) : null,
            description: parsed.description ?? null,
            categoryId: parsed.categoryId ?? null,
            date: parsed.date ?? new Date().toISOString().split("T")[0],
            paymentMethod: parsed.paymentMethod ?? "cash",
            confidence: parsed.confidence ?? 0.5,
            receiptImageUrl: url,
          };
        } catch (error) {
          console.error("Error processing receipt:", error);
          return {
            amount: null,
            description: null,
            categoryId: null,
            date: new Date().toISOString().split("T")[0],
            paymentMethod: "cash",
            confidence: 0,
            receiptImageUrl: null,
          };
        }
      }),
    processReceiptMultiple: publicProcedure
      .input(
        z.object({
          imageBase64: z.string(),
          mimeType: z.string().default("image/jpeg"),
        })
      )
      .mutation(async ({ input }) => {
        try {
          // Upload image to S3
          const buffer = Buffer.from(input.imageBase64, "base64");
          const fileName = `receipts/${Date.now()}.jpg`;
          const { url } = await storagePut(fileName, buffer, input.mimeType);
          const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
          const imageUrl = url.startsWith("http") ? url : `${baseUrl}${url}`;

          const response = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `Eres un asistente experto en analizar recibos y facturas con múltiples productos o servicios.
Analiza la imagen y extrae TODOS los gastos o ítems individuales que aparecen.
Devuelve un JSON con este formato exacto:
{
  "items": [
    {
      "amount": number,
      "description": string (nombre del producto/servicio, máximo 50 caracteres),
      "categoryId": string,
      "date": string (YYYY-MM-DD),
      "paymentMethod": string (cash/credit/debit)
    }
  ],
  "receiptTotal": number (total del recibo si aparece),
  "confidence": number (0-1)
}

Categorías disponibles:
- food: restaurantes, supermercados, comida, bebidas
- transport: gasolina, taxi, uber, transporte público, estacionamiento
- home: renta, servicios, agua, luz, gas, internet, muebles
- health: farmacia, médico, hospital, laboratorio
- entertainment: cine, streaming, juegos, conciertos
- shopping: ropa, tiendas departamentales, accesorios
- education: libros, cursos, colegiatura
- work: papelería, herramientas, suministros de oficina
- travel: hotel, avión, turismo
- tech: electrónicos, gadgets, computadoras, teléfonos, software, suscripciones digitales
- other: cualquier otra cosa

Si el recibo es de un solo establecimiento con múltiples productos, crea un ítem por cada producto.
Si es una foto con varios recibos distintos, crea un ítem por cada recibo.
Si solo hay un gasto, devuelve un array con un solo elemento.
El método de pago aplica igual para todos los ítems del mismo recibo.`,
              },
              {
                role: "user",
                content: [
                  { type: "text", text: "Analiza este recibo y extrae todos los gastos individuales:" },
                  { type: "image_url", image_url: { url: imageUrl, detail: "high" } },
                ],
              },
            ],
            response_format: { type: "json_object" },
          });

          const content = response.choices[0].message.content;
          const parsed = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));

          const today = new Date();
          const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

          const items = (parsed.items ?? []).map((item: any, idx: number) => ({
            id: `preview-${Date.now()}-${idx}`,
            amount: item.amount ? Number(item.amount) : 0,
            description: item.description ?? "",
            categoryId: item.categoryId ?? "other",
            date: item.date ?? todayStr,
            paymentMethod: item.paymentMethod ?? "cash",
          }));

          return {
            items,
            receiptTotal: parsed.receiptTotal ?? null,
            confidence: parsed.confidence ?? 0.5,
            receiptImageUrl: url,
          };
        } catch (error) {
          console.error("Error processing multi-receipt:", error);
          return { items: [], receiptTotal: null, confidence: 0, receiptImageUrl: null };
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
