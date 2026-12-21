/**
 * The usage counter (ADR-013): one SQLite-backed Durable Object holding a count per UTC day
 * and event name. Only this Worker can reach it, and the Worker checks every event name
 * before sending it (src/worker/usage.ts).
 */

/** The part of Durable Object SQL storage the counter uses. */
export interface SqlLike {
  exec(query: string, ...bindings: (string | number)[]): { toArray(): unknown[] };
}

export interface CountRow {
  day: string;
  event: string;
  count: number;
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS daily_counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (day, event)
) WITHOUT ROWID`;

const ADD = `INSERT INTO daily_counts (day, event, count) VALUES (?, ?, 1)
  ON CONFLICT (day, event) DO UPDATE SET count = count + 1`;

const READ = "SELECT day, event, count FROM daily_counts WHERE day >= ? ORDER BY day, event";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_EVENTS = 10;

export class UsageCounter {
  readonly #sql: SqlLike;

  constructor(state: { storage: { sql: SqlLike } }) {
    this.#sql = state.storage.sql;
    this.#sql.exec(SCHEMA);
  }

  /** Adds one to each event's count for the day. */
  add(day: string, events: readonly string[]): void {
    for (const event of events) this.#sql.exec(ADD, day, event).toArray();
  }

  /** Every count from `since` (a YYYY-MM-DD day) onwards, oldest first. */
  read(since: string): CountRow[] {
    return this.#sql.exec(READ, since).toArray() as CountRow[];
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/add") {
      const body = (await request.json().catch(() => null)) as {
        day?: unknown;
        events?: unknown;
      } | null;
      const events = body?.events;
      if (
        typeof body?.day !== "string" ||
        !DAY.test(body.day) ||
        !Array.isArray(events) ||
        events.length > MAX_EVENTS ||
        !events.every((event) => typeof event === "string" && event.length <= 80)
      ) {
        return new Response(null, { status: 400 });
      }
      this.add(body.day, events);
      return new Response(null, { status: 204 });
    }
    if (request.method === "GET" && url.pathname === "/read") {
      const since = url.searchParams.get("since") ?? "";
      if (!DAY.test(since)) return new Response(null, { status: 400 });
      return Response.json(this.read(since));
    }
    return new Response(null, { status: 404 });
  }
}
