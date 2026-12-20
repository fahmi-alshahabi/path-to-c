/**
 * Settings the owner changes by hand. Both the Vite build (footer, privacy and terms
 * snippets) and the planner UI read them.
 */

/**
 * The owner's Ko-fi page for voluntary one-off tips, e.g. "https://ko-fi.com/yourname".
 * null hides every support link on the site. tests/site-config.test.ts checks the format.
 */
export const SUPPORT_URL: string | null = "https://ko-fi.com/fahmi_alshahabi";
