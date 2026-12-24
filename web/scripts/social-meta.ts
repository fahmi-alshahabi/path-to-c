/**
 * Link-preview tags (Open Graph and Twitter cards) for every page, added at build time so
 * no page can forget them. Images live in public/og/ and are made by scripts/og-images.mjs.
 */

/** Page path → preview image name; the first match wins, and "home" is the fallback. */
const IMAGE_RULES: ReadonlyArray<[RegExp, string]> = [
  [/^\/guides\/([\w-]+)\/$/, "guide-$1"],
  [/^\/guides\/$/, "guides"],
  [/^\/insights\/$/, "insights"],
  [/^\/insights\/areas\/$/, "areas"],
  [/^\/rules\/$/, "rules"],
];

const attr = (s: string) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** "/guides/flat/index.html" → "/guides/flat/"; "/404.html" stays as it is. */
export function pagePath(file: string): string {
  return file.replace(/index\.html$/, "");
}

export function previewImage(path: string, imageExists: (name: string) => boolean): string {
  for (const [pattern, name] of IMAGE_RULES) {
    if (pattern.test(path)) {
      const image = path.replace(pattern, name);
      return imageExists(image) ? image : "home";
    }
  }
  return "home";
}

/**
 * Adds og:url, og:image (with size and alt text), og:site_name and a large Twitter card to a
 * page's head. Fills in og:title, og:description and og:type from the page when missing.
 */
export function addSocialMeta(
  html: string,
  path: string,
  siteUrl: string,
  imageExists: (name: string) => boolean,
): string {
  if (path.endsWith("404.html") || html.includes('property="og:image"')) return html;
  const title =
    /<title>([^<]*)<\/title>/.exec(html)?.[1]?.replace(/\s*\|\s*Path to C$/, "") ?? "Path to C";
  const description = /<meta\s+name="description"\s+content="([^"]*)"/.exec(html)?.[1];
  const image = previewImage(path, imageExists);
  const tags = [
    html.includes('property="og:title"')
      ? null
      : `<meta property="og:title" content="${attr(title)}" />`,
    html.includes('property="og:description"') || !description
      ? null
      : `<meta property="og:description" content="${description}" />`,
    html.includes('property="og:type"') ? null : '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Path to C" />',
    `<meta property="og:url" content="${siteUrl}${path}" />`,
    `<meta property="og:image" content="${siteUrl}/og/${image}.png" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${attr(title)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
  ].filter((t): t is string => t !== null);
  return html.replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
}
