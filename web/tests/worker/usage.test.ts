import { describe, expect, it } from "vitest";
import {
  apiEvents,
  feedbackEvents,
  pageKey,
  sourceLabel,
  utcDay,
  visitEvents,
} from "../../src/worker/usage";

describe("pageKey", () => {
  it.each([
    "/",
    "/plan/",
    "/rules/",
    "/guides/",
    "/guides/semi-detached-house/",
    "/plan/?example",
    "404",
  ])("accepts the page key %j", (page) => {
    expect(pageKey(page)).toBe(page);
  });

  it.each([
    [""],
    ["/about"],
    ["/index.html"],
    ["/plan/?cert=0000-1111-2222-3333-4444"],
    ["/a/b/c/"],
    ["/Guides/"],
    ["https://example.com/"],
    [`/${"a".repeat(41)}/`],
    [42],
    [null],
  ])("rejects %j", (page) => {
    expect(pageKey(page)).toBeNull();
  });
});

describe("sourceLabel", () => {
  it.each([
    ["www.linkedin.com", "linkedin"],
    ["lnkd.in", "linkedin"],
    ["com.linkedin.android", "linkedin"],
    ["old.reddit.com", "reddit"],
    ["com.reddit.frontpage", "reddit"],
    ["fahmi-alshahabi.github.io", "share-page"],
    ["github.com", "github"],
    ["www.google.com", "google"],
    ["www.google.co.uk", "google"],
    ["com.google.android.googlequicksearchbox", "google"],
    ["www.bing.com", "bing"],
    ["duckduckgo.com", "duckduckgo"],
    ["ko-fi.com", "ko-fi"],
    ["www.property118.com", "property118"],
    ["www.landlordtoday.co.uk", "landlord-today"],
    ["www.landlordzone.co.uk", "landlordzone"],
    ["notproperty118.com", "other"],
    ["t.co", "social"],
    ["m.facebook.com", "social"],
    ["WWW.LINKEDIN.COM", "linkedin"],
    ["example.org", "other"],
    ["googleusercontent.example", "other"],
    ["notgithub.com", "other"],
    ["", "direct"],
  ])("labels %j as %j", (host, label) => {
    expect(sourceLabel(host)).toBe(label);
  });

  it("doesn't count clicks within the site", () => {
    expect(sourceLabel(undefined)).toBeNull();
  });
});

describe("visitEvents", () => {
  it("counts the page, and the source when there is one", () => {
    expect(visitEvents({ page: "/guides/flat/", from: "www.reddit.com" })).toEqual([
      "view:/guides/flat/",
      "from:reddit",
    ]);
    expect(visitEvents({ page: "/plan/?example", from: "" })).toEqual([
      "view:/plan/?example",
      "from:direct",
    ]);
    expect(visitEvents({ page: "/rules/" })).toEqual(["view:/rules/"]);
  });

  it.each([
    [null],
    ["/"],
    [{}],
    [{ page: "/nope" }],
    [{ page: "/", from: 7 }],
    [{ page: "/", from: null }],
  ])("rejects %j", (payload) => {
    expect(visitEvents(payload)).toBeNull();
  });

  it("never lets a raw host or path into an event name", () => {
    const events = visitEvents({ page: "/", from: "someone.example.co.uk" });
    expect(events).toEqual(["view:/", "from:other"]);
  });
});

describe("apiEvents", () => {
  it.each([
    ["/api/epc/search", 200, 12, ["search"]],
    ["/api/epc/search", 200, 0, ["search", "search:empty"]],
    ["/api/epc/certificate/:number", 200, undefined, ["plan"]],
    ["/api/epc/search", 400, undefined, ["error:400"]],
    ["/api/epc/certificate/:number", 429, undefined, ["error:429"]],
    ["/api/epc/search", 502, undefined, ["error:502"]],
    ["/api/health", 200, undefined, []],
    ["/api/visit", 204, undefined, []],
    ["/api/stats", 401, undefined, []],
  ])("%s %i (%j results) counts %j", (route, status, results, events) => {
    expect(apiEvents(route, status, results)).toEqual(events);
  });
});

describe("utcDay", () => {
  it("uses the UTC date, so just after midnight in British summer time is still the day before", () => {
    expect(utcDay(Date.UTC(2026, 11, 21, 23, 59))).toBe("2026-12-21");
    expect(utcDay(Date.UTC(2027, 5, 1, 23, 30))).toBe("2027-06-01");
  });
});

describe("feedbackEvents", () => {
  it.each([
    [{ answer: "yes", plan: "property" }, ["useful:yes"]],
    [{ answer: "no", plan: "property" }, ["useful:no"]],
    [{ answer: "yes", plan: "example" }, ["useful:yes:example"]],
    [{ answer: "no", plan: "example" }, ["useful:no:example"]],
  ])("counts %j as %j", (payload, events) => {
    expect(feedbackEvents(payload)).toEqual(events);
  });

  it.each([
    [null],
    [{ answer: "maybe", plan: "property" }],
    [{ answer: "yes" }],
    [{ answer: "yes", plan: "0000-1111-2222-3333-4444" }],
    [{ answer: "YES", plan: "property" }],
  ])("rejects %j", (payload) => {
    expect(feedbackEvents(payload)).toBeNull();
  });
});
