"use client";

import { useEffect, useRef, useState } from "react";
import { askOracle, BirthDetails, fetchQuota, Quota, Turn } from "@/lib/api";

const EXAMPLES = [
  "Should I leave my job?",
  "Is now a good time to go freelance?",
  "Should I go on this date?",
  "Should I go for the promotion?",
];

export default function Oracle({ birth }: { birth: BirthDetails }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchQuota().then(setQuota).catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const outOfQuestions = quota !== null && (quota.remaining <= 0 || quota.oracle_resting);

  async function ask(q: string) {
    const text = q.trim();
    if (!text || streaming) return;
    setError(null);
    setQuestion("");
    const history = turns;
    setTurns([...history, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setStreaming(true);
    try {
      const newQuota = await askOracle(birth, text, history, (chunk) =>
        setTurns((t) => {
          const copy = [...t];
          const last = copy[copy.length - 1];
          copy[copy.length - 1] = { ...last, content: last.content + chunk };
          return copy;
        }),
      );
      if (newQuota) setQuota(newQuota);
    } catch (e) {
      setError((e as Error).message);
      // Remove the unanswered question so it can be asked again.
      setTurns(history);
      setQuestion(text);
      fetchQuota().then(setQuota).catch(() => {});
    } finally {
      setStreaming(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between">
        <h2 className="font-display text-3xl text-parchment">Ask the oracle</h2>
        {quota && (
          <span className="text-sm text-mist">
            {quota.oracle_resting ? "Resting until tomorrow" : `${quota.remaining} of ${quota.limit} questions left today`}
          </span>
        )}
      </div>

      {turns.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => ask(ex)}
              disabled={streaming || outOfQuestions}
              className="rounded-full border border-line px-4 py-2 text-sm text-mist transition hover:border-brass hover:text-parchment disabled:opacity-40"
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {turns.map((t, i) =>
          t.role === "user" ? (
            <p key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-ink-3 px-4 py-3 text-parchment">
              {t.content}
            </p>
          ) : (
            <div key={i} className="max-w-[95%] rounded-2xl rounded-bl-sm border border-line bg-ink-2 px-5 py-4">
              {t.content ? (
                <div className="space-y-3 whitespace-pre-wrap font-display text-lg leading-relaxed text-parchment">{t.content}</div>
              ) : (
                <div className="flex items-center gap-3 text-mist">
                  <span className="sundial-spin inline-block h-5 w-5 rounded-full border-2 border-brass/30 border-t-brass" />
                  The shadow is moving across the dial…
                </div>
              )}
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>

      {error && <p className="text-sm text-ember">{error}</p>}

      {outOfQuestions && !streaming ? (
        <p className="rounded-xl border border-line bg-ink-2 px-5 py-4 text-center text-mist">
          {quota?.oracle_resting
            ? "The oracle has answered all it can for today. It rests until tomorrow."
            : "You’ve asked all your questions for today. The oracle rests until tomorrow."}
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={500}
            placeholder="Ask about your life, your choices, your timing…"
            className="flex-1 rounded-lg border border-line bg-ink-2 px-4 py-3 text-parchment placeholder:text-mist/60 focus:border-brass focus:outline-none"
            disabled={streaming}
          />
          <button
            type="submit"
            disabled={streaming || question.trim().length < 2}
            className="rounded-lg bg-brass px-5 py-3 font-medium text-ink transition hover:bg-brass-light disabled:opacity-50"
          >
            Ask
          </button>
        </form>
      )}

      <p className="text-xs text-mist/70">
        Gnomon’s readings are for reflection and entertainment, not professional advice. Questions are sent to Claude to generate answers.
      </p>
    </section>
  );
}
