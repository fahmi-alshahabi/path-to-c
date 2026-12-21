import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { type CountRow, type SqlLike, UsageCounter } from "../../src/worker/counter";

/** Durable Object SQL storage, emulated with Node's built-in SQLite. */
function sqlStorage(): SqlLike {
  const db = new DatabaseSync(":memory:");
  return {
    exec(query, ...bindings) {
      const statement = db.prepare(query);
      if (/^\s*select/i.test(query)) {
        const rows = statement.all(...bindings).map((row) => ({ ...row }));
        return { toArray: () => rows };
      }
      statement.run(...bindings);
      return { toArray: () => [] };
    },
  };
}

const counter = () => new UsageCounter({ storage: { sql: sqlStorage() } });

describe("UsageCounter", () => {
  it("adds one per event and day, and reads them back oldest first", () => {
    const c = counter();
    c.add("2026-12-21", ["view:/", "from:linkedin"]);
    c.add("2026-12-21", ["view:/"]);
    c.add("2026-12-22", ["plan"]);
    expect(c.read("2026-12-01")).toEqual<CountRow[]>([
      { day: "2026-12-21", event: "from:linkedin", count: 1 },
      { day: "2026-12-21", event: "view:/", count: 2 },
      { day: "2026-12-22", event: "plan", count: 1 },
    ]);
    expect(c.read("2026-12-22")).toEqual([{ day: "2026-12-22", event: "plan", count: 1 }]);
  });

  it("keeps its counts when the object restarts on the same storage", () => {
    const sql = sqlStorage();
    new UsageCounter({ storage: { sql } }).add("2026-12-21", ["search"]);
    const restarted = new UsageCounter({ storage: { sql } });
    restarted.add("2026-12-21", ["search"]);
    expect(restarted.read("2026-12-21")).toEqual([
      { day: "2026-12-21", event: "search", count: 2 },
    ]);
  });

  it("serves the Worker over fetch and rejects malformed requests", async () => {
    const c = counter();
    const add = (body: unknown) =>
      c.fetch(new Request("https://counter/add", { method: "POST", body: JSON.stringify(body) }));
    expect((await add({ day: "2026-12-21", events: ["plan", "search"] })).status).toBe(204);
    for (const bad of [
      { day: "21/12/2026", events: ["plan"] },
      { day: "2026-12-21", events: "plan" },
      { day: "2026-12-21", events: [1] },
      { day: "2026-12-21", events: Array(11).fill("plan") },
      { day: "2026-12-21", events: ["x".repeat(81)] },
    ]) {
      expect((await add(bad)).status).toBe(400);
    }
    const notJson = await c.fetch(
      new Request("https://counter/add", { method: "POST", body: "{" }),
    );
    expect(notJson.status).toBe(400);

    const read = await c.fetch(new Request("https://counter/read?since=2026-12-21"));
    expect(await read.json()).toEqual([
      { day: "2026-12-21", event: "plan", count: 1 },
      { day: "2026-12-21", event: "search", count: 1 },
    ]);
    expect((await c.fetch(new Request("https://counter/read?since=yesterday"))).status).toBe(400);
    expect((await c.fetch(new Request("https://counter/elsewhere"))).status).toBe(404);
  });
});
