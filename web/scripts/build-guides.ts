/**
 * Writes the property-type guide pages from the study aggregates.
 *
 *   npx esbuild scripts/build-guides.ts --bundle --platform=node --format=esm --outfile=../.cache/build-guides.mjs
 *   node ../.cache/build-guides.mjs ../data/study/guides-profile.json ../data/study/simulation.json guides
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type GroupProfile, type GroupSimulation, renderGuide, renderIndex } from "./guides";

const [profilePath, simulationPath, outDir] = process.argv.slice(2);
if (!profilePath || !simulationPath || !outDir) {
  throw new Error("usage: build-guides <guides-profile.json> <simulation.json> <out dir>");
}
const profiles = JSON.parse(readFileSync(profilePath, "utf8")) as GroupProfile[];
const sims = (JSON.parse(readFileSync(simulationPath, "utf8")) as { byGroup: GroupSimulation[] })
  .byGroup;
const simByGroup = new Map(sims.map((s) => [s.group, s]));

const written: string[] = [];
for (const profile of profiles) {
  const sim = simByGroup.get(profile.group);
  if (!sim) continue;
  const dir = join(outDir, profile.group);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), renderGuide(profile, sim, sims));
  written.push(profile.group);
}
writeFileSync(join(outDir, "index.html"), renderIndex(profiles, sims));
console.log(`Wrote ${written.length} guides: ${written.join(", ")}`);
