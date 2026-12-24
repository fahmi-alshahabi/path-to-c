/**
 * Share pages for social networks that won't fetch *.workers.dev addresses (LinkedIn's
 * crawler can't connect to them). Each page carries the real page's title, description and
 * preview image, then sends visitors straight on to the live site. Published on GitHub Pages
 * by scripts/publish-share-pages.ps1.
 *
 *   node scripts/share-pages.mjs dist ../.cache/share     (after `vite build`)
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const [distDir = "dist", outDir = "../.cache/share"] = process.argv.slice(2);
const SITE = "https://path-to-c.path-to-c-web.workers.dev";
const SHARE = "https://fahmi-alshahabi.github.io/path-to-c";

// Share path → [page in dist, address on the live site]
const pages = [
  ["", "index.html", "/"],
  ["example/", "plan/index.html", "/plan/?example=terrace"],
  ["rules/", "rules/index.html", "/rules/"],
  ["insights/", "insights/index.html", "/insights/"],
  ["insights/areas/", "insights/areas/index.html", "/insights/areas/"],
  ["guides/", "guides/index.html", "/guides/"],
  ...readdirSync(join(distDir, "guides"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => [`guides/${d.name}/`, `guides/${d.name}/index.html`, `/guides/${d.name}/`]),
];

const attr = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const meta = (html, pattern) => pattern.exec(html)?.[1];

mkdirSync(join(outDir, "og"), { recursive: true });
for (const file of readdirSync(join(distDir, "og"))) {
  copyFileSync(join(distDir, "og", file), join(outDir, "og", file));
}

for (const [sharePath, distFile, livePath] of pages) {
  const html = readFileSync(join(distDir, distFile), "utf8");
  // Pages may spread a tag over several lines, so match any whitespace between attributes.
  const title = meta(html, /<meta\s+property="og:title"\s+content="([^"]*)"/) ?? "Path to C";
  const description = meta(html, /<meta\s+property="og:description"\s+content="([^"]*)"/) ?? "";
  if (!description) throw new Error(`No og:description in ${distFile}`);
  const image =
    meta(html, /<meta\s+property="og:image"\s+content="[^"]*\/og\/([\w-]+\.png)"/) ?? "home.png";
  if (!existsSync(join(outDir, "og", image))) throw new Error(`Missing preview image ${image}`);
  const target = SITE + livePath;
  const page = `<!doctype html>
<html lang="en-GB">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} | Path to C</title>
    <meta name="description" content="${description}" />
    <meta name="robots" content="noindex" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Path to C" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${SHARE}/${sharePath}" />
    <meta property="og:image" content="${SHARE}/og/${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${title}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script>location.replace(${JSON.stringify(target)});</script>
  </head>
  <body>
    <p>Opening Path to C. If nothing happens, <a href="${attr(target)}">continue to Path to C</a>.</p>
  </body>
</html>
`;
  mkdirSync(join(outDir, sharePath), { recursive: true });
  writeFileSync(join(outDir, sharePath, "index.html"), page);
}
writeFileSync(join(outDir, ".nojekyll"), "");
writeFileSync(
  join(outDir, "robots.txt"),
  `User-agent: *\nDisallow: /\n\n# Share pages only. The real site is ${SITE}/\n`,
);
console.log(`Wrote ${pages.length} share pages to ${outDir}`);
