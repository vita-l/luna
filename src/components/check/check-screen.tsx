"use client";

/*
  CHECK THE DIET — the VIEW (layout only).
  The pet (from Feed) and the food (from Food) together:
  daily amount, nutrients per day (eaten vs needed), water per day.

  Everything shown comes ready-made from the model (check-model.ts).
  Words → src/content/en.json · look → src/components/ui + src/styles/tokens.css
  A redesign changes this file. It never imports the math, data or saved state directly.
*/
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useId } from "react";

import { copy } from "@/lib/copy";
import { useCheckModel } from "./check-model";

import { Badge } from "@/components/ui/badge";
import { Message } from "@/components/ui/field";
import { InfoTip } from "@/components/ui/info-tip";
import { NumberField } from "@/components/ui/number-field";
import { ResultCard, ResultRow } from "@/components/ui/result-card";
import { BigNumber } from "@/components/ui/result-panel";

const t = copy.check;

export function CheckScreen() {
  const { model: m, actions: a } = useCheckModel();
  // Unique ids: Next.js can keep a hidden copy of this screen alive, and ids must never repeat
  const uid = useId();

  return (
    <>
      {/* ================= Summary ================= */}
      <section className="mb-4 rounded-card border border-line bg-card px-4 py-4 shadow-card">
        <h2 className="mb-1 text-[17px] font-bold">{t.summary.title}</h2>
        <SummaryRow label={t.summary.pet} href="/feed" text={m.summary.pet.text} muted={m.summary.pet.muted} />
        <SummaryRow label={t.summary.food} href="/food" text={m.summary.food.text} muted={m.summary.food.muted} />
        {m.summary.mismatch && <Message tone="warn">{m.summary.mismatch}</Message>}
      </section>

      {/* ================= Daily amount ================= */}
      <ResultCard title={t.amount.title} needs={m.amount.needs} steps={m.amount.steps}>
        {m.amount.grams && <BigNumber value={m.amount.grams} unit={t.amount.grams} small={m.amount.isRange} />}
        <div className="mt-4">
          <label htmlFor={`${uid}-cup`} className="mb-2 block font-semibold">
            {t.amount.cupLabel}
          </label>
          <NumberField
            id={`${uid}-cup`}
            value={m.amount.kcalPerCupText}
            onChange={a.typeKcalPerCup}
            suffix="kcal/cup"
            placeholder="e.g. 425"
          />
          <Message>{t.amount.cupHelp}</Message>
        </div>
        {m.amount.cups && (
          <>
            <ResultRow label={t.amount.cups} value={m.amount.cups} />
            <Message>{t.amount.cupsNote}</Message>
          </>
        )}
      </ResultCard>

      {/* ================= Nutrients per day ================= */}
      <ResultCard title={t.nutrients.title} tip="enough" needs={m.nutrients.needs} steps={m.nutrients.steps}>
        {m.nutrients.rows.map((r) => (
          <ResultRow key={r.key} label={r.label} value={r.value}>
            {r.badge && <Badge tone={r.badge.tone}>{r.badge.text}</Badge>}
          </ResultRow>
        ))}
        {m.nutrients.empty && <p className="text-[15px] text-muted">{t.nutrients.empty}</p>}
        {m.nutrients.adultsOnly && <Message tone="note">{t.nutrients.adultsOnly}</Message>}
        {m.nutrients.mbw && (
          <div className="mt-2 flex flex-wrap items-center gap-1 text-sm text-muted">
            <span>{m.nutrients.mbw.text}</span>
            <InfoTip tip="metabolicWeight" />
            <span>· {m.nutrients.mbw.source}</span>
          </div>
        )}
      </ResultCard>

      {/* ================= Water per day ================= */}
      <ResultCard title={t.water.title} tip="water" needs={m.water.needs} steps={m.water.steps}>
        {m.water.rules.map((w) => (
          <div key={w.id} className="border-b border-line py-2.5 last:border-b-0">
            <p className="font-semibold">{w.name}</p>
            <p className="mb-1 text-sm text-muted">{w.source}</p>
            <div className="grid grid-cols-3 gap-2 text-[15px]">
              <WaterCell label={t.water.need} value={w.need} />
              <WaterCell label={t.water.fromFood} value={w.fromFood} />
              <WaterCell label={t.water.drink} value={w.drink} strong />
            </div>
          </div>
        ))}
        {m.water.needsMoisture && <Message>{t.water.needsMoisture}</Message>}
        {m.water.showDogCheck && <Message tone="warn">{t.water.check}</Message>}
      </ResultCard>
    </>
  );
}

function SummaryRow({ label, text, href, muted }: { label: string; text: string; href: string; muted?: boolean }) {
  return (
    <Link
      href={href}
      className="group -mx-2 flex items-center gap-3 rounded-control px-2 py-2.5 transition-colors hover:bg-track focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span className="w-12 flex-none text-sm font-semibold text-muted">{label}</span>
      <span className={muted ? "flex-1 text-[15px] text-muted" : "flex-1 text-[15px]"}>{text}</span>
      <span className="flex items-center text-sm font-semibold text-accent">
        {t.summary.edit}
        <ChevronRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

function WaterCell({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className={strong ? "font-bold tabular-nums" : "tabular-nums"}>{value}</p>
    </div>
  );
}
