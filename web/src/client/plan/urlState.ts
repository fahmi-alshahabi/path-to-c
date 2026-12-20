import type { CostRange } from "../../core/money";

/** Planner inputs that live in the URL, so every plan is a shareable link. */
export interface PlanState {
  cert: string | null;
  example: string | null;
  completed: number[];
  excluded: number[];
  propertyValue: number | null;
  spent: number;
  confidence: number;
  useBus: boolean;
  quotes: Record<number, CostRange>;
}

export const DEFAULT_STATE: PlanState = {
  cert: null,
  example: null,
  completed: [],
  excluded: [],
  propertyValue: null,
  spent: 0,
  confidence: 0.8,
  useBus: true,
  quotes: {},
};

const ALLOWED_CONFIDENCE = [0.7, 0.8, 0.9, 0.95];

function intList(raw: string | null): number[] {
  if (!raw) return [];
  return [
    ...new Set(
      raw
        .split(",")
        .map((s) => Number.parseInt(s, 10))
        .filter((n) => Number.isInteger(n) && n > 0 && n < 100),
    ),
  ].sort((a, b) => a - b);
}

function money(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? Math.round(n) : null;
}

export function parseState(search: string): PlanState {
  const p = new URLSearchParams(search);
  const conf = Number(p.get("conf")) / 100;
  const quotes: Record<number, CostRange> = {};
  for (const part of (p.get("q") ?? "").split(",")) {
    const match = /^(\d{1,2}):(\d{1,7})(?:-(\d{1,7}))?$/.exec(part);
    if (!match) continue;
    const low = Number(match[2]);
    const high = Number(match[3] ?? match[2]);
    if (high >= low) quotes[Number(match[1])] = { low, high };
  }
  return {
    cert: p.get("cert"),
    example: p.get("example"),
    completed: intList(p.get("done")),
    excluded: intList(p.get("out")),
    propertyValue: money(p.get("value")),
    spent: money(p.get("spent")) ?? 0,
    confidence: ALLOWED_CONFIDENCE.includes(conf) ? conf : DEFAULT_STATE.confidence,
    useBus: p.get("bus") !== "0",
    quotes,
  };
}

export function serialiseState(state: PlanState): string {
  const p = new URLSearchParams();
  if (state.cert) p.set("cert", state.cert);
  if (state.example) p.set("example", state.example);
  if (state.completed.length) p.set("done", state.completed.join(","));
  if (state.excluded.length) p.set("out", state.excluded.join(","));
  if (state.propertyValue !== null) p.set("value", String(state.propertyValue));
  if (state.spent > 0) p.set("spent", String(state.spent));
  if (state.confidence !== DEFAULT_STATE.confidence) {
    p.set("conf", String(Math.round(state.confidence * 100)));
  }
  if (!state.useBus) p.set("bus", "0");
  const quotes = Object.entries(state.quotes)
    .map(([seq, r]) => (r.low === r.high ? `${seq}:${r.low}` : `${seq}:${r.low}-${r.high}`))
    .join(",");
  if (quotes) p.set("q", quotes);
  return p.toString();
}
