/*
  COURSE EXAMPLES for Tools (cheat sheet cards 3, 6, 9, 16, 17; Math help #3, #7, #11, #18, #20)
*/
import { describe, expect, it } from "vitest";
import { toolsData } from "@/data/tools";
import { toolsDataSchema } from "@/lib/data/tools-schema";
import {
  convert,
  idealFromBodyFat,
  idealFromBodyFatRange,
  idealFromOverweight,
  per1000FromGrams,
  perKgToDay,
  puppyGrowth,
  weightLossEnergy,
} from "./tools";

const c = (id: string) => toolsData.conversions.find((x) => x.id === id)!;

describe("tools.ts data", () => {
  it("is valid", () => expect(toolsDataSchema.safeParse(toolsData).success).toBe(true));
});

describe("Card 3: unit converter", () => {
  it("323.75 kcal per 100 g × 10 = 3237.5 kcal per kg", () => expect(convert(323.75, c("kcal100g-kcalkg"), "forward").result).toBe(3237.5));
  it("3480 kcal per kg ÷ 2.2 = 1581.8 kcal per lb", () => expect(convert(3480, c("kcalkg-kcallb"), "forward").result).toBe(1581.8));
  it("400 kcal × 4.184 = 1673.6 kJ", () => expect(convert(400, c("kcal-kj"), "forward").result).toBe(1673.6));
  it("1673.6 kJ ÷ 1000 = 1.674 MJ", () => expect(convert(1673.6, c("kj-mj"), "forward").result).toBe(1.674));
  it("300 ppm ÷ 10 000 = 0.03 %", () => expect(convert(300, c("ppm-percent"), "forward").result).toBe(0.03));
  it("3.4 µg vitamin D × 40 = 136 IU", () => expect(convert(3.4, c("vitd-ug-iu"), "forward").result).toBe(136));
  it("250 µg retinol × 3.33 = 832.5 IU", () => expect(convert(250, c("retinol-ug-iu"), "forward").result).toBe(832.5));
  it("going back: 22 lb ÷ 2.2 = 10 kg", () => {
    const r = convert(22, c("kg-lb"), "back");
    expect(r.result).toBe(10);
    expect([r.from, r.to]).toEqual(["lb", "kg"]);
  });
  it("going back: 0.03 % × 10 000 = 300 ppm", () => expect(convert(0.03, c("ppm-percent"), "back").result).toBe(300));
});

describe("Card 9: per kg body weight → per day", () => {
  it("40 mg vitamin C per kg × 10 kg = 400 mg", () => expect(perKgToDay(40, 10).result).toBe(400));
});

describe("Card 6: g per 1000 kcal from grams + kcal", () => {
  it("20 g protein in 500 kcal → 40 g per 1000 kcal", () => expect(per1000FromGrams(20, 500).result).toBe(40));
});

describe("Card 17: ideal body weight", () => {
  it("method A: 26 kg dog, BCS 8/9 (30 % over) → 20 kg", () => expect(idealFromOverweight(26, 30).ideal).toBe(20));
  it("method A: 30 kg dog, BCS 7/9 (20 % over) → 25 kg (Math help #20)", () => expect(idealFromOverweight(30, 20).ideal).toBe(25));
  it("method B, corrected: 30 kg, 30 % body fat → 26.25 kg", () => expect(idealFromBodyFat(30, 30, 0.8).ideal).toBe(26.25));
  it("method B, corrected: 30 kg, 34 % body fat → 24.75 kg", () => expect(idealFromBodyFat(30, 34, 0.8).ideal).toBe(24.75));
  it("method B for BCS 7/9 (30–34 % fat) → 24.75–26.25 kg", () => {
    const row = toolsData.bcsTable.rows.find((r) => r.bcs === 7)!;
    expect(idealFromBodyFatRange(30, row, 0.8).ideal).toEqual([24.75, 26.25]);
  });
  it("method B for BCS 8/9, 26 kg (35–39 % fat) → 19.83–21.13 kg", () => {
    const row = toolsData.bcsTable.rows.find((r) => r.bcs === 8)!;
    expect(idealFromBodyFatRange(26, row, 0.8).ideal).toEqual([19.83, 21.13]);
  });
  it("losing 6 kg ≈ 46,200 kcal (7,700 kcal per kg)", () => expect(weightLossEnergy(6, 7700).kcal).toBe(46200));
});

describe("Card 16: puppy growth", () => {
  it("expected adult weight 20 kg → 40–80 g per day (L04 p. 10)", () => expect(puppyGrowth(20, toolsData).range).toEqual([40, 80]));
});
