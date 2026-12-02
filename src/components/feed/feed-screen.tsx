"use client";

/*
  FEED MY PET — the VIEW (layout only).
  Step 1: daily calorie needs · Step 2: daily food amount.

  Everything shown comes ready-made from the model (feed-model.ts).
  Words → src/content/en.json · look → src/components/ui + src/styles/tokens.css
  A redesign changes this file. It never imports the math, data or saved state directly.
*/
import { AnimatePresence, motion } from "motion/react";
import { useId } from "react";

import { copy } from "@/lib/copy";
import { useFeedModel, type MealsValue, type Method, type Species, type Unit } from "./feed-model";

import { Chips } from "@/components/ui/chips";
import { Field, FieldLabel, Message } from "@/components/ui/field";
import { MathDetails } from "@/components/ui/math-details";
import { NumberField } from "@/components/ui/number-field";
import { OptionGroup } from "@/components/ui/option-group";
import { BigNumber, ResultPanel } from "@/components/ui/result-panel";
import { RichText } from "@/components/ui/rich-text";
import { Segmented } from "@/components/ui/segmented";
import { StepCard } from "@/components/ui/step-card";

const t = copy.feed;

export function FeedScreen() {
  const { model: m, actions: a } = useFeedModel();
  // Unique ids: Next.js can keep a hidden copy of this screen alive, and ids must never repeat
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  return (
    <>
      {/* ================= STEP 1: calories ================= */}
      <StepCard step={1} id={id("s1-title")} title={t.step1.title} subtitle={t.step1.subtitle}>
        <Field>
          <FieldLabel id={id("method-label")}>{t.step1.method}</FieldLabel>
          <Segmented<Method>
            labelledBy={id("method-label")}
            value={m.method}
            onValueChange={a.changeMethod}
            options={[
              { value: "factor", label: t.step1.methodFactor, sub: t.step1.methodFactorSub },
              { value: "k", label: t.step1.methodK, sub: t.step1.methodKSub },
            ]}
          />
          {m.kDescription && <Message>{m.kDescription}</Message>}
        </Field>

        <Field>
          <FieldLabel id={id("animal-label")}>{t.step1.animal}</FieldLabel>
          <Segmented<Species>
            labelledBy={id("animal-label")}
            value={m.species}
            onValueChange={a.changeSpecies}
            options={[
              { value: "dog", label: t.step1.dog },
              { value: "cat", label: t.step1.cat },
            ]}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={id("weight")}>{m.weightLabel}</FieldLabel>
          <div className="flex items-stretch gap-2">
            <NumberField
              id={id("weight")}
              value={m.weightText}
              onChange={a.typeWeight}
              placeholder={t.step1.weightPlaceholder}
              invalid={m.weightInvalid}
              describedBy={`${id("weight-note")} ${id("weight-msg")}`}
              size="short"
            />
            <Segmented<Unit>
              ariaLabel={t.step1.weightUnit}
              value={m.unit}
              onValueChange={a.changeUnit}
              options={[
                { value: "lb", label: "lb" },
                { value: "kg", label: "kg" },
              ]}
              className="flex-[0_0_116px]"
            />
          </div>
          {m.conversionNote && <Message id={id("weight-note")}>{m.conversionNote}</Message>}
          {m.weightInvalid && (
            <Message id={id("weight-msg")} tone="error">
              {t.step1.weightError}
            </Message>
          )}
          {m.showIdealNote && (
            <Message tone="ideal">
              <RichText text={t.step1.idealNote} />
            </Message>
          )}
        </Field>

        {m.showStages && (
          <Field>
            <FieldLabel id={id("stage-label")}>{t.step1.lifeStage}</FieldLabel>
            <Chips labelledBy={id("stage-label")} value={m.stageValue} onValueChange={a.changeStage} options={m.stageOptions} />
          </Field>
        )}

        <Field>
          <FieldLabel id={id("q2-label")} hidden={!m.question}>
            {m.question ?? t.step1.chooseOne}
          </FieldLabel>
          {m.stageNote && <Message tone="note">{m.stageNote}</Message>}
          <OptionGroup
            key={m.optionsKey}
            labelledBy={id("q2-label")}
            items={m.options}
            tiles={m.optionsAsTiles}
            value={m.optionValue}
            onValueChange={a.pickOption}
          />
        </Field>

        <ResultPanel ready={m.calories.ready} emptyText={m.calories.emptyText}>
          <BigNumber value={m.calories.value} unit={t.step1.unitKcalDay} small={m.calories.isRange} />
          <p className="mt-1.5 text-[15px] text-muted">{m.calories.summary}</p>
        </ResultPanel>

        <Reveal show={m.calories.ready}>
          <MathDetails steps={m.caloriesMath.steps} formula={m.caloriesMath.formula} formulaKey={m.caloriesMath.formulaKey} />
        </Reveal>
      </StepCard>

      {/* ================= STEP 2: food ================= */}
      <StepCard step={2} id={id("s2-title")} title={t.step2.title} subtitle={t.step2.subtitle}>
        <Field>
          <FieldLabel htmlFor={id("density")}>{t.step2.energy}</FieldLabel>
          <NumberField
            id={id("density")}
            value={m.densityText}
            onChange={a.typeDensity}
            placeholder={t.step2.energyPlaceholder}
            suffix={t.step2.energySuffix}
            invalid={m.densityInvalid}
            describedBy={`${id("density-help")} ${id("density-msg")}`}
          />
          <Message id={id("density-help")}>
            <RichText text={t.step2.energyHelp} />
          </Message>
          {m.densityInvalid && (
            <Message id={id("density-msg")} tone="error">
              {t.step2.energyError}
            </Message>
          )}
          {m.densityLowWarning && (
            <Message id={id("density-msg")} tone="warn">
              {t.step2.energyLowWarn}
            </Message>
          )}
        </Field>

        <Field>
          <FieldLabel id={id("meals-label")}>{t.step2.meals}</FieldLabel>
          <Segmented<MealsValue>
            labelledBy={id("meals-label")}
            value={m.meals}
            onValueChange={a.changeMeals}
            options={[
              { value: "1", label: t.step2.mealsNo },
              { value: "2", label: t.step2.meals2 },
              { value: "3", label: t.step2.meals3 },
            ]}
          />
        </Field>

        <ResultPanel ready={m.food.ready} emptyText={m.food.emptyText}>
          <BigNumber value={m.food.value} unit={t.step2.unitGramsDay} small={m.food.isRange} />
          {m.food.perMeal && (
            <p className="mt-2.5 text-[18px] font-semibold">
              <RichText text={m.food.perMeal} />
            </p>
          )}
          <p className="mt-1.5 text-[15px] text-muted">{m.food.summary}</p>
        </ResultPanel>

        <Reveal show={m.food.ready}>
          <MathDetails steps={m.foodMath.steps} />
        </Reveal>
      </StepCard>
    </>
  );
}

/** Fades "Show the math" in when a result is ready, and out when it isn't */
function Reveal({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
