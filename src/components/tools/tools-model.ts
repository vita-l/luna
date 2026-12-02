/*
  TOOLS — the MODEL (no layout here).
  Reads the saved tool inputs, runs the math for each tool, and returns every
  value ready to show, plus the actions.
  The VIEW (tools-screen.tsx) only arranges it.
*/
import { energyData } from "@/data/energy";
import { toolsData } from "@/data/tools";
import { fmt, fmtPair, parseNumber, round } from "@/lib/calc/numbers";
import {
  convert,
  idealFromBodyFat,
  idealFromBodyFatRange,
  idealFromOverweight,
  per1000FromGrams,
  perKgToDay,
  puppyGrowth,
  smartDigits,
  weightLossEnergy,
} from "@/lib/calc/tools";
import type { MathStep } from "@/lib/calc/types";
import { copy, fill } from "@/lib/copy";
import { useToolsState, type ToolKey, type ToolsState } from "@/lib/state/tools-state";

export type { ToolKey };
export type WeightUnit = "kg" | "lb";

const t = copy.tools;
const lbPerKg = energyData.settings.lbPerKg;
const toolKeys: ToolKey[] = ["convert", "perKg", "per1000", "ideal", "growth"];
const perKgUnits = ["mg", "g", "µg", "IU", "mL", "kcal"];

type Options = { value: string; label: string }[];
/** A number box: what is typed, and whether it is wrong */
interface Input {
  text: string;
  invalid: boolean;
}
/** A weight box with its lb/kg toggle */
interface WeightInput extends Input {
  unit: WeightUnit;
}
/** A result: the big number (null while inputs are missing) and its math */
interface Result {
  value: string | null;
  steps: MathStep[];
}

export interface ToolsModel {
  tool: ToolKey;
  toolOptions: Options;
  convert: {
    source: string;
    /** Show the "ppm" tip next to the title */
    ppmTip: boolean;
    conversionId: string;
    conversionOptions: Options;
    from: string;
    to: string;
    input: Input;
    result: Result;
  };
  perKg: { source: string; amount: Input; unit: string; unitOptions: Options; weight: WeightInput; resultUnit: string; result: Result };
  per1000: { source: string; grams: Input; kcal: Input; result: Result };
  ideal: {
    source: string;
    weight: WeightInput;
    bcs: string;
    bcsOptions: Options;
    bodyFat: Input & { placeholder: string };
    /** "BCS 5 is the ideal weight" — when set, the two methods are hidden */
    atIdealNote: string | null;
    resultUnit: string;
    methodA: Result & { lose: string | null; loseKcal: string | null };
    methodB: Result & { isRange: boolean };
  };
  growth: { source: string; weight: WeightInput; result: Result };
}

/** A typed number that is usable (null when empty or not a positive number) */
function num(text: string): number | null {
  const n = parseNumber(text);
  return n !== null && !Number.isNaN(n) && n > 0 ? n : null;
}
function input(text: string): Input {
  const n = parseNumber(text);
  return { text, invalid: n !== null && (Number.isNaN(n) || n <= 0) };
}

/** Pounds → kg, with the step for "Show the math" */
function toKg(value: number, unit: WeightUnit): { kg: number; steps: MathStep[] } {
  if (unit === "kg") return { kg: value, steps: [] };
  const kg = round(value / lbPerKg, 2);
  return { kg, steps: [{ id: "lbToKg", lines: [{ lb: fmt(value, 2), factor: String(lbPerKg), kg: fmt(kg, 2) }] }] };
}

// ---------- 1. Unit converter (card 3) ----------
function convertModel(state: ToolsState): ToolsModel["convert"] {
  const c = toolsData.conversions.find((x) => x.id === state.convertId) ?? toolsData.conversions[0];
  const forward = state.convertDirection === "forward";
  const value = num(state.convertText);
  const r = value !== null ? convert(value, c, state.convertDirection) : null;
  const [from, to] = forward ? [c.from, c.to] : [c.to, c.from];
  return {
    source: c.source,
    ppmTip: c.id.startsWith("ppm"),
    conversionId: c.id,
    conversionOptions: toolsData.conversions.map((x) => ({ value: x.id, label: `${x.from} → ${x.to}` })),
    from,
    to,
    input: input(state.convertText),
    result: { value: r ? fmt(r.result, smartDigits(r.result)) : null, steps: r ? [r.step] : [] },
  };
}

// ---------- 2. Per kg body weight → per day (card 9) ----------
function perKgModel(state: ToolsState): ToolsModel["perKg"] {
  const amount = num(state.perKgAmountText);
  const weight = num(state.perKgWeightText);
  const w = weight !== null ? toKg(weight, state.perKgWeightUnit) : null;
  const r = amount !== null && w ? perKgToDay(amount, w.kg) : null;
  return {
    source: toolsData.perKgBodyWeight.source,
    amount: input(state.perKgAmountText),
    unit: state.perKgUnit,
    unitOptions: perKgUnits.map((u) => ({ value: u, label: u })),
    weight: { ...input(state.perKgWeightText), unit: state.perKgWeightUnit },
    resultUnit: `${state.perKgUnit} ${t.perKg.result}`,
    result: {
      value: r ? fmt(r.result, smartDigits(r.result)) : null,
      steps: r && w ? [...w.steps, { ...r.step, lines: r.step.lines.map((l) => ({ ...l, unit: state.perKgUnit })) }] : [],
    },
  };
}

// ---------- 3. g per 1000 kcal from grams + kcal (card 6) ----------
function per1000Model(state: ToolsState): ToolsModel["per1000"] {
  const g = num(state.gramsText);
  const k = num(state.kcalText);
  const r = g !== null && k !== null ? per1000FromGrams(g, k) : null;
  return {
    source: toolsData.per1000FromGrams.source,
    grams: input(state.gramsText),
    kcal: input(state.kcalText),
    result: { value: r ? fmt(r.result, 2) : null, steps: r ? [r.step] : [] },
  };
}

// ---------- 4. Ideal body weight (card 17) ----------
function idealModel(state: ToolsState): ToolsModel["ideal"] {
  const ti = t.ideal;
  const current = num(state.idealWeightText);
  const unit = state.idealUnit;
  const row = toolsData.bcsTable.rows.find((r) => r.bcs === state.bcs) ?? toolsData.bcsTable.rows[0];
  const atIdeal = row.overweight === 0;
  const measuredFat = num(state.bodyFatText);
  const share = toolsData.bodyFatMethod.leanShareOfIdeal;
  const withUnit = (steps: MathStep[]) => steps.map((s) => ({ ...s, lines: s.lines.map((l) => ({ ...l, unit })) }));

  // Method A: from the BCS table (% overweight)
  const a = current !== null && !atIdeal ? idealFromOverweight(current, row.overweight) : null;

  // Method B: from body fat (measured, or the range for this BCS)
  let b: { ideal: [number, number]; steps: MathStep[] } | null = null;
  if (current !== null && !atIdeal) {
    if (measuredFat !== null && measuredFat < 100) {
      const one = idealFromBodyFat(current, measuredFat, share);
      b = {
        ideal: [one.ideal, one.ideal],
        steps: [
          { id: "bfLean", lines: [one.lines.lean] },
          { id: "bfLeanKg", lines: [one.lines.leanKg] },
          { id: "bfDivide", titleVars: { share: String(share) }, lines: [one.lines.divide] },
        ],
      };
    } else {
      const range = idealFromBodyFatRange(current, row, share);
      b = { ideal: range.ideal, steps: range.steps.map((s) => (s.id === "bfDivide" ? { ...s, titleVars: { share: String(share) } } : s)) };
    }
  }

  // Weight to lose (method A) and the energy for it (kg × 7,700)
  const loseKg = a && current !== null ? round(current - a.ideal, 2) : null;
  const loseKgForEnergy = loseKg !== null ? (unit === "kg" ? loseKg : round(loseKg / lbPerKg, 2)) : null;
  const energy = loseKgForEnergy !== null ? weightLossEnergy(loseKgForEnergy, toolsData.weightLoss.kcalPerKg) : null;
  const perKg = fmt(toolsData.weightLoss.kcalPerKg);

  return {
    source: `${toolsData.bcsTable.source}; ${toolsData.bodyFatMethod.source}`,
    weight: { ...input(state.idealWeightText), unit },
    bcs: String(state.bcs),
    bcsOptions: toolsData.bcsTable.rows.map((r) => ({
      value: String(r.bcs),
      label: fill(ti.bcsOption, {
        bcs: r.bcs,
        fatLo: r.bodyFat[0],
        fatHi: r.bodyFat[1],
        over: r.overweight === 0 ? ti.ideal : fill(ti.overPct, { over: r.overweight }),
      }),
    })),
    bodyFat: { ...input(state.bodyFatText), placeholder: `${row.bodyFat[0]}` },
    atIdealNote: atIdeal ? fill(ti.atIdeal, { bcs: row.bcs }) : null,
    resultUnit: `${unit} ${ti.ideal}`,
    methodA: {
      value: a ? fmt(a.ideal, 2) : null,
      lose: loseKg !== null ? fill(ti.lose, { kg: `${fmt(loseKg, 2)} ${unit}` }) : null,
      loseKcal: energy ? fill(ti.loseKcal, { kcal: fmt(energy.kcal), perKg }) : null,
      steps: a ? [...withUnit(a.steps), ...(energy ? [{ ...energy.step, titleVars: { perKg } }] : [])] : [],
    },
    methodB: {
      value: b ? fmtPair(b.ideal, 2) : null,
      isRange: b !== null && b.ideal[0] !== b.ideal[1],
      steps: b ? withUnit(b.steps) : [],
    },
  };
}

// ---------- 5. Puppy growth (card 16) ----------
function growthModel(state: ToolsState): ToolsModel["growth"] {
  const weight = num(state.growthWeightText);
  const w = weight !== null ? toKg(weight, state.growthUnit) : null;
  const r = w ? puppyGrowth(w.kg, toolsData) : null;
  return {
    source: toolsData.puppyGrowth.source,
    weight: { ...input(state.growthWeightText), unit: state.growthUnit },
    result: { value: r ? fmtPair(r.range, 1) : null, steps: r && w ? [...w.steps, r.step] : [] },
  };
}

/** Pure: saved tool inputs → everything the screen shows. Tested without a browser. */
export function buildToolsModel(state: ToolsState): ToolsModel {
  return {
    tool: state.tool,
    toolOptions: toolKeys.map((k) => ({ value: k, label: t.names[k] })),
    convert: convertModel(state),
    perKg: perKgModel(state),
    per1000: per1000Model(state),
    ideal: idealModel(state),
    growth: growthModel(state),
  };
}

/** The model plus the actions, connected to the saved tool inputs. Used by the view. */
export function useToolsModel() {
  const { state, update } = useToolsState();
  const model = buildToolsModel(state);

  const actions = {
    pickTool: (v: string) => update({ tool: v as ToolKey }),
    convert: {
      pick: (v: string) => update({ convertId: v, convertDirection: "forward" }),
      swap: () => update((s) => ({ convertDirection: s.convertDirection === "forward" ? "back" : "forward" })),
      type: (v: string) => update({ convertText: v }),
    },
    perKg: {
      typeAmount: (v: string) => update({ perKgAmountText: v }),
      changeUnit: (v: string) => update({ perKgUnit: v }),
      typeWeight: (v: string) => update({ perKgWeightText: v }),
      changeWeightUnit: (u: WeightUnit) => update({ perKgWeightUnit: u }),
    },
    per1000: {
      typeGrams: (v: string) => update({ gramsText: v }),
      typeKcal: (v: string) => update({ kcalText: v }),
    },
    ideal: {
      typeWeight: (v: string) => update({ idealWeightText: v }),
      changeWeightUnit: (u: WeightUnit) => update({ idealUnit: u }),
      changeBcs: (v: string) => update({ bcs: Number(v) }),
      typeBodyFat: (v: string) => update({ bodyFatText: v }),
    },
    growth: {
      typeWeight: (v: string) => update({ growthWeightText: v }),
      changeWeightUnit: (u: WeightUnit) => update({ growthUnit: u }),
    },
  };

  return { model, actions };
}
