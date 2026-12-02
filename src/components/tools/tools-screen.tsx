"use client";

/*
  TOOLS — the VIEW (layout only).
  Small one-off calculations. Chips at the top pick one tool at a time.

  Everything shown comes ready-made from the model (tools-model.ts).
  Words → src/content/en.json · look → src/components/ui + src/styles/tokens.css
  A redesign changes this file. It never imports the math, data or saved state directly.
*/
import { ArrowUpDown } from "lucide-react";
import { motion } from "motion/react";
import { useId } from "react";

import { copy, fill } from "@/lib/copy";
import { useToolsModel, type WeightUnit } from "./tools-model";

import { Chips } from "@/components/ui/chips";
import { Field, FieldLabel, Message } from "@/components/ui/field";
import { InfoTip, type TipKey } from "@/components/ui/info-tip";
import { MathDetails } from "@/components/ui/math-details";
import { NumberField } from "@/components/ui/number-field";
import { BigNumber, ResultPanel } from "@/components/ui/result-panel";
import { Segmented } from "@/components/ui/segmented";
import { SelectField } from "@/components/ui/select-field";

const t = copy.tools;

export function ToolsScreen() {
  const { model: m, actions: a } = useToolsModel();
  // Unique ids: Next.js can keep a hidden copy of this screen alive, and ids must never repeat
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  return (
    <>
      <Field>
        <FieldLabel id={id("pick")}>{t.pick}</FieldLabel>
        <Chips labelledBy={id("pick")} value={m.tool} onValueChange={a.pickTool} options={m.toolOptions} />
      </Field>

      {/* The chosen tool slides in, so you see the screen changed */}
      <motion.div
        key={m.tool}
        initial={{ opacity: 0.4, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      >
        {/* ---------- 1. Unit converter ---------- */}
        {m.tool === "convert" && (
          <ToolCard title={t.convert.title} tip={m.convert.ppmTip ? "ppm" : undefined} source={m.convert.source}>
            <Field>
              <FieldLabel htmlFor={id("conv")}>{t.convert.what}</FieldLabel>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <SelectField id={id("conv")} value={m.convert.conversionId} onChange={a.convert.pick} options={m.convert.conversionOptions} />
                </div>
                <button
                  type="button"
                  onClick={a.convert.swap}
                  aria-label={t.convert.swap}
                  className="grid size-[54px] flex-none cursor-pointer place-items-center rounded-control border-[1.5px] border-line text-accent transition-transform duration-200 hover:border-accent focus-visible:outline-2 focus-visible:outline-accent active:rotate-180"
                >
                  <ArrowUpDown aria-hidden="true" className="size-5" />
                </button>
              </div>
            </Field>
            <Field>
              <FieldLabel htmlFor={id("convVal")}>{t.convert.value}</FieldLabel>
              <NumberField
                id={id("convVal")}
                value={m.convert.input.text}
                onChange={a.convert.type}
                suffix={m.convert.from}
                invalid={m.convert.input.invalid}
                placeholder="0"
              />
            </Field>
            <ResultPanel ready={m.convert.result.value !== null} emptyText={`${m.convert.from} → ${m.convert.to}`}>
              {m.convert.result.value && <BigNumber value={m.convert.result.value} unit={m.convert.to} />}
            </ResultPanel>
            {m.convert.result.value && <MathDetails steps={m.convert.result.steps} />}
          </ToolCard>
        )}

        {/* ---------- 2. Per kg body weight → per day ---------- */}
        {m.tool === "perKg" && (
          <ToolCard title={t.perKg.title} subtitle={t.perKg.subtitle} source={m.perKg.source}>
            <Field>
              <FieldLabel htmlFor={id("amount")}>{t.perKg.amount}</FieldLabel>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <NumberField
                    id={id("amount")}
                    value={m.perKg.amount.text}
                    onChange={a.perKg.typeAmount}
                    invalid={m.perKg.amount.invalid}
                    placeholder="40"
                  />
                </div>
                <div className="w-[116px] flex-none">
                  <label htmlFor={id("unit")} className="sr-only">
                    {t.perKg.unit}
                  </label>
                  <SelectField id={id("unit")} value={m.perKg.unit} onChange={a.perKg.changeUnit} options={m.perKg.unitOptions} />
                </div>
              </div>
            </Field>
            <WeightField
              id={id("w")}
              label={t.perKg.weight}
              weight={m.perKg.weight}
              onValue={a.perKg.typeWeight}
              onUnit={a.perKg.changeWeightUnit}
            />
            <ResultPanel ready={m.perKg.result.value !== null} emptyText={t.perKg.subtitle}>
              {m.perKg.result.value && <BigNumber value={m.perKg.result.value} unit={m.perKg.resultUnit} />}
            </ResultPanel>
            {m.perKg.result.value && <MathDetails steps={m.perKg.result.steps} />}
            <Message tone="note">{t.perKg.trap}</Message>
          </ToolCard>
        )}

        {/* ---------- 3. g per 1000 kcal from grams + kcal ---------- */}
        {m.tool === "per1000" && (
          <ToolCard title={t.per1000.title} subtitle={t.per1000.subtitle} tip="nutrientDensity" source={m.per1000.source}>
            <div className="grid grid-cols-2 gap-x-3">
              <Field>
                <FieldLabel htmlFor={id("g")}>{t.per1000.grams}</FieldLabel>
                <NumberField
                  id={id("g")}
                  value={m.per1000.grams.text}
                  onChange={a.per1000.typeGrams}
                  suffix="g"
                  invalid={m.per1000.grams.invalid}
                  placeholder="20"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={id("k")}>{t.per1000.kcal}</FieldLabel>
                <NumberField
                  id={id("k")}
                  value={m.per1000.kcal.text}
                  onChange={a.per1000.typeKcal}
                  suffix="kcal"
                  invalid={m.per1000.kcal.invalid}
                  placeholder="500"
                />
              </Field>
            </div>
            <ResultPanel ready={m.per1000.result.value !== null} emptyText={t.per1000.subtitle}>
              {m.per1000.result.value && <BigNumber value={m.per1000.result.value} unit={t.per1000.result} />}
            </ResultPanel>
            {m.per1000.result.value && <MathDetails steps={m.per1000.result.steps} />}
          </ToolCard>
        )}

        {/* ---------- 4. Ideal body weight ---------- */}
        {m.tool === "ideal" && (
          <ToolCard title={t.ideal.title} subtitle={t.ideal.subtitle} tip="bcs" source={m.ideal.source}>
            <WeightField
              id={id("cw")}
              label={t.ideal.weight}
              weight={m.ideal.weight}
              onValue={a.ideal.typeWeight}
              onUnit={a.ideal.changeWeightUnit}
            />
            <Field>
              <FieldLabel htmlFor={id("bcs")}>{t.ideal.bcs}</FieldLabel>
              <SelectField id={id("bcs")} value={m.ideal.bcs} onChange={a.ideal.changeBcs} options={m.ideal.bcsOptions} />
            </Field>
            <Field>
              <div className="mb-2 flex items-center gap-1">
                <label htmlFor={id("bf")} className="font-semibold">
                  {t.ideal.bodyFat}
                </label>
                <InfoTip tip="leanMass" />
              </div>
              <NumberField
                id={id("bf")}
                value={m.ideal.bodyFat.text}
                onChange={a.ideal.typeBodyFat}
                suffix="%"
                invalid={m.ideal.bodyFat.invalid}
                placeholder={m.ideal.bodyFat.placeholder}
              />
              <Message>{t.ideal.bodyFatHelp}</Message>
            </Field>

            {m.ideal.atIdealNote ? (
              <Message tone="ideal">{m.ideal.atIdealNote}</Message>
            ) : (
              <>
                <p className="mb-1.5 font-semibold">{t.ideal.methodA}</p>
                <ResultPanel ready={m.ideal.methodA.value !== null} emptyText={t.ideal.subtitle}>
                  {m.ideal.methodA.value && (
                    <>
                      <BigNumber value={m.ideal.methodA.value} unit={m.ideal.resultUnit} />
                      {m.ideal.methodA.lose && <p className="mt-1.5 text-[15px] text-muted">{m.ideal.methodA.lose}</p>}
                      {m.ideal.methodA.loseKcal && <p className="text-[15px] text-muted">{m.ideal.methodA.loseKcal}</p>}
                    </>
                  )}
                </ResultPanel>
                {m.ideal.methodA.value && <MathDetails steps={m.ideal.methodA.steps} />}

                <p className="mt-4 mb-1.5 font-semibold">{t.ideal.methodB}</p>
                <ResultPanel ready={m.ideal.methodB.value !== null} emptyText={t.ideal.subtitle}>
                  {m.ideal.methodB.value && <BigNumber value={m.ideal.methodB.value} unit={m.ideal.resultUnit} small={m.ideal.methodB.isRange} />}
                </ResultPanel>
                {m.ideal.methodB.value && <MathDetails steps={m.ideal.methodB.steps} />}
                <Message tone="warn">{t.ideal.check}</Message>
                <Message>{t.ideal.estimate}</Message>
              </>
            )}
          </ToolCard>
        )}

        {/* ---------- 5. Puppy growth ---------- */}
        {m.tool === "growth" && (
          <ToolCard title={t.growth.title} subtitle={t.growth.subtitle} source={m.growth.source}>
            <WeightField
              id={id("gw")}
              label={t.growth.weight}
              weight={m.growth.weight}
              onValue={a.growth.typeWeight}
              onUnit={a.growth.changeWeightUnit}
            />
            <ResultPanel ready={m.growth.result.value !== null} emptyText={t.growth.subtitle}>
              {m.growth.result.value && <BigNumber value={m.growth.result.value} unit={t.growth.result} small />}
            </ResultPanel>
            {m.growth.result.value && <MathDetails steps={m.growth.result.steps} />}
          </ToolCard>
        )}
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
  weight,
  onValue,
  onUnit,
}: {
  id: string;
  label: string;
  weight: { text: string; unit: WeightUnit; invalid: boolean };
  onValue: (v: string) => void;
  onUnit: (u: WeightUnit) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-stretch gap-2">
        <NumberField id={id} value={weight.text} onChange={onValue} invalid={weight.invalid} size="short" placeholder="20" />
        <Segmented<WeightUnit>
          ariaLabel={copy.feed.step1.weightUnit}
          value={weight.unit}
          onValueChange={onUnit}
          options={[
            { value: "kg", label: "kg" },
            { value: "lb", label: "lb" },
          ]}
          className="flex-[0_0_116px]"
        />
      </div>
      {weight.invalid && <Message tone="error">{copy.food.input.numberError}</Message>}
    </Field>
  );
}
