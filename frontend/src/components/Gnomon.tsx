"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { BirthDetails, Chart, fetchChart, loadBirth, saveBirth } from "@/lib/api";
import BirthForm from "./BirthForm";
import ChartView from "./ChartView";
import Oracle from "./Oracle";

const noopSubscribe = () => () => {};

function friendly(e: unknown): string {
  const msg = (e as Error).message;
  return msg === "Failed to fetch" ? "Couldn’t reach the Gnomon server." : msg;
}

export default function Gnomon() {
  // Birth details live in localStorage, which only exists in the browser,
  // so render nothing until we're on the client.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [birth, setBirth] = useState<BirthDetails | null>(() => loadBirth());
  const [chart, setChart] = useState<Chart | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Re-cast the chart for returning visitors.
  useEffect(() => {
    if (!birth) return;
    fetchChart(birth)
      .then(setChart)
      .catch((e) => {
        setError(friendly(e));
        setEditing(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function cast(b: BirthDetails) {
    setBusy(true);
    setError(null);
    try {
      const c = await fetchChart(b);
      setBirth(b);
      setChart(c);
      saveBirth(b);
      setEditing(false);
    } catch (e) {
      setError(friendly(e));
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) return null;

  if (birth && !chart && !editing) {
    return <p className="text-center text-mist">Reading the sky…</p>;
  }

  if (!chart || editing) {
    return (
      <div className="space-y-6">
        <p className="mx-auto max-w-md text-center text-mist">
          Tell the oracle when and where you were born. It will read your chart and today’s sky, then answer what you ask.
        </p>
        <BirthForm initial={birth} onSubmit={cast} busy={busy} />
        {error && <p className="text-center text-sm text-ember">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-14">
      <ChartView chart={chart} onEdit={() => setEditing(true)} />
      {birth && <Oracle key={JSON.stringify(birth)} birth={birth} />}
    </div>
  );
}
