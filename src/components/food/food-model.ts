/*
  ANALYZE A FOOD — the MODEL (no layout here).
  Reads the saved food, runs the shared food math (analyze-food.ts), and returns every
  value, row and judgement badge ready to show, plus the actions.
  The VIEW (food-screen.tsx) only arranges it.
*/
import { foodGuides } from "@/data/food-guides";
import { nutrients } from "@/data/nutrients";
import { analyzeFood, basicKeys, nutrientByKey } from "@/lib/calc/analyze-food";
import { densityDigits, inRange, type FoodForm, type FoodType, type StandardVerdict } from "@/lib/calc/food-analysis";
import { fmt, fmt1 } from "@/lib/calc/numbers";
import type { MathStep } from "@/lib/calc/types";
import { copy, fill } from "@/lib/copy";
import type { LevelName } from "@/lib/data/food-guides-schema";
import { labelUnit } from "@/lib/data/nutrients-schema";
import { defaultProfileId, defaultSharesId, useFoodState, type FoodState } from "@/lib/state/food-state";
import type { Judgement } from "@/components/ui/badge";

export type { FoodForm, FoodType, Judgement };
export type Species = FoodState["species"];

const t = copy.food;
const j = copy.food.judge;
const byKey = nutrientByKey;

/** One "label — value" line in a result card, with its judgements */
export interface Row {
  key: string;
  label: string;
  value: string;
  badges: Judgement[];
}
interface Card {
  /** "Needs: …" while inputs are missing; null when ready */
  needs: string | null;
  steps: MathStep[];
}

export interface FoodModel {
  // The food
  name: string;
  type: FoodType;
  form: FoodForm;
  basicFields: { key: string; label: string; value: string; invalid: boolean; withAshTip: boolean }[];
  ashHelp: string | null;
  labelKcalText: string;
  labelKcalInvalid: boolean;
  addedFields: { key: string; label: string; value: string; suffix: string; invalid: boolean; removeLabel: string }[];
  addOptions: { value: string; label: string }[];

  // Compare with
  species: Species;
  profileId: string;
  profileOptions: { value: string; label: string }[];
  sharesId: string;
  sharesOptions: { value: string; label: string }[];

  // Results
  resultsFor: string | null;
  carb: Card & { value: string | null; warning: string | null };
  energy: Card & { estimateNote: string | null; rows: Row[]; usedNote: string; level: Judgement | null; light: Judgement | null };
  shares: Card & { rows: Row[]; fit: Judgement | null };
  dryMatter: Card & { rows: Row[]; warning: string | null };
  density: Card & { rows: Row[]; sources: { levels: string; standard: string | null } | null; emptyNote: string | null };
  aafco: Card & { note: string; rows: Row[] };
  caP: Card & { value: string | null; badges: Judgement[] };
}

// ---------- Judgements → badges ----------
function levelBadge(levels: LevelName[]): Judgement {
  if (levels.length === 0) return { tone: "neutral", text: j.gap };
  const text = levels.length === 2 && levels[0] === "low" && levels[1] === "medium" ? j.lowOrMedium : levels.map((l) => j[l]).join(" / ");
  return { tone: levels.includes("medium") ? "good" : "neutral", text };
}

function standardBadge(v: StandardVerdict): Judgement | null {
  switch (v.kind) {
    case "belowMin":
      return { tone: "warn", text: fill(j.belowMin, { min: fmt(v.min, 2) }) };
    case "aboveMax":
      return { tone: "warn", text: fill(j.aboveMax, { max: fmt(v.max, 2) }) };
    case "aboveLegal":
      return { tone: "warn", text: j.aboveLegal };
    case "ok":
      return { tone: "good", text: j.ok };
    case "check":
      return { tone: "warn", text: `${j.check}: ${v.note}` };
    default:
      return null;
  }
}

function rangeBadge(value: number, min: number, max: number, label: string): Judgement {
  const inside = inRange(value, [min, max]) === "inside";
  return { tone: inside ? "good" : "warn", text: fill(inside ? j.caPInRange : j.caPOut, { label, min, max }) };
}

/** Pure: saved food → everything the screen shows. Tested without a browser. */
export function buildFoodModel(state: FoodState): FoodModel {
  const { type, form, texts, added, species } = state;
  const a = analyzeFood(state, t.results.carb);
  const { values, invalid, labelKcal, carb, est, kcalUsed, shares, sharesGuide, dm, densityRows, profile, standard } = a;

  // Missing inputs → "Needs: Protein, Fat …"
  const missing = (keys: string[]) => {
    const names = keys.filter((k) => values[k] == null).map((k) => t.input[k as keyof typeof t.input] ?? k);
    return names.length ? fill(t.results.needs, { list: names.join(", ") }) : null;
  };
  const needsCarb = missing([...basicKeys]);
  const needsEnergy = needsCarb ?? (carb?.overHundred ? t.results.carbOver : null);
  const needsDensity = needsEnergy && !labelKcal ? needsEnergy : densityRows.length ? null : missing(["protein", "fat", "fibre"]);

  // Energy card
  const energyRows: Row[] = [];
  if (est) {
    energyRows.push(
      { key: "per100g", label: t.results.per100g, value: fmt(est.per100g, 2), badges: [] },
      { key: "perKg", label: t.results.perKg, value: fmt(est.perKg, 1), badges: [] },
      { key: "perLb", label: t.results.perLb, value: fmt(est.perLb, 1), badges: [] },
    );
  }
  if (labelKcal) energyRows.push({ key: "label", label: `${t.results.fromLabel} (${t.results.perKg})`, value: fmt(labelKcal, 1), badges: [] });
  const isLight = kcalUsed !== null && kcalUsed <= foodGuides.lightMax.kcalPerKg;
  const lightBadge: Judgement | null =
    a.showLight && kcalUsed !== null ? { tone: isLight ? "good" : "neutral", text: isLight ? t.results.lightYes : t.results.lightNo } : null;

  // Shares card
  const shareRows: Row[] = shares
    ? (["protein", "fat", "carbohydrate"] as const).map((k) => {
        const label = k === "protein" ? t.results.sharesProtein : k === "fat" ? t.results.sharesFat : t.results.sharesCarb;
        const range = sharesGuide?.[k];
        const v = shares.verdict?.[k];
        const badges: Judgement[] =
          range && v
            ? [{
                tone: v === "inside" ? "good" : "warn",
                text: `${j[v]} ${range[0] === 0 ? fill(t.results.rangeUnder, { hi: range[1] }) : fill(t.results.range, { lo: range[0], hi: range[1] })}`,
              }]
            : [];
        return { key: k, label, value: `${fmt1(shares[k])} %`, badges };
      })
    : [];

  // Dry matter card
  const dmRows: Row[] = dm
    ? [
        { key: "dm", label: t.results.dmValue, value: `${fmt(dm.dm, 2)} %`, badges: [] },
        ...a.gItems
          .filter((g) => dm.percentDM[g.key] !== undefined)
          .map((g) => ({ key: g.key, label: g.label, value: `${fmt1(dm.percentDM[g.key])} % DM`, badges: [] })),
        ...(dm.kcalPerKgDM !== null ? [{ key: "kcalDM", label: "kcal/kg DM", value: fmt(dm.kcalPerKgDM), badges: [] }] : []),
      ]
    : [];

  // Per 1000 kcal card
  const densityRowsShown: Row[] = densityRows.map((r) => ({
    key: r.n.key,
    label: r.n.label,
    value: `${fmt(r.per, densityDigits(r.per))} ${r.n.unit}`,
    badges: [...(r.hasLevels ? [levelBadge(r.levels)] : []), ...[standardBadge(r.verdict)].filter((b): b is Judgement => b !== null)],
  }));

  // AAFCO card
  const aafcoSteps: MathStep[] = a.aafcoRows.length
    ? [{
        id: "aafco",
        titleVars: { standard: fmt(a.aafcoStandard) },
        lines: a.aafcoRows.map((r) => ({ name: r.label, value: fmt(r.value, 2), kcal: fmt(kcalUsed!, 1), standard: fmt(a.aafcoStandard), result: fmt(r.result, 1) })),
      }]
    : [];

  // Ca : P card
  const ratio = a.ratio;
  const caPBadges: Judgement[] =
    ratio !== null
      ? [
          rangeBadge(ratio, a.caPGuide.min, a.caPGuide.max, a.caPGuide.label),
          ...(profile?.caP ? [rangeBadge(ratio, profile.caP.min, profile.caP.max, standard.name)] : []),
        ]
      : [];

  return {
    name: state.name,
    type,
    form,
    basicFields: basicKeys.map((key) => ({ key, label: t.input[key], value: texts[key] ?? "", invalid: invalid.has(key), withAshTip: key === "ash" })),
    ashHelp: values.ash == null ? fill(t.input.ashHelp, { dry: foodGuides.typicalAsh.dry, wet: foodGuides.typicalAsh.wet }) : null,
    labelKcalText: state.labelKcalText,
    labelKcalInvalid: a.labelKcalInvalid,
    addedFields: added
      .map((key) => byKey.get(key))
      .filter((n) => n !== undefined)
      .map((n) => ({
        key: n.key,
        label: n.label,
        value: texts[n.key] ?? "",
        suffix: labelUnit[n.unit],
        invalid: invalid.has(n.key),
        removeLabel: fill(t.input.remove, { name: n.label }),
      })),
    addOptions: nutrients
      .filter((n) => !n.basic && !added.includes(n.key) && (!n.species || n.species === species))
      .map((n) => ({ value: n.key, label: `${n.label} (${labelUnit[n.unit]})` })),

    species,
    profileId: state.profileId,
    profileOptions: standard.profiles.filter((p) => p.species === species).map((p) => ({ value: p.id, label: p.label })),
    sharesId: state.sharesId,
    sharesOptions: foodGuides.energyShares.filter((g) => g.species === species).map((g) => ({ value: g.id, label: g.label })),

    resultsFor: state.name || null,
    carb: {
      needs: needsCarb,
      steps: carb?.steps ?? [],
      value: carb ? `${fmt(carb.nfe, 2)} %` : null,
      warning: carb?.overHundred ? t.results.carbOver : null,
    },
    energy: {
      needs: needsEnergy && !labelKcal ? needsEnergy : null,
      steps: est?.steps ?? [],
      estimateNote: est ? fill(t.results.energyEstimate, { factors: type === "commercial" ? t.results.factorsCommercial : t.results.factorsHome }) : null,
      rows: energyRows,
      usedNote: labelKcal ? t.results.usedLabel : t.results.usedEstimate,
      level: a.calorieLevels.length > 0 ? levelBadge(a.calorieLevels) : null,
      light: lightBadge,
    },
    shares: {
      needs: needsEnergy,
      steps: shares?.steps ?? [],
      rows: shareRows,
      fit:
        shares?.verdict && sharesGuide
          ? { tone: shares.verdict.fits ? "good" : "warn", text: fill(shares.verdict.fits ? t.results.sharesFits : t.results.sharesNotFit, { label: sharesGuide.label }) }
          : null,
    },
    dryMatter: {
      needs: missing(["moisture"]),
      steps: dm?.steps ?? [],
      rows: dmRows,
      warning:
        dm?.energyOutsideRange && dm.kcalPerKgDM !== null
          ? fill(t.results.dmEnergyWarn, { kcal: fmt(dm.kcalPerKgDM), min: fmt(foodGuides.dmEnergyRange.min), max: fmt(foodGuides.dmEnergyRange.max) })
          : null,
    },
    density: {
      needs: needsDensity,
      steps: a.densitySteps,
      rows: densityRowsShown,
      sources: densityRows.length > 0 ? { levels: a.levelTable.source, standard: profile?.source ?? null } : null,
      emptyNote: added.length === 0 ? t.results.densityEmpty : null,
    },
    aafco: {
      needs: a.aafcoRows.length ? null : (needsDensity ?? missing(["protein"])),
      steps: aafcoSteps,
      note: fill(t.results.aafcoSub, { standard: fmt(a.aafcoStandard), form: form === "dry" ? t.input.dry.toLowerCase() : t.input.moist.toLowerCase() }),
      rows: a.aafcoRows.map((r) => ({ key: r.key, label: r.label, value: `${fmt(r.result, 1)} %`, badges: [] })),
    },
    caP: {
      needs: ratio === null ? t.results.caPNeeds : null,
      steps: ratio !== null ? [{ id: "caP", lines: [{ ca: fmt(values.calcium!, 3), p: fmt(values.phosphorus!, 3), ratio: fmt(ratio, 2) }] }] : [],
      value: ratio !== null ? `${fmt(ratio, 2)} : 1` : null,
      badges: caPBadges,
    },
  };
}

/** The model plus the actions, connected to the saved food. Used by the view. */
export function useFoodModel() {
  const { state, update } = useFoodState();
  const model = buildFoodModel(state);

  // Always start from the latest values, so quick changes (or autofill) never undo each other
  const actions = {
    rename: (v: string) => update({ name: v }),
    changeType: (v: FoodType) => update({ type: v }),
    changeForm: (v: FoodForm) => update({ form: v }),
    typeValue: (key: string, value: string) => update((s) => ({ texts: { ...s.texts, [key]: value } })),
    typeLabelKcal: (v: string) => update({ labelKcalText: v }),
    addNutrient: (key: string) => key && update((s) => (s.added.includes(key) ? {} : { added: [...s.added, key] })),
    removeNutrient: (key: string) =>
      update((s) => {
        const rest = { ...s.texts };
        delete rest[key];
        return { added: s.added.filter((k) => k !== key), texts: rest };
      }),
    changeSpecies: (next: Species) =>
      update((s) => ({
        species: next,
        profileId: defaultProfileId(s.standardId, next),
        sharesId: defaultSharesId(next),
        // Taurine is only for cats
        added: next === "dog" ? s.added.filter((k) => byKey.get(k)?.species !== "cat") : s.added,
      })),
    changeProfile: (v: string) => update({ profileId: v }),
    changeShares: (v: string) => update({ sharesId: v }),
  };

  return { model, actions };
}
