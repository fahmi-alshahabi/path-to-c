import "./site";
import { findArea, type NamedArea } from "./area-search";
import { plural } from "./format";

/**
 * The local figures page: a search box, a map to pick from, and one card that shows the
 * chosen area. The page's own table is the data, so nothing here can disagree with it, and
 * without this script the map's tiles still lead to the table's rows.
 */

interface Area extends NamedArea {
  includes: string;
  homes: string;
  /** Null when the area had too few homes to publish. */
  figures: { below: number; parts: [number, number, number]; margin: number } | null;
}

const byId = (id: string) => document.getElementById(id);
const form = byId("area-form") as HTMLFormElement | null;
const input = byId("area-query") as HTMLInputElement | null;
const status = byId("area-status");
const card = byId("area-card");
const heading = byId("area-name");
const map = byId("area-map");
const ring = byId("map-ring");
const tip = byId("map-tip");
const tiles = [...(map?.querySelectorAll<SVGAElement>("[data-tile]") ?? [])];
/** Without a mouse there's no hover, so a tap shows the label and leaves the map in place. */
const canHover = window.matchMedia("(hover: hover)").matches;

const text = (root: ParentNode, selector: string) =>
  root.querySelector(selector)?.textContent?.trim() ?? "";
const numberIn = (cell: Element | undefined) =>
  Number((cell?.textContent ?? "").replace(/[^\d.]/g, ""));

function readRow(row: HTMLTableRowElement): Area {
  const includes = text(row, ".areas__places");
  const also = row.dataset.also ?? "";
  const cells = [...row.querySelectorAll("td")];
  const homes = cells.at(-1)?.textContent ?? "";
  const [below = 0, withinCap = 0, notWithinCap = 0, margin = 0] = cells.map(numberIn);
  return {
    code: row.dataset.area ?? "",
    name: text(row, ".areas__name"),
    includes,
    places: `${includes}, ${also}`.split(", ").filter(Boolean),
    homes,
    figures: row.querySelector(".areas__few")
      ? null
      : { below, parts: [100 - below, withinCap, notWithinCap], margin },
  };
}

const areas = [...document.querySelectorAll<HTMLTableRowElement>("tr[data-area]")].map(readRow);
const national = numberIn(document.querySelector("#area-all td") ?? undefined);
const label = (area: NamedArea) => `${area.name} (${area.code})`;
const places = new Intl.ListFormat("en-GB", { type: "conjunction" });

function setText(id: string, value: string): void {
  const element = byId(id);
  if (element) element.textContent = value;
}

/** A gap inside the margin could be chance, so the card doesn't call it higher or lower. */
function comparison(below: number, margin: number): string {
  const gap = below - national;
  if (Math.abs(gap) <= margin) return `About the same as England and Wales (${national}%).`;
  return `${gap > 0 ? "Higher" : "Lower"} than England and Wales (${national}%).`;
}

function drawBar(parts: readonly number[]): void {
  let x = 0;
  for (const [i, rect] of [...document.querySelectorAll("#area-bar rect")].entries()) {
    const part = parts[i] ?? 0;
    rect.setAttribute("x", String(x));
    // The same thin gap between parts as the charts drawn at build time.
    rect.setAttribute("width", String(Math.max(0, part - (i < parts.length - 1 ? 0.5 : 0))));
    x += part;
  }
}

function show(area: Area): void {
  setText("area-name", area.name);
  setText("area-code", area.code);
  byId("area-code")?.removeAttribute("hidden");
  setText("area-places", `Includes ${places.format(area.includes.split(", "))}.`);
  const { figures } = area;
  byId("area-figures")?.toggleAttribute("hidden", figures === null);
  if (figures) {
    const { below, parts, margin } = figures;
    setText("area-below", `${below}%`);
    setText("area-compare", comparison(below, margin));
    byId("area-compare")?.removeAttribute("hidden");
    for (const [i, part] of parts.entries()) {
      const strong = document.querySelector(`[data-part="${i}"]`);
      if (strong) strong.textContent = `${part}%`;
    }
    drawBar(parts);
    const points = Math.round(margin);
    setText(
      "area-basis",
      `Based on ${area.homes} homes with a new energy certificate. The ${below}% could be out by about ${plural(points, "point", "points")} either way.`,
    );
  } else {
    setText("area-basis", `We only have ${area.homes} rentals here: too few for a fair figure.`);
  }
  mark(tiles.find((tile) => tile.dataset.tile === area.code));
}

/** Rings the chosen tile, and gives the card's code the tile's shade. */
function mark(tile: SVGAElement | undefined): void {
  const rect = tile?.querySelector("rect");
  const badge = byId("area-code");
  if (!tile || !rect || !ring || !badge) return;
  badge.className = `area-card__code ${tile.getAttribute("class")}`;
  ring.style.transform = `translate(${rect.getAttribute("x")}px, ${rect.getAttribute("y")}px)`;
  ring.classList.add("is-on");
}

/** Scrolls only if part of the card is out of sight, and never under the sticky header. */
function reveal(behavior: ScrollBehavior): void {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  card?.scrollIntoView({ behavior: calm ? "instant" : behavior, block: "nearest" });
}

const markInvalid = (invalid: boolean) => input?.setAttribute("aria-invalid", String(invalid));

function choose(code: string): boolean {
  const area = areas.find((a) => a.code === code);
  if (!area) return false;
  show(area);
  status?.replaceChildren();
  markInvalid(false);
  history.replaceState(null, "", `#${code}`);
  return true;
}

/** After a search or a choice, the keyboard and screen readers move on to the answer. */
function answer(code: string): void {
  if (!choose(code)) return;
  hideTip();
  heading?.focus({ preventScroll: true });
  reveal("smooth");
}

function message(...nodes: Array<Node | string>): void {
  const p = document.createElement("p");
  p.append(...nodes);
  status?.replaceChildren(p);
}

function offerChoices(codes: readonly string[], query: string): void {
  message(`More than one area matches “${query}”. Which is yours?`);
  const list = document.createElement("ul");
  list.className = "area-choices";
  const choices = areas.filter((a) => codes.includes(a.code));
  for (const area of choices.sort((a, b) => a.name.localeCompare(b.name))) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button button--secondary";
    button.textContent = label(area);
    button.addEventListener("click", () => answer(area.code));
    const item = document.createElement("li");
    item.append(button);
    list.append(item);
  }
  status?.append(list);
}

function search(query: string): void {
  markInvalid(false);
  if (!query) {
    input?.focus();
    message("Type a postcode, town or county first.");
    return;
  }
  const match = findArea(query, areas);
  if (match.kind === "one") {
    answer(match.code);
    return;
  }
  if (match.kind === "several") {
    offerChoices(match.codes, query);
    return;
  }
  markInvalid(true);
  message(
    match.kind === "elsewhere"
      ? "These figures only cover England and Wales."
      : "We couldn't find that. Try the first part of a postcode, such as BS6.",
  );
}

/** On phones the card sits above the map and can change height: keep the map under the finger. */
function chooseInPlace(tile: SVGAElement): void {
  const before = tile.getBoundingClientRect().top;
  if (!choose(tile.dataset.tile ?? "")) return;
  window.scrollBy({ top: tile.getBoundingClientRect().top - before, behavior: "instant" });
  showTip(tile);
}

function showTip(tile: SVGAElement): void {
  const area = areas.find((a) => a.code === tile.dataset.tile);
  if (!tip || !map || !area) return;
  const value = document.createElement("strong");
  value.textContent = area.figures ? `${area.figures.below}%` : "Too few homes";
  tip.replaceChildren(value, ` ${label(area)}`);
  if (!canHover) {
    const more = document.createElement("span");
    more.className = "map__more";
    more.textContent = "See more";
    tip.append(more);
  }
  tip.hidden = false;
  const [box, frame] = [tile.getBoundingClientRect(), map.getBoundingClientRect()];
  const half = tip.offsetWidth / 2;
  const middle = box.left + box.width / 2 - frame.left;
  tip.style.left = `${Math.min(frame.width - half, Math.max(half, middle))}px`;
  tip.style.top = `${box.top - frame.top}px`;
}

function hideTip(): void {
  if (tip) tip.hidden = true;
}

if (form && input) {
  form.hidden = false;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    search(input.value.trim());
  });
}
// Some browsers would move the page as well, and some wouldn't: chooseInPlace does it for all.
if (!canHover) document.documentElement.style.setProperty("overflow-anchor", "none");
for (const tile of tiles) {
  tile.addEventListener("click", (event) => {
    event.preventDefault();
    if (input) input.value = "";
    if (!canHover) chooseInPlace(tile);
    else if (choose(tile.dataset.tile ?? "")) reveal("smooth");
  });
  tile.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") showTip(tile);
  });
  tile.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") hideTip();
  });
}
tip?.addEventListener("click", () => {
  hideTip();
  reveal("smooth");
});
// The label is placed by hand, so turning a phone would leave it pointing at the wrong tile.
if (map) new ResizeObserver(hideTip).observe(map);

/** /insights/areas/#BS opens on Bristol, so an article can link to its own area. */
function openFromAddress(): void {
  if (choose(window.location.hash.slice(1).toUpperCase())) reveal("instant");
}
window.addEventListener("hashchange", openFromAddress);
openFromAddress();
