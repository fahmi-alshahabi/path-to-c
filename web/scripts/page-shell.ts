/** Build-time helpers that every page shares: the typeface preload and the contents list. */

export const FONT_PATH = "/fonts/rethink-sans-v1.woff2";

/** Fetches the typeface with the page, so text settles in one paint. */
export function addFontPreload(html: string): string {
  const tag = `<link rel="preload" href="${FONT_PATH}" as="font" type="font/woff2" crossorigin />`;
  return html.includes(tag) ? html : html.replace("</title>", `</title>\n    ${tag}`);
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/&[a-z]+;|['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Replaces <!-- contents --> with an "On this page" list of the page's h2 headings, giving
 * an id to any heading without one. Pages with fewer than three headings get no list.
 */
export function addContents(html: string): string {
  const marker = "<!-- contents -->";
  if (!html.includes(marker)) return html;
  const end = html.indexOf(marker);
  const items: string[] = [];
  const body = html
    .slice(0, end)
    .replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (whole, attributes: string, inner: string) => {
      const text = inner
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const id = /\bid="([^"]+)"/.exec(attributes)?.[1] ?? slug(text);
      items.push(`<li><a href="#${id}">${text}</a></li>`);
      return attributes.includes("id=") ? whole : `<h2 id="${id}"${attributes}>${inner}</h2>`;
    });
  const list =
    items.length < 3
      ? ""
      : `<nav class="toc" aria-label="On this page"><p>On this page</p><ul>${items.join("")}</ul></nav>`;
  return body + list + html.slice(end + marker.length);
}
