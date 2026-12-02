/*
  FEED MY PET — the MODEL (no layout here).
  It reads what the user picked and typed, runs the math, and returns
  everything the screen shows, ready to display, plus the actions.
  The VIEW (feed-screen.tsx) only arranges it. A redesign changes the view, not this file.
*/
import { useState } from "react";

import { energyData } from "@/data/energy";
import { calcEnergy, formulaFor } from "@/lib/calc/energy";
import { calcFood } from "@/lib/calc/food";
import { fmt, fmtFactor, fmtPair } from "@/lib/calc/numbers";
import type { MathStep, Method, Unit } from "@/lib/calc/types";
import { convertWeight, type ConversionNote } from "@/lib/calc/weight";
import { copy, fill } from "@/lib/copy";
import type { Species } from "@/lib/data/energy-schema";
import { autoChoiceIndex, defaultStageId, selectionFor, choicesFor, usableStages } from "@/lib/data/energy-select";
import { useFeedState, type FeedState } from "@/lib/state/feed-state";
import type { OptionItem } from "@/components/ui/option-group";

export type { Method, Species, Unit };
export type MealsValue = "1" | "2" | "3";

const t = copy.feed;
const data = energyData;

export interface FeedModel {
  // What is picked or typed
  method: Method;
  species: Species;
  unit: Unit;
  weightText: string;
  densityText: string;
  meals: MealsValue;

  // Step 1: inputs
  isK: boolean;
  /** Shown under the method toggle for method 2 (the NRC source) */
  kDescription: string | null;
  /** "Body weight" or "Ideal body weight" */
  weightLabel: string;
  weightInvalid: boolean;
  /** "22 lb ÷ 2.2 = 10 kg", right after a switch */
  conversionNote: string | null;
  showIdealNote: boolean;
  showStages: boolean;
  stageValue: string;
  stageOptions: { value: string; label: string }[];
  /** The title of question 2, or null when it is hidden */
  question: string | null;
  stageNote: string | null;
  /** Changes when the list of options changes (so the list starts fresh) */
  optionsKey: string;
  options: OptionItem[];
  optionsAsTiles: boolean;
  optionValue: string | null;

  // Step 1: result
  calories: { ready: boolean; emptyText: string; value: string; isRange: boolean; summary: string };
  caloriesMath: { steps: MathStep[]; formula: string; formulaKey: string | null };

  // Step 2
  densityInvalid: boolean;
  densityLowWarning: boolean;
  food: { ready: boolean; emptyText: string; value: string; isRange: boolean; perMeal: string | null; summary: string };
  foodMath: { steps: MathStep[] };
}

/** Pure: saved state (+ the conversion note) → everything the screen shows. Tested without a browser. */
export function buildFeedModel(state: FeedState, note: ConversionNote | null = null): FeedModel {
  const { method, species, unit, weightText, lastConversion, stageId, choiceIndex, kIndex, densityText, meals } = state;
  const { stage, choice, kChoice } = selectionFor(data, state);
  const choices = choicesFor(data, species, stage);
  const kChoices = data.kMethod[species];
  const isK = method === "k";
  const picked = isK ? kChoice : choice;
  const ideal = !isK && !!choice?.idealWeight;

  const energy = calcEnergy({ data, species, method, unit, weightText, lastConversion, choice, kChoice });
  const food = calcFood({ kcal: energy.kcal, range: energy.range, densityText, meals });
  const formula = formulaFor(data, species, method, kChoice);

  // Options for question 2
  const options: OptionItem[] = isK
    ? kChoices.map((c, i) => ({ value: String(i), label: c.label, hint: c.hint, badge: `K ${c.k}` }))
    : choices.map((c, i) => ({ value: String(i), label: c.label, hint: c.hint, badge: `× ${fmtFactor(c.factor)}`, heading: c.heading }));

  // Result line: "Dog · Adult · Neutered, active · 22 lb"
  const parts = [species === "dog" ? t.step1.dogName : t.step1.catName];
  if (isK && kChoice) parts.push(t.step1.kValueLabel, kChoice.label);
  if (!isK && stage && choice) {
    parts.push(stage.label);
    if (choice.label !== stage.label) parts.push(choice.label);
  }
  if (energy.weightLabel) parts.push(`${energy.weightLabel}${ideal ? ` ${t.step1.idealSuffix}` : ""}`);

  const kcalReady = energy.kcal !== null;
  const foodReady = food.grams !== null && kcalReady && food.density !== null;

  return {
    method,
    species,
    unit,
    weightText,
    densityText,
    meals: String(meals) as MealsValue,

    isK,
    kDescription: isK ? data.kMethod.description : null,
    weightLabel: ideal ? t.step1.idealWeight : t.step1.weight,
    weightInvalid: energy.weightStatus === "invalid",
    conversionNote: note ? fill(note.kind === "toKg" ? t.step1.toKgNote : t.step1.toLbNote, note.vars) : null,
    showIdealNote: ideal,
    showStages: !isK,
    stageValue: stageId ?? "",
    stageOptions: usableStages(data, species).map((s) => ({ value: s.id, label: s.label })),
    question: isK ? null : (stage?.question ?? null),
    stageNote: !isK && stage?.note ? stage.note : null,
    optionsKey: `${method}-${species}-${stageId}`,
    options,
    optionsAsTiles: !isK && stage?.layout === "grid",
    optionValue: isK ? (kIndex === null ? null : String(kIndex)) : choiceIndex === null ? null : String(choiceIndex),

    calories: {
      ready: kcalReady,
      emptyText: energy.weightStatus === "ok" ? t.step1.emptyChoice : picked ? t.step1.emptyWeight : t.step1.emptyBoth,
      value: energy.kcal ? fmtPair(energy.kcal) : "",
      isRange: energy.range,
      summary: parts.join(" · "),
    },
    caloriesMath: {
      steps: energy.steps,
      formula: fill(copy.math.formula[formula.main.id], formula.main.vars),
      formulaKey: formula.key ? fill(copy.math.formula[formula.key.id], formula.key.vars) : null,
    },

    densityInvalid: food.densityStatus === "invalid",
    densityLowWarning: food.lowWarning,
    food: {
      ready: foodReady,
      emptyText: !kcalReady ? (food.density !== null ? t.step2.emptyStep1Only : t.step2.emptyStep1) : t.step2.emptyEnergy,
      value: food.grams ? fmtPair(food.grams) : "",
      isRange: energy.range,
      perMeal: food.perMeal ? fill(t.step2.perMeal, { grams: fmtPair(food.perMeal), meals }) : null,
      summary:
        foodReady && energy.kcal && food.density !== null
          ? fill(t.step2.resultSub, { kcal: fmtPair(energy.kcal), density: fmt(food.density, 1) })
          : "",
    },
    foodMath: { steps: food.steps },
  };
}

/** The model plus the actions, connected to the saved state. Used by the view. */
export function useFeedModel() {
  const { state, update } = useFeedState();
  // The "22 lb ÷ 2.2 = 10 kg" note only shows right after a switch
  const [note, setNote] = useState<ConversionNote | null>(null);
  const model = buildFeedModel(state, note);

  const actions = {
    changeMethod: (next: Method) => update({ method: next, kIndex: null }),
    changeSpecies: (next: Species) => {
      const nextStage = defaultStageId(data, next);
      update({ species: next, stageId: nextStage, choiceIndex: autoChoiceIndex(data, next, nextStage), kIndex: null });
    },
    typeWeight: (next: string) => {
      update({ weightText: next, lastConversion: null }); // typing a new weight forgets the last switch
      setNote(null);
    },
    changeUnit: (next: Unit) => {
      const r = convertWeight({ text: state.weightText, from: state.unit, to: next, lbPerKg: data.settings.lbPerKg, last: state.lastConversion });
      update({ weightText: r.text, lastConversion: r.last, unit: next });
      setNote(r.note);
    },
    changeStage: (next: string) => update({ stageId: next, choiceIndex: autoChoiceIndex(data, state.species, next) }),
    pickOption: (value: string) => update(state.method === "k" ? { kIndex: Number(value) } : { choiceIndex: Number(value) }),
    typeDensity: (next: string) => update({ densityText: next }),
    changeMeals: (next: MealsValue) => update({ meals: Number(next) as 1 | 2 | 3 }),
  };

  return { model, actions };
}
