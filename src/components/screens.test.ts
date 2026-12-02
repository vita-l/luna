/*
  SCREENS: MODEL + VIEW
  1. A guard: the views (*-screen.tsx and the pages) only arrange things. They never import
     the math, the data or the saved state directly. That all goes through a model.
  2. Course examples run through each screen model, so a redesign can't break what is shown.
*/
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { energyData } from "@/data/energy";
import { choicesFor, findStage } from "@/lib/data/energy-select";
import { initialFeedState, type FeedState } from "@/lib/state/feed-state";
import { initialFoodState, type FoodState } from "@/lib/state/food-state";
import { initialToolsState } from "@/lib/state/tools-state";

import { buildCheckModel } from "./check/check-model";
import { buildFeedModel } from "./feed/feed-model";
import { buildFoodModel } from "./food/food-model";
import { buildToolsModel } from "./tools/tools-model";

// ---------- 1. The guard ----------
const src = join(__dirname, "..");
const viewFiles = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((f) => /-screen\.tsx$/.test(f) || /^app\/.*page\.tsx$/.test(f.replaceAll("\\", "/")))
  .map((f) => join(src, f));

describe("Views only arrange things", () => {
  it("finds the view files", () => expect(viewFiles.length).toBeGreaterThanOrEqual(6));
  it.each(viewFiles.map((f) => [f.slice(src.length + 1), f]))("%s has no math, data or saved state", (_name, file) => {
    const code = readFileSync(file, "utf8");
    expect(code).not.toMatch(/from "@\/(lib\/calc|lib\/data|lib\/state|data)[/"]/);
  });
});

// ---------- 2. Course examples through the models ----------

/** 22 lb neutered, active adult dog (L04 p. 23–24) */
function dog22lb(): FeedState {
  const s = initialFeedState();
  const stage = findStage(energyData, "dog", "adult");
  const choiceIndex = choicesFor(energyData, "dog", stage).findIndex((c) => c.label === "Neutered, active");
  return { ...s, unit: "lb", weightText: "22", stageId: "adult", choiceIndex };
}

/** Dog Food A (L07 activity): protein 41.2, fat 15.4, fibre 9.5, moisture 10.5, ash 9.5 */
function dogFoodA(): FoodState {
  return {
    ...initialFoodState(),
    name: "Dog Food A",
    texts: { protein: "41.2", fat: "15.4", fibre: "9.5", moisture: "10.5", ash: "9.5" },
  };
}

describe("Feed model", () => {
  it("starts empty and asks for a weight", () => {
    const m = buildFeedModel(initialFeedState());
    expect(m.calories.ready).toBe(false);
    expect(m.food.ready).toBe(false);
  });
  it("22 lb neutered active dog → 630 kcal/day", () => {
    const m = buildFeedModel(dog22lb());
    expect(m.calories.ready).toBe(true);
    expect(m.calories.value).toBe("630");
    expect(m.calories.summary).toBe("Dog · Adult · Neutered, active · 22 lb");
  });
  it("630 kcal/day, 3500 kcal/kg, 2 meals → 180 g/day, 90 g per meal", () => {
    const m = buildFeedModel({ ...dog22lb(), densityText: "3500", meals: 2 });
    expect(m.food.ready).toBe(true);
    expect(m.food.value).toBe("180");
    expect(m.food.perMeal).toContain("90");
  });
  it("a wrong weight shows an error, not a result", () => {
    const m = buildFeedModel({ ...dog22lb(), weightText: "abc" });
    expect(m.weightInvalid).toBe(true);
    expect(m.calories.ready).toBe(false);
  });
});

describe("Food model: Dog Food A", () => {
  const m = buildFoodModel(dogFoodA());
  it("carbohydrate (NFE) = 13.9 %", () => expect(m.carb.value).toBe("13.9 %"));
  it("energy = 323.75 kcal per 100 g", () => expect(m.energy.rows.find((r) => r.key === "per100g")?.value).toBe("323.75"));
  it("energy shares: 44.5 % protein, 40.4 % fat, 15.0 % carbohydrate", () =>
    expect(m.shares.rows.map((r) => r.value)).toEqual(["44.5 %", "40.4 %", "15.0 %"]));
  it("names the food above the results", () => expect(m.resultsFor).toBe("Dog Food A"));
  it("asks for nothing once the label is filled in", () => {
    expect(m.carb.needs).toBeNull();
    expect(m.energy.needs).toBeNull();
  });
  it("an empty food lists what is missing", () => expect(buildFoodModel(initialFoodState()).carb.needs).toMatch(/Protein/));
});

describe("Check model", () => {
  it("22 lb dog (630 kcal) + a 3500 kcal/kg food → 180 g a day", () => {
    const m = buildCheckModel(dog22lb(), { ...dogFoodA(), labelKcalText: "3500" });
    expect(m.amount.needs).toBeNull();
    expect(m.amount.grams).toBe("180");
  });
  it("without a pet it says what is missing", () => {
    const m = buildCheckModel(initialFeedState(), dogFoodA());
    expect(m.amount.grams).toBeNull();
    expect(m.amount.needs).not.toBeNull();
  });
  it("warns when the food is for another animal", () => {
    const m = buildCheckModel(dog22lb(), { ...dogFoodA(), species: "cat" });
    expect(m.summary.mismatch).not.toBeNull();
  });
});

describe("Tools model: ideal body weight (Math help #20)", () => {
  const m = buildToolsModel({ ...initialToolsState(), tool: "ideal", idealWeightText: "30", idealUnit: "kg", bcs: 7 });
  it("method A: 30 kg dog, BCS 7/9 (20 % over) → 25 kg", () => expect(m.ideal.methodA.value).toBe("25"));
  it("method B for BCS 7/9 (30–34 % fat) → 24.75–26.25 kg", () => {
    expect(m.ideal.methodB.value).toMatch(/24\.75.*26\.25/);
    expect(m.ideal.methodB.isRange).toBe(true);
  });
});
