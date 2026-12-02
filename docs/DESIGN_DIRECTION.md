# AlcheMix — Design Direction

> The living record of the visual direction the owner has approved — what the
> "AlcheMix look" IS, the rules that keep it coherent, and the recipes that
> make it work technically. Update this doc in the same commit as any visual
> change that sets a new precedent. Companion docs: `SCOPE.md` (principles),
> `LOGS.md` (how we got here).
>
> Origin: the owner's approved static study at
> `public/design-implementation/index.html` ("OMG I LOVE IT") — the real app
> is converging on that page's voice. Last updated: 2026-11-16.

---

## 1 · The vibe, in one line

**A premium dark-alchemy grimoire**: an illuminated manuscript by day, an
engraved night ceremony after dark — real chemistry presented as treasure.

Touchstones: vintage engraved ink illustration, gold filigree on parchment,
glowing crystals, blackletter headings, tipped-in plates like an old book.
NOT: flat SaaS, generic icon grids, neon gamer UI, anything that reads
"vibe-coded".

## 2 · Typography (the voice)

| Role | Font | Rules |
|---|---|---|
| Display | **Cinzel** (engraved Roman inscription serif) | Title-Case or small-caps feel. LARGE sizes only (h1/h2, hero text), weight 600. Small headings fall back to Crimson Pro semibold. Replaced blackletter UnifrakturMaguntia on 2026-10-28 — adviser flagged the blackletter as unreadable for kids; Cinzel keeps the engraved-manuscript voice while staying legible. |
| Body / serif voice | **Crimson Pro** (with EB Garamond fallback) | Paragraphs, buttons, taglines on marketing pages. Italic for flavour lines. |
| Data strings | UI sans, bold | Join codes, element symbols, formulas — anywhere character ambiguity matters. Chemical casing is sacred: `NaCl`, never `NACL`. |
| App interior | `--font-sans` body + blackletter page titles | See the two skins below. |

Loaded via Google Fonts in `src/routes/__root.tsx`. Cyberjunkies remains the
fallback brand font. (Blackletter touchstone below is historical — the shipped
display voice is now Cinzel.)

**The two skins** (in `src/styles.css`):
- `.grimoire-skin` — full voice (serif body + blackletter display + gold
  plates). For GUEST pages: landing, /about, /learn, /schools, /lexicon,
  /elements, auth doors.
- `.grimoire-display` — light touch (blackletter page titles only, sans body
  kept). For app shells (StudentShell, teacher, admin) — dense UIs stay
  readable.

## 3 · Colour

Token-driven, both themes always (SCOPE principle 7). The palette family:
deep ink navy (`--mist` dark `#0b1220`), warm parchment cream (light
`#f6f3ec`), antique gold (`--gold`), teal (`--emerald-elixir`, primary),
violet (`--wraith`). Gold is the ornament colour of the grimoire look —
rules, seals, frames, tallies. Teal is the arcane glow. Never invent new
hex values in components; use the tokens.

## 4 · Ornament rules

- **NO icon libraries on marketing surfaces.** Lucide/generic icons read
  "vibe-coded" (owner, twice). Use instead: Roman numerals (`mg-num` style),
  gold hairlines, ✦ glyphs, or real art. Small functional icons inside the
  app's dense UIs are tolerated.
- **Plates, not pictures**: `ink-panel` = double gold-ruled engraving plate
  (+ optional `ink-halftone` grain). Art images are presented as **tipped-in
  plates**: `rounded-2xl overflow-hidden` + 1px gold-mix border + deep soft
  shadow + optional caption strip on `--color-slate-sunken`. This works in
  BOTH themes with zero blending tricks because the art keeps its own
  background.
- **Seals**: square art cropped `rounded-full object-cover` with a gold ring
  + glow — used as section emblems (astrolabe = educators, compass = CTA,
  lens = analysis).
- **Bands**: full-width art strips — torn-parchment seam between chapters,
  workbench band masked into the footer of every guest page (top-fade mask).
- Brand vocabulary in copy: Grimoire, forging, trials, Codex, aurum, the
  Alchemist, apprentices. Never coin new fantasy words (no "atelier").

## 5 · The hero formula (landing)

Centred ceremony, layered parallax — the Alchemist is the middle hero, big:
1. Hall backdrop (theme pair) — slowest layer
2. Grain overlay (gold dust / ink stains)
3. Crystal frame ringing the edges
4. Side wings (left ruins/column, right monolith/cliff) — fastest
5. The Alchemist figure (cutout, bottom-fade mask) — drifts WITH the cursor
   while everything else leans away
6. Centred blackletter headline over the figure (dark veil for legibility),
   tagline + CTAs in a soft mist band at the foot

Every layer: `data-par="mouseX,mouseY,scroll"` + `will-change-transform`.
One rAF loop, eased pointer (0.12 lerp), idle guard, paused offscreen and
during theme ripples, disabled under prefers-reduced-motion.

## 6 · Theme pairing (non-negotiable)

Every piece of fixed art ships as a DAY and NIGHT edition, swapped with
`dark:` / `dark:hidden` classes — backdrops, grains, frames, wings, figures,
even the chronicle deck box and its cards. Generate night editions by
image-referencing the day edition (gpt_image_2_5 `image_references`) so the
design stays identical across editions. Theme switching is a RIPPLE: the new
mode fills the page as a circle from the toggle (View Transitions API in
`src/lib/theme.ts`; instant fallback).

## 7 · Signature interactions

- **The deck box** (What is AlcheMix): closed box → hover/tap → box opens
  (glow inside), dips down, two cards rise into a line. Real generated
  images, no SVG. Spring cubic-bezier(.34,1.56,.64,1), staggered delays.
- **Scroll-reveal** on sections (opacity + 28px rise).
- **Theme ripple** (above).
- Chemistry interactions stay REAL: the landing forge demo runs the actual
  `combine()` valence engine; impossible mixes get the Alchemist's counsel.

## 7b · App-shell navigation (student = the reference)

The student shell (`StudentShell.tsx`) is the canonical app-shell chrome; the
teacher and admin consoles mirror it so the whole product feels like one book.

- **Desktop:** a slim floating `glass-strong` rail pinned left-centre (crest →
  section runes with a teal active spine-marker → contents/theme/sign-out),
  no top bar. Hover name-chips.
- **Mobile:** a floating `glass-strong` top bar (logo + title + theme) **and a
  fixed `glass-strong` bottom tab bar** (`bottom-2 inset-x-2 h-16`,
  `justify-around`) — one tab per section, a 2px teal top-marker on the active
  tab, `text-[10px]` labels. Thumb-reachable; never an in-content scroll strip.
  Pages reserve `pb-28` on mobile so nothing hides behind the bar.
- **Overflow (>5 sections, e.g. the teacher console):** the bar shows the first
  few primary sections + a **“More”** slot that opens a bottom sheet (same
  `sheet-up` + `orb-rune` language as the student chapter sheet) with the rest;
  “More” carries the active top-marker when the current section lives inside it.
  On desktop the rail just scrolls (`scroll-slim`, `overflow-y-auto`).
- **Guest `FloatingNav` (landing/marketing)** is a DIFFERENT pattern — a single
  glass pill **pinned to the left edge** with the logo orb as its FIRST item
  and the six links after it in reading order (owner 2026-11-30: "far left",
  "I need margins", "logo far left"). The side margin grows with the viewport
  (`px-3` / `md:px-8` / `xl:px-12`) and the theme + auth controls on the right
  use the same inset. On mobile the six links collapse behind a hamburger
  (glass sheet aligned left under the pill); the pill keeps only logo + menu +
  theme + auth so it can't overflow a narrow phone.

## 8 · Technical guardrails (learned the hard way)

- `mix-blend-mode` must live on the SAME element as any transform —
  transforms and `z-index` stacking contexts on ancestors isolate blending
  (white-box bug). Prefer flood-cut transparencies (`cutout2.py` in the
  session scratchpad pattern — dark-bg and white-bg keyers) over blending.
- No `background-attachment: fixed` — use a `position:fixed` backdrop div
  (`bg-grimoire-fixed`).
- **Never parallax a `mix-blend-mode` layer, and never move a layer BEHIND
  one.** A blended layer re-rasterises against its backdrop every frame the
  blend or the backdrop moves — 8 blended hero layers over a moving backdrop was
  the landing's scroll jank. Fix (landing hero): grain, crystal-frame, side
  wings AND the backdrop are STATIC; only the (non-blended) Alchemist figure +
  headline parallax, on top of the already-composited scene. Keep it that way.
- No `backdrop-filter` over animated layers.
- Serve decorative art as WebP at ~display size (PNG masters stay full-res).
- `content-visibility: auto` on below-fold marketing sections.
- Prefetch + decode BOTH themes' art at idle (CSS backgrounds on
  display:none don't load until shown → first theme flip stalls otherwise).
- Reduced motion: every loop and animation must check/respect it.
- **3D viewers MUST pause their render loop off-screen** (IntersectionObserver
  gating `requestAnimationFrame`) — a three.js loop that renders every frame
  while scrolled away is a constant GPU/CPU drain (this caused site-wide lag).
  Both `Molecule3D` and `BohrModel3D` do this. On MARKETING pages, load three.js
  lazily (`LazyMolecule3D` — dynamic import + visibility gate) so the ~550 KB
  chunk never hits first paint.
- **Serve UI/art at display size.** Keyed cutouts in `public/ui/` are ≤400 px;
  don't ship 1024² PNGs for 48 px emblems.

## 9 · Asset map (what lives where)

| Folder | Contents |
|---|---|
| `public/real-app-hero-page/` | Landing hero layers ONLY (owner's rule): theme-paired backdrops, grains, crystal frames, side wings, figure cutouts (`cut-*`). |
| `public/chronicle/` | Deck-box interaction: box closed/open + H/O cards, day & night editions (`*-dark`), `-src` = uncut masters. |
| `public/dark-alchemy-vibe/` | The 29-piece art library + named derivatives: `plate-*` (illustration plates), `seal-*` (round emblems), `band-*` (strips), `ornament-rings` (transparent), `cut-*` (transparencies). |
| `public/ui/` | 34 keyed custom game-UI cutouts (owner's `OTHER ASSETS`, flood-keyed to transparency): `close-button`, `check-button`, `arrow-button`; `banner-*`, `divider-*`, `nameplate-gold`, `tooltip-parchment`; `medal-*`/`badge-*`/`emblem-atom` (craft ranks); `potion-*`/`flask-*`/`beaker-*`, `mortar-pestle`/`bunsen-burner`/`test-tube-rack`/`grimoire-book`/`scroll-diploma`/`scepter-wand` (lab objects); `icon-*`, `frame-*`. Source originals stay in `public/OTHER ASSETS/` (can be deleted to slim the deploy). |
| `public/backdrops/` | Generated page backdrops (night-ink / parchment-day) for `bg-grimoire-fixed`. |
| `public/other_cards/mix/` | **Compound card faces** (`<formula>.png`, 1200×1600) forged by Alche-mix — rendered, not drawn: `npm run render:mix-cards`. Recipe: ink navy ground, gold double rule + corner gems in the bond accent, swirl bands in the two elements' card colours, ink vignette circle with a ball-and-stick diagram (dashed sticks + charge badges = ionic, solid = covalent), Cyberjunkies name ribbon, Georgia formula with real subscripts, italic Georgia "uses", hazard strip, formula ribbon. Same 3:4 as the physical cards. Precedent set 2026-12-02; the owner's hand-drawn element cards remain the reference, these are their printed-compound siblings. |
| `public/hero/` | Split ceremony layers + `layers.json` (the benched AlchemistHero component). |
| `public/crystals/` | Generated element GLBs + manifest (benched with AlchemistHero). |
| `public/Hero-Section/`, `Modal-Texture/` | The earlier inked-dusk direction (sky/clouds/cliff/wizard, scroll + rollers) — superseded on the landing but reusable (scroll texture, rings). |

Generation style prompt anchor: *"vintage engraved ink illustration with
watercolor tint — parchment, deep navy, antique gold, teal glow"*. Always
generate on pure white (or near-black) and flood-cut; chain
`image_references` for same-object variants. ~0.25 credits/image.

## 10 · Status / to-do

- **Guest-page conformance pass complete (2026-10-14).** All 7 guest pages
  (`/`, /about, /learn, /elements, /lexicon, /schools, /grimoire) now verified:
  `grimoire-skin` ✓, NO lucide/icon libraries ✓ (icons → `✦` glyphs, `.mg-num`
  numerals, gold-dot bullets, `plate-*`/`seal-*` art), NO decorative pill labels
  ✓, workbench footer band ✓. `tsc` + `npm run build` clean.
- **Done (2026-10-14):** auth doors carry a faint **compass seal** watermark
  behind the form (in `AuthLayout`); /lexicon header gained an **astrolabe seal**
  (gold ring + glow). The static study page remains at `/design-implementation/`
  as the reference artifact.
- Benched, kept in repo: `AlchemistHero.tsx` ceremony component (Bohr-era),
  the Bohr hero itself.

## 11 · Precedents set 2026-10-14

- **Loading state = `AlcheLoader`** (`src/components/AlcheLoader.tsx`), never a
  spinning icon. Gold-filigree round-bottom flask, teal elixir that breathes,
  rising bubbles; no rotation; all motion paused under `prefers-reduced-motion`.
  Use `<AlcheLoader label=… />` full-screen, `<FlaskMark />` inside a shell.
- **NO floating pill labels. ANYWHERE. (Owner rule — do not reintroduce.)**
  A decorative pill = a `rounded-full` + border/tinted-bg + small `uppercase`
  `tracking-[…]` eyebrow badge sitting above a heading (e.g. the old
  "ALL 118 ELEMENTS", "About AlcheMix AR"). The owner has flagged these three
  separate times as "so vibecoded" — they are banned on every page, marketing
  or app. Replace them with a **plain typographic eyebrow**: a bare `<p>` with
  `text-xs tracking-[0.3em] uppercase` in a muted accent, no border, no bg, no
  rounding. (This does NOT ban functional pills — interactive filter chips,
  nav links, auth buttons, data chips keep their pill shape; the ban is on
  decorative *label* badges only.)
- **Marketing pages carry NO icon library.** The `/about` rebuild dropped
  lucide entirely and uses typographic ornament only: `.mg-num` numerals
  (numeral + gold rule) in place of icon chips, `✦` glyphs, real art plates/bands.
- **Honest first, poetry second.** A marketing page's opening paragraph must be
  plain enough to survive a reader who's never heard of AlcheMix; grimoire voice
  comes after. Stated limits ("illustrative, not research-grade") are a feature.
- **Modals are scriptures, not squares** (`ScriptureModal`, 2026-10-14). An
  ornate roller rod (`Modal-Texture/roller.png`) at each end of a parchment body
  (`Modal-Texture/parchment.jpg`) that UNROLLS open — horizontally on desktop,
  vertically on phones — with a roll-up close; reduced-motion opens instantly.
  The scroll surface is ALWAYS cream, so its content uses fixed ink colours
  (`INK #2c1f0e`, `INK_SOFT #6b5231`, `SCROLL_GOLD #8a5a12`, category darkened via
  `color-mix(cat 52%, INK)`), NOT theme tokens. First applied to the element modal.
- **Auth is email/password only** — no third-party (Google) sign-in, to minimise
  login-error surface. Signup collects atomic name parts + optional school.
- **Admin/educator consoles wear the `grimoire-display` shell, same family as the
  student app** (set with the `/admin` rebuild, 2026-10-14). Do NOT fall back to
  flat pill-tab + slate-card layouts for management UIs. *Superseded in detail
  by §12 — the consoles have since split into two layout patterns (teacher icon
  rail vs. school/admin labeled sidebar + full-bleed content).*
- **`ArcaneField`** (`src/components/ArcaneField.tsx`, 2026-10-14) — the premium
  moving backdrop: large teal/violet/gold gradient orbs orbiting in slow circles
  behind the glass (pure-CSS `@keyframes arcane-spin`, token colours, frozen under
  `prefers-reduced-motion`). Use it in place of the static `bg-aurora` when a
  surface should feel alive (first set on `/admin`). Keep orbs blurred + low-
  opacity so content stays legible.
- **Technical/internal logins are minimalistic and role-locked** (`TechLogin`):
  plain centred card, no grimoire art, one dedicated door per role — they are
  tooling, not marketing surfaces. *Partially superseded (2026-10-28): only the
  teacher door still uses `TechLogin`; admin and school-admin got styled,
  on-theme doors of their own — see §12. The terminal/"control-plane" look was
  tried for the admin door and REJECTED by the owner.*

## 12 · Console design direction — teacher · school admin · super admin (current)

Set across the 2026-10-28 console build-out (`c390c9f` → `99fb27f`); this is
the direction to follow for ALL privileged-console UI work.

**One family, three accents.** Every console wears `grimoire-display` over
`bg-arcane` with the moving **`ArcaneField`** backdrop and `glass` cards.
Each console has a signature accent token that drives its active-nav marker,
orb-runes, and primary buttons — never invent new hexes:

| Console | Route | Accent | Layout |
|---|---|---|---|
| Teacher | `/teacher` | `--color-emerald-elixir` (teal) | Student-shell mirror: slim floating `glass-strong` **icon rail** left (`RailChip` hover tooltips), content `max-w-6xl`. Mobile: top bar + 4-tab bottom bar + "More" bottom sheet. 10 sections. |
| School admin | `/school` | `--color-amber-scry` (amber) | **REBUILT Apple-minimal (2026-11-11) — see §13.** Flat `w-60` hairline sidebar + `max-w-5xl` content on a plain `--color-mist` canvas. Mobile: edge-to-edge blurred top bar + 6-tab bottom bar. |
| Super admin | `/admin` | `--color-wraith` (violet) | **REBUILT Apple-minimal (2026-11-11) — see §13.** Flat `w-60` hairline sidebar + `max-w-6xl` content; live red badge count on Verifications kept. Mobile: blurred top bar + scrollable section strip. 8 sections. |

**Console conventions:**
- Blackletter/display type (Cinzel) is for HEADINGS ONLY — names, labels,
  scores, buttons, codes, table cells are `font-ui`/`font-sans` (the
  "blackletter-on-data" bug was purged 2026-10-28; don't reintroduce it).
- **Data management renders as TABLES, not card lists (owner rule 2026-11-11 —
  `REQUIREMENTS.md` R1).** One row per record, one column per attribute,
  actions in a trailing column; row details (e.g. ID review) expand as a
  `colSpan` secondary row, never a separate card. Wide tables scroll inside
  their own container. Cards stay for stats/summaries/settings panes only.
  Big-data rule R2 (filter/paginate in the DATABASE, never
  load-everything-then-filter) applies to every record list.
- List tabs share a toolbar pattern (search input + filter select) with
  `Pager` pagination. CRUD runs through modals (`UserEditModal`,
  `SchoolEditModal`, …).
- Both themes must hold on every console surface (token-driven; `ThemeToggle`
  lives in each console's chrome).

**Role-locked doors** (each checks the signed-in role and bounces mismatches):
- `/admin/login` — `AdminLogin`, **"The Warden's Door"**: grimoire voice, gold
  double-ruled plate, astrolabe-seal watermark, Cinzel title, show/hide master
  key, caps-lock warning, "Unseal the console" button.
- `/school/signin` — `SchoolLogin`: polished branded single-card **school
  portal**, amber accent, logo seal, caps-lock warning. (Route is `signin`,
  not `login`, to avoid colliding with the student `/school-login` id.)
- `/teacher/login` — plain `TechLogin` (emerald button, "AlcheMix · internal"
  eyebrow). The four doors cross-link in their footers.
- The student/educator marketing doors (`/login`, `/educator`) remain the
  split-panel `AuthLayout` grimoire doors — a different, richer pattern.

**Custom 404** — "The Lost Transmutation" (`src/components/NotFound.tsx`,
wired via `notFoundComponent` in `__root.tsx`): reuses hero art (ArcaneField,
backdrop, crystals) with the astrolabe seal standing in as the zero. Frozen
under reduced-motion. Never ship a bare router 404.

## 13 · Console direction: RICH SHELL, DISCIPLINED DATA (owner-settled, 2026-11-11)

This direction was reached iteratively in one day — learn from the arc:
1. Owner asked for "clean and minimalistic as Apple" → a flat Apple-minimal
   pass (reference pack saved in **`reference_ui/`** — still consult it for
   data discipline: tables, spacing, one accent, quiet captions).
2. Owner then flagged the flat result as **"templated and vibe coded… a bit
   ugly"** and finally: **"look at the student side, it's so pretty — I want
   it like that."**

**The settled synthesis for consoles (first applied to `/school`):**
- **Chrome = the student side's grimoire-glass voice.** `grimoire-display` +
  `bg-arcane` + moving `ArcaneField`; a floating `glass-strong` rounded
  sidebar; glass cards (`slate-sunken` mix + blur + soft deep shadow); Cinzel
  page titles with a small tracking eyebrow; a gold hairline flourish; a soft
  accent fill on the active nav row (spine markers are retired — see the
  sidebar rule below; console subtitles are sans per addendum 2, the serif
  flavour voice stays on student/marketing surfaces).
- **Data = Apple discipline.** Record lists are TABLES (REQUIREMENTS R1),
  numbers are neutral sans (`font-ui`, tabular), semantic colour only
  (pass/fail/warning), grouped source-list nav (Manage / Insights /
  Settings), quiet captions, no chip piles, DB-side filtering as the goal
  (R2). Card titles may use the display voice; CELL DATA NEVER does.
- **Tenant branding:** `--school-accent` from `schools.brandColor` (amber
  fallback) drives active nav, buttons, seals, focus rings; the school's
  logo/monogram seal + name head the sidebar; the content h1 is the ACTIVE
  SECTION with the school name as its eyebrow.
- Flat `--color-mist` canvases and borderless "clean" shells are REJECTED for
  consoles — they read as templates. Richness lives in the chrome; restraint
  lives in the data.
- **Professional register (owner, 2026-11-11): the console must not read like
  a student is using it.** All console COPY is administrator-grade: plain
  institutional English in subtitles/hints ("Provision teacher accounts,
  review credentials and manage access"), no playful or in-world phrasing
  ("under your banner", "apprentices", "✦ AI" are out — "AI-generated" is
  in). Product feature names (Grimoire, Codex, Alche-mix, aurum) may appear
  but framed as USAGE METRICS ("element cards (Grimoire)", "aurum in
  circulation"), never as game flavour. Glows stay subtle (seal glow ≤ ~16%
  mix); the fantasy voice belongs to student/marketing surfaces only.

The rules, in short (current — the settled synthesis above and the 2026-11-16
addenda below are the authority):
- **Accent used sparingly.** The role accent (amber) colors ONLY the active
  nav row, primary buttons, and small highlights. Numbers are neutral;
  semantic grade colors (pass green / fail red) remain — they're data.
- **Sidebar = a branded macOS-style source list, never a flat "Menu" column
  (refined 2026-11-11 — the owner flagged the first flat pass as "templated,
  vibe-coded").** Anatomy, top to bottom: a quiet AlcheMix anchor line → the
  TENANT'S identity (school logo, or a brand-colour monogram, + name +
  "School portal" caption) → nav rows GROUPED under small captions (Manage /
  Insights / Settings), active row = soft accent fill + accent icon +
  semibold label → hairline-topped footer (avatar · email · theme · sign-out
  icons in one row). No "Menu" label, no gradient avatars, no spine markers.
- **The accent is the tenant's own `brandColor`** (`--school-accent` CSS var
  set on the console root, amber fallback) — the console re-skins itself per
  school; the admin sets it in the School tab. Table rows get a faint hover
  fill. The content `h1` is the ACTIVE SECTION name (the school's name lives
  in the sidebar — never title both).
  Mobile bars are edge-to-edge with `backdrop-blur` + hairline.
- Both themes still MUST hold (tokens only).
- Grimoire stays on student/marketing surfaces; this precedent is for the
  management consoles. Where §12 conflicts with §13 for a console the owner
  has asked to clean up, §13 wins.

Superseded (historical — the flat-Apple pass the owner rejected as
"templated and vibe coded"; recorded here so it is not retried. Do NOT
follow these):
- ~~**Neutral canvas, flat cards.** Plain `--color-mist` page, `--color-card`
  cards with a 1px `--color-border` hairline + a whisper of shadow
  (`0 1px 2px rgba(0,0,0,0.05)`). NO `ArcaneField`, NO `glass`, NO gradients
  or glows.~~ Overruled by the settled synthesis: console chrome is the
  student side's grimoire-glass voice — `bg-arcane` + `ArcaneField`, a
  floating `glass-strong` sidebar, glass cards.
- ~~**One sans voice.** `font-ui` only — no Cinzel/`font-display`, no serif,
  no uppercase-tracked eyebrows. Page title = one big bold sans `h1`
  (~28px); card titles = 15px semibold; captions = xs gray.~~ Overruled:
  Cinzel page titles with a small tracking eyebrow are IN for console
  chrome; the surviving discipline lives in the data rules (cell data is
  always `font-ui`, captions 11px sans, console subtitles sans — addendum 2).

**§13 addendum — console dashboard anatomy (reviewer-feedback pass,
2026-11-16, first applied to `/school` Overview):**
- **Dashboard landing = greeting strip → ≤5 KPI tiles → attention banners →
  2/3 main + 1/3 side rail.** KPI tile = tinted icon plate (14% accent mix)
  left, big neutral number right. The side rail holds Quick access (icon
  grid of shortcuts), a Notice board (latest class bulletins), and the
  school code. Secondary stat floods live below the fold, never above the
  KPIs.
- **Status renders as pill chips, never bare words** — shared `SPill`
  (good = emerald / warn = gold / bad = crimson / muted): 12% tinted bg +
  28% hairline. "rejected" displays as "Revoked".
- **Wide tables pin their trailing action column** (`STICKY_CELL`:
  `position: sticky; right: 0`, near-opaque slate-sunken/mist mix + edge
  shadow) so row actions never scroll off-screen.
- **Every analytics surface leads with a visual**: `SDonut` (SVG donut,
  headline figure in the centre, legend with counts + %) and `SSpark`
  (tiny bar sparkline) are the console-approved chart primitives — token
  colours only, no chart libraries.
- **Empty states = icon + one-line explanation + ONE primary CTA** (accent
  button that unblocks the state, e.g. "Copy school code", "Add a
  teacher"), never a bare sentence.
- Form fields in consoles get a visible label above the input; placeholders
  are examples, not labels.

**§13 addendum 2 — "The Administrator's Ledger" (2026-11-16, `/school`):
ceremony in the chrome, clarity in the data.**
- **Palette jobs, not decoration**: the tenant accent (`--school-accent`)
  colors INTERACTIVE things only (buttons, links, active nav, focus);
  **gold = earned/official** (the school/class `CodeChip`, badges, verified);
  **crimson = needs you today** (alert banner spine, at-risk numbers).
  Violet (`--color-wraith`) is committed as a DATA-VIZ colour only.
- **Chart tokens** `--chart-1…5` (teal, gold, amber, violet, muted-parchment)
  are set on the console root; every chart (SSpark, SDonut segments,
  comparison bars) draws from these, never from the interactive accent.
  Grade visuals keep semantic pass/fail colours (banded on `PASS`).
- **One alert per page**: a single `AlertBanner` card (red/gold left spine,
  one row per issue, single-line truncating text) sits ABOVE the KPIs and is
  the only urgency surface — no scattered warning tiles.
- **The Overview rail pattern repeats on every manage tab**: Teachers
  (add-teacher form + school code), Classes (expired codes + ungraded
  gradebooks), Students (export + at-risk list + directory note). The main
  2/3 column is stats → toolbar → table; the rail is that entity's actions
  and context.
- **Raw platform counters live behind a `<details>` disclosure** ("Platform
  usage") — they're reference, not a dashboard.
- **Type floor**: the 10px tier is gone — captions are 11px; console
  subtitles are sans (the serif accent voice stays on student/marketing
  surfaces only).
- Kit components in `/school` to reuse (extract when a second console needs
  them): `StatTile`, `MiniStat`, `SPill`, `AlertBanner`, `EmptyState`,
  `CodeChip`, `SSpark`, `SDonut`, `SBar`, `STICKY_CELL`, quick-access tile.

### Addendum (2026-11-16, evening) — console de-slop precedent

The school console's chrome is QUIET; richness lives in one content moment
per screen (the engagement donut on Overview). Settled by this pass:

- **Card titles are sans** (`font-ui text-[15px] font-semibold`). Cinzel
  (`font-display`) appears only on the page h1, the mobile header title,
  and identity marks (the school seal monogram). A display serif on every
  card heading reads as themed slop, not craft.
- **No decorative accents in chrome**: the seal has no glow, the sidebar
  divider is a plain `--color-border` hairline (the gold gradient divider
  is retired), captions/eyebrows are neutral `text-parchment/55` — the
  accent is reserved for interaction (active nav, primary buttons, links).
- **No tracked-uppercase chrome labels**: nav group labels and the
  "Administration" caption are sentence case at normal tracking; the page
  eyebrow keeps uppercase but at 0.14em and neutral color.
- **No greeting headlines**: the Overview strip leads with the date; the
  reader's name may appear in the supporting line only.
- **Quick access is a quiet list**, not a grid of accent-tinted icon
  tiles — shortcut rows with neutral 16px icons.
- **One highlight hue per chart**: the engagement donut uses teal
  (`--chart-1`) for the one segment that matters and neutral parchment
  steps for the rest. Multi-hue segment rings are out.

These rules apply to all three consoles; /teacher and /admin should adopt
them wherever the same patterns appear.

### Addendum (2026-11-16, late night) — the Administrator's Ledger shell

The school console's shell is no longer a floating glass rail over the
arcane wash — it is a LEDGER: a registrar's book.

- **The spine**: a full-height, flush-left night-navy panel using the new
  constant tokens `--ledger` (#121b2d), `--ledger-ink` (#e9eef7),
  `--ledger-gold` (#e0b457). It does NOT flip with the theme — a book's
  spine is the same in any light. Gold marks the open page (active nav),
  the seal is a round gold-ringed mark, the right edge is a gold hairline.
  Never use theme gold (`--gold`) on the spine; it goes illegible in light
  mode.
- **The pages**: calm paper canvas (`--mist`), no ArcaneField orbs behind
  administrative records; bright `--card` record cards on top.
- **The rule**: one gold double hairline under the page title — the page's
  single ornament.
- **The strip**: headline figures sit in ONE hairline-divided ledger row
  (gap-px grid over the border color), not five floating tiles.

Character lives in the spine, the rule, and one content moment; the
records stay quiet. The teacher/admin consoles may adopt the ledger shell
later; until then they keep their existing shells.

### Addendum (2026-11-28) — reviewer round: two halves, labelled demos, a way out

- **The student hub has TWO halves, shown as one separator.** `HubTabs`
  (`src/components/HubTabs.tsx`) sits at the top of both `/app` and `/class`:
  **My Class** (what the TEACHER posts — lessons, notices, assignments) and
  **AlcheMix** (the platform's own modules). Same glass strip, same orb icons,
  teal active state; the subtitle under each name says what lives there. Do
  not fold teacher-posted content into the module grid again.
- **Chapters are pillars (2026-11-29, supersedes the portrait grid).** The
  home grid is ONE row of tall `glass` pillars, one per chapter (The Bench,
  Foundations, The Study, Molecules & Reactions, Advanced Labs, Prove Your
  Craft, Field Work, + The Arcade when unbenched): a large `emblem-arcane`
  (h-20) chapter icon, the chapter name, "N modules", a one-line promise and a
  "Hover to open" / "Tap to open" hint. Hover (mouse) or tap (touch) opens the
  pillar in place: the face shrinks to a header row and the modules inside
  appear as compact rows (h-11 emblem · name · one-line summary). Click pins,
  Escape unpins, focus opens for keyboards; only one pillar is open at a time.
  Two-up on phones, three-up from `lg` (owner 2026-11-30: "3 big cards in 1 row" — supersedes seven-up on 2xl). The owner's words: "full pillars (The
  Bench — card) then when hovered or tapped, it will show the cards inside".
- **Every live demo wears a label.** A simulation or forge embedded on a
  marketing page must be preceded by a plain eyebrow ("What you're looking
  at"), one sentence of explanation and a one-line "Try it" instruction. Live
  demos live on How It Works only; other pages link to them.
- **Account menu, everywhere.** `AccountMenu` (avatar + first name → glass
  sheet: name, email, role, My Class, Sign out) sits top-right beside the
  theme toggle on desktop and inside the mobile top bar. Sign-out is never
  only an icon at the foot of a rail again. Sessions end after 45 idle minutes
  (`lib/session.ts`); the door explains why.
- **Codes are never the same colour.** School code = gold, class code = teal,
  on every surface that shows them (teacher Classes tab, school console, the
  School Door). The School Door is three labelled steps with a step rail.
- **Public nav reads start-to-end**: How It Works · Elements · The Cards |
  Lexicon · For Schools · About. The public card page is "The Cards" — the
  in-app collection keeps the name Grimoire.
- **One forging legend (2026-11-29).** `ForgeLegend` is the only way forging
  is explained on a marketing page: base cards → a **gold-framed compound**
  with an emerald bond pill, or the **amber, dashed "The Alchemist counsels"**.
  Every live forge (landing `ForgeRite`, `MiniForge`, and the student forge
  when it is next touched) takes its result styles from
  `src/components/ForgeLegend.tsx` — never restyle a forge result locally.
  The legend sits on `/`, `/learn`, `/schools` and `/about`.
- **Sources before story.** The landing's trust strip (IUPAC · UN GHS · DepEd
  · PISA) sits directly under Chapter I. Credibility content belongs there,
  not on About.
- **My Profile (2026-11-29).** The picture is a gold-ringed circle (h-28) with
  a teal initial fallback; "Upload a picture" is a `btn-arcane`, "Remove" is
  quiet crimson text. Cards: picture · name (edit in place, three name parts)
  · account facts (`Fact` label-over-value) · craft + tallies (`emblem-arcane`
  h-10 tiles, three-up) · session row with Sign out. Images are prepared in
  the browser (`lib/avatar.ts`) and stored inline — no Storage bucket.

### Addendum (2026-11-30) — ONE public-page system (`PublicPage.tsx`)

Owner: "landing page and about page and every other page … should at least be
consistent in layout and page styling" (Elements keeps its own layout).

- **Every guest page is built from `src/components/PublicPage.tsx`** — `/`,
  /about, /learn, /grimoire, /lexicon, /schools. Do not hand-roll a shell,
  hero, section head or footer on a marketing page again; extend the kit.
- **Shell**: `PublicShell` = `grimoire-skin bg-arcane` + the `bg-arcane-stars`
  layer, `FloatingNav`, the page, the workbench band, and ONE footer line
  ("✦ AlcheMix — Augmented Chemistry Education ✦"). Full-page art backdrops
  are retired on guest pages; page-specific art belongs in the hero only (the
  landing ceremony, the About hall) via `PageHero`'s `art` slot.
- **Hero**: `PageHero` — `EYEBROW` (10/12 px, 0.3–0.4em tracking, gold) ·
  `HERO_TITLE` (2.6rem → 7xl Cinzel) · one plain serif lede (max-w-2xl) · an
  optional ✦-separated contents line · CTA row · optional seal/emblem.
  `pt-28 md:pt-36`, no viewport-height heroes except the landing ceremony.
- **Rhythm**: `Section` = `py-12 md:py-16` on a `WIDTH` container (`wide`
  6xl default · `default` 5xl · `prose` 4xl · `narrow` 3xl); `spacing="tight"`
  only for a run of adjacent panels (About's chapters).
- **Heads**: `SectionHead` = `EYEBROW` + `TITLE` (`text-3xl sm:text-4xl
  md:text-5xl`), optional italic serif `sub`, optional `mg-num` numeral and an
  emblem above. One scale everywhere — centred or left-aligned.
- **Plates**: content sits on `ink-panel` (square corners, double gold rule).
  `parchment-border` is reserved for depictions of the printed cards. Art is a
  `PLATE` (gold hairline + deep shadow). Seals use `Seal`.
- **Close**: every page ends on a `ClosingPlate` (seal · eyebrow · title ·
  italic body · CTAs · footnote) — the landing keeps its own summons plate,
  which the component mirrors.
- **Student hub pillars are three per row** (owner: "3 big cards in 1 row"),
  the My Progress ledger is gone, and an enrolled student sees an
  **Assignments** card (total assigned + "N still to do") in the top band.
