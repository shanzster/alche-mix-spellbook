// Renders printable PNG card faces for the compounds the AR deck can forge.
//
//   npx tsx scripts/render-mix-cards.ts            → public/other_cards/mix/<formula>.png
//   npx tsx scripts/render-mix-cards.ts H2O LiH    → only those formulas
//
// Each card is laid out as HTML/SVG in the Grimoire's printed-card style (ink
// navy, gold rules, swirl bands in the two elements' colours, a ball-and-stick
// vignette) and screenshotted with headless Chrome at 2× (1200×1600) so it
// prints cleanly. Compound data comes straight from the real combiner
// (`combine()` in src/lib/cards.ts) — nothing is hand-typed here except the
// 2-D atom layout. `forgedFromMix()` (src/lib/forged.ts) uses the PNG when one
// exists for a formula and falls back to its inline SVG otherwise.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { cardBySymbol, combine, type Card } from "../src/lib/cards";
import { formulaDisplay } from "../src/lib/forged";

const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "other_cards", "mix");
const TMP_DIR = path.join(ROOT, "node_modules", ".cache", "mix-cards");
const FONT = path.join(ROOT, "public", "fonts", "Cyberjunkies.ttf");
const W = 600,
  H = 800; // 3:4, the Grimoire's card aspect; rendered at 2×

// Gold ornament + the two bond accents (same values as BOND_ACCENT in forged.ts).
const GOLD = "#d4b25a",
  INK = "#0b1220",
  CREAM = "#f6f3ec";
const BOND_ACCENT = { ionic: "#d4b25a", covalent: "#34d399" } as const;

// 2-D ball-and-stick layouts: which two element cards, and where each atom
// sits (unit circle, scaled into the vignette). Sticks join atom indices.
interface Layout {
  pair: [string, string];
  atoms: { sym: string; x: number; y: number }[];
  sticks: [number, number][];
}
const LAYOUTS: Record<string, Layout> = {
  H2O: {
    // bent, ~104.5°
    pair: ["H", "O"],
    atoms: [
      { sym: "O", x: 0, y: -0.15 },
      { sym: "H", x: -0.62, y: 0.4 },
      { sym: "H", x: 0.62, y: 0.4 },
    ],
    sticks: [
      [0, 1],
      [0, 2],
    ],
  },
  LiH: {
    pair: ["Li", "H"],
    atoms: [
      { sym: "Li", x: -0.42, y: 0 },
      { sym: "H", x: 0.42, y: 0 },
    ],
    sticks: [[0, 1]],
  },
  BH3: {
    // trigonal planar, 120°
    pair: ["B", "H"],
    atoms: [
      { sym: "B", x: 0, y: 0 },
      { sym: "H", x: 0, y: -0.86 },
      { sym: "H", x: -0.75, y: 0.43 },
      { sym: "H", x: 0.75, y: 0.43 },
    ],
    sticks: [
      [0, 1],
      [0, 2],
      [0, 3],
    ],
  },
  Li2O: {
    pair: ["Li", "O"],
    atoms: [
      { sym: "O", x: 0, y: 0 },
      { sym: "Li", x: -0.88, y: 0 },
      { sym: "Li", x: 0.88, y: 0 },
    ],
    sticks: [
      [0, 1],
      [0, 2],
    ],
  },
  B2O3: {
    // B–O–B spine, two more O on each boron
    pair: ["B", "O"],
    atoms: [
      { sym: "O", x: 0, y: 0.18 },
      { sym: "B", x: -0.52, y: -0.22 },
      { sym: "B", x: 0.52, y: -0.22 },
      { sym: "O", x: -0.52, y: -0.92 },
      { sym: "O", x: -1.0, y: 0.2 },
      { sym: "O", x: 0.52, y: -0.92 },
      { sym: "O", x: 1.0, y: 0.2 },
    ],
    sticks: [
      [0, 1],
      [0, 2],
      [1, 3],
      [1, 4],
      [2, 5],
      [2, 6],
    ],
  },
};

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
/** "H₂O" → tspans so the subscripts actually drop (Georgia has no sub glyphs). */
function formulaSvg(formula: string, size: number) {
  return formula.replace(
    /\d+/g,
    (d) =>
      `<tspan font-size="${size * 0.55}" dy="${size * 0.22}">${d}</tspan><tspan dy="${-size * 0.22}"></tspan>`,
  );
}
function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}
function swirls(r: () => number, cols: string[]) {
  let out = "";
  for (let i = 0; i < 30; i++) {
    const x = r() * W,
      y = r() * H,
      rad = 50 + r() * 130,
      turns = 1.5 + r() * 2;
    const pts: string[] = [];
    for (let t = 0; t <= 1; t += 0.03) {
      const a = t * turns * Math.PI * 2,
        rr = rad * (1 - t);
      pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr * 0.8).toFixed(1)}`);
    }
    out += `<polyline points="${pts.join(" ")}" fill="none" stroke="${cols[Math.floor(r() * cols.length)]}" stroke-width="${(5 + r() * 14).toFixed(1)}" stroke-linecap="round" opacity="${(0.28 + r() * 0.34).toFixed(2)}"/>`;
  }
  return out;
}
function stars(r: () => number) {
  let out = "";
  for (let i = 0; i < 60; i++) {
    const x = r() * W,
      y = r() * H,
      s = 3 + r() * 8;
    out += `<path d="M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z" fill="#fff6dc" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`;
  }
  return out;
}
function ribbon(cx: number, cy: number, w: number, h: number) {
  const x = cx - w / 2,
    y = cy - h / 2,
    n = 16;
  return `<path d="M${x} ${y} H${x + w} L${x + w + n} ${cy} L${x + w} ${y + h} H${x} L${x - n} ${cy} Z" fill="${INK}" stroke="${GOLD}" stroke-width="2.5"/>`;
}
function atom(sym: string, cx: number, cy: number, r: number, el: Card, charge?: string) {
  const id = `g${sym}${Math.round(cx)}${Math.round(cy)}`;
  return `
  <radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity="0.9"/><stop offset="0.25" stop-color="${el.nucleus}"/><stop offset="1" stop-color="${el.color}"/></radialGradient>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})" stroke="${INK}" stroke-width="3"/>
  <text x="${cx}" y="${cy + r * 0.36}" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="${r * 1.05}" fill="${INK}">${sym}</text>
  ${charge ? `<circle cx="${cx + r * 0.78}" cy="${cy - r * 0.78}" r="${r * 0.34}" fill="${INK}" stroke="${GOLD}" stroke-width="1.5"/><text x="${cx + r * 0.78}" y="${cy - r * 0.78 + r * 0.13}" text-anchor="middle" font-family="Georgia, serif" font-size="${r * 0.42}" fill="${CREAM}">${charge}</text>` : ""}`;
}

function html(formula: string) {
  const lay = LAYOUTS[formula];
  if (!lay) throw new Error(`No layout for ${formula} — add one to LAYOUTS`);
  const [a, b] = lay.pair.map((s) => cardBySymbol(s)!);
  const mix = combine(a, b);
  if (!mix.valid || mix.formula !== formula || !mix.bond)
    throw new Error(`combine(${lay.pair}) gave ${mix.formula ?? mix.reason}, expected ${formula}`);
  const accent = BOND_ACCENT[mix.bond];
  const name = mix.commonName ?? mix.name ?? formula;
  const r = rng(formula.split("").reduce((n, c) => n + c.charCodeAt(0), 0));
  const cx = W / 2,
    vy = 330,
    vr = 150;
  const big = lay.atoms.length <= 3 ? 42 : lay.atoms.length === 4 ? 38 : 30;
  const charges = mix.bond === "ionic";
  const ionCharge = (el: Card) =>
    charges ? `${el.val === 1 ? "" : el.val}${el.sign === 1 ? "+" : "−"}` : undefined;
  const sticks = lay.sticks
    .map(([i, j]) => {
      const p = lay.atoms[i],
        q = lay.atoms[j];
      return `<line x1="${cx + p.x * vr * 0.86}" y1="${vy + p.y * vr * 0.86}" x2="${cx + q.x * vr * 0.86}" y2="${vy + q.y * vr * 0.86}" stroke="${CREAM}" stroke-width="${charges ? 5 : 9}" stroke-linecap="round" ${charges ? 'stroke-dasharray="9 8"' : ""} opacity="0.9"/>`;
    })
    .join("");
  const atoms = lay.atoms
    .map((p) => {
      const el = cardBySymbol(p.sym)!;
      return atom(p.sym, cx + p.x * vr * 0.86, vy + p.y * vr * 0.86, big, el, ionCharge(el));
    })
    .join("");
  const hazard = mix.hazard && mix.hazard !== "none" ? mix.hazard.toUpperCase() : "";
  const usesLines: string[] = [];
  let cur = "";
  for (const w of (mix.uses ?? "").split(/\s+/)) {
    const nx = cur ? `${cur} ${w}` : w;
    if (nx.length > 40 && cur) {
      usesLines.push(cur);
      cur = w;
    } else cur = nx;
  }
  if (cur) usesLines.push(cur);
  const uses = usesLines
    .slice(0, 3)
    .map(
      (l, i) =>
        `<text x="${cx}" y="${612 + i * 30}" text-anchor="middle" class="uses">${esc(l)}</text>`,
    )
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: "Cyberjunkies"; src: url("file:///${FONT.replace(/\\/g, "/")}"); }
  html,body{margin:0;background:${INK};width:${W}px;height:${H}px;overflow:hidden}
  .name{font-family:"Cyberjunkies",Georgia,serif;font-size:34px;fill:${CREAM};letter-spacing:1px}
  .formula{font-family:Georgia,serif;font-weight:bold;fill:${CREAM}}
  .badge{font-family:system-ui,sans-serif;font-size:15px;letter-spacing:3px;fill:${accent}}
  .meta{font-family:system-ui,sans-serif;font-size:14px;letter-spacing:2px;fill:${CREAM}}
  .uses{font-family:Georgia,serif;font-style:italic;font-size:19px;fill:${CREAM};fill-opacity:0.82}
  .haz{font-family:system-ui,sans-serif;font-size:14px;letter-spacing:3px;fill:#f87171}
  .forged{font-family:system-ui,sans-serif;font-size:12px;letter-spacing:2px;fill:${GOLD};fill-opacity:0.7}
  </style></head><body><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><clipPath id="inner"><rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="20"/></clipPath>
    <radialGradient id="vig" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity="0.85"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="${INK}"/>
    <g clip-path="url(#inner)">
      <rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="${a.color}" opacity="0.18"/>
      ${swirls(r, [a.color, a.nucleus, b.color, b.nucleus, accent])}
      ${stars(r)}
      <rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="url(#vig)"/>
    </g>
    <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="24" fill="none" stroke="${GOLD}" stroke-width="3.5"/>
    <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="16" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.6"/>
    ${[
      [44, 44],
      [W - 44, 44],
      [44, H - 44],
      [W - 44, H - 44],
    ]
      .map(
        ([x, y]) =>
          `<path d="M${x} ${y - 9} l9 9 l-9 9 l-9 -9 z" fill="${accent}" stroke="${GOLD}" stroke-width="1.5"/>`,
      )
      .join("")}

    <rect x="${cx - 110}" y="58" width="220" height="34" rx="17" fill="${INK}" stroke="${accent}" stroke-width="1.5" opacity="0.95"/>
    <text x="${cx}" y="81" text-anchor="middle" class="badge">${mix.bond.toUpperCase()} BOND</text>

    <circle cx="${cx}" cy="${vy}" r="${vr + 10}" fill="${INK}" opacity="0.92" stroke="${GOLD}" stroke-width="3"/>
    <circle cx="${cx}" cy="${vy}" r="${vr - 2}" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="6 5" opacity="0.8"/>
    ${sticks}${atoms}

    <text x="${cx}" y="548" text-anchor="middle" class="formula" font-size="74">${formulaSvg(formula, 74)}</text>

    ${ribbon(cx, 128, 330, 56)}
    <text x="${cx}" y="140" text-anchor="middle" class="name">${esc(name.replace(/\s*\(.*\)$/, ""))}</text>

    ${uses}
    ${hazard ? `<text x="${cx}" y="714" text-anchor="middle" class="haz">⚠ ${hazard}${mix.unstable ? " · UNSTABLE" : ""}</text>` : `<text x="${cx}" y="714" text-anchor="middle" class="forged">FORGED BY ALCHE-MIX</text>`}

    ${ribbon(cx, 752, 340, 40)}
    <text x="${cx}" y="757" text-anchor="middle" class="meta">${esc(formulaDisplay(formula))}  |  ${esc(a.symbol)} + ${esc(b.symbol)}  |  ${mix.bond.toUpperCase()}</text>
  </svg></body></html>`;
}

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LAYOUTS);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });
for (const formula of wanted) {
  const htmlPath = path.join(TMP_DIR, `${formula}.html`);
  const png = path.join(OUT_DIR, `${formula}.png`);
  fs.writeFileSync(htmlPath, html(formula));
  execFileSync(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=2",
      `--window-size=${W},${H}`,
      `--screenshot=${png}`,
      `file:///${htmlPath.replace(/\\/g, "/")}`,
    ],
    { stdio: "ignore", timeout: 60000 },
  );
  console.log("wrote", path.relative(ROOT, png));
}
