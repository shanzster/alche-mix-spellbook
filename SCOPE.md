# AlcheMix — Project Scope

> Context document for AI assistants and collaborators. Read this first.
> It defines what AlcheMix IS, what is shipped, what is planned, and what is
> deliberately OUT of scope. Deeper background: `FEATURE_BRAINSTORM.md`
> (gap analysis vs 25 chem-ed platforms) and `docs/brainstorm/` (research pack).
> Last updated: 2026-11-28.

## What AlcheMix is

An **alchemy-themed chemistry education app** for middle/high-school students
("apprentices"), built around **physical AR trading cards** and a fantasy
narrative (Grimoire, forging, trials, aurum) wrapped around **real, accurate
chemistry**. Sold with a physical card set; classroom-ready with teacher and
admin consoles.

**Two-sided architecture** (enforced by `src/lib/platform.ts`):
- **Website (desktop)** = deep study: simulations, guided lessons, trials.
- **Mobile / installed PWA** = capture companion: AR scanner, AI scavenger
  hunt, quick "glimpses" that hand off to the website for full study.

**Stack:** TanStack Start (file routes in `src/routes/`, do NOT create
`src/pages/` or Next.js conventions) · React · Tailwind v4 with CSS
custom-property tokens (`var(--color-gold)` etc., dark + light) · Firebase
Auth + Firestore · Three.js + MindAR (AR) · TensorFlow.js COCO-SSD +
Gemini (`GEMINI_API_KEY`, server-only via `createServerFn`) · Nitro/Cloudflare.

## Non-negotiable design principles

1. **Real chemistry, illustrative engines.** Values (angles, Ka, half-lives,
   electronegativities) must be textbook-accurate; the engines are curated and
   illustrative, not research-grade physics. Curated datasets are fine; wrong
   data is not.
2. **Keyless fallbacks everywhere.** Every AI feature (`src/lib/ai.ts`) must
   work without a Gemini key via deterministic fallbacks, tagged
   `source: "gemini" | "fallback"`.
3. **Practice ≠ grades.** `practice.*` counters are engagement only. Grades
   and mastery are teacher-entered. Trials store best scores/stars but are
   student-facing motivation, surfaced to teachers as analytics, not grades.
4. **Guide, don't gate.** The Grimoire Guide (`src/lib/guide.ts`) recommends
   an order but locks nothing. Only The Study's topic path gates sequentially.
5. **Failure teaches.** Wrong answers, impossible mixes, and safety mistakes
   get warm teaching moments (the Alchemist's counsel), never punishment.
6. **On-brand naming.** Trials, forging, Codex, aurum, itsura, "the Alchemist"
   — new features should extend the alchemy vocabulary, not break it.
6b. **Games stay in the Arcade.** Owner feedback (2026-09-02): the app must not
   feel "too gamified". Games & rewards (Duel, Class Duels, Placement Trials,
   Hall of Records, Emporium, aurum/streak chips) live only in the hub's
   separate Arcade section — never mixed into the learning-module list, the
   Guide's steps, or module pages. The Grimoire (/cards) is the card
   collection only; the learning path lives at /guide.
   **Benched (owner, 2026-10-01):** the whole Arcade is temporarily hidden
   from navigation via `ARCADE_HIDDEN` in `src/components/StudentShell.tsx`
   — flip the flag to bring it back; routes remain reachable by direct URL.
7. **Both themes, mobile-friendly, token-based styling.** Every surface must
   work in dark and light mode using the existing CSS tokens; wide content
   scrolls horizontally in its own container.
8. **The font system (owner-set 2026-09-03; display voice revised
   2026-10-28).** Three voices, never mixed up: the display voice — **Cinzel**
   inside the grimoire skins (`.grimoire-skin`/`.grimoire-display`), with
   Cyberjunkies as the brand-mark fallback — ONLY for page titles (h1) and big
   hero text; `--font-sans` (system sans, aliased as `--font-ui`) is the body
   and interface font for everything else (names, scores, codes, buttons —
   data NEVER wears the display font); `--font-serif` (Crimson Pro /
   EB Garamond) for subtitles, body prose on marketing pages, and flavour
   text. Full visual direction: `docs/DESIGN_DIRECTION.md` (consult before ANY
   visual work; §12 covers the teacher/school/admin consoles).

## Shipped surface (current)

**Student modules** (all registered in `/app` hub, sidebar nav, and Grimoire Guide):

| Route | Module | Notes |
|---|---|---|
| /cards | Grimoire | Guide TOC + AR card collection, forged-card printing |
| /starters | Daily Starters | Duolingo-style daily rite: 3 AI-written questions (bank fallback), wrong answers teach the correct one, streak + best + run Ledger, cauldron cracks when a streak lapses; a lapsed streak (≥2 days, broken ≤7 days ago) is restored only by PASSING the Mending Trial (4/5 bank questions); feeds SM-2 |
| /lab-safety | Lab Safety | GHS/apparatus study + 10 fail-safely scenario trials |
| /atomic-builder | Atomic Builder | Bohr builder (Z ≤ 20), missions + 15-challenge trial |
| /periodic-table | Periodic Table | 118 elements · **Simplified** poster view (clean family-coloured tiles) + **Interactive** lenses (family / state-vs-temperature slider / trend heat-maps / discovery timeline); tapping an element opens its study page |
| /element/{symbol} | Element study page | Full per-element detail (atom in 3D/Bohr, properties, electron config, real-world "sample items", lore). Reached by tapping a periodic-table tile — replaced the old modal |
| /table-game | Placement Trials | 3-difficulty placement game (name → symbol → riddles) |
| /states | States of Matter | Particle phases, 4 substances (CO₂ sublimes), heating curve |
| /study | The Study | 5 topics × 3 concepts, learn→practise→assess + SM-2 review |
| /molecules | Molecule Shapes | 6 VSEPR molecules, 3D viewer |
| /reactions | Reaction Theatre | 8 reactions, conservation-of-mass ledger, narration |
| /equation-balancer | Equation Balancer | 24 equations, 3 difficulties, persisted Time Attack |
| /codex | Compound Codex | Discovery encyclopedia over the real combiner (~25 compounds) |
| /gas-laws | Gas Laws | PV=nRT sim + AI-generated 5-problem trial |
| /solutions | The Elixir Bench | Solutions & molarity: real solubility limits, particles view, commissions trial |
| /thermo | Cauldron of Heat | Coffee-cup calorimetry, real ΔH data, guided q=mcΔT assay |
| /rates | Reaction Rates | Collision theory sim: temp/concentration/surface/catalyst, quick check |
| /equilibrium | Equilibrium | N₂O₄⇌NO₂ with emergent K in a drawn round-bottom flask over a burner (temperature = rotary burner-valve wheel, `ValveWheel`), Le Chatelier stresses, Haber tab; sustained overpressure (n·T/V) or a near-max flame strains, cracks and SHATTERS the flask — warm "perfectly normal" reset to a fresh one |
| /electro | The Voltaic Forge | Build galvanic cells from real potentials, animated e⁻ flow, trial |
| /forces | Invisible Bonds | IMF sim + 5-substance boiling-point race, quick check |
| /titration | Titration Lab | Strong + weak acid, 3 indicators, pour realism, unknown assay |
| /decay | Radioactive Decay | 6 isotopes, half-life slider |
| /quiz | 3D Visual Quiz | 4 question templates, persisted bests |
| /identifier | Element Identifier (mobile) | Live camera lens — AI reads every item in frame for the elements it contains (on-device COCO-SSD + composition-map fallback when keyless) — plus the 5-round clue-deduction trial with persisted bests; desktop hands off to the phone via QR like /scanner |
| /duel | Duel the Alchemist | vs-AI card battles (easy/medium/hard), stats from real chemistry, forge move |
| /duels | Class Duels | Async PvP vs classmates over the duel engine (duels/{id} Firestore docs) |
| /leaderboard | Hall of Records | Class leaderboards (stars/duels/compounds/streaks) via roster denormalization |
| /shop | The Emporium | Aurum sink: frames, titles, charms with equip slots |
| /class | My Class | The SCHOOL side of the book (2026-11-28): the teacher's posted **lessons**, the noticeboard, a doorway to Assignments, missions at a glance. `HubTabs` separates **My Class** from **AlcheMix** at the top of both /app and /class |
| /profile | My Profile | The apprentice's own page (2026-11-29): picture upload (inline JPEG via `lib/avatar.ts`), name-part edits, account facts (school, class, member since), craft rank and tallies, sign out. Reached from the account menu and the rail |
| /assignments | Assignments | Teacher-authored quizzes + missions, student-side (notices moved to /class) |
| /scanner | AR Scanner (mobile) | MindAR; Alche-mix ceremony runs the REAL combiner; noble gases refuse; forged compounds render as SVG data-cards |
| /scavenger | AI Scavenger Hunt | COCO-SSD + Gemini deep scan; teacher evidence inbox |
| /elements | Element Explorer (public) | ~44 curated elements + lore (etymology/history/alchemy symbols for all 118 in `src/lib/element-lore.ts`) |

**Cross-cutting:** `AccountMenu` (avatar → name/email/role, My Class, **Sign
out**) top-right on desktop and in the mobile top bar · **idle sign-out** after
45 minutes (`src/lib/session.ts`; `/login` explains why) · the three-step
**School Door** (`/school-signup`: school code → class code → account; public
`schoolCodes/{CODE}` lookup; `?school=&code=` share link) · one **forging
legend** (`ForgeLegend`, 2026-11-29) and shared forge-result styles on every
marketing page; the landing's **trust strip** (IUPAC · GHS · DepEd · PISA, CMS-editable) · Ask the Alchemist mentor chat on every student page ·
persistent Trials (`profile.trials`, stars) · aurum currency with The Emporium
as its sink · starter streaks · daily drop vessels on module pages (the Alembic
on /molecules, the Phial on /atomic-builder — 1 drop/day, 300 cap, same
surprise; `DropVessel`) · badges · offline service worker (public/sw.js,
conservative caching) · per-element **study pages** at `/element/{symbol}`
(e.g. `/element/Fe`) — atom in 3D/Bohr, full data, real-world "sample items",
and lore; the periodic table navigates there on tap (no modal).

**Teacher:** an **Overview** dashboard (active-today, mastery pulse,
needs-attention) · classes/join codes (regenerable, 30-day expiry; join
requests accepted/rejected) · **DepEd weighted gradebook** (WW/PT/QA × 4
quarters, per-class weights + score items, transmutation table, computed-not-
stored grades, CSV export, AI class insights with keyless fallback; the
legacy 5-topic gradebook remains) · **Performance tab** (class matrix,
drill-downs, struggling-concepts radar) · **Daily Starters** streak oversight
· **Collections** (Grimoire/Codex oversight) · scavenger evidence review ·
**Quiz Builder** (with curriculum seeding + live class results) · **Mission
Configurator** · **Lessons** (the teacher's own teaching material — title,
text, outside links, AlcheMix modules to practise with; shown on the student's
My Class page) · **Bulletin** (notices the class sees on My Class) · the
Classes tab shows BOTH codes a new student needs (school + class) and copies a
two-code sign-up link — every teacher module mirrors a student surface and
reads the same live data; all authored content stored on the class doc.
Catalogue: `docs/teacher-modules.md`.
Student × teacher journey map (stages, handshakes, directions): `docs/JOURNEY.md`.
**School admin** (`/school`, multi-tenant — see `docs/SCHOOL_MULTITENANCY.md`):
school-scoped console — Overview · Teachers (provision full teacher accounts,
auto-approved with an auto-created class; approve/revoke) · Classes ·
Students (school-wide) · Analytics (school-wide AI insights, keyless
fallback) · School branding. Rules-gated on matching `schoolId`.
**Admin (super admin):** schools CRUD (create a school + its admin account in
one step; confirm-password on every account form); teacher ID + face-match
verification; full CRUD over users, classes and schools; a **Content** CMS
(`/admin?tab=content`, `src/lib/content.ts`: landing copy, About sections,
For-Schools plan tiers, Lexicon terms/words — public pages render
`content/{key}` with the shipped copy as defaults); an append-only audit log;
and a **Data & Backups**
console — export (Timestamp-safe JSON), a **Version Machine** of restorable
snapshots (`backups/{id}`), and import/rollback with a type-to-confirm guard.
Restore writes back where the rules allow (schools fully; users/classes/
verifications merge existing docs — recreating deleted docs needs the Admin SDK
server-side). Needs `firebase deploy --only firestore:rules` for the `backups`
rule to take effect live.

**Key libs:** `profile.ts` (data model + `recordTrial`/`earnAurum`/
`recordStarterRun`) · `curriculum.ts` + `learning.ts` (content + SM-2 + paths)
· `cards.ts` (12 base cards, `combine()` rule-based compound engine) ·
`forged.ts` (dynamic forged cards, `forgedFromMix`) · `ai.ts`/`useAI.ts`
(8 AI capabilities, all wired, all with keyless fallbacks) · `grading.ts`
(DepEd weighted model) · `schools.ts` (multi-tenancy) · `teacher.ts` ·
`admin.ts` · `backup.ts` + `audit.ts` · `guide.ts` · `element-lore.ts` ·
`periodic-table-data.ts` (118 elements + physical data).

## In scope — next (in priority order)

1. **Battles v3** — live duels + card trading with teacher approval.
3. **More AR targets** — the physical set is 12 cards; only 2 compiled targets
   (`public/targets.mind`, via `npm run compile:ar`). **Blocked on card
   artwork assets** — the compile pipeline is ready.
4. **Live class quiz mode** — Kahoot-style hosted session over the existing
   question bank (teacher hosts, per-question class accuracy live).
5. **Scaffolding levels per activity** (LabXchange's 1/2/3 prompt-detail
   pattern) and richer per-element study pages for the ~98 non-RICH elements.
6. **Aurum consumables** — hint scrolls usable in Codex/trials (the shop
   currently sells cosmetics only).

## Out of scope (deliberate — do not build unless the owner changes this)

- **Research-grade engines**: molecular dynamics, quantum chemistry, spectra
  prediction, organic synthesis labs. Wrong level for the audience.
- **LMS/LTI integration** (Canvas/Moodle grade passback). Google-Classroom-
  style share links are the ceiling for now.
- **A separate rewards world** (Legends-of-Learning style). The Grimoire/card
  collection IS the reward world — deepen it instead.
- **Native apps.** PWA + website only.
- **Full i18n and the PhET accessibility quad** — desirable later, but not
  part of the current milestone; don't block features on them.

## Working conventions for AI sessions

- Routes are file-based; `src/routeTree.gen.ts` is auto-generated (regenerates
  on `npm run build` / dev) — never hand-edit it.
- New student modules must be registered in THREE places: `src/routes/app.tsx`
  (MODULES), `src/components/StudentShell.tsx` (NAV), `src/lib/guide.ts` (GUIDE).
- Reuse teaching primitives from `src/components/Learn.tsx` (`ConceptCard`,
  `DidYouKnow`, `ChallengeBanner`) and the trial persistence helpers — don't
  invent parallel systems.
- Verify with `npx tsc --noEmit` and `npm run build` before calling work done.
- Camera/AR flows can only be truly verified on a phone over HTTPS — say so
  honestly when shipping changes to them.
