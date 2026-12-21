import { SITE_URL } from "../site-config";

/**
 * The page-view beacon (ADR-013). On the live site, each page load sends which page it was
 * and the host name of the site that linked to it. The Worker turns the host into a coarse
 * label ("linkedin", "google", "other") before counting, and stores only daily totals.
 * There are no cookies, no identifiers and no full addresses. Browsers that send Global
 * Privacy Control or Do Not Track send nothing.
 */

export interface VisitPayload {
  page: string;
  /** The referring site's host name; "" for none; absent for a click within this site. */
  from?: string;
}

interface Where {
  origin: string;
  pathname: string;
  search: string;
}

/** What one page load reports. `countAs` names pages that can't be told apart by path (404). */
export function visitPayload(where: Where, referrer: string, countAs?: string): VisitPayload {
  const isExample = where.pathname === "/plan/" && new URLSearchParams(where.search).has("example");
  const page = countAs ?? (isExample ? "/plan/?example" : where.pathname);
  const from = referrerHost(referrer, where.origin);
  return from === undefined ? { page } : { page, from };
}

function referrerHost(referrer: string, origin: string): string | undefined {
  if (!referrer) return "";
  try {
    const url = new URL(referrer);
    return url.origin === origin ? undefined : url.hostname;
  } catch {
    return "";
  }
}

interface PrivacySignals {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}

/** Counts only on the live site (not local builds or tests), and never against a privacy signal. */
export function shouldCount(origin: string, signals: PrivacySignals): boolean {
  return (
    origin === new URL(SITE_URL).origin &&
    signals.globalPrivacyControl !== true &&
    signals.doNotTrack !== "1"
  );
}

export function countVisit(): void {
  const nav = navigator as Navigator & PrivacySignals;
  if (!shouldCount(window.location.origin, nav) || typeof nav.sendBeacon !== "function") return;
  const payload = visitPayload(window.location, document.referrer, document.body.dataset.countAs);
  nav.sendBeacon("/api/visit", JSON.stringify(payload));
}

export type FeedbackAnswer = "yes" | "no";

/** An answer to "Was this plan useful?" It says which kind of plan it was, not which property. */
export function feedbackPayload(answer: FeedbackAnswer, example: boolean) {
  return { answer, plan: example ? "example" : "property" };
}

/** Sends an answer the visitor chose to give. Counted as a daily total, like page views. */
export function sendFeedback(answer: FeedbackAnswer, example: boolean): void {
  const live = window.location.origin === new URL(SITE_URL).origin;
  if (!live || typeof navigator.sendBeacon !== "function") return;
  navigator.sendBeacon("/api/feedback", JSON.stringify(feedbackPayload(answer, example)));
}
