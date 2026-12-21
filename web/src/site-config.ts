/**
 * Settings the owner changes by hand. Both the Vite build (footer, privacy and terms
 * snippets, link previews, sitemap) and the planner UI read them.
 */

/** The public address. Change it here (and in public/robots.txt) if a custom domain is added. */
export const SITE_URL = "https://path-to-c.path-to-c-web.workers.dev";

/**
 * Share pages on GitHub Pages that forward visitors to the live site, because LinkedIn can't
 * fetch *.workers.dev. scripts/share-pages.mjs builds them and keeps its own copy of this
 * address (a test checks the two match). Visits they send are counted as "share-page".
 */
export const SHARE_URL = "https://fahmi-alshahabi.github.io/path-to-c";

/**
 * The owner's Ko-fi page for voluntary one-off tips, e.g. "https://ko-fi.com/yourname".
 * null hides every support link on the site. tests/site-config.test.ts checks the format.
 */
export const SUPPORT_URL: string | null = "https://ko-fi.com/fahmi_alshahabi";
