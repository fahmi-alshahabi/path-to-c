import "./styles/main.css";
import { countVisit } from "./visit";

/** Marks the current section in the main navigation for screen readers and styling. */
function markCurrentNav(): void {
  const path = window.location.pathname;
  for (const link of document.querySelectorAll<HTMLAnchorElement>(".nav a")) {
    const href = link.getAttribute("href");
    if (!href) continue;
    const isCurrent = href === "/" ? path === "/" || path === "/index.html" : path.startsWith(href);
    if (isCurrent) link.setAttribute("aria-current", "page");
  }
}

markCurrentNav();
countVisit();
