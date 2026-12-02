"use client";

/*
  WHAT WAS TYPED IN TOOLS. Saved on the device, so switching tabs keeps it.
*/
import { z } from "zod";
import { createSavedStore } from "./saved-store";

const unit = z.enum(["kg", "lb"]);
const toolsStateSchema = z.object({
  tool: z.enum(["convert", "perKg", "per1000", "ideal", "growth"]),
  convertId: z.string(),
  convertDirection: z.enum(["forward", "back"]),
  convertText: z.string(),
  perKgAmountText: z.string(),
  perKgUnit: z.string(),
  perKgWeightText: z.string(),
  perKgWeightUnit: unit,
  gramsText: z.string(),
  kcalText: z.string(),
  idealWeightText: z.string(),
  idealUnit: unit,
  bcs: z.number().int().min(4).max(9),
  bodyFatText: z.string(),
  growthWeightText: z.string(),
  growthUnit: unit,
});

export type ToolsState = z.infer<typeof toolsStateSchema>;
export type ToolKey = ToolsState["tool"];

/** The values for a first visit (also used by the tests) */
export const initialToolsState = (): ToolsState => ({
  tool: "convert",
  convertId: "kcal100g-kcalkg",
  convertDirection: "forward",
  convertText: "",
  perKgAmountText: "",
  perKgUnit: "mg",
  perKgWeightText: "",
  perKgWeightUnit: "kg",
  gramsText: "",
  kcalText: "",
  idealWeightText: "",
  idealUnit: "kg",
  bcs: 7,
  bodyFatText: "",
  growthWeightText: "",
  growthUnit: "kg",
});

const store = createSavedStore<ToolsState>({
  key: "tools:v1",
  schema: toolsStateSchema,
  initial: initialToolsState,
});

export const ToolsStateProvider = store.Provider;
export const useToolsState = store.useStore;
