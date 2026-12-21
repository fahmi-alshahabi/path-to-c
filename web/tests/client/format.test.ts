import { describe, expect, it } from "vitest";
import { formatPercent, percentWithArticle, upperFirst } from "../../src/client/format";

describe("formatPercent", () => {
  it.each([
    [0.004, "under 1%"],
    [0.5, "50%"],
    [0.876, "88%"],
    [0.995, "99%+"],
  ])("%d → %s", (p, expected) => {
    expect(formatPercent(p)).toBe(expected);
  });
});

describe("percentWithArticle", () => {
  it.each([
    [0.7, "a 70%"],
    [0.8, "an 80%"],
    [0.88, "an 88%"],
    [0.08, "an 8%"],
    [0.11, "an 11%"],
    [0.18, "an 18%"],
    [0.12, "a 12%"],
    [0.95, "a 95%"],
    [0.999, "a 99%+"],
    [0.001, "less than a 1%"],
  ])("%d → %s", (p, expected) => {
    expect(percentWithArticle(p)).toBe(expected);
  });

  it("reads naturally at the start of a sentence", () => {
    expect(`${upperFirst(percentWithArticle(0.88))} chance`).toBe("An 88% chance");
  });
});
