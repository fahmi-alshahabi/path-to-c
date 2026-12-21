import "./site";
import { addressMatches } from "../core/address";
import { isBand } from "../core/bands";
import { normalisePostcode } from "../core/postcode";
import { epcExpiry } from "../core/rules";
import { ApiError, type SearchHit, searchPostcode } from "./api";
import { formatDate, todayIso } from "./format";
import { searchErrorMessage } from "./search-errors";

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : null);

const form = document.querySelector<HTMLFormElement>("#search-form");
const input = document.querySelector<HTMLInputElement>("#postcode");
const button = document.querySelector<HTMLButtonElement>("#search-button");
const errorEl = document.querySelector<HTMLParagraphElement>("#postcode-error");
const statusEl = document.querySelector<HTMLDivElement>("#search-status");
const resultsEl = document.querySelector<HTMLUListElement>("#search-results");

let controller: AbortController | null = null;

function showError(message: string | null): void {
  if (!errorEl || !input) return;
  errorEl.textContent = message ?? "";
  errorEl.hidden = message === null;
  input.setAttribute("aria-invalid", message === null ? "false" : "true");
}

function setStatus(nodes: Array<Node | string>): void {
  statusEl?.replaceChildren(...nodes);
}

/** On phones the answer lands below the fold: bring it into view. Desktops already show it. */
function revealStatus(): void {
  if (!statusEl || statusEl.getBoundingClientRect().top < window.innerHeight - 96) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  statusEl.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
}

function paragraph(text: string, className = "hint"): HTMLParagraphElement {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text;
  return p;
}

function link(text: string, href: string): HTMLAnchorElement {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = text;
  return a;
}

/** EPCs last 10 years. A malformed date counts as not expired rather than breaking the list. */
function isExpired(lodgedOn: string | null): boolean {
  if (!lodgedOn || !/^\d{4}-\d{2}-\d{2}$/.test(lodgedOn)) return false;
  return epcExpiry(lodgedOn) < todayIso();
}

/** Lists this long get a filter box: blocks of flats can have dozens of certificates. */
const FILTER_FROM = 12;

function removeFilter(): void {
  document.querySelector("#result-filter-field")?.remove();
}

function addFilter(list: HTMLUListElement, total: number): void {
  const field = document.createElement("div");
  field.className = "field result-filter";
  field.id = "result-filter-field";

  const label = document.createElement("label");
  label.className = "label";
  label.htmlFor = "result-filter";
  label.textContent = "Filter by number or street";

  const input = document.createElement("input");
  input.className = "input";
  input.id = "result-filter";
  input.type = "search";
  input.autocomplete = "off";
  input.setAttribute("aria-controls", "search-results");
  input.setAttribute("aria-describedby", "result-filter-count");

  const count = document.createElement("p");
  count.className = "hint";
  count.id = "result-filter-count";
  count.setAttribute("aria-live", "polite");

  input.addEventListener("input", () => {
    let shown = 0;
    for (const li of list.querySelectorAll<HTMLLIElement>("li[data-address]")) {
      const match = addressMatches(li.dataset.address ?? "", input.value);
      li.hidden = !match;
      if (match) shown += 1;
    }
    if (input.value.trim() === "") count.textContent = "";
    else if (shown === 0)
      count.textContent = `No addresses match. Clear the filter to see all ${total}.`;
    else count.textContent = `Showing ${shown} of ${total} addresses.`;
  });

  field.append(label, input, count);
  list.before(field);
}

function renderResults(hits: SearchHit[], postcode: string): void {
  if (!resultsEl) return;
  resultsEl.replaceChildren();
  removeFilter();
  if (hits.length === 0) {
    resultsEl.hidden = true;
    const p = paragraph(
      `No certificates found for ${postcode}. Check the postcode, or the property may never have had an EPC. `,
    );
    p.append(link("Try the example plan", "/plan/?example=terrace"), ".");
    setStatus([p]);
    return;
  }
  setStatus([
    paragraph(
      `${hits.length} ${hits.length === 1 ? "property" : "properties"} with an EPC at ${postcode}. Choose yours:`,
    ),
  ]);
  for (const hit of hits) {
    const li = document.createElement("li");
    li.dataset.address = hit.address;
    const a = document.createElement("a");
    a.className = "result";
    a.href = `/plan/?cert=${encodeURIComponent(hit.certificateNumber)}`;

    const band = document.createElement("span");
    band.className = "band";
    band.dataset.band = hit.band && isBand(hit.band) ? hit.band : "unknown";
    band.textContent = hit.band ?? "?";
    band.setAttribute("aria-label", `Band ${hit.band ?? "unknown"}`);

    const text = document.createElement("span");
    text.className = "result__address";
    text.textContent = hit.address;
    const meta = document.createElement("span");
    meta.className = "result__meta";
    meta.textContent = ` EPC lodged ${formatDate(hit.lodgedOn)}${isExpired(hit.lodgedOn) ? " · expired" : ""}`;
    text.append(document.createElement("br"), meta);

    a.append(band, text);
    li.append(a);
    resultsEl.append(li);
  }
  const notice = document.createElement("li");
  notice.className = "hint small";
  notice.append(
    "Addresses © Ordnance Survey and Royal Mail. ",
    link("Copyright notice", "/data-licence/"),
    ".",
  );
  resultsEl.append(notice);
  resultsEl.hidden = false;
  if (hits.length >= FILTER_FROM) addFilter(resultsEl, hits.length);
}

async function search(raw: string): Promise<void> {
  const postcode = normalisePostcode(raw);
  if (!postcode) {
    showError("Enter a full UK postcode, like BS1 4DJ.");
    input?.focus();
    return;
  }
  showError(null);
  if (input) input.value = postcode;
  controller?.abort();
  controller = new AbortController();
  if (button) button.disabled = true;
  if (resultsEl) resultsEl.hidden = true;
  removeFilter();
  setStatus([paragraph("Searching the EPC register…")]);

  const url = new URL(window.location.href);
  url.searchParams.set("postcode", postcode);
  window.history.replaceState(null, "", url);

  try {
    const response = await searchPostcode(postcode, controller.signal);
    renderResults(response.results, response.postcode);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    const p = paragraph(
      searchErrorMessage(error instanceof ApiError ? error.code : null, postcode, errorText(error)),
      "error-text",
    );
    p.append(link("See an example plan instead", "/plan/?example=terrace"), ".");
    setStatus([p]);
  } finally {
    if (button) button.disabled = false;
  }
  revealStatus();
}

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  void search(input?.value ?? "");
});

const initial = new URL(window.location.href).searchParams.get("postcode");
if (initial && input) {
  input.value = initial;
  void search(initial);
}
