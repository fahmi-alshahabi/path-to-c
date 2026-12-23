/**
 * Writes the guide pages (one per property type, the gas boiler guide and the index) from
 * the study's aggregates.
 *
 *   npx esbuild scripts/build-guides.ts --bundle --platform=node --format=esm --outfile=../.cache/build-guides.mjs
 *   node ../.cache/build-guides.mjs ../data/study guides
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type GasBoilerProfile, type GasBoilerSimulation, renderGasGuide } from "./gas-guide";
import { type GroupProfile, type GroupSimulation, renderGuide, renderIndex } from "./guides";

const [studyDir, outDir] = process.argv.slice(2);
if (!studyDir || !outDir) throw new Error("usage: build-guides <study dir> <out dir>");
const load = <T>(name: string) => JSON.parse(readFileSync(join(studyDir, name), "utf8")) as T;
const profiles = load<GroupProfile[]>("guides-profile.json");
const gas = load<GasBoilerProfile>("gas-boilers.json");
const { byGroup: sims, gasBoilers: gasSim } = load<{
  byGroup: GroupSimulation[];
  gasBoilers: GasBoilerSimulation;
}>("simulation.json");
const simByGroup = new Map(sims.map((s) => [s.group, s]));

const written: string[] = [];
const write = (name: string, html: string) => {
  const dir = join(outDir, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), html);
  written.push(name);
};
for (const profile of profiles) {
  const sim = simByGroup.get(profile.group);
  if (sim) write(profile.group, renderGuide(profile, sim, sims));
}
write("gas-boiler", renderGasGuide(gas, gasSim));
writeFileSync(
  join(outDir, "index.html"),
  renderIndex(profiles, sims, {
    cOrAboveShare: gas.cOrAboveShare,
    shareWithinCap: gasSim.shareWithinCap,
  }),
);
console.log(`Wrote ${written.length} guides: ${written.join(", ")}`);
