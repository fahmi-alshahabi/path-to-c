import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { GasBoilerProfile, GasBoilerSimulation } from "../scripts/gas-guide";
import {
  GROUP_COPY,
  type GroupProfile,
  type GroupSimulation,
  renderGuide,
  renderIndex,
} from "../scripts/guides";

const study = <T>(name: string) =>
  JSON.parse(
    readFileSync(join(import.meta.dirname, "..", "..", "data", "study", name), "utf8"),
  ) as T;
const profiles = study<GroupProfile[]>("guides-profile.json");
const { byGroup: sims, gasBoilers } = study<{
  byGroup: GroupSimulation[];
  gasBoilers: GasBoilerSimulation;
}>("simulation.json");
const gas = {
  cOrAboveShare: study<GasBoilerProfile>("gas-boilers.json").cOrAboveShare,
  shareWithinCap: gasBoilers.shareWithinCap,
};
const guidesDir = join(import.meta.dirname, "..", "guides");
const read = (...parts: string[]) => readFileSync(join(guidesDir, ...parts), "utf8");

describe("property-type guides", () => {
  it("covers every property type with copy and data", () => {
    expect(profiles.map((p) => p.group).sort()).toEqual(Object.keys(GROUP_COPY).sort());
    for (const p of profiles) expect(sims.some((s) => s.group === p.group)).toBe(true);
  });

  it.each(profiles.map((p) => [p.group, p]))(
    "the committed %s guide matches the data (run scripts/build-guides.ts)",
    (group, profile) => {
      const sim = sims.find((s) => s.group === group) as GroupSimulation;
      expect(existsSync(join(guidesDir, String(group), "index.html"))).toBe(true);
      expect(read(String(group), "index.html")).toBe(
        renderGuide(profile as GroupProfile, sim, sims),
      );
    },
  );

  it("has a link-preview image for every guide (run scripts/og-images.mjs)", () => {
    const og = join(import.meta.dirname, "..", "public", "og");
    for (const name of ["home", "guides", ...profiles.map((p) => `guide-${p.group}`)]) {
      expect(existsSync(join(og, `${name}.png`)), name).toBe(true);
    }
  });

  it("the committed guides index matches the data", () => {
    expect(read("index.html")).toBe(renderIndex(profiles, sims, gas));
  });

  it("says plainly which type is hardest to get to C within the cap", () => {
    const hardest = [...sims].sort((a, b) => a.shareWithinCap - b.shareWithinCap)[0];
    const page = read(hardest?.group ?? "", "index.html");
    expect(page).toContain("lowest share of any property type");
    const others = sims.filter((s) => s.group !== hardest?.group);
    for (const s of others) expect(read(s.group, "index.html")).not.toContain("lowest share");
  });

  it("the insights page quotes the current terraced and detached shares", () => {
    const share = (group: string) =>
      sims.find((s) => s.group === group)?.shareWithinCap ?? Number.NaN;
    const pct = (group: string) => `${Math.round(share(group) * 100)}%`;
    const insights = readFileSync(
      join(import.meta.dirname, "..", "insights", "index.html"),
      "utf8",
    ).replace(/\s+/g, " ");
    expect(insights).toContain(`terraced houses below C, ${pct("terraced-house")} can`);
    expect(insights).toContain(`against ${pct("detached-house")} of detached houses, the hardest`);
    expect(Math.min(...sims.map((s) => s.shareWithinCap))).toBe(share("detached-house"));
  });
});
