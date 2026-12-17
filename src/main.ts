import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-serif/400.css";
import "@fontsource/ibm-plex-serif/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./style.css";

import { marked } from "marked";
import DOMPurify from "dompurify";

/* ---------- site theme ---------- */

const THEME_KEY = "ostracon-theme";
const themeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-set-theme]"));

function setTheme(theme: string, persist: boolean) {
  document.documentElement.dataset.theme = theme;
  for (const button of themeButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.setTheme === theme));
  }
  if (persist) localStorage.setItem(THEME_KEY, theme);
}

setTheme(document.documentElement.dataset.theme || "light", false);

for (const button of themeButtons) {
  button.addEventListener("click", () => setTheme(button.dataset.setTheme ?? "light", true));
}

/* ---------- live markdown demo ---------- */

const demoInput = document.querySelector<HTMLTextAreaElement>("#demo-input")!;
const demoOutput = document.querySelector<HTMLElement>("#demo-output")!;
let demoTimer: number | undefined;

function renderDemo() {
  demoOutput.innerHTML = DOMPurify.sanitize(marked.parse(demoInput.value) as string);
}

demoInput.addEventListener("input", () => {
  window.clearTimeout(demoTimer);
  demoTimer = window.setTimeout(renderDemo, 120);
});

// Tab inserts a tab stop instead of leaving the field.
demoInput.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  event.preventDefault();
  const { selectionStart, selectionEnd, value } = demoInput;
  demoInput.value = `${value.slice(0, selectionStart)}  ${value.slice(selectionEnd)}`;
  demoInput.selectionStart = demoInput.selectionEnd = selectionStart + 2;
  renderDemo();
});

renderDemo();

/* ---------- nav highlighting ---------- */

const links = new Map(
  Array.from(document.querySelectorAll<HTMLAnchorElement>(".nav-links a")).map((a) => [a.hash.slice(1), a]),
);

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of links.values()) {
        link.classList.toggle("active", link.hash === `#${entry.target.id}`);
      }
    }
  },
  { rootMargin: "-40% 0px -55% 0px" },
);

for (const id of links.keys()) {
  const section = document.getElementById(id);
  if (section) observer.observe(section);
}
