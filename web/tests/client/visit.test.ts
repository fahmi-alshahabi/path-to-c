import { describe, expect, it } from "vitest";
import { feedbackPayload, shouldCount, visitPayload } from "../../src/client/visit";
import { SITE_URL } from "../../src/site-config";

const live = new URL(SITE_URL).origin;
const at = (path: string, search = "") => ({ origin: live, pathname: path, search });

describe("visitPayload", () => {
  it("reports the page and the referring site's host, nothing more", () => {
    expect(
      visitPayload(at("/guides/flat/"), "https://www.linkedin.com/feed/update/urn:li:activity:1/"),
    ).toEqual({ page: "/guides/flat/", from: "www.linkedin.com" });
  });

  it("names the example plan, but not a real property's plan", () => {
    expect(visitPayload(at("/plan/", "?example=terrace"), "")).toEqual({
      page: "/plan/?example",
      from: "",
    });
    expect(
      visitPayload(at("/plan/", "?cert=0000-1111-2222-3333-4444&value=250000"), `${live}/`),
    ).toEqual({ page: "/plan/" });
  });

  it("leaves out the source for clicks within the site", () => {
    expect(visitPayload(at("/rules/"), `${live}/`)).toEqual({ page: "/rules/" });
  });

  it("reports no referrer, or an unreadable one, as direct", () => {
    expect(visitPayload(at("/"), "")).toEqual({ page: "/", from: "" });
    expect(visitPayload(at("/"), "not a url")).toEqual({ page: "/", from: "" });
  });

  it("uses the page's own name where the path can't tell (the not-found page)", () => {
    expect(visitPayload(at("/no-such-page"), "", "404")).toEqual({ page: "404", from: "" });
  });
});

describe("shouldCount", () => {
  it("counts on the live site only", () => {
    expect(shouldCount(live, {})).toBe(true);
    expect(shouldCount("http://127.0.0.1:4173", {})).toBe(false);
    expect(shouldCount("https://fahmi-alshahabi.github.io", {})).toBe(false);
  });

  it("respects Global Privacy Control and Do Not Track", () => {
    expect(shouldCount(live, { globalPrivacyControl: true })).toBe(false);
    expect(shouldCount(live, { doNotTrack: "1" })).toBe(false);
    expect(shouldCount(live, { doNotTrack: "0", globalPrivacyControl: false })).toBe(true);
  });
});

describe("feedbackPayload", () => {
  it("sends the answer and the kind of plan, never the property", () => {
    expect(feedbackPayload("yes", false)).toEqual({ answer: "yes", plan: "property" });
    expect(feedbackPayload("no", true)).toEqual({ answer: "no", plan: "example" });
  });
});
