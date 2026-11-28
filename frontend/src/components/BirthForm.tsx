"use client";

import { useEffect, useRef, useState } from "react";
import { BirthDetails, Place, searchPlaces } from "@/lib/api";

export default function BirthForm({
  initial,
  onSubmit,
  busy,
}: {
  initial: BirthDetails | null;
  onSubmit: (birth: BirthDetails) => void;
  busy: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [time, setTime] = useState(initial?.time ?? "");
  const [timeUnknown, setTimeUnknown] = useState(initial ? !initial.time : false);
  const [place, setPlace] = useState<Place | null>(initial?.place ?? null);
  const [query, setQuery] = useState(initial?.place.name ?? "");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (place && query === place.name) return;
    if (query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setSearching(true);
      try {
        setResults(await searchPlaces(query.trim(), ctrl.signal));
      } catch (e) {
        if ((e as Error).name !== "AbortError") setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, place]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return setError("Please enter your birth date.");
    if (!timeUnknown && !time) return setError("Enter your birth time, or tick “I don’t know my birth time”.");
    if (!place) return setError("Choose your birth place from the list.");
    setError(null);
    onSubmit({ name: name.trim() || null, date, time: timeUnknown ? null : time, place });
  }

  const field =
    "w-full rounded-lg border border-line bg-ink-2 px-4 py-3 text-parchment placeholder:text-mist/60 focus:border-brass focus:outline-none";

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-md space-y-5">
      <label className="block">
        <span className="mb-1.5 block text-sm text-mist">Name (optional)</span>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="What should the oracle call you?" />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm text-mist">Birth date</span>
        <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} min="1900-01-01" max="2099-12-31" required />
      </label>

      <div>
        <label className="block">
          <span className="mb-1.5 block text-sm text-mist">Birth time</span>
          <input type="time" className={`${field} disabled:opacity-40`} value={time ?? ""} onChange={(e) => setTime(e.target.value)} disabled={timeUnknown} />
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm text-mist">
          <input type="checkbox" checked={timeUnknown} onChange={(e) => setTimeUnknown(e.target.checked)} className="accent-brass" />
          I don’t know my birth time
        </label>
      </div>

      <div className="relative">
        <label className="block">
          <span className="mb-1.5 block text-sm text-mist">Birth place</span>
          <input
            className={field}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPlace(null);
            }}
            placeholder="Start typing a city"
            autoComplete="off"
          />
        </label>
        {!place && query.trim().length >= 2 && (results.length > 0 || searching) && (
          <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-line bg-ink-2 shadow-xl">
            {searching && results.length === 0 && <li className="px-4 py-3 text-sm text-mist">Searching…</li>}
            {results.map((r) => (
              <li key={`${r.name}-${r.lat}-${r.lng}`}>
                <button
                  type="button"
                  className="w-full px-4 py-3 text-left text-sm text-parchment hover:bg-ink-3"
                  onClick={() => {
                    setPlace(r);
                    setQuery(r.name);
                    setResults([]);
                  }}
                >
                  {r.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="text-sm text-ember">{error}</p>}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-brass px-4 py-3 font-medium text-ink transition hover:bg-brass-light disabled:opacity-50"
      >
        {busy ? "Reading the sky…" : "Cast my chart"}
      </button>

      <p className="text-center text-xs text-mist/70">Your birth details stay in your browser. Nothing is saved on our server.</p>
    </form>
  );
}
