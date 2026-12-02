"use client";

/*
  TOOLS: small one-off calculations. Chips at the top pick one tool at a time.
  words → src/content/en.json (tools) · numbers → src/data/tools.ts · math → src/lib/calc/tools.ts
*/
import { ArrowUpDown } from "lucide-react";
import { motion } from "motion/react";
import { useId } from "react";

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
import { useToolsState, type ToolKey } from "@/lib/state/tools-state";

import { Chips } from "@/components/ui/chips";
import { Field, FieldLabel, Message } from "@/components/ui/field";
import { InfoTip, type TipKey } from "@/components/ui/info-tip";
import { MathDetails } from "@/components/ui/math-details";
import { NumberField } from "@/components/ui/number-field";
import { BigNumber, ResultPanel } from "@/components/ui/result-panel";
import { Segmented } from "@/components/ui/segmented";
import { SelectField } from "@/components/ui/select-field";

const t = copy.tools;
const lbPerKg = energyData.settings.lbPerKg;
const toolKeys: ToolKey[] = ["convert", "perKg", "per1000", "ideal", "growth"];

/** A typed number that is usable (null when empty or not a positive number) */
function num(text: string): number | null {
  const n = parseNumber(text);
  return n !== null && !Number.isNaN(n) && n > 0 ? n : null;
}
const isInvalid = (text: string) => {
  const n = parseNumber(text);
  return n !== null && (Number.isNaN(n) || n <= 0);
};

/** Pounds → kg, with the step for "Show the math" */
function toKg(value: number, unit: "kg" | "lb"): { kg: number; steps: MathStep[] } {
  if (unit === "kg") return { kg: value, steps: [] };
  const kg = round(value / lbPerKg, 2);
  return { kg, steps: [{ id: "lbToKg", lines: [{ lb: fmt(value, 2), factor: String(lbPerKg), kg: fmt(kg, 2) }] }] };
}

export function ToolsScreen() {
  const { state, update } = useToolsState();
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  return (
    <>
      <Field>
        <FieldLabel id={id("pick")}>{t.pick}</FieldLabel>
        <Chips
          labelledBy={id("pick")}
          value={state.tool}
          onValueChange={(v) => update({ tool: v as ToolKey })}
          options={toolKeys.map((k) => ({ value: k, label: t.names[k] }))}
        />
      </Field>

      {/* The chosen tool slides in, so you see the screen changed */}
      <motion.div
        key={state.tool}
        initial={{ opacity: 0.4, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      >
        {state.tool === "convert" && <ConvertTool id={id} />}
        {state.tool === "perKg" && <PerKgTool id={id} />}
        {state.tool === "per1000" && <Per1000Tool id={id} />}
        {state.tool === "ideal" && <IdealTool id={id} />}
        {state.tool === "growth" && <GrowthTool id={id} />}
      </motion.div>
    </>
  );
}

// ---------- Shared frame for one tool ----------
function ToolCard({
  title,
  subtitle,
  tip,
  source,
  children,
}: {
  title: string;
  subtitle?: string;
  tip?: TipKey;
  source: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-4 rounded-card border border-line bg-card px-4 py-5 shadow-card">
      <div className="mb-1 flex items-center gap-1">
        <h2 className="m-0 text-[20px] font-bold">{title}</h2>
        {tip && <InfoTip tip={tip} />}
      </div>
      {subtitle && <p className="mb-[18px] text-base text-muted">{subtitle}</p>}
      {children}
      <p className="mt-3 text-sm text-muted">{fill(t.source, { source })}</p>
    </section>
  );
}

/** Number box + lb/kg toggle (same pattern as Feed) */
function WeightField({
  id,
  label,
  value,
  unit,
  onValue,
  onUnit,
}: {
  id: string;
  label: string;
  value: string;
  unit: "kg" | "lb";
  onValue: (v: string) => void;
  onUnit: (u: "kg" | "lb") => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-stretch gap-2">
        <NumberField id={id} value={value} onChange={onValue} invalid={isInvalid(value)} size="short" placeholder="20" />
        <Segmented<"kg" | "lb">
          ariaLabel={copy.feed.step1.weightUnit}
          value={unit}
          onValueChange={onUnit}
          options={[
            { value: "kg", label: "kg" },
            { value: "lb", label: "lb" },
          ]}
          className="flex-[0_0_116px]"
        />
      </div>
      {isInvalid(value) && <Message tone="error">{copy.food.input.numberError}</Message>}
    </Field>
  );
}

// ---------- 1. Unit converter (card 3) ----------
function ConvertTool({ id }: { id: (n: string) => string }) {
  const { state, update } = useToolsState();
  const c = toolsData.conversions.find((x) => x.id === state.convertId) ?? toolsData.conversions[0];
  const forward = state.convertDirection === "forward";
  const value = num(state.convertText);
  const r = value !== null ? convert(value, c, state.convertDirection) : null;
  const [from, to] = forward ? [c.from, c.to] : [c.to, c.from];

  return (
    <ToolCard title={t.convert.title} tip={c.id.startsWith("ppm") ? "ppm" : undefined} source={c.source}>
      <Field>
        <FieldLabel htmlFor={id("conv")}>{t.convert.what}</FieldLabel>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <SelectField
              id={id("conv")}
              value={c.id}
              onChange={(v) => update({ convertId: v, convertDirection: "forward" })}
              options={toolsData.conversions.map((x) => ({ value: x.id, label: `${x.from} → ${x.to}` }))}
            />
          </div>
          <button
            type="button"
            onClick={() => update({ convertDirection: forward ? "back" : "forward" })}
            aria-label={t.convert.swap}
            className="grid size-[54px] flex-none cursor-pointer place-items-center rounded-control border-[1.5px] border-line text-accent transition-transform duration-200 hover:border-accent focus-visible:outline-2 focus-visible:outline-accent active:rotate-180"
          >
            <ArrowUpDown aria-hidden="true" className="size-5" />
          </button>
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor={id("convVal")}>{t.convert.value}</FieldLabel>
        <NumberField id={id("convVal")} value={state.convertText} onChange={(v) => update({ convertText: v })} suffix={from} invalid={isInvalid(state.convertText)} placeholder="0" />
      </Field>
      <ResultPanel ready={!!r} emptyText={`${from} → ${to}`}>
        {r && <BigNumber value={fmt(r.result, smartDigits(r.result))} unit={to} />}
      </ResultPanel>
      {r && <MathDetails steps={[r.step]} />}
    </ToolCard>
  );
}

// ---------- 2. Per kg body weight → per day (card 9) ----------
const perKgUnits = ["mg", "g", "µg", "IU", "mL", "kcal"];

function PerKgTool({ id }: { id: (n: string) => string }) {
  const { state, update } = useToolsState();
  const amount = num(state.perKgAmountText);
  const weight = num(state.perKgWeightText);
  const w = weight !== null ? toKg(weight, state.perKgWeightUnit) : null;
  const r = amount !== null && w ? perKgToDay(amount, w.kg) : null;
  const steps: MathStep[] = r && w ? [...w.steps, { ...r.step, lines: r.step.lines.map((l) => ({ ...l, unit: state.perKgUnit })) }] : [];

  return (
    <ToolCard title={t.perKg.title} subtitle={t.perKg.subtitle} source={toolsData.perKgBodyWeight.source}>
      <Field>
        <FieldLabel htmlFor={id("amount")}>{t.perKg.amount}</FieldLabel>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <NumberField id={id("amount")} value={state.perKgAmountText} onChange={(v) => update({ perKgAmountText: v })} invalid={isInvalid(state.perKgAmountText)} placeholder="40" />
          </div>
          <div className="w-[116px] flex-none">
            <label htmlFor={id("unit")} className="sr-only">
              {t.perKg.unit}
            </label>
            <SelectField id={id("unit")} value={state.perKgUnit} onChange={(v) => update({ perKgUnit: v })} options={perKgUnits.map((u) => ({ value: u, label: u }))} />
          </div>
        </div>
      </Field>
      <WeightField
        id={id("w")}
        label={t.perKg.weight}
        value={state.perKgWeightText}
        unit={state.perKgWeightUnit}
        onValue={(v) => update({ perKgWeightText: v })}
        onUnit={(u) => update({ perKgWeightUnit: u })}
      />
      <ResultPanel ready={!!r} emptyText={t.perKg.subtitle}>
        {r && <BigNumber value={fmt(r.result, smartDigits(r.result))} unit={`${state.perKgUnit} ${t.perKg.result}`} />}
      </ResultPanel>
      {r && <MathDetails steps={steps} />}
      <Message tone="note">{t.perKg.trap}</Message>
    </ToolCard>
  );
}

// ---------- 3. g per 1000 kcal from grams + kcal (card 6) ----------
function Per1000Tool({ id }: { id: (n: string) => string }) {
  const { state, update } = useToolsState();
  const g = num(state.gramsText);
  const k = num(state.kcalText);
  const r = g !== null && k !== null ? per1000FromGrams(g, k) : null;
  return (
    <ToolCard title={t.per1000.title} subtitle={t.per1000.subtitle} tip="nutrientDensity" source={toolsData.per1000FromGrams.source}>
      <div className="grid grid-cols-2 gap-x-3">
        <Field>
          <FieldLabel htmlFor={id("g")}>{t.per1000.grams}</FieldLabel>
          <NumberField id={id("g")} value={state.gramsText} onChange={(v) => update({ gramsText: v })} suffix="g" invalid={isInvalid(state.gramsText)} placeholder="20" />
        </Field>
        <Field>
          <FieldLabel htmlFor={id("k")}>{t.per1000.kcal}</FieldLabel>
          <NumberField id={id("k")} value={state.kcalText} onChange={(v) => update({ kcalText: v })} suffix="kcal" invalid={isInvalid(state.kcalText)} placeholder="500" />
        </Field>
      </div>
      <ResultPanel ready={!!r} emptyText={t.per1000.subtitle}>
        {r && <BigNumber value={fmt(r.result, 2)} unit={t.per1000.result} />}
      </ResultPanel>
      {r && <MathDetails steps={[r.step]} />}
    </ToolCard>
  );
}

// ---------- 4. Ideal body weight (card 17) ----------
function IdealTool({ id }: { id: (n: string) => string }) {
  const { state, update } = useToolsState();
  const ti = t.ideal;
  const current = num(state.idealWeightText);
  const unit = state.idealUnit;
  const row = toolsData.bcsTable.rows.find((r) => r.bcs === state.bcs) ?? toolsData.bcsTable.rows[0];
  const atIdeal = row.overweight === 0;
  const measuredFat = num(state.bodyFatText);
  const share = toolsData.bodyFatMethod.leanShareOfIdeal;
  const withUnit = (steps: MathStep[]) => steps.map((s) => ({ ...s, lines: s.lines.map((l) => ({ ...l, unit })) }));

  const a = current !== null && !atIdeal ? idealFromOverweight(current, row.overweight) : null;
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

  return (
    <ToolCard title={ti.title} subtitle={ti.subtitle} tip="bcs" source={`${toolsData.bcsTable.source}; ${toolsData.bodyFatMethod.source}`}>
      <WeightField
        id={id("cw")}
        label={ti.weight}
        value={state.idealWeightText}
        unit={unit}
        onValue={(v) => update({ idealWeightText: v })}
        onUnit={(u) => update({ idealUnit: u })}
      />
      <Field>
        <FieldLabel htmlFor={id("bcs")}>{ti.bcs}</FieldLabel>
        <SelectField
          id={id("bcs")}
          value={String(state.bcs)}
          onChange={(v) => update({ bcs: Number(v) })}
          options={toolsData.bcsTable.rows.map((r) => ({
            value: String(r.bcs),
            label: fill(ti.bcsOption, {
              bcs: r.bcs,
              fatLo: r.bodyFat[0],
              fatHi: r.bodyFat[1],
              over: r.overweight === 0 ? ti.ideal : fill(ti.overPct, { over: r.overweight }),
            }),
          }))}
        />
      </Field>
      <Field>
        <div className="mb-2 flex items-center gap-1">
          <label htmlFor={id("bf")} className="font-semibold">
            {ti.bodyFat}
          </label>
          <InfoTip tip="leanMass" />
        </div>
        <NumberField id={id("bf")} value={state.bodyFatText} onChange={(v) => update({ bodyFatText: v })} suffix="%" invalid={isInvalid(state.bodyFatText)} placeholder={`${row.bodyFat[0]}`} />
        <Message>{ti.bodyFatHelp}</Message>
      </Field>

      {atIdeal ? (
        <Message tone="ideal">{fill(ti.atIdeal, { bcs: row.bcs })}</Message>
      ) : (
        <>
          <p className="mb-1.5 font-semibold">{ti.methodA}</p>
          <ResultPanel ready={!!a} emptyText={ti.subtitle}>
            {a && (
              <>
                <BigNumber value={fmt(a.ideal, 2)} unit={`${unit} ${ti.ideal}`} />
                {loseKg !== null && <p className="mt-1.5 text-[15px] text-muted">{fill(ti.lose, { kg: `${fmt(loseKg, 2)} ${unit}` })}</p>}
                {energy && (
                  <p className="text-[15px] text-muted">
                    {fill(ti.loseKcal, { kcal: fmt(energy.kcal), perKg: fmt(toolsData.weightLoss.kcalPerKg) })}
                  </p>
                )}
              </>
            )}
          </ResultPanel>
          {a && (
            <MathDetails
              steps={[
                ...withUnit(a.steps),
                ...(energy
                  ? [{ ...energy.step, titleVars: { perKg: fmt(toolsData.weightLoss.kcalPerKg) } }]
                  : []),
              ]}
            />
          )}

          <p className="mt-4 mb-1.5 font-semibold">{ti.methodB}</p>
          <ResultPanel ready={!!b} emptyText={ti.subtitle}>
            {b && <BigNumber value={fmtPair(b.ideal, 2)} unit={`${unit} ${ti.ideal}`} small={b.ideal[0] !== b.ideal[1]} />}
          </ResultPanel>
          {b && <MathDetails steps={withUnit(b.steps)} />}
          <Message tone="warn">{ti.check}</Message>
          <Message>{ti.estimate}</Message>
        </>
      )}
    </ToolCard>
  );
}

// ---------- 5. Puppy growth (card 16) ----------
function GrowthTool({ id }: { id: (n: string) => string }) {
  const { state, update } = useToolsState();
  const weight = num(state.growthWeightText);
  const w = weight !== null ? toKg(weight, state.growthUnit) : null;
  const r = w ? puppyGrowth(w.kg, toolsData) : null;
  return (
    <ToolCard title={t.growth.title} subtitle={t.growth.subtitle} source={toolsData.puppyGrowth.source}>
      <WeightField
        id={id("gw")}
        label={t.growth.weight}
        value={state.growthWeightText}
        unit={state.growthUnit}
        onValue={(v) => update({ growthWeightText: v })}
        onUnit={(u) => update({ growthUnit: u })}
      />
      <ResultPanel ready={!!r} emptyText={t.growth.subtitle}>
        {r && <BigNumber value={fmtPair(r.range, 1)} unit={t.growth.result} small />}
      </ResultPanel>
      {r && w && <MathDetails steps={[...w.steps, r.step]} />}
    </ToolCard>
  );
}
