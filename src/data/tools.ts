// =====================================================================
//  TOOLS: unit conversions, BCS table, and small rules from the course.
//  Each number has its source. Edit here; the Tools screen and tests read it.
// =====================================================================
import type { ToolsData } from "@/lib/data/tools-schema";

export const toolsData: ToolsData = {
  // UNIT CONVERTER (cheat sheet card 3). from × factor = to. The app can go both ways.
  conversions: [
    { id: "kcal100g-kcalkg", from: "kcal per 100 g", to: "kcal per kg", factor: 10, source: "L01 p. 11; L07 p. 12" },
    { id: "kcalkg-kcallb", from: "kcal per kg", to: "kcal per lb", factor: 2.2, showAsDivide: true, source: "L01 p. 11" },
    { id: "kg-lb", from: "kg", to: "lb", factor: 2.2, source: "L01 p. 11" },
    { id: "kcal-kj", from: "kcal", to: "kJ", factor: 4.184, source: "L01 p. 6" },
    { id: "kj-mj", from: "kJ", to: "MJ", factor: 1000, showAsDivide: true, source: "Glossary (kcal) · L07 video slides 7, 29" },
    { id: "ppm-percent", from: "ppm", to: "%", factor: 10000, showAsDivide: true, source: "L07 video, slide 29" },
    { id: "ppm-mgkg", from: "ppm", to: "mg/kg", factor: 1, source: "L09 p. 11; L11 p. 16" },
    { id: "vitd-ug-iu", from: "µg vitamin D", to: "IU vitamin D", factor: 40, source: "Fits L07 video slide 31 (the factor itself is outside the course)" },
    { id: "retinol-ug-iu", from: "µg retinol", to: "IU vitamin A", factor: 3.33, source: "Fits L07 video slide 31 (the factor itself is outside the course)" },
  ],

  // TABLE D — 9-point BCS, % body fat and % overweight (AAHA), dogs
  bcsTable: {
    source: "AAHA table, L06 p. 4–5",
    rows: [
      { bcs: 4, bodyFat: [15, 24], overweight: 0 },
      { bcs: 5, bodyFat: [15, 24], overweight: 0 },
      { bcs: 6, bodyFat: [25, 29], overweight: 10 },
      { bcs: 7, bodyFat: [30, 34], overweight: 20 },
      { bcs: 8, bodyFat: [35, 39], overweight: 30 },
      { bcs: 9, bodyFat: [40, 45], overweight: 40 },
    ],
  },

  // IDEAL WEIGHT FROM BODY FAT: lean mass is 80 % of the ideal weight
  bodyFatMethod: {
    leanShareOfIdeal: 0.8,
    source: "L06 p. 5 (table footnote); Math help #20",
    check: "The lecture footnote writes “current BW × (100 − % BF) ÷ 0.8” without “÷ 100”. The app uses the corrected formula.",
  },

  // About 7,700 kcal = 1 kg of body weight (3,500 kcal = 1 lb)
  weightLoss: { kcalPerKg: 7700, kcalPerLb: 3500, source: "L07 video, slide 33" },

  // Puppies gain 2–4 g per day for each kg of expected adult weight (first 5 months)
  puppyGrowth: { gPerDayPerKg: [2, 4], source: "L04 p. 10" },

  perKgBodyWeight: { source: "L02 p. 10 (cheat sheet card 9)" },
  per1000FromGrams: { source: "L01 p. 9; L07 p. 7 (cheat sheet card 6)" },
};
