/* THE DATA CHECKER for src/data/tools.ts */
import { z } from "zod";

export const conversionSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  /** from × factor = to (going back: ÷ factor) */
  factor: z.number().positive(),
  /** Show it as "÷ 10 000" instead of "× 0.0001" */
  showAsDivide: z.boolean().optional(),
  source: z.string().min(1),
});

export const bcsRowSchema = z.object({
  bcs: z.number().int().min(1).max(9),
  bodyFat: z.tuple([z.number(), z.number()]),
  /** % over the ideal weight (0 = ideal) */
  overweight: z.number().nonnegative(),
});

export const toolsDataSchema = z.object({
  conversions: z.array(conversionSchema).min(1),
  bcsTable: z.object({ rows: z.array(bcsRowSchema).min(1), source: z.string() }),
  bodyFatMethod: z.object({ leanShareOfIdeal: z.number().positive().max(1), source: z.string(), check: z.string() }),
  weightLoss: z.object({ kcalPerKg: z.number().positive(), kcalPerLb: z.number().positive(), source: z.string() }),
  puppyGrowth: z.object({ gPerDayPerKg: z.tuple([z.number(), z.number()]), source: z.string() }),
  perKgBodyWeight: z.object({ source: z.string() }),
  per1000FromGrams: z.object({ source: z.string() }),
});

export type Conversion = z.infer<typeof conversionSchema>;
export type ToolsData = z.infer<typeof toolsDataSchema>;
export type BcsRow = z.infer<typeof bcsRowSchema>;
