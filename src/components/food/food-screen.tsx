"use client";

/*
  ANALYZE A FOOD — the VIEW (layout only).
  Inputs: the label (guaranteed analysis), extra nutrients, and what to compare with.
  Results: carbohydrate, energy, energy shares, dry matter, per 1000 kcal, AAFCO standard energy, Ca:P.

  Everything shown comes ready-made from the model (food-model.ts).
  Words → src/content/en.json · look → src/components/ui + src/styles/tokens.css
  A redesign changes this file. It never imports the math, data or saved state directly.
*/
import { X } from "lucide-react";
import { useId } from "react";

import { copy } from "@/lib/copy";
import { useFoodModel, type FoodForm, type FoodType, type Judgement, type Row, type Species } from "./food-model";

import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel, Message } from "@/components/ui/field";
import { InfoTip } from "@/components/ui/info-tip";
import { NumberField } from "@/components/ui/number-field";
import { ResultCard, ResultRow } from "@/components/ui/result-card";
import { Segmented } from "@/components/ui/segmented";
import { SelectField, TextField } from "@/components/ui/select-field";
import { StepCard } from "@/components/ui/step-card";

const t = copy.food;

export function FoodScreen() {
  const { model: m, actions: a } = useFoodModel();
  // Unique ids: Next.js can keep a hidden copy of this screen alive, and ids must never repeat
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  return (
    <>
      {/* ================= INPUT: the food ================= */}
      <StepCard step={1} id={id("food-title")} title={t.input.title} subtitle={t.input.subtitle}>
        <Field>
          <FieldLabel htmlFor={id("name")}>{t.input.name}</FieldLabel>
          <TextField id={id("name")} value={m.name} onChange={a.rename} placeholder={t.input.namePlaceholder} />
        </Field>

        <Field>
          <FieldLabel id={id("type")}>{t.input.type}</FieldLabel>
          <Segmented<FoodType>
            labelledBy={id("type")}
            value={m.type}
            onValueChange={a.changeType}
            options={[
              { value: "commercial", label: t.input.commercial, sub: t.input.commercialSub },
              { value: "homePrepared", label: t.input.homePrepared, sub: t.input.homePreparedSub },
            ]}
          />
        </Field>

        <Field>
          <FieldLabel id={id("form")}>{t.input.form}</FieldLabel>
          <Segmented<FoodForm>
            labelledBy={id("form")}
            value={m.form}
            onValueChange={a.changeForm}
            options={[
              { value: "dry", label: t.input.dry },
              { value: "moist", label: t.input.moist },
            ]}
          />
        </Field>

        <div className="mb-2 flex items-center gap-1">
          <span className="font-semibold">{t.input.ga}</span>
          <InfoTip tip="guaranteedAnalysis" />
        </div>
        <div className="grid grid-cols-2 gap-x-3">
          {m.basicFields.map((f) => (
            <Field key={f.key} className="mb-4">
              <div className="mb-2 flex items-center gap-1">
                <label htmlFor={id(f.key)} className="font-semibold">
                  {f.label}
                </label>
                {f.withAshTip && <InfoTip tip="ash" />}
              </div>
              <NumberField id={id(f.key)} value={f.value} onChange={(v) => a.typeValue(f.key, v)} suffix="%" invalid={f.invalid} placeholder="0" />
              {f.invalid && <Message tone="error">{t.input.numberError}</Message>}
            </Field>
          ))}
        </div>
        {m.ashHelp && <Message>{m.ashHelp}</Message>}

        <Field className="mt-4">
          <FieldLabel htmlFor={id("kcal")}>{t.input.labelEnergy}</FieldLabel>
          <NumberField
            id={id("kcal")}
            value={m.labelKcalText}
            onChange={a.typeLabelKcal}
            suffix="kcal/kg"
            placeholder="e.g. 3500"
            invalid={m.labelKcalInvalid}
          />
          <Message>{t.input.labelEnergyHelp}</Message>
        </Field>

        {/* Extra nutrients */}
        {m.addedFields.map((f) => (
          <Field key={f.key} className="mb-3">
            <FieldLabel htmlFor={id(f.key)}>{f.label}</FieldLabel>
            <div className="flex gap-2">
              <div className="flex-1">
                <NumberField
                  id={id(f.key)}
                  value={f.value}
                  onChange={(v) => a.typeValue(f.key, v)}
                  suffix={f.suffix}
                  invalid={f.invalid}
                  placeholder="0"
                />
              </div>
              <button
                type="button"
                onClick={() => a.removeNutrient(f.key)}
                aria-label={f.removeLabel}
                className="grid size-[54px] flex-none cursor-pointer place-items-center rounded-control border-[1.5px] border-line text-muted transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            {f.invalid && <Message tone="error">{t.input.numberError}</Message>}
          </Field>
        ))}
        {m.addOptions.length > 0 && (
          <Field className="mb-0">
            <label htmlFor={id("add")} className="sr-only">
              {t.input.add}
            </label>
            <SelectField id={id("add")} value="" onChange={a.addNutrient} placeholder={t.input.addPlaceholder} options={m.addOptions} />
            <Message>{t.input.addHelp}</Message>
          </Field>
        )}
      </StepCard>

      {/* ================= INPUT: compare with ================= */}
      <StepCard step={2} id={id("compare-title")} title={t.compare.title} subtitle={t.compare.subtitle}>
        <Field>
          <FieldLabel id={id("animal")}>{t.compare.animal}</FieldLabel>
          <Segmented<Species>
            labelledBy={id("animal")}
            value={m.species}
            onValueChange={a.changeSpecies}
            options={[
              { value: "dog", label: copy.feed.step1.dog },
              { value: "cat", label: copy.feed.step1.cat },
            ]}
          />
        </Field>
        <Field>
          <div className="mb-2 flex items-center gap-1">
            <label htmlFor={id("profile")} className="font-semibold">
              {t.compare.profile}
            </label>
            <InfoTip tip="fediaf" />
          </div>
          <SelectField id={id("profile")} value={m.profileId} onChange={a.changeProfile} options={m.profileOptions} />
          <Message>{t.compare.standardNote}</Message>
        </Field>
        <Field className="mb-0">
          <div className="mb-2 flex items-center gap-1">
            <label htmlFor={id("shares")} className="font-semibold">
              {t.compare.shares}
            </label>
            <InfoTip tip="energyShares" />
          </div>
          <SelectField id={id("shares")} value={m.sharesId} onChange={a.changeShares} options={m.sharesOptions} />
        </Field>
      </StepCard>

      {/* ================= RESULTS ================= */}
      <h2 className="mt-6 mb-3 text-[20px] font-bold">
        {t.results.title}
        {m.resultsFor && <span className="font-normal text-muted"> · {m.resultsFor}</span>}
      </h2>

      <ResultCard title={t.results.carb} tip="nfe" needs={m.carb.needs} steps={m.carb.steps}>
        {m.carb.value && (
          <>
            <BigValue value={m.carb.value} />
            {m.carb.warning && <Message tone="warn">{m.carb.warning}</Message>}
          </>
        )}
      </ResultCard>

      <ResultCard title={t.results.energy} tip="atwater" needs={m.energy.needs} steps={m.energy.steps}>
        {m.energy.estimateNote && <p className="mb-1 text-[15px] text-muted">{m.energy.estimateNote}</p>}
        <Rows rows={m.energy.rows} />
        <p className="mt-2 text-[15px] text-muted">{m.energy.usedNote}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {m.energy.level && <JudgementBadge {...m.energy.level} />}
          {m.energy.light && (
            <>
              <JudgementBadge {...m.energy.light} />
              <InfoTip tip="light" />
            </>
          )}
        </div>
      </ResultCard>

      <ResultCard title={t.results.shares} tip="caloricDistribution" needs={m.shares.needs} steps={m.shares.steps}>
        <Rows rows={m.shares.rows} />
        {m.shares.fit && (
          <div className="mt-2">
            <JudgementBadge {...m.shares.fit} />
          </div>
        )}
      </ResultCard>

      <ResultCard title={t.results.dm} tip="dryMatter" needs={m.dryMatter.needs} steps={m.dryMatter.steps}>
        <Rows rows={m.dryMatter.rows} />
        {m.dryMatter.warning && <Message tone="warn">{m.dryMatter.warning}</Message>}
      </ResultCard>

      <ResultCard title={t.results.density} tip="nutrientDensity" needs={m.density.needs} steps={m.density.steps}>
        <Rows rows={m.density.rows} />
        {m.density.sources && (
          <div className="mt-2 flex flex-wrap items-center gap-1 text-sm text-muted">
            <span>{m.density.sources.levels}</span>
            <InfoTip tip="levels" />
            <span>· {m.density.sources.standard}</span>
          </div>
        )}
        {m.density.emptyNote && <p className="mt-2 text-[15px] text-muted">{m.density.emptyNote}</p>}
      </ResultCard>

      <ResultCard title={t.results.aafco} tip="aafco" needs={m.aafco.needs} steps={m.aafco.steps}>
        <p className="mb-1 text-[15px] text-muted">{m.aafco.note}</p>
        <Rows rows={m.aafco.rows} />
      </ResultCard>

      <ResultCard title={t.results.caP} tip="caP" needs={m.caP.needs} steps={m.caP.steps}>
        {m.caP.value && (
          <>
            <BigValue value={m.caP.value} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {m.caP.badges.map((b) => (
                <JudgementBadge key={b.text} {...b} />
              ))}
            </div>
          </>
        )}
      </ResultCard>
    </>
  );
}

// ---------- Small pieces ----------

function BigValue({ value }: { value: string }) {
  return <p className="text-[32px] leading-tight font-[750] tracking-[-0.02em] tabular-nums">{value}</p>;
}

function JudgementBadge({ tone, text }: Judgement) {
  return <Badge tone={tone}>{text}</Badge>;
}

function Rows({ rows }: { rows: Row[] }) {
  return rows.map((r) => (
    <ResultRow key={r.key} label={r.label} value={r.value}>
      {r.badges.length > 0 && r.badges.map((b) => <JudgementBadge key={b.text} {...b} />)}
    </ResultRow>
  ));
}
