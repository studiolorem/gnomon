"use client";

import { useMemo, useState } from "react";
import { Chart, Placement } from "@/lib/api";

// "︎" asks for the plain text glyph instead of the colorful emoji version.
const GLYPHS: Record<string, string> = Object.fromEntries(
  Object.entries({
    Aries: "♈", Taurus: "♉", Gemini: "♊", Cancer: "♋", Leo: "♌", Virgo: "♍",
    Libra: "♎", Scorpio: "♏", Sagittarius: "♐", Capricorn: "♑", Aquarius: "♒", Pisces: "♓",
  }).map(([sign, glyph]) => [sign, glyph + "︎"]),
);

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function BigThreeCard({ label, sign, note }: { label: string; sign: string | null; note: string }) {
  return (
    <div className="rounded-xl border border-line bg-ink-2 p-4 text-center">
      <div className="text-xs uppercase tracking-[0.2em] text-mist">{label}</div>
      <div className="mt-2 font-display text-3xl text-parchment">
        {sign ? (
          <>
            <span className="mr-1 text-brass">{GLYPHS[sign]}</span>
            {sign}
          </>
        ) : (
          <span className="text-mist">Unknown</span>
        )}
      </div>
      <div className="mt-1 text-xs text-mist/80">{note}</div>
    </div>
  );
}

function PlacementRow({ p }: { p: Placement }) {
  return (
    <li className="flex items-baseline justify-between border-b border-line/60 py-2 text-sm last:border-0">
      <span className="text-parchment">{p.name}</span>
      <span className="text-mist">
        <span className="text-brass">{GLYPHS[p.sign]}</span> {p.sign} {p.degree.toFixed(1)}°
        {p.house ? ` · ${ordinal(p.house)} house` : ""}
        {p.retrograde ? " · ℞" : ""}
      </span>
    </li>
  );
}

export default function ChartView({ chart, onEdit }: { chart: Chart; onEdit: () => void }) {
  const [showAll, setShowAll] = useState(false);
  const wheelSrc = useMemo(
    () => (chart.wheel_svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(chart.wheel_svg)}` : null),
    [chart.wheel_svg],
  );
  const { sun, moon, rising } = chart.big_three;

  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl text-parchment">{chart.name ? `${chart.name}’s chart` : "Your chart"}</h2>
          {!chart.time_known && (
            <p className="mt-1 text-sm text-mist">Without a birth time, houses and your Rising sign stay hidden.</p>
          )}
        </div>
        <button onClick={onEdit} className="shrink-0 text-sm text-brass underline-offset-4 hover:underline">
          Edit details
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <BigThreeCard label="Sun" sign={sun} note="Your core self" />
        <BigThreeCard label="Moon" sign={moon} note="Your inner world" />
        <BigThreeCard label="Rising" sign={rising} note="How you meet the world" />
      </div>

      {wheelSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={wheelSrc} alt="Birth chart wheel" className="mx-auto w-full max-w-md rounded-full" />
      )}

      <div className="rounded-xl border border-line bg-ink-2 p-4">
        <ul>
          {(showAll ? [...chart.placements, ...chart.angles] : chart.placements.slice(0, 7)).map((p) => (
            <PlacementRow key={p.name} p={p} />
          ))}
        </ul>
        <button onClick={() => setShowAll(!showAll)} className="mt-2 text-sm text-brass hover:underline">
          {showAll ? "Show less" : "Show all placements"}
        </button>
      </div>
    </section>
  );
}
