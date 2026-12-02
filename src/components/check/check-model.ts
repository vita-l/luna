/*
  CHECK THE DIET — the MODEL (no layout here).
  Reads the saved pet (from Feed) and the saved food (from Food), runs the same math
  as those screens, and returns every line ready to show, plus the actions.
  The VIEW (check-screen.tsx) only arranges it.
*/
import { energyData } from "@/data/energy";
import { foodGuides } from "@/data/food-guides";
import { analyzeFood } from "@/lib/calc/analyze-food";
import {
  cupsPerDay,
  eatenPerDay,
  eatenStep,
  isEnough,
  metabolicWeight,
  neededPerDay,
  neededStep,
  waterFromFood,
  waterNeed,
  waterToDrink,
  type Enough,
} from "@/lib/calc/diet-check";
import { calcEnergy } from "@/lib/calc/energy";
import { densityDigits } from "@/lib/calc/food-analysis";
import { calcFood } from "@/lib/calc/food";
import { fmt, fmtPair, fmtPower, parseNumber } from "@/lib/calc/numbers";
import type { MathStep } from "@/lib/calc/types";
import { copy, fill } from "@/lib/copy";
import { selectionFor } from "@/lib/data/energy-select";
import { useFeedState, type FeedState } from "@/lib/state/feed-state";
import { useFoodState, type FoodState } from "@/lib/state/food-state";
import type { Judgement } from "@/components/ui/badge";

export type { Judgement };

const t = copy.check;
const data = energyData;

export interface CheckModel {
  summary: {
    pet: { text: string; muted: boolean };
    food: { text: string; muted: boolean };
    /** "This food is for a cat, but your pet is a dog" */
    mismatch: string | null;
  };
  amount: {
    needs: string | null;
    steps: MathStep[];
    /** "182" or "160–200" grams a day */
    grams: string | null;
    isRange: boolean;
    kcalPerCupText: string;
    cups: string | null;
  };
  nutrients: {
    needs: string | null;
    steps: MathStep[];
    rows: { key: string; label: string; value: string; badge: Judgement | null }[];
    empty: boolean;
    /** "Needs per day are for adults only" */
    adultsOnly: boolean;
    /** "Metabolic weight 5.6 kg (kg^0.75)" + the source; null when not shown */
    mbw: { text: string; source: string | null } | null;
  };
  water: {
    needs: string | null;
    steps: MathStep[];
    rules: { id: string; name: string; source: string; need: string; fromFood: string; drink: string }[];
    needsMoisture: boolean;
    showDogCheck: boolean;
  };
}

function enoughBadge(enough: Enough): Judgement {
  if (enough === "yes") return { tone: "good", text: t.nutrients.enough };
  if (enough === "onlyHigh") return { tone: "warn", text: t.nutrients.onlyHigh };
  return { tone: "warn", text: t.nutrients.notEnough };
}

/** Pure: saved pet + saved food → everything the screen shows. Tested without a browser. */
export function buildCheckModel(feed: FeedState, food: FoodState): CheckModel {
  // ---------- The pet (same math as Feed) ----------
  const { stage, choice, kChoice } = selectionFor(data, feed);
  const energy = calcEnergy({
    data, species: feed.species, method: feed.method, unit: feed.unit, weightText: feed.weightText,
    lastConversion: feed.lastConversion, choice, kChoice,
  });
  const kcal = energy.kcal;
  const kg = energy.kg;
  const petReady = kcal !== null && kg !== null;
  const animalName = (s: "dog" | "cat") => (s === "dog" ? copy.feed.step1.dogName : copy.feed.step1.catName);
  const petLabel = [
    animalName(feed.species),
    feed.method === "k" ? kChoice?.label : stage?.label,
    feed.method === "k" ? null : choice?.label !== stage?.label ? choice?.label : null,
    energy.weightLabel,
  ]
    .filter(Boolean)
    .join(" · ");
  // The needs per kg metabolic weight are for adult maintenance (method 2 is only for adults)
  const isAdult = feed.method === "k" || stage?.id === "adult" || stage?.id === "senior";

  // ---------- The food (same math as Food) ----------
  const a = analyzeFood(food, copy.food.results.carb);
  const kcalPerKg = a.kcalUsed;
  const foodReady = kcalPerKg !== null;
  const foodName = food.name || t.summary.unnamed;

  // ---------- Daily amount ----------
  const amount = petReady && foodReady ? calcFood({ kcal, range: energy.range, densityText: String(kcalPerKg), meals: 1 }) : null;
  const grams = amount?.grams ?? null;
  const perCupRaw = parseNumber(food.kcalPerCupText);
  const perCup = perCupRaw !== null && !Number.isNaN(perCupRaw) && perCupRaw > 0 ? perCupRaw : null;
  const cups = petReady && perCup ? cupsPerDay(kcal, perCup) : null;

  // ---------- Nutrients per day ----------
  const power = data.settings.rer[feed.species].power;
  const mbw = kg !== null ? metabolicWeight(kg, power) : null;
  const perMbw = a.standard.perMetabolicWeight?.[feed.species];
  const rows =
    petReady && foodReady
      ? a.densityRows.map((r) => {
          const eaten = eatenPerDay(r.per, kcal);
          const need = isAdult && mbw && perMbw?.[r.n.key] !== undefined ? neededPerDay(perMbw[r.n.key], mbw.mbw, food.form === "moist") : null;
          return { r, eaten, need, enough: need !== null ? isEnough(eaten, need) : null };
        })
      : [];
  const nutrientSteps: MathStep[] = [];
  if (rows.length && kcal) {
    nutrientSteps.push(eatenStep(rows.map((x) => ({ name: x.r.n.label, unit: x.r.n.unit, per1000: x.r.per, eaten: x.eaten })), kcal));
    const withNeed = rows.filter((x) => x.need !== null);
    if (withNeed.length && mbw && perMbw) {
      nutrientSteps.push(mbw.step);
      nutrientSteps.push(
        neededStep(
          withNeed.map((x) => {
            const v = perMbw[x.r.n.key];
            return { name: x.r.n.label, unit: x.r.n.unit, perMbw: typeof v === "number" ? v : food.form === "moist" ? v.wet : v.dry, needed: x.need! };
          }),
          mbw.mbw,
          power,
        ),
      );
    }
  }

  // ---------- Water per day ----------
  const water = petReady ? waterNeed(feed.species, kg, kcal, foodGuides) : [];
  const moisture = a.values.moisture;
  const fromFood = grams && moisture != null ? waterFromFood(moisture, grams) : null;
  const ml = (p: [number, number], digits = 0) => fill(t.water.ml, { value: fmtPair(p, digits) });

  const notReady = !petReady ? t.summary.petMissing : !foodReady ? t.summary.foodMissing : null;

  return {
    summary: {
      pet: {
        text: petReady ? `${petLabel} → ${fill(t.summary.kcalDay, { kcal: fmtPair(kcal) })}` : t.summary.petMissing,
        muted: !petReady,
      },
      food: {
        text: foodReady
          ? `${foodName} · ${fill(t.summary.foodEnergy, { kcal: fmt(kcalPerKg, 1), source: a.labelKcal ? t.summary.fromLabel : t.summary.estimate })}`
          : t.summary.foodMissing,
        muted: !foodReady,
      },
      mismatch:
        food.species !== feed.species
          ? fill(t.summary.speciesMismatch, { food: animalName(food.species).toLowerCase(), pet: animalName(feed.species).toLowerCase() })
          : null,
    },

    amount: {
      needs: notReady,
      steps: [...(amount?.steps ?? []), ...(cups ? [cups.step] : [])],
      grams: grams ? fmtPair(grams) : null,
      isRange: energy.range,
      kcalPerCupText: food.kcalPerCupText,
      cups: cups ? fmtPair(cups.cups, 2) : null,
    },

    nutrients: {
      needs: notReady,
      steps: nutrientSteps,
      rows: rows.map(({ r, eaten, need, enough }) => ({
        key: r.n.key,
        label: r.n.label,
        value: `${fill(t.nutrients.eats, { value: `${fmtPair(eaten, densityDigits(eaten[0]))} ${r.n.unit}` })}${
          need !== null ? ` · ${fill(t.nutrients.needs, { value: `${fmt(need, densityDigits(need))} ${r.n.unit}` })}` : ""
        }`,
        badge: enough ? enoughBadge(enough) : null,
      })),
      empty: rows.length === 0,
      adultsOnly: rows.length > 0 && !isAdult,
      mbw:
        rows.length > 0 && isAdult && mbw
          ? { text: fill(t.nutrients.mbw, { mbw: fmt(mbw.mbw, 3), power: fmtPower(power) }), source: a.standard.perMetabolicWeight?.source ?? null }
          : null,
    },

    water: {
      needs: petReady ? null : t.summary.petMissing,
      steps: [...water.map((w) => w.step), ...(fromFood ? [fromFood.step] : [])],
      rules: water.map((w) => {
        const drink = fromFood ? waterToDrink(w.need, fromFood.water) : null;
        return {
          id: w.id,
          name:
            w.id === "perKcal" ? t.water.perKcal
            : w.id === "perKg" ? t.water.perKg
            : fill(t.water.classic, { lo: foodGuides.water.classic[feed.species][0], hi: foodGuides.water.classic[feed.species][1] }),
          source: w.source,
          need: ml(w.need),
          fromFood: fromFood ? ml(fromFood.water, 1) : "–",
          drink: drink ? ml(drink, 1) : "–",
        };
      }),
      needsMoisture: !fromFood && foodReady,
      showDogCheck: feed.species === "dog",
    },
  };
}

/** The model plus the actions, connected to the saved pet and food. Used by the view. */
export function useCheckModel() {
  const feed = useFeedState().state;
  const { state: food, update: updateFood } = useFoodState();
  const model = buildCheckModel(feed, food);

  const actions = {
    typeKcalPerCup: (v: string) => updateFood({ kcalPerCupText: v }),
  };

  return { model, actions };
}
