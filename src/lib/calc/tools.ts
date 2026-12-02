/*
  TOOLS (cheat sheet cards 3, 6, 9, 16, 17)
  Small one-off calculations. Each returns the answer and the steps for "Show the math".
*/
import type { BcsRow, Conversion, ToolsData } from "@/lib/data/tools-schema";
import { fmt, round } from "./numbers";
import type { MathStep } from "./types";

/** Enough decimals for small numbers, few for big ones: 3,237.5 · 1.674 · 0.03 */
export function smartDigits(n: number): number {
  const a = Math.abs(n);
  return a >= 1000 ? 1 : a >= 100 ? 2 : a >= 1 ? 3 : 6;
}
const smart = (n: number) => fmt(n, smartDigits(n));

// ---------- Unit converter (card 3) ----------
export type Direction = "forward" | "back";

export function convert(value: number, c: Conversion, direction: Direction) {
  const multiply = direction === "forward" ? !c.showAsDivide : !!c.showAsDivide;
  const raw = multiply ? value * c.factor : value / c.factor;
  const result = round(raw, smartDigits(raw));
  const [from, to] = direction === "forward" ? [c.from, c.to] : [c.to, c.from];
  const step: MathStep = {
    id: "convert",
    lines: [{ value: smart(value), from, op: multiply ? "×" : "÷", factor: fmt(c.factor, 4), result: smart(result), to }],
  };
  return { result, from, to, step };
}

// ---------- Per kg body weight → per day (card 9) ----------
export function perKgToDay(amountPerKg: number, kg: number) {
  const result = round(amountPerKg * kg, smartDigits(amountPerKg * kg));
  return { result, step: { id: "perKgDay", lines: [{ amount: smart(amountPerKg), kg: fmt(kg, 2), result: smart(result) }] } as MathStep };
}

// ---------- g per 1000 kcal from grams + kcal (card 6) ----------
export function per1000FromGrams(grams: number, kcal: number) {
  const ratio = round(grams / kcal, 6);
  const result = round(ratio * 1000, 2);
  return {
    result,
    step: { id: "per1000Grams", lines: [{ grams: smart(grams), kcal: smart(kcal), ratio: fmt(ratio, 6), result: fmt(result, 2) }] } as MathStep,
  };
}

// ---------- Ideal body weight (card 17) ----------
/** Method A: current weight ÷ (1 + % overweight ÷ 100) */
export function idealFromOverweight(current: number, overweight: number) {
  const multiplier = round(1 + overweight / 100, 2);
  const ideal = round(current / multiplier, 2);
  return {
    ideal,
    steps: [
      { id: "idealMultiplier", lines: [{ pct: String(overweight), multiplier: fmt(multiplier, 2) }] },
      { id: "idealDivide", lines: [{ current: fmt(current, 2), multiplier: fmt(multiplier, 2), ideal: fmt(ideal, 2) }] },
    ] as MathStep[],
  };
}

/** Method B (corrected footnote): current × (100 − % body fat) ÷ 100 ÷ 0.8 */
export function idealFromBodyFat(current: number, bodyFat: number, leanShare: number) {
  const leanPct = round(100 - bodyFat, 2);
  const lean = round((current * leanPct) / 100, 2);
  const ideal = round(lean / leanShare, 2);
  return {
    ideal,
    lines: {
      lean: { bf: fmt(bodyFat, 2), leanPct: fmt(leanPct, 2) },
      leanKg: { current: fmt(current, 2), leanPct: fmt(leanPct, 2), lean: fmt(lean, 2) },
      divide: { lean: fmt(lean, 2), share: String(leanShare), ideal: fmt(ideal, 2) },
    },
  };
}

/** Body fat range for a BCS → ideal weight range (more fat → lower ideal weight) */
export function idealFromBodyFatRange(current: number, row: BcsRow, leanShare: number) {
  const fromLow = idealFromBodyFat(current, row.bodyFat[0], leanShare);
  const fromHigh = idealFromBodyFat(current, row.bodyFat[1], leanShare);
  const steps: MathStep[] = [
    { id: "bfLean", range: true, lines: [fromLow.lines.lean, fromHigh.lines.lean] },
    { id: "bfLeanKg", range: true, lines: [fromLow.lines.leanKg, fromHigh.lines.leanKg] },
    { id: "bfDivide", range: true, lines: [fromLow.lines.divide, fromHigh.lines.divide] },
  ];
  // Low end of the range = the most body fat
  return { ideal: [fromHigh.ideal, fromLow.ideal] as [number, number], steps };
}

/** Energy to lose the extra weight: about 7,700 kcal per kg */
export function weightLossEnergy(kgToLose: number, kcalPerKg: number) {
  const kcal = Math.round(kgToLose * kcalPerKg);
  return { kcal, step: { id: "lossKcal", lines: [{ kg: fmt(kgToLose, 2), perKg: fmt(kcalPerKg), kcal: fmt(kcal) }] } as MathStep };
}

// ---------- Puppy growth (card 16) ----------
export function puppyGrowth(adultKg: number, data: ToolsData) {
  const [lo, hi] = data.puppyGrowth.gPerDayPerKg;
  const range: [number, number] = [round(lo * adultKg, 1), round(hi * adultKg, 1)];
  return {
    range,
    step: {
      id: "growth",
      range: true,
      lines: [
        { g: String(lo), kg: fmt(adultKg, 2), result: fmt(range[0], 1) },
        { g: String(hi), kg: fmt(adultKg, 2), result: fmt(range[1], 1) },
      ],
    } as MathStep,
  };
}
