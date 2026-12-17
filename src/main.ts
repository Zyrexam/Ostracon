import { marked } from "marked";
import DOMPurify from "dompurify";

type DocKey = "field-notes.md" | "strata.md" | "README.md";
type Mode = "editor" | "split" | "preview";

interface Doc {
  md: string;
}

const docs: Record<DocKey, Doc> = {
  "field-notes.md": {
    md: String.raw`# Trench 4, north section

Notes from the east face, recorded in the order the layers came up.
Depth is measured from the modern ground surface.

| layer | depth | colour | find |
| --- | --- | --- | --- |
| Topsoil | 0–22 cm | #3b2f24 | Root casts |
| Colluvium | 22–48 cm | #d7a13c | Struck flint |
| Occupation | 48–71 cm | #9c3a1f | Coarseware, bone |
| Bedrock | 71–100 cm | #c9b9a1 | Fractures only |

> The occupation layer is thickest against the east baulk, where the finds cluster.

![North section, east face](/field-sketch.svg)

## Finds to log

- [x] Draw the coarseware rim sherd
- [x] Photograph the flint scatter in plan
- [ ] Weigh the bone sample
- [ ] Check the section drawing against the level book

## Where the dates sit

The charcoal sample from the occupation layer gives $t = 1240 \pm 30$ BP. Treat it as a terminus post quem for the wall cut.

## Recording order

` + "```mermaid\ngraph LR\n  A[Section] --> B[Context sheet] --> C[Register]\n```" + String.raw`

The sketch is stored beside these notes as ` + "`drawings/section.svg`" + String.raw`.`,
  },
  "strata.md": {
    md: String.raw`# How a page gets made

Ostracon reads a Markdown file, renders it and writes it back. Nothing in that loop leaves the machine.

## The loop

` + "```mermaid\ngraph LR\n  A[Write] --> B[Preview] --> C[Export]\n```" + String.raw`

## Area check

The plan area of the trench is $A = \pi r^2$, with $r = 2.5$ m.

## Palette in use

- **Oxide** #9c3a1f for the occupation layer
- **Ochre** #d7a13c for colluvium and highlights
- **Umber** #2c2219 for topsoil

## Export

- Save a standalone HTML file, styles inline: https://commonmark.org
- Print, or save as PDF, from the preview`,
  },
  "README.md": {
    md: String.raw`# About this workspace

This folder holds the notes for Trench 4. Open a file from the sidebar, or press ` + "`Ctrl+P`" + String.raw` to jump to any other file in it.

## Working here

- Each tab keeps its own undo history.
- Ctrl+Click on a file opens it in a second window.
- An edit made in another app reloads here when the file changes on disk.

## Before closing the trench

- [x] Open the workspace folder
- [ ] Add the plan drawing for Trench 4
- [ ] File the context sheets for the coarseware

> Check the level book before the section is backfilled.`,
  },
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------- editor source view ---------- */

const tableSep = /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-*:?\s*\|?\s*$/;

function highlightInline(text: string): string {
  return text
    .replace(
      /#[0-9a-fA-F]{6}\b/g,
      (hex) =>
        `<span class="ed-swatch" style="background:${hex}"></span><span class="t-hex">${hex}</span>`,
    )
    .replace(/`([^`]+)`/g, '<span class="t-code">`$1`</span>')
    .replace(/\*\*([^*]+)\*\*/g, '<span class="t-b">**$1**</span>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<span class="t-link">[$1]($2)</span>')
    .replace(/\$([^$<]+)\$/g, '<span class="t-math">$$$1$</span>');
}

function highlightSource(md: string): string {
  return md
    .split("\n")
    .map((line) => {
      const e = esc(line);
      let inner: string;
      if (/^#{1,6} /.test(line)) inner = `<span class="t-h">${e}</span>`;
      else if (/^\s*```/.test(line)) inner = `<span class="t-fence">${e}</span>`;
      else if (tableSep.test(line)) inner = `<span class="t-bar">${e}</span>`;
      else if (/^> ?/.test(line))
        inner = `<span class="t-bar">&gt;</span><span class="t-q">${highlightInline(
          esc(line.replace(/^> ?/, "")),
        )}</span>`;
      else {
        let body = highlightInline(e);
        body = body.replace(
          /^(\s*)([-*+]|\d+\.) /,
          '$1<span class="t-bar">$2 </span>',
        );
        body = body.replace(/\[([ xX])\]/g, '<span class="t-task">[$1]</span>');
        inner = body;
      }
      return `<span class="ln"><span class="ln-text">${inner || " "}</span></span>`;
    })
    .join("");
}

/* ---------- preview maths, diagrams and cleanup ---------- */

const texCmds: Record<string, string> = {
  pm: "±",
  mp: "∓",
  pi: "π",
  times: "×",
  cdot: "·",
  le: "≤",
  ge: "≥",
  approx: "≈",
  ne: "≠",
  to: "→",
};

function texToHtml(tex: string, block: boolean): string {
  let s = esc(tex.trim());
  s = s.replace(/\\([a-zA-Z]+)/g, (m, c) => texCmds[c] ?? m);
  s = s.replace(/(^|[^a-zA-Z])([a-zA-Z])(?![a-zA-Z])/g, "$1<i>$2</i>");
  s = s.replace(/\^\{([^}]+)\}|\^(\w)/g, (_, a, b) => `<sup>${a ?? b}</sup>`);
  s = s.replace(/_\{([^}]+)\}|_(\w)/g, (_, a, b) => `<sub>${a ?? b}</sub>`);
  return `<span class="math${block ? " math-block" : ""}">${s}</span>`;
}

function typesetMath(md: string): string {
  return md
    .replace(/\$\$([^$\n]+)\$\$/g, (_, tex) => texToHtml(tex, true))
    .replace(/\$([^$\n]+)\$/g, (_, tex) => texToHtml(tex, false));
}

function diagramSvg(code: string): { svg: string; label: string } | null {
  const nodes: string[] = [];
  const ids: string[] = [];
  const edges: Array<[number, number]> = [];
  const index = (id: string, label?: string) => {
    let i = ids.indexOf(id);
    if (i < 0) {
      i = nodes.length;
      ids.push(id);
      nodes.push(label ?? id);
    } else if (label) {
      nodes[i] = label;
    }
    return i;
  };

  for (const raw of code.split("\n")) {
    const line = raw.trim();
    if (!line || /^(graph|flowchart)\b/.test(line)) continue;
    const chain = line
      .split("-->")
      .map((part) => part.trim())
      .filter(Boolean);
    if (chain.length < 2) continue;
    const parsed = chain.map((part) => {
      const m = /^([\w-]+)(?:\[([^\]]+)\])?/.exec(part);
      return m ? index(m[1], m[2]) : -1;
    });
    for (let n = 0; n < parsed.length - 1; n++) {
      if (parsed[n] >= 0 && parsed[n + 1] >= 0) edges.push([parsed[n], parsed[n + 1]]);
    }
  }
  if (!nodes.length || !edges.length) return null;

  const w = 104;
  const h = 40;
  const gap = 44;
  const top = 26;
  const width = nodes.length * w + (nodes.length - 1) * gap + 8;
  const midY = top + h / 2;

  const boxes = nodes
    .map((label, n) => {
      const x = 4 + n * (w + gap);
      const fill = n === Math.floor((nodes.length - 1) / 2) && nodes.length > 2 ? "#d7a13c" : "#f7f2e6";
      return `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="5" fill="${fill}" stroke="#211b15" stroke-width="1.5"/><text x="${x + w / 2}" y="${midY + 4.5}" text-anchor="middle" font-size="13" font-weight="600" fill="#211b15">${esc(label)}</text>`;
    })
    .join("");

  const arrows = edges
    .map(([a, b]) => {
      const x1 = 4 + a * (w + gap) + w;
      const x2 = 4 + b * (w + gap);
      const dir = x2 >= x1 ? 1 : -1;
      const tip = x2 - 3 * dir;
      const base = tip - 7 * dir;
      const shaftEnd = x2 - 9 * dir;
      return `<path d="M${x1 + 4 * dir} ${midY}H${shaftEnd}" fill="none" stroke="#211b15" stroke-width="1.5"/><path d="M${base} ${midY - 4.5}L${tip} ${midY}L${base} ${midY + 4.5}Z" fill="#211b15"/>`;
    })
    .join("");

  return {
    svg: `<svg viewBox="0 0 ${width} 92" role="presentation" focusable="false" font-family="'IBM Plex Sans', system-ui, sans-serif">${boxes}${arrows}</svg>`,
    label: `Mermaid diagram: ${nodes.join(", then ")}.`,
  };
}

function addSwatches(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const targets: Text[] = [];
  while (walker.nextNode()) {
    const t = walker.currentNode as Text;
    if (t.parentElement?.closest("code, pre")) continue;
    if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/.test(t.data)) targets.push(t);
  }
  for (const t of targets) {
    const frag = document.createDocumentFragment();
    const re = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t.data))) {
      frag.append(t.data.slice(last, m.index));
      const hex = m[0];
      const wrap = document.createElement("span");
      wrap.className = "hex";
      const sw = document.createElement("span");
      sw.className = "swatch";
      sw.style.background =
        hex.length === 4
          ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
          : hex;
      wrap.append(sw, hex);
      frag.append(wrap);
      last = m.index + m[0].length;
    }
    frag.append(t.data.slice(last));
    t.replaceWith(frag);
  }
}

/* ---------- state ---------- */

let current: DocKey = "field-notes.md";
let mode: Mode = "split";

const sourceEl = document.querySelector<HTMLElement>("#demo-source code")!;
const sourceScroll = document.querySelector<HTMLElement>(".source")!;
const previewScroll = document.querySelector<HTMLElement>(".preview-pane")!;
const previewEl = document.querySelector<HTMLElement>("#demo-preview")!;
const panesEl = document.querySelector<HTMLElement>("#demo-panes")!;
const statusEl = document.querySelector<HTMLElement>("#demo-status")!;
const appDocEl = document.querySelector<HTMLElement>("#app-doc")!;
const crumbEl = document.querySelector<HTMLElement>("#crumb-file")!;
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>(".tab"));
const fileRows = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".row-file"),
);
const modeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".seg button"),
);

const modeLabel: Record<Mode, string> = {
  editor: "Editor view",
  split: "Split view",
  preview: "Preview view",
};

function toggleTask(taskText: string, checked: boolean) {
  const lines = docs[current].md.split("\n");
  const idx = lines.findIndex((l) => {
    const m = /^\s*[-*] \[[ xX]\] (.*)$/.exec(l);
    return m !== null && m[1].trim() === taskText;
  });
  if (idx < 0) return;
  lines[idx] = lines[idx].replace(/\[[ xX]\]/, checked ? "[x]" : "[ ]");
  docs[current].md = lines.join("\n");
  renderSource();
}

function renderSource() {
  sourceEl.innerHTML = highlightSource(docs[current].md);
}

function renderPreview() {
  const key = current;
  const raw = marked.parse(typesetMath(docs[current].md), {
    gfm: true,
    async: false,
  }) as string;
  const host = document.createElement("div");
  host.innerHTML = DOMPurify.sanitize(raw);
  const root = host;

  // Mermaid fences become authored inline diagrams.
  root.querySelectorAll("pre > code.language-mermaid").forEach((code) => {
    const pre = code.parentElement!;
    const diagram = diagramSvg(code.textContent ?? "");
    if (!diagram) return;
    const fig = document.createElement("div");
    fig.className = "diagram";
    fig.setAttribute("role", "img");
    fig.setAttribute("aria-label", diagram.label);
    fig.innerHTML = diagram.svg;
    pre.replaceWith(fig);
  });

  // Tables scroll inside a focusable wrapper.
  root.querySelectorAll("table").forEach((table) => {
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    wrap.tabIndex = 0;
    wrap.setAttribute("role", "region");
    wrap.setAttribute("aria-label", "Table, scrolls sideways");
    table.replaceWith(wrap);
    wrap.append(table);
  });

  // Heading anchors.
  const slug = key.replace(/\W+/g, "-");
  root.querySelectorAll("h1, h2, h3").forEach((h, n) => {
    const id = `demo-${slug}-${n + 1}`;
    h.id = id;
    const a = document.createElement("a");
    a.className = "anchor";
    a.href = `#${id}`;
    a.textContent = "#";
    a.setAttribute("aria-label", `Link to ${h.textContent ?? "section"}`);
    h.append(a);
  });

  // Task checkboxes become real controls wired back to the source.
  root
    .querySelectorAll<HTMLInputElement>('li > input[type="checkbox"]')
    .forEach((input) => {
      const li = input.closest("li")!;
      const text = document.createElement("span");
      while (input.nextSibling) text.append(input.nextSibling);
      const taskText = (text.textContent ?? "").trim();
      input.disabled = false;
      input.setAttribute("aria-label", taskText || "Task");
      input.addEventListener("change", () =>
        toggleTask(taskText, input.checked),
      );
      const label = document.createElement("label");
      label.className = "task-label";
      label.append(input, text);
      li.replaceChildren(label);
    });

  // Outside links open in a new tab.
  root.querySelectorAll<HTMLAnchorElement>('a[href^="http"]').forEach((a) => {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });

  addSwatches(root);
  previewEl.replaceChildren(...Array.from(root.childNodes));
  previewEl.setAttribute("aria-label", `Rendered preview of ${key}`);
}

function updateStatus() {
  statusEl.textContent = `${modeLabel[mode]}: ${current}`;
}

function selectDoc(key: DocKey) {
  current = key;
  appDocEl.textContent = key;
  crumbEl.textContent = key;
  let activeTabId = "";
  tabs.forEach((tab) => {
    const on = tab.dataset.tab === key;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on) activeTabId = tab.id;
  });
  fileRows.forEach((row) => {
    const on = row.dataset.tab === key;
    row.classList.toggle("is-active", on);
    if (on) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
  });
  if (activeTabId) panesEl.setAttribute("aria-labelledby", activeTabId);
  sourceScroll.scrollTop = 0;
  previewScroll.scrollTop = 0;
  renderSource();
  renderPreview();
  updateStatus();
}

function setMode(next: Mode) {
  mode = next;
  panesEl.dataset.mode = next;
  modeButtons.forEach((btn) =>
    btn.setAttribute("aria-pressed", String(btn.dataset.layout === next)),
  );
  updateStatus();
}

/* ---------- wiring ---------- */

tabs.forEach((tab) => {
  tab.addEventListener("click", () => selectDoc(tab.dataset.tab as DocKey));
  tab.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(tab);
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const target = tabs[next];
    selectDoc(target.dataset.tab as DocKey);
    target.focus();
  });
});

fileRows.forEach((row) => {
  row.addEventListener("click", () => {
    selectDoc(row.dataset.tab as DocKey);
    tabs.find((t) => t.dataset.tab === row.dataset.tab)?.focus();
  });
});

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.layout as Mode));
});

selectDoc(current);
