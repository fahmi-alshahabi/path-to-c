/**
 * sitemap.xml for the build (see the `sitemap()` plugin in vite.config.ts).
 *
 * Only indexable pages belong in a sitemap: Search Console reports a page that is listed but
 * marked noindex (the plan page, the 404) as an error.
 */

/** Whether a page asks search engines not to index it. */
export function isNoindex(html: string): boolean {
  return /<meta\s+name=["']robots["']\s+content=["'][^"']*\bnoindex\b/i.test(html);
}

/** Every `index.html` page that isn't marked noindex, as sitemap XML. */
export function sitemapXml(
  files: readonly string[],
  read: (file: string) => string,
  siteUrl: string,
): string {
  const urls = files
    .filter((file) => file.endsWith("index.html") && !isNoindex(read(file)))
    .map((file) => `  <url><loc>${siteUrl}/${file.replace(/index\.html$/, "")}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
