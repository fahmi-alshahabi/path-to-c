/**
 * Writes the local figures page and its CSV from the study's results for each postcode area.
 *
 *   npx esbuild scripts/build-areas.ts --bundle --platform=node --format=esm --outfile=../.cache/build-areas.mjs
 *   node ../.cache/build-areas.mjs ../data/study .
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type AreaPlans, type AreaProfile, areasCsv, CSV_PATH, renderAreas } from "./areas-page";

const [studyDir, webDir] = process.argv.slice(2);
if (!studyDir || !webDir) throw new Error("usage: build-areas <study dir> <web dir>");
const load = <T>(name: string) => JSON.parse(readFileSync(join(studyDir, name), "utf8")) as T;
const profile = load<AreaProfile>("areas.json");
const plans = load<AreaPlans>("area-plans.json");

const write = (path: string, text: string) => {
  const file = join(webDir, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
write("insights/areas/index.html", renderAreas(profile, plans));
write(join("public", CSV_PATH), areasCsv(profile, plans));
console.log(`Wrote the page and CSV for ${profile.areas.length} areas`);
