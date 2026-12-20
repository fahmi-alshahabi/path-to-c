import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";

const root = import.meta.dirname;

/** Replaces <!-- include:name --> with src/partials/name.html so pages share a header and footer. */
function htmlPartials(): Plugin {
  return {
    name: "html-partials",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.replace(/<!--\s*include:([\w-]+)\s*-->/g, (_match, name: string) =>
          readFileSync(resolve(root, "src/partials", `${name}.html`), "utf8"),
        );
      },
    },
  };
}

const pages = {
  home: "index.html",
  plan: "plan/index.html",
  rules: "rules/index.html",
  methodology: "methodology/index.html",
  insights: "insights/index.html",
  privacy: "privacy/index.html",
  terms: "terms/index.html",
  dataLicence: "data-licence/index.html",
  notFound: "404.html",
};

export default defineConfig({
  plugins: [htmlPartials(), preact()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: {
      input: Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, resolve(root, v)])),
    },
  },
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
  preview: { proxy: { "/api": "http://127.0.0.1:8787" } },
});
