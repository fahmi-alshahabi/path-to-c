import { SHARE_URL } from "../site-config";

/**
 * Cookie-free usage counts (ADR-013). A count is a number per UTC day and event name, such
 * as "view:/guides/flat/", "from:linkedin", "search", "plan" or "useful:yes". No postcode, address,
 * certificate number, IP address, cookie or identifier is ever part of an event name.
 */

/** A page of this site: "/", "/rules/" or "/guides/flat/". */
const SITE_PAGE = /^\/(?:[a-z0-9-]{1,40}\/){0,2}$/;
/** The example plan and the not-found page, which the beacon names itself. */
const SPECIAL_PAGES = new Set(["/plan/?example", "404"]);

/** The page key a beacon may report, or null for anything else. */
export function pageKey(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  return SITE_PAGE.test(raw) || SPECIAL_PAGES.has(raw) ? raw : null;
}

const SHARE_HOST = new URL(SHARE_URL).hostname;

/**
 * Referring sites, matched on the host name. Android apps report themselves as hosts like
 * "com.linkedin.android", hence the loose LinkedIn and Reddit patterns.
 */
const SOURCES: ReadonlyArray<readonly [RegExp, string]> = [
  [/linkedin|^lnkd\.in$/, "linkedin"],
  [/reddit|^redd\.it$/, "reddit"],
  [/(?:^|\.)github\.com$/, "github"],
  [
    /(?:^|\.)google\.(?:com|co\.uk|[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$/,
    "google",
  ],
  [/(?:^|\.)bing\.com$/, "bing"],
  [/(?:^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(?:^|\.)ko-fi\.com$/, "ko-fi"],
  [/(?:^|\.)property118\.com$/, "property118"],
  [/(?:^|\.)landlordtoday\.co\.uk$/, "landlord-today"],
  [/(?:^|\.)landlordzone\.co\.uk$/, "landlordzone"],
  [/(?:^|\.)(?:facebook\.com|x\.com|twitter\.com|bsky\.app)$|^t\.co$/, "social"],
];

/**
 * A coarse label for where a visit came from. `undefined` means a click from another page
 * of this site, which isn't counted; an empty string means the browser sent no referrer.
 */
export function sourceLabel(host: string | undefined): string | null {
  if (host === undefined) return null;
  if (host === "") return "direct";
  const name = host.toLowerCase();
  if (name === SHARE_HOST) return "share-page";
  for (const [pattern, label] of SOURCES) if (pattern.test(name)) return label;
  return "other";
}

/** The events for one page-view beacon, or null if the payload isn't a valid one. */
export function visitEvents(payload: unknown): string[] | null {
  if (typeof payload !== "object" || payload === null) return null;
  const { page, from } = payload as { page?: unknown; from?: unknown };
  const key = pageKey(page);
  if (key === null || (from !== undefined && typeof from !== "string")) return null;
  const source = sourceLabel(from);
  return source === null ? [`view:${key}`] : [`view:${key}`, `from:${source}`];
}

/** The event for one answer to "Was this plan useful?", or null if the payload isn't one. */
export function feedbackEvents(payload: unknown): string[] | null {
  if (typeof payload !== "object" || payload === null) return null;
  const { answer, plan } = payload as { answer?: unknown; plan?: unknown };
  if (answer !== "yes" && answer !== "no") return null;
  if (plan === "property") return [`useful:${answer}`];
  if (plan === "example") return [`useful:${answer}:example`];
  return null;
}

/** The events for one EPC API response: a search (and whether it found nothing), a plan, or an error. */
export function apiEvents(route: string, status: number, results?: number): string[] {
  if (!route.startsWith("/api/epc/")) return [];
  if (status >= 400) return [`error:${status}`];
  if (route === "/api/epc/search") return results === 0 ? ["search", "search:empty"] : ["search"];
  if (route === "/api/epc/certificate/:number") return ["plan"];
  return [];
}

/** The day a count belongs to: today's date in UTC. */
export function utcDay(time: number = Date.now()): string {
  return new Date(time).toISOString().slice(0, 10);
}
