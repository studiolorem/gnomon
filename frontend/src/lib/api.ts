export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Place = { name: string; lat: number; lng: number; timezone: string };

export type BirthDetails = {
  name?: string | null;
  date: string; // YYYY-MM-DD
  time?: string | null; // HH:MM, or null when unknown
  place: Place;
};

export type Placement = {
  name: string;
  sign: string;
  degree: number;
  house: number | null;
  retrograde: boolean;
  natal_house?: number;
};

export type Aspect = { p1: string; aspect: string; p2: string; orb: number };
export type TransitAspect = { transit: string; aspect: string; natal: string; orb: number; applying: boolean };

export type Chart = {
  name: string | null;
  time_known: boolean;
  big_three: { sun: string; moon: string; rising: string | null };
  placements: Placement[];
  angles: Placement[];
  aspects: Aspect[];
  elements: { fire: number; earth: number; air: number; water: number };
  transits: { as_of: string; positions: Placement[]; aspects: TransitAspect[] };
  moon_phase: string | null;
  wheel_svg?: string;
};

export type Quota = { remaining: number; limit: number; oracle_resting: boolean };
export type Turn = { role: "user" | "assistant"; content: string };

const VISITOR_KEY = "gnomon.visitor";
const BIRTH_KEY = "gnomon.birth";

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function visitorId(): string {
  const s = safeStorage();
  let id = s?.getItem(VISITOR_KEY) ?? null;
  if (!id) {
    id = crypto.randomUUID();
    try {
      s?.setItem(VISITOR_KEY, id);
    } catch {}
  }
  return id;
}

export function loadBirth(): BirthDetails | null {
  try {
    const raw = safeStorage()?.getItem(BIRTH_KEY);
    return raw ? (JSON.parse(raw) as BirthDetails) : null;
  } catch {
    return null;
  }
}

export function saveBirth(birth: BirthDetails | null) {
  try {
    const s = safeStorage();
    if (birth) s?.setItem(BIRTH_KEY, JSON.stringify(birth));
    else s?.removeItem(BIRTH_KEY);
  } catch {}
}

function headers(): HeadersInit {
  return { "Content-Type": "application/json", "X-Visitor-Id": visitorId() };
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return body.detail;
  } catch {}
  return "Something went wrong. Please try again.";
}

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  const res = await fetch(`${API_URL}/api/places?q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error(await errorMessage(res));
  return (await res.json()).places;
}

export async function fetchChart(birth: BirthDetails): Promise<Chart> {
  const res = await fetch(`${API_URL}/api/chart`, { method: "POST", headers: headers(), body: JSON.stringify(birth) });
  if (!res.ok) throw new Error(await errorMessage(res));
  return res.json();
}

export async function fetchQuota(): Promise<Quota> {
  const res = await fetch(`${API_URL}/api/quota`, { headers: headers() });
  if (!res.ok) throw new Error(await errorMessage(res));
  return res.json();
}

/** Streams the oracle's answer, calling onText for each chunk. Resolves with the updated quota. */
export async function askOracle(
  birth: BirthDetails,
  question: string,
  history: Turn[],
  onText: (chunk: string) => void,
): Promise<Quota | null> {
  const res = await fetch(`${API_URL}/api/oracle`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ birth, question, history }),
  });
  if (!res.ok || !res.body) throw new Error(await errorMessage(res));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let quota: Quota | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sep;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      const line = buffer.slice(0, sep).trim();
      buffer = buffer.slice(sep + 2);
      if (!line.startsWith("data:")) continue;
      const event = JSON.parse(line.slice(5));
      if (event.type === "text") onText(event.text);
      else if (event.type === "done") quota = { remaining: event.remaining, limit: event.limit, oracle_resting: event.oracle_resting };
      else if (event.type === "error") throw new Error(event.message);
    }
  }
  return quota;
}
