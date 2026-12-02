# AlcheMix — Development Logs

> Running log of what was built, changed, and decided — newest day first.
> Each entry names its commit(s) so the diff is one `git show` away.
> Companion docs: `SYSTEM_TECHNICALITIES.md` (how the system is built) and
> `ALGORITHM_OF_THE_SYSTEM.md` (how the core mechanics work).

---

## 2026-12-02 (Tuesday)

> AR Scanner: three more scannable elements — **Lithium, Boron, Oxygen** —
> each with the two-stage crystal → humanoid reveal. No logic change; the
> scanner, Grimoire and mix ceremony all key off `AR_ELEMENTS`.

### Lithium, Boron, Oxygen join the AR deck

- **Models** copied from the owner's `05_MISC/3D_Models/` into
  `public/3d-models/{lithium,boron,oxygen}/<el>-crystal.glb` +
  `<el>-humanoid.glb` (the oxygen pair had no file extension — renamed on copy).
  ~45 MB of static assets, same order of size as the existing He/H pairs.
- **`AR_ELEMENTS`** (`CrystalAR.tsx`) gained the three entries (real masses,
  categories, three short facts each) appended after hydrogen — anchor index =
  compile order, so new elements always go at the END.
- **Trigger cards:** the owner delivered real card art for Li/B/N/O the same
  day (248×331 exports — fine, but a 2× export would give MindAR more feature
  points). Renamed to `image-trigger-<element>.png`; the generated placeholders
  I had used for a few hours were overwritten. Nitrogen's card is in place but
  it has no model, so it stays out of `AR_ELEMENTS` and the compile for now.
- **`targets.mind`** recompiled with all six cards (default list in
  `scripts/compile-mind-target.mjs` updated to match). `CARD_COLOR` in
  `cards.tsx` now has every AR element so Grimoire tiles pick up their colour.
- **Not done:** Nitrogen — no nitrogen model exists in `05_MISC/3D_Models/`
  (there is one unlabelled `hf_20261017_202943_….glb` with a coral/pink texture
  that may or may not be it). `AR_IMPLEMENTATION.MD` updated accordingly.
- **`05_MISC/3D_Models/IMPORT_LOG.md`** (outside the repo, next to the raw
  files) now tracks every model's import status so nothing is copied twice.

### Two-card cap on the AR scanner (owner: "limit the 3D to only 2 cards")

- Three cards in frame meant three ~15 MB-texture models rendering plus three
  tracks per frame — phones stuttered or crashed. `MAX_CARDS = 2` in
  `CrystalAR.tsx`: MindAR now tracks `MAX_CARDS + 1` targets (was
  `AR_ELEMENTS.length` — every tracked target costs CPU each frame), the first
  two cards found are "active" (drawn, mixable, claimed to the Grimoire), any
  further card is tracked but its spinner is hidden, it isn't tappable, isn't
  claimed, and doesn't feed the mix.
- **Modal:** when a third card appears, an alert dialog — "Only two cards may
  be present in the forging" — covers the viewport; the Alche-mix button hides.
  It clears itself the moment a card leaves the frame (a waiting third card is
  then promoted and summoned), or "Dismiss" hides it for that episode.
- Found/lost bookkeeping moved from a `Set` to an ordered `inFrame` list +
  `applyCap()`, and the first-find ceremony into `summon(t)` so promotion can
  trigger it.

### Models load on demand, with a background prefetch (owner: "isn't this slow?")

- Before: all 12 element models (each with three 2048² textures, ~50 MB of GPU
  memory per model once decoded) loaded the moment the camera started —
  several hundred MB on a phone, regardless of which cards were shown. That,
  not the card count, was the deeper crash risk.
- Now (`CrystalAR.tsx`): `t.ensureLoaded()` runs when a card becomes ACTIVE
  (crystal first, humanoid right after so it's ready by the tap); `t.unload()`
  disposes geometry, materials and textures `UNLOAD_AFTER_MS` (10 s) after the
  card leaves the frame (a re-find cancels it). A `gen` counter makes stale
  loader callbacks harmless. Stop/unmount unloads everything.
- The slow part is hidden by a **sequential background prefetch** started when
  the session starts: it fetches every model file (crystals first, one at a
  time, `priority: "low"`) so the bytes are in the HTTP cache / the service
  worker's `3d-models` cache by the time a card is seen; the first-seen cost is
  then parse + GPU upload, typically well under a second. A cold cache on
  mobile data is the worst case; a gold "Summoning <element>…" pill covers it.
- Trade-off accepted: a card that was revealed to its humanoid, taken away for
  >10 s and shown again comes back as a crystal (one tap to reveal again).

Verified: `npx tsc --noEmit` 0, `npm run build` 0.

### Mix-and-match across the six scannable cards (owner: "we should be able to mix and match them now")

- The AR mix already routes every pair of REAL element cards through the
  valence combiner, so nothing per-pair was needed — but running all ten
  H/He/Li/B/O pairs through `combine()` exposed two chemistry gaps:
  - **Li + B** produced "Li₃B — Lithium Boride", which does not exist (boron is
    a metalloid and never sits as a B³⁻ anion; real borides like MgB₂ are
    network solids). `combineCards()` now refuses **any metal + boron** pair
    with a teaching reason, the same way it already refuses metal + metal.
    Side effect: the fictional `Li3B`/`Na3B`/`Mg3B2`/`AlB`/`K3B`/`Ca3B2`/`Be3B2`
    ids drop out of the forged-card registry; none had a known-compound entry,
    so the Codex never listed them.
  - **H + B** produced a bare "BH₃ — Boron Trihydride" with no facts. Added a
    `COMPOUND_INFO.BH3` entry: **Borane**, flammable, `unstable: true`, with
    the dimerisation to diborane (B₂H₆) as its teaching line.
- Full outcome table for the six cards is in `AR_IMPLEMENTATION.MD` ("Mixing").
  Same engine powers the Cauldron, Codex, landing-page forge and duels, so the
  fix applies everywhere.

Verified: `npx tsc --noEmit` 0, `npm run build` 0, `eslint src/lib/cards.ts` 0.

### PNG card faces for the five forgeable compounds (owner: "create png cards for the mixtures")

- `scripts/render-mix-cards.ts` (`npm run render:mix-cards`) lays each
  compound out as HTML/SVG in the printed-card idiom (ink navy, gold double
  rule + corner gems, swirl bands in the two elements' colours, a vignette
  with a ball-and-stick diagram — dashed sticks + charge badges for ionic,
  solid sticks for covalent — big serif formula with true subscripts, italic
  "uses" line, hazard/unstable strip, formula ribbon) and screenshots it with
  headless Chrome at 2× → `public/other_cards/mix/{H2O,LiH,BH3,Li2O,B2O3}.png`
  (~1 MB each, 1200×1600). Name/bond/uses/hazard come from `combine()`, so
  the card can never disagree with the engine; only the atom positions are
  hand-placed (`LAYOUTS`).
- `forgedFromMix()` now prefers the PNG (`mixCardPng`) and keeps the inline
  SVG data card as the fallback for every other formula, so nothing else in
  the Grimoire/print flow changed. The AR forged reveal pops the PNG the way
  the mythic card does; compounds without a PNG still get the data panel.
- Not done: the other ~40 compounds the full 20-card deck can forge still use
  the SVG fallback — add a `LAYOUTS` entry per formula when their cards land.

Verified: `npx tsc --noEmit` 0, `npm run build` 0.

---

## 2026-10-28 (Tuesday)

> System audit of data handling / data flows, and a `DATA_INVENTORY.md` refresh
> (it had drifted since its 2026-09-04 verification). Docs only — no code change.

### Display font: blackletter → Cinzel

- Adviser flagged **UnifrakturMaguntia** (blackletter) as unreadable for kids.
  Swapped the display/headline voice to **Cinzel** (engraved Roman-inscription
  serif, weight 600) in both skins — `.grimoire-skin` and `.grimoire-display`
  (`src/styles.css`). Keeps the engraved-manuscript feel but is legible.
  Dropped UnifrakturMaguntia from the Google Fonts import in `__root.tsx`
  (Cinzel was already loaded). `DESIGN_DIRECTION.md` typography table updated.

### Data-flow audit — DATA_INVENTORY verified against code + rules

- Full audit of every store (D1–D16) and flow in `docs/DATA_INVENTORY.md`
  against the shipped code and `firestore.rules`. All functional flows verified;
  corrected the drift the audit found:
  - **D4** block now lists `grading` (GradingConfig) and `schoolId` (were only in
    prose). **D2** table now lists `weightedScores`, `starterHistory`,
    `dropVessels` (were missing). AI plumbing "7 capabilities" → **8**
    (aiClassInsights). `/shop` `equipped` is `equipItem` (not `spendAurum`).
    `/scanner` no longer credited with writing `badges` (that's `awardBadge`).
  - Enrolment corrected to **request → teacher-accept**: the School Door writes a
    `requests` doc (D13) + `pendingClass*`, roster/`classId` land on accept;
    `schoolId` is NOT stamped there (teacher can't per rules) — it self-heals on
    the student's next sign-in. `joinClass()` (which would stamp it) is **unused**.
  - ⚠️ **Flagged (needs owner action, not changed):** `config/{docId}` rule is
    `allow write: if true` (TEMP) while the doc said "admin-only" — anyone can
    rewrite module visibility. Restore `if isAdmin()` + redeploy before students
    use the app. Doc D10 updated to state the real rule.

### Post-review fixes (gradebook correctness)

- Self-review of the new grading/console code caught + fixed:
  - **(high)** `componentResult` counted *unentered* score items as zeros, so a
    partially-graded quarter made every student look failing and disagreed with
    the entered-only Insights bars. Now entered-only (PS = raw ÷ Σ highest of the
    *scored* items; component with no scores → `ps: null`). Equals the full
    grade once every item is entered.
  - **(med)** `ScoreCell` could flash the old value back on blur/clear and
    silently revert a failed write — rewrote to display the stored value when
    unfocused (no stale-state copy).
  - **(low)** guarded `topicAverages` division against a zero denominator (both
    builders); stopped the student `schoolId` self-heal from overriding an
    in-progress teacher/admin promotion in `ensureUserProfile`.

### School-admin console expanded (6 modules, school-wide data)

- `/school` rebuilt like the super-admin console but school-scoped, with more
  functions:
  - **Overview** — KPI tiles (teachers/classes/students/at-risk, all clickable)
    + a **school grade snapshot** (average, passing, at-risk, per-quarter bars).
  - **Teachers** — search + status filter + pagination; each row shows class &
    student counts, and you can **revoke / reinstate** access (`setTeacherStatus`)
    besides approve/reject + ID review. Keeps the "add teacher" flow.
  - **Classes** — search + active/archived filter + pagination; each class shows
    **student count** and **class grade average** alongside the join code.
  - **Students** (new) — school-wide directory: search + class filter +
    pagination, each student's **final grade + Passed/Failed**, click → the
    weighted **report card** (reused `StudentReport`), CSV export.
  - **Analytics** (new) — school-wide: average, passing, at-risk, **per-class
    comparison**, component health, topic weak-spots, and an **AI narrative**
    (`aiClassInsights`, keyless rule-based fallback) of weak areas + at-risk
    students + recommendations.
  - **School** — branding/code settings (unchanged).
- **Enabler (no rules change for reads):** school-admin reads are gated on a
  matching `schoolId`, and rosters aren't readable by school admins — so
  students now carry `schoolId`. Stamped at `joinClass` (teacher.ts) and
  **self-healed** on the student's next sign-in in `ensureUserProfile`
  (auth.ts) for already-enrolled / teacher-accepted students. New
  `useSchoolStudents(schoolId)` hook; `SchoolClass` gains `grading`/`teacherName`.
  (Existing students appear in the console only after they next sign in.)

### Teacher gradebook → DepEd K-12 weighted grading + AI class insights

- New grading engine `src/lib/grading.ts`: 4 quarters, components Written
  Work/Performance Tasks/Quarterly Assessment (weights editable per class,
  default 40/40/20), flexible score items (label + highest possible + optional
  topic tag). Auto-computes PS → weighted → initial → **DepEd transmutation**
  (verified against the official Order 8 s.2015 table, floor 60) → quarterly
  grade; **final = average of the quarters**. Pass mark 75.
  - Storage: config on `classes/{id}.grading`; per-student raw marks on
    `users/{uid}.weightedScores[classId][Qn][itemId]` (new field on
    `StudentProfile`). Grades are computed, never stored.
- New `src/components/WeightedGradebook.tsx` replaces the old flat 5-topic
  Gradebook tab: **Enter grades** (per-quarter grid, live auto-computed grade
  per student), **Class record** (all 4 quarters + final + remarks, class
  averages, CSV export), **Insights**, and **Setup** (weights + score items).
  Per-student **report-card preview** shows every quarter's component PS/WS,
  initial, transmuted grade, and the final. Removed dead old gradebook code.
- **AI analytics** — new `aiClassInsights` server fn (`src/lib/ai.ts`) + `useAI`
  hook: class summary, weakest areas (component + tagged topic), ranked
  **at-risk / inclined-to-fail** students with reasons, and recommendations.
  Keyless **rule-based fallback** computes the same analysis from the numbers
  (CLAUDE.md rule). Insights view also shows always-on computed stat bars
  (component health, quarter trend, topic weak-spots) with no AI needed.
- **firestore.rules**: added `weightedScores` to the teacher-writable key set on
  student docs (and to the owner's blocked-keys list). **Must redeploy rules**
  (`firebase deploy --only firestore:rules`) before this works against live.

### Custom 404 — "The Lost Transmutation"

- Replaced the generic `NotFoundComponent` in `__root.tsx` with a hero-grade
  grimoire 404 (`src/components/NotFound.tsx`), wired via `notFoundComponent`.
  Reuses the hero's art language: theme-aware `.auth-backdrop`, orbiting
  `ArcaneField` orbs, a faded conjurer/apprentice cut-figure, and mouse-parallax
  crystal gems (the `/hero/gem-*.webp` art) bobbing via a new `nf-float`
  keyframe (animates the independent `translate`/`rotate` props so it composes
  with the inline parallax `transform`). Centrepiece: a giant gold "4 · 4" in
  Cinzel with the slowly-rotating astrolabe seal as the 0. CTAs: Return to the
  laboratory (`/`) + Go back; quick doors to Elements/Lexicon/Learn/Sign-in.
  Fully frozen under `prefers-reduced-motion`; works in dark + light.

### School-admin console + login enhanced; list toolbars everywhere

- **School-admin login** (`/school/signin`) — new `SchoolLogin.tsx` (replaces
  the plain shared `TechLogin` on this door): a polished branded portal (amber
  school accent, logo, Cinzel title, show/hide password, Caps-Lock warning,
  honest role-lock note). Same auth/role-lock flow. Teacher door still uses
  `TechLogin`.
- **School-admin console** (`/school`) — swapped the icon-only floating rail for
  the modern labeled sidebar used on super-admin (brand chip + signed-in
  identity card + "Menu" + flat nav rows with an amber active pill); content now
  fills the width (`md:pl-[17.75rem] md:pr-7`, no `max-w-5xl`). Removed the now
  unused `RailChip`.
- **Toolbars + pagination** added across the super-admin list tabs — reusable
  `Pager` + `paginate()` + `FilterSelect`: Users (role filter, 15/pg), Teachers
  (status filter + pending count, 15/pg), Classes (active/archived filter, 12/pg
  in a 3-col grid). Matches the Schools tab pattern so every list scales.

### Schools tab rebuilt to scale (100+ schools)

- `/admin` → Schools reworked so it stays usable with many tenants:
  - **Toolbar** — search (name / code / admin email), status filter
    (all/active/inactive), sort (name, most members, most admins).
  - **Summary strip** — total / active / inactive / no-admin counts.
  - **Pagination** — 12 cards/page, responsive 1→2→3 cols, "Showing X–Y of N".
  - **Compact uniform cards** — `SchoolCard` now shows live member counts
    (teachers/students/classes, computed from `users`+`classes`; classes mapped
    via teacher→school) and collapses admin management behind a disclosure so
    cards keep a consistent height at scale.
  - Create form moved into a `SchoolCreateModal` (was an always-open panel
    eating vertical space); migration tools tucked into an `Advanced` details.
  - `SchoolsTab` now takes `users` + `classes` props from the shell.

### Admin shell: modern sidebar + full-bleed content

- Reworked `/admin` sidebar (owner wanted it cleaner/more modern): brand chip,
  a signed-in identity card (avatar initial + admin email), a "Menu" label, and
  flat nav rows (plain icons, soft hover, filled active row with an
  emerald→violet left pill) instead of the heavy bordered icon-chips.
- Killed the big right-hand margin: content wrapper no longer `mx-auto
  max-w-6xl` — it now fills to `md:pr-7` so the dashboard uses the full width.

### Admin Overview rebuilt as a real dashboard

- `/admin` Overview tab is now a proper admin dashboard (ref: a Jobgio-style
  layout the owner shared), all wired to live Firestore — no mock data:
  - **Quick Stats** — six icon tiles (Total users, Students, Teachers, Schools,
    Classes, To-verify). Each tile jumps to its tab; the To-verify tile goes
    filled/attention when the queue is non-empty.
  - **Statistics chart** — grouped bars of *students vs. educators per school*
    (`MembersBySchool`). Honest, computed counts: we have **no `createdAt` on
    user docs**, so a signups-over-time series would be fabricated — went with a
    real per-school breakdown instead.
  - **Pending Approvals** — real educator verification submissions with inline
    Approve/Reject (`approveTeacher`/`rejectTeacher`) and a "Review all" jump.
  - **Manage users table** — role filter, search, **CSV export** (filtered or
    selected rows), select-all + bulk export/delete, and per-row Edit (reuses
    `UserEditModal`) / Delete (`deleteUserProfile`).
  - Replaced the old `Overview`/`StatCard`; content container widened to
    `max-w-6xl`. Kept the existing violet "grimoire-display" admin skin so dark
    + light both hold (not the reference's flat white).

### Super-admin door restyled — grimoire "Warden's Door"

- `/admin/login` no longer uses the plain shared `TechLogin`. New dedicated
  `src/components/AdminLogin.tsx`: the grimoire voice — a gold-ruled sealed
  plate on the theme-aware `.auth-backdrop`, astrolabe seal emblem + faint
  watermark, "✦ Warded entry" badge, Cinzel title, teal "Unseal the console"
  action. Honest security affordances only: role-lock notice, show/hide master
  key, live Caps-Lock warning — no fabricated encryption claims. Auth logic is
  byte-for-byte the old flow (sign in → `fetchRole` → sign back out if not
  `admin`). School/teacher doors keep `TechLogin` unchanged.
  - (A terminal "control plane" variant was tried and rejected — too off-theme
    for AlcheMix; reverted to this grimoire version.)

### Data-inventory refresh (to match the shipped code)

- **Cloudinary is real now.** Scavenger-evidence images (D3) offload to the
  Cloudinary CDN when `VITE_CLOUDINARY_*` is set (`src/lib/image-upload.ts`),
  storing only the hosted URL; inline data-URL is the fallback/default. Retired
  the inventory's absolute "no Cloud Storage bucket — images are data URLs"
  claim in §4; added Cloudinary as external entity **E8**.
- **Brevo email** added as external entity **E7** — the verify-before-create
  signup flow (`email-verify.ts` → `server/brevo.ts`), stateless HMAC token, no
  store. Wired into the §1.1 Sign up row.
- **New store D16 `teacherInvites/{emailLower}`** (`schools.ts`) documented;
  previously only `schoolAdminInvites` (D12) was listed though the rules already
  had a `teacherInvites` block.
- **Missing D2 fields** added: `firstName/middleName/lastName/schoolName`,
  `createdAt`, `lastLoginAt`, `schoolCode`; `role` now includes `school_admin`.
  **D11 schools** gained `teacherEmails[]`.
- **D9** static datasets: added `lexicon.ts`, `electron-config.ts`,
  `element-vision.ts`.

### Audit findings NOT yet actioned (tracked for follow-up)

- **Launch blockers:** `config/{docId}` rule is still world-writable
  (`firestore.rules:149` — restore `allow write: if isAdmin()`); rotate the live
  Gemini/Brevo/Cloudinary keys; confirm `firebase deploy --only firestore:rules`
  actually ran (repo may not match live); no deletion/retention path or consent
  notice for teacher ID+selfie PII.
- **Data-correctness:** leaderboard denormalization drift (`syncRosterStats`
  only fires from `recordTrial`/`recordDuel`, so streak/compounds/aurum boards
  go stale); duel reward double-payout (localStorage-only dedupe); no cascade on
  class/user/school delete (orphans + stranded students); missing composite
  index on `users(schoolId, role)` so the school-admin Teachers list fails in
  prod (no `firestore.indexes.json` in the repo at all).

## 2026-10-19 (Sunday)

> Element detail: labelled "Element Card" anatomy view (prof request).

- **`ElementViewer` gains a third view — "Element Card".** Prof asked that the
  detail view first show the annotated element card (leader lines labelling
  Atomic number, Element symbol, Element name, Atomic mass — the textbook
  diagram) before the atom models. New `AnatomyCard` renders a single
  family-coloured tile with dashed leader lines + dots pointing from each
  label to the matching part. The toggle is now **Element Card / 3D View /
  Bohr Model**, defaulting to Element Card. `ElementViewer` now takes
  `number` and `mass` props (passed from `element.$symbol.tsx`).
  Files: `src/components/ElementViewer.tsx`, `src/routes/element.$symbol.tsx`.

---

## 2026-10-18 (Saturday)

> Mobile-responsiveness pass + teacher/student shell parity.

### 1 · Teacher console — student shell's mobile logic ported

The teacher console already shared the student's desktop floating rail, but its
mobile nav was an in-content horizontal-scroll tab strip. Replaced it with the
same **fixed bottom tab bar** the student shell uses (`glass-strong`,
`bottom-2 inset-x-2`, one tab per section, teal active top-marker), with short
labels (Classes/Grades/Evidence/Stats/Quizzes/Missions). Content bottom padding
bumped to `pb-28` on mobile so the bar never overlaps the last row.
`src/routes/teacher.tsx`.

### 2 · Landing `FloatingNav` — mobile overflow fixed

The centred nav pill crammed six links + logo + theme + auth into one row and
overflowed narrow phones (the right-pinned auth got clipped). The six content
links now collapse behind a **hamburger menu button** on mobile (opens a
two-column glass sheet under the pill; Esc / outside-click closes); logo, theme
and auth stay in the pill. Desktop is unchanged. Pill is now width-capped
(`max-w-[calc(100vw-1.5rem)]`). `src/components/FloatingNav.tsx`.

### 3 · Landing page — small-screen rhythm

Hero headline scales from `2.6rem` on phones; eyebrow/tagline tracking and the
frosted tagline band tighten under `sm`; section vertical padding is
`py-14 md:py-20` (summons `py-16 md:py-24`); `SectionHead` and gutters shrink on
mobile. `src/routes/index.tsx`.

### 4 · Teacher modules — the console grown to mirror the student side

New catalogue `docs/teacher-modules.md` maps every student surface to its
teacher counterpart (shipped + gaps). Built the four gaps, all mirroring a
student module and reading the same live data:

- **Overview** (new console home) — active-today / needs-review / compounds
  stat tiles, a mastery-pulse bar, daily-rite rollups, and a needs-attention
  panel (struggling concepts + students quiet 7+ days). Read-only aggregate.
- **Daily Starters** — per-class streak leaderboard + state (brewed today /
  due / lapsed), over `starterStreak`/`starterHistory`. Engagement, not a grade.
- **Collections** — Grimoire/Codex oversight: cards scanned, compounds &
  forged per student + most-forged-compound tally.
- **Bulletin** — teacher posts dated/pinnable notices stored as
  `classes/{id}.announcements[]` (same pattern as missions); students see them
  at the top of `/assignments`.

Data layer (`src/lib/teacher.ts`): `AnnouncementDef` + `saveAnnouncement`/
`deleteAnnouncement`, `useClassAssignments` now returns `announcements`
(pinned-first), and aggregation helpers `todayKey`, `starterStreakState`,
`activeTodayCount`, `idleStudents`, `masteryTally`, `classCollectionTotals`,
`topForgedCompounds`.

Console nav grew from 6 → 10 sections: the desktop rail now scrolls; the mobile
bottom bar shows four primary slots + a **More** sheet for the rest (new
precedent in `DESIGN_DIRECTION.md` §7b). `DATA_INVENTORY.md` D4 + §1 and
`SCOPE.md` updated for the `announcements` field and the new tabs.

### 5 · Login — a class code belongs to REGISTRATION only

Owner noticed students could *sign in* with a school/class code, which is
wrong: an existing account is already linked to its school. Fixed so the code
only appears when registering. `/school-login` → redirects to `/login`; the
`SchoolDoor` (now registration-only) footer sends existing accounts to `/login`;
the `/login` banner points at `/school-signup` instead of a code sign-in.
Returning users of every role sign in normally and are routed by `homeForRole`
(student → `/app`/their class, school_admin → `/school`, etc.).
`src/routes/school-login.tsx`, `src/components/AuthDoor.tsx`,
`src/components/SchoolDoor.tsx`.

### 8 · Periodic Table — element modal → dedicated study pages

Owner feedback: the signed-in periodic table auto-opened a Carbon modal on load,
and tapping an element opened a modal. Reworked to pages:

- **No more auto-modal.** Default selection is now `null` (was Carbon/6); the
  whole modal was removed. `?element=Fe` now only *highlights* a tile.
- **Tap → page.** Clicking an element navigates to a new **`/element/{symbol}`**
  study page (`src/routes/element.$symbol.tsx`, RequireAuth + ModuleShell): a
  big reference-style tile, the atom in 3D/Bohr (toggle), the full data card
  (incl. electron config), a **"Sample items — where you'll find it"** section
  (real applications + the everyday example), and lore. Prev/Next pager + copy
  link + back to the table.
- **"Simplified" toggle.** The default poster view (clean family-coloured tiles
  — number, symbol, name, mass, like a wall chart) is now labelled **Simplified**
  (was "Traditional"); **Interactive** keeps the lenses.
- Shared extractions so the two surfaces never drift:
  `src/lib/element-rich.ts` (`RICH` + `richFor`) and
  `src/components/ElementViewer.tsx` (`BohrSVG` + the 3D/2D viewer).

`SCOPE.md` + `DATA_INVENTORY.md` updated with the new `/element/{symbol}` surface.

### 7 · System Admin — full CRUD + Data & Backups (Version Machine)

The super-admin console gained a **Data & Backups** tab (`src/lib/backup.ts` +
a new tab in `src/routes/admin.tsx`):

- **Export** — reads the chosen collections (schools/users/classes, optionally
  verifications/auditLog) into a **Timestamp-safe** JSON file (Timestamps encode
  to a `{__ts__:[s,n]}` sentinel and revive on restore) and downloads it.
- **Version Machine** — each snapshot's metadata (+ the full payload inline when
  ≤ 700 KB, under Firestore's 1 MB doc cap) is stored in `backups/{id}`,
  newest-first; download, roll back, or delete each.
- **Import / Rollback** — upload a backup file or pick a snapshot → preview its
  contents → **type RESTORE** → writes back doc-by-doc (merge). Honest limits:
  `schools` round-trips fully; `users`/`classes`/`verifications` merge existing
  docs, and docs the rules won't let the client recreate are **skipped and
  reported**, never silently lost (recreating deleted docs needs the Admin SDK).

Also: **Classes** tab is now full CRUD (search + rename + archive/restore +
delete, via `updateClassAdmin`/`deleteClassAdmin`). Every backup/restore/class
action writes to the audit log (**D14**). New store **D15 `backups`** +
`firestore.rules` entry (super-admin read/create/delete, no update) — needs
`firebase deploy --only firestore:rules` to work against live Firestore.

### 6 · School Admin console — rebuilt with the shared shell

`/school` was one long scrolling page; it now wears the student/teacher console
shell (desktop rail + mobile top bar + fixed bottom tab bar, accent amber) with
four tabs: **Overview** (teacher/class stat tiles + pending-approval callout +
shareable code), **School** (code + branding editor), **Teachers** (provision +
roster + approve/reject + review-ID, reused), **Classes** (read-only oversight
of every class under the school). No Students tab — students don't carry
`schoolId` and rules block school-admin roster reads; noted in
`SCHOOL_MULTITENANCY.md`. `src/routes/school.tsx`.

---

## 2026-10-14 (Tuesday)

> Working-tree changes (uncommitted at time of writing).

### 1 · AlcheLoader — the spinning flask retired

The app-wide loading state was a lucide `FlaskConical` with `animate-spin`
(owner: "ugly"). Replaced with `src/components/AlcheLoader.tsx` — a
round-bottom flask in gold filigree whose teal elixir breathes while bubbles
rise, soft teal halo, no rotation. Keyframes (`alche-breathe`, `alche-swell`,
`alche-bubble-rise`) in `styles.css`, all paused under
`prefers-reduced-motion`. Swapped into every full-screen loader: `RequireRole`,
`RequireAuth`, `index.tsx` redirect hold, `TeacherVerification` (via the
`FlaskMark` sub-export). Tiny 4×4 inline button spinners left as-is.

### 2 · Chapter II "The Rite" — laid out as a bench

Landing-page forging section reworked: a candlelight backdrop glow grounds it,
the `band-workbench` art is layered under the panel so the cards rest on a
workbench, and the mix now sits on a distinct gold-ruled altar slab. The
`A + B → result` row no longer wraps badly — it stacks on mobile (arrow rotates
down), single row on desktop. Physical-set copy updated **12 → 20** cards; the
interactive demo tray still shows the 12 modeled base elements (`BASE_CARDS`),
relabeled with no count so it doesn't claim 20 over 12 tiles. **Open:**
`SCOPE.md` / roadmap still say "12 cards"; growing `BASE_CARDS` to 20 (new
element data + `combine()` coverage) is a separate, un-started task.

### 3 · About page — rebuilt, de-vibecoded

`/about` fully rewritten (owner: "so vibecoded"). Removed every floating pill
badge, the lucide icon set (marketing page → no icon libraries), the orbit/Bohr
visuals, and the unverified marketing ("Reimagined", "42 elements"). New hero
(atelier backdrop + veil + blackletter title, no pill). Eight owner-specified
chapters with `.mg-num` numerals instead of icon chips: (I) plain-language
definition, (II) the problem w/ PISA 2022 23% vs OECD 76%, (III) the alchemy
conceit explained (names the adviser's gamification-vocabulary flag, item 16),
(IV) how the chemistry stays honest (IUPAC/GHS/DepEd/engine-refuses + the
"illustrative not research-grade" admission), (V) colophon — Jerlyn C. Dela Cruz,
Lyceum of Subic Bay CCS, adviser Ms. Lucille Macusi-Republo, piloted at Olongapo
City NHS, (VI) privacy (DPA 2012 / RA 10173, images on the student's own record),
(VII) what it doesn't do (no lab replacement / no grades / no teacher
replacement), (VIII) the card set. Single-column reading layout, two band seams.

### 4 · Element modal — wider desktop, tiered hierarchy

`ElementModal` (`/elements`) rebuilt. Was a cramped `max-w-md` single scroll on
every screen; now `max-w-md` on mobile, **`max-w-4xl` two-column on desktop**.
Reading order made explicit with `TierLabel` bands, each tier more narrative than
the last: ① Identity (category-washed header: Bohr + name + category + at-a-glance
chips) → ② The Numbers (left col) → ③ Atomic Structure → ④ Why It Matters →
⑤ The Story / lore (right col, gold-voiced). Surfaced previously-hidden fields:
electronegativity, discovery year/antiquity, **state at 25 °C** (derived from
melt/boil vs 298 K) and **valence electrons** (last shell); melt/boil now show °C
too. All from existing data — nothing invented.
  **Light-mode fix (owner: "sakit sa mata"):** the category colours are fixed
  hexes tuned for dark bg, so in light mode they washed the whole card yellow and
  rendered labels pale-on-cream. Fixed by basing the modal on `--color-card`
  (white in light / navy in dark), softening the header wash (22%→13%), and
  routing every coloured label through `ink = color-mix(category 55%,
  var(--color-spectral))` so text darkens on light and lightens on dark. Inner
  boxes now use a shared `BOX_BG`/`BOX_BORDER` with real contrast in both themes.
  **Follow-up:** a 1:1 ink mix was still too pale for light categories (yellow)
  on white, so `ink` is now 30% category / 70% spectral (readable, hint of hue)
  and the vivid category colour was moved onto the rules/borders only via a
  `TierLabel {text, rule}` split.

### 18 · Perf — the site was laggy (3D render loops)

Root cause: `Molecule3D` + `BohrModel3D` ran **uncapped `requestAnimationFrame`
loops that never paused**, even scrolled off-screen — and `Molecule3D` was newly
on the `/learn` + `/schools` MARKETING pages, so every visitor pegged the GPU
continuously. Fixes: (1) both viewers now **pause the loop when off-screen**
(IntersectionObserver). (2) three.js (~550 KB) is **lazy-loaded** on marketing
pages via `LazyMolecule3D` (dynamic import + visibility gate) — off first paint.
(3) `public/ui/` PNGs downscaled to ≤400 px (15 MB → 6.6 MB). `tsc` +
`npm run build` clean. Guardrails added to DESIGN_DIRECTION §8.

**Landing hero jank** — separate cause: 8 hero layers (grain, crystal-frame, two
side wings × day/night) were BOTH `mix-blend-mode` AND parallaxed, over a
parallaxing backdrop → the GPU re-rasterised the blended stack every scroll/mouse
frame. Fix: those 8 layers + the backdrop are now **static** (dropped `data-par`
+ `will-change-transform`); only the non-blended Alchemist figure + headline
parallax on top. One moving layer instead of ten blended ones. `tsc` +
`npm run build` clean.

### 17 · Custom game-UI assets wired in (all 34)

Owner dropped 34 custom game-UI PNGs in `public/OTHER ASSETS/` (flat art on a
light-grey bg, no transparency). Cataloged via a vision subagent, then
**flood-keyed to transparent cutouts** (Pillow in a scratchpad venv; `bg_cut.py`
seeds from the borders so interior same-colour pixels survive) → `public/ui/`
with semantic names, trimmed + downscaled. **Every one is placed** (owner: "do
not leave them unused"): `close-button` → ScriptureModal; 6 `medal/badge/emblem`
→ Craft-ladder rank emblem (changes per tier, `/app`); `frame-round-zodiac` →
element-modal Bohr frame; `/schools` got the rest — lab-object/potion/icon
emblems on every PILLAR/FEATURE/PRACTICAL/ROLLOUT card, `nameplate-gold` hero
plate, `banner-*` section headers, `divider-*` separators, `tooltip-parchment`
pull-quote, and 3 `frame-*`/`icon-smoke` as faint hero ornaments. `tsc` +
`npm run build` clean.

### 16 · No Google auth · atomic signup fields · scripture modal

- **Removed Google sign-in/sign-up** everywhere (AuthDoor, SchoolDoor, signup)
  — email/password only, to cut login-error surface. Dropped `signInWithGoogle`
  + the Google provider from `auth.ts`.
- **Atomic signup fields**: `/signup` now collects first / middle (opt) / last
  name + school (optional) + email + password. New `firstName`/`middleName`/
  `lastName`/`schoolName` on the profile; `displayName` composed from them;
  `signUpWithEmail` takes a `{ names }` extra. (Field inputs inlined — an inner
  component would drop focus each keystroke.)
- **Scripture modal**: new `src/components/ScriptureModal.tsx` — an ornate
  roller rod (public/Modal-Texture/roller.png) at each end of a parchment body
  (parchment.png → optimized parchment.jpg) that **unrolls** open: horizontally
  on desktop, vertically on phones, with a roll-up on close (reduced-motion
  safe). `ElementModal` (`/elements`) rebuilt to render inside it with fixed
  dark-ink-on-cream styling (new `SStat`/`STier` + `INK`/`SCROLL_GOLD` palette).
  `tsc` + `npm run build` clean.

### 15 · Teachers are provisioned, not self-signup + auth parallax

Owner: teachers don't sign up — their school admin gives them accounts. Reworked:
`/signup` is now **students only** (dropped the teacher role + school-code field);
school admins **invite teachers by email** on `/school` (`createTeacherInvite` →
`teacherInvites/{email}` + `schools.teacherEmails[]`); `ensureUserProfile` promotes
an invited email to an **approved** teacher on first sign-in; the Educator's Door
(`/teacher/login`) is sign-in only now (removed "create educator account"). Rules:
`teacherInvites` collection + `hasTeacherInvite()` gating teacher-role create and
self-promotion; school admins may edit `teacherEmails`. Also: the auth left-panel
figure now has a **mouse-parallax** (figure drifts with the cursor, backdrop leans
away; reduced-motion safe), and the figure fit was fixed so the head never crops.
`tsc` + `npm run build` clean.

### 14 · Real product on the sell pages (/learn, /schools)

Owner: the pillar cards should show the REAL product, not decorative plates.
New `src/components/MiniForge.tsx` — a compact live forge running the actual
`combine()` engine (tap two base elements → real compound or the Alchemist's
counsel). **/learn**: Pillar 1 "See it in 3D" now embeds a live `Molecule3D`
water molecule (drag to rotate); Pillar 2 "Do it, don't just read it" embeds the
MiniForge. **/schools**: added a "See the actual product" showcase — real printed
cards (`/chronicle/card-*`, theme-paired), live H₂O 3D, and the MiniForge — plus
a "What the teacher sees" educator-console preview (illustrative gradebook table +
struggling-concepts bars). Also corrected the rollout copy to the current flow
(class code + request→accept, not the old auto-join/single-code wording).
`tsc` + `npm run build` clean. NOTE: the dashboard preview is a faithful
*illustrative* mock (sample data) — real captured screenshots of the gated
teacher/admin consoles still TODO (need a seeded login to screenshot).

### 13 · Guest-page design-direction conformance pass

Applied DESIGN_DIRECTION to ALL 7 guest pages uniformly (`tsc` + `npm run build`
clean). Workbench footer band added to /about, /elements, /lexicon (landing +
/learn already had it; /schools + /grimoire got it in their de-icon pass).
**De-iconed** the three icon-heavy marketing pages — /learn, /schools, /grimoire
— removing lucide entirely (§4: no icon libraries on marketing surfaces),
replacing icons with `✦` glyphs, `.mg-num` Roman numerals, gold-dot bullets, and
`plate-*`/`seal-*` art (done via 3 parallel agents, verified after). /grimoire
also gained `grimoire-skin` + lost its decorative pill. Re-audit confirms across
all 7: grimoire-skin ✓, lucide 0 ✓, decorative pills 0 ✓, footer band ✓.

### 12 · Multi-school (multi-tenant) — Phase 1 foundation

AlcheMix is going multi-school (Google-Classroom-style). Design locked with the
owner in `docs/SCHOOL_MULTITENANCY.md`; `docs/FLOW.md` has the as-is lifecycle.
Hierarchy: Super Admin → School → School Admin → Teacher → Class → Student.
Decisions: two codes (school code onboards teachers; students still join a class
by class code via URL autofill); student enrolment becomes request→teacher-accept
(Phase 4); school admins created by super admins; schools own name/logo/branding;
super admin hardcoded for now. **Phase 1 shipped** (`tsc` + `npm run build` clean):
new `schools/{id}` collection + `src/lib/schools.ts`; `role` gains `school_admin`
(+`schoolId` on profile; `"admin"` stays = super admin); `homeForRole`/`RequireRole`
→ `/school`; `ensureUserProfile` promotes an invited email to `school_admin`;
`/admin` Schools tab (create school, regen code, designate admin by email);
minimal `/school` dashboard; `firestore.rules` for schools + invites (needs a
rules deploy). **All phases (1–5) now shipped** (each `tsc` + `npm run build` clean).

**Grade export** (`tsc` + `npm run build` clean) — the last gap from `docs/FLOW.md`
closed: `buildClassGradesCsv` + `downloadCsv` in `teacher.ts`; **Export CSV** button
in the `/teacher` Gradebook tab. Per-topic score/outOf + % + mastery + average, one
row per student, client-side Blob download (UTF-8 BOM for Excel).

**Phase 2 shipped** (`tsc` + `npm run build` clean): `/school` School Admin
dashboard rebuilt — code card (copy + regenerate), branding editor (name, logo
upload → downscaled data URL, brand-color picker), live teacher-roster card
(`useSchoolTeachers`, empty until Phase 3). Rules: a school admin can update only
their own school's name/logo/brandColor/code and read user docs in their school.

**Phase 3 shipped** (`tsc` + `npm run build` clean) — Teacher ↔ School:
(A) teacher signup has a live school-code field → `schoolId` flows through
`signUpWithEmail`/`signInWithGoogle`/`ensureUserProfile` onto the profile;
(B) `createClass(…, schoolId)` stamps classes with their school;
(C) `/school` roster gained Approve/Reject + Review-ID per pending teacher.
Rules: school admin may set `status` on their school's teachers and read/update
those teachers' verifications (super admin still can too).

**Phase 4 shipped** (`tsc` + `npm run build` clean) — student join-by-URL +
request/approval: `/school-signup?code=` (and `/school-login`) autofill; enrolment
is request-based (`requestToJoinClass` → `classes/{id}/requests/{uid}` + pending
stamps); `/app` shows a "Request sent" card w/ cancel; the teacher class card has
a **Join requests** block (Accept → roster+stamp+drop / Reject). Join button on
`/app` now says "Request". Rules: requests subcollection + teacher-created roster
+ teacher may clear pending keys.

**Phase 5 shipped** (`tsc` + `npm run build` clean) — tenant isolation + migration:
`backfillIntoDefaultSchool` (super-admin Schools-tab button) stamps school-less
teachers + classes into a reusable "Default School"; super admin may update classes.
Isolation is by role-scoping + secret codes + `schoolId` stamps (hard rule-level
cross-school read blocks deliberately deferred — see SCHOOL_MULTITENANCY §Phase 5).
**Reminder: all multi-tenant rules need `firebase deploy --only firestore:rules`.**

### 11 · Split-panel auth + /teacher/login

New shared `src/components/AuthLayout.tsx`: a two-panel card (owner ref: a
split registration concept) — the theme-aware hero character
(`real-app-hero-page/cut-figure-*` over `hero-backdrop-*`) stands on the left
with a tagline; the form fills the right; collapses to an art banner + stacked
form on mobile. All four doors — `AuthDoor` (`/login`, `/teacher/login`),
`signup.tsx`, `SchoolDoor` (`/school-login`, `/school-signup`) — refactored
onto it (full rewrites; all auth logic preserved).
- **Teacher login split out to its own URL**: `src/routes/teacher_.login.tsx`
  → `/teacher/login` (trailing-underscore de-nests it from the guarded
  `/teacher` console). Gold-accented "Educator Sign-In", distinct from the
  violet student `/login`. `/educator` kept as a still-working alias; educator
  links now point to `/teacher/login`.

### 10 · Lexicon as a dictionary + cinematic auth

- **/lexicon** index was one long scroll (31 term cards + 18 glossary rows
  stacked). Rebuilt into a browsable dictionary: two **tabs** (Chemistry Terms /
  Words of the Grimoire), **live search**, and an **A–Z filter** (dead letters
  disabled). Glossary words are now a card grid too, not a long definition list.
  Term detail view unchanged.
- **Login / signup / educator** (AuthDoor + signup.tsx) restyled to a cinematic
  full-bleed layout (owner ref: a Harry Potter "First War" login concept): the
  theme-aware alchemy-hall art fills the screen (`.auth-backdrop`, reuses the
  about hero JPEGs), a big centred title sits over it, and the form floats in a
  glass panel (translucent `--color-card` + backdrop-blur). Responsive: single
  centred column, `max-w-md`, works mobile→desktop. All auth logic untouched.
  **SchoolDoor** (`/school-login` + `/school-signup`) given the identical
  cinematic shell afterward (teal accent), so all four doors — student,
  educator, school-login, school-signup — now match.

### 9 · Nav symmetry + elements backdrop + pill-badge ban

- **FloatingNav** rebalanced to 3 links · home orb · 3 links (was 2·orb·3):
  added **Grimoire** (`/grimoire`, `Layers` icon) to the left wing; right wing
  is How It Works · Lexicon · For Schools. Labels now show from `lg` (was `sm`)
  so the wider pill can't collide with the right-pinned theme/auth controls.
- **/elements** got the theme-aware `bg-grimoire-fixed` page backdrop
  (parchment-day / night-ink) instead of flat `bg-arcane` + stars.
- **Floating pill labels banned globally** (owner, 3rd flag — "so vibecoded").
  Removed the decorative eyebrow pills from `/elements` ("All 118 Elements"),
  `/learn` ("Learning Methodology"), `/schools` ("For Schools") → plain
  typographic `<p>` eyebrows. Rule written into DESIGN_DIRECTION §11 (bans
  decorative label badges only; functional pills — filters, nav, buttons, data
  chips — are kept).

### 8 · About page v3 — the owner's Higgsfield backgrounds

Owner dropped 9 Higgsfield images in `public/about-us-page/` (hf_*). Two are
theme PAIRS: an alchemy hall (landscape) and a crystal valley (tall portrait),
each in a light and a dark cut. Wired both as **theme-aware** art (CSS swaps the
`url()` on the root `.dark` class): the hall is the hero, the valley is a
fixed, veiled page atmosphere. Originals are 4–6 MB PNGs — too heavy — so
`sips`-converted to ~440 KB JPEGs (`about-hero-{light,dark}.jpg`,
`about-page-{light,dark}.jpg`; WebP unsupported by sips on this box). Layout
fix: every section now sits on a near-opaque `PANEL` card (`--color-card` 88%)
floating over the backdrop, so text never fights the busy art — same eight
chapters, splits/plates kept inside the panels.

### 5 · Elements search bar — one unified control

The ugly stacked input + detached button + "118 highlighted" line became a single
rounded field: inline magnifier glyph, transparent input, a clear (×) when typed,
and the Search action folded to the right as a teal pill. Count moved to a quiet
right-aligned helper ("Showing all 118 elements" / "N of 118 match").

### 6 · About page v2 — image-rich, de-walled

Owner: not one long paragraph — needs images + better layout. `/about` moved from
single-column text to alternating **image/text splits** with framed `Plate`s
(grimoire book, inked Alchemist, assayer's lens, hex monolith) and a `Split`/`Plate`
helper. §2 PISA numbers are now a visual 23%-vs-76% bar comparison, not prose; §4
honest-chemistry is a 2×2 card grid beside the lens plate; §5 colophon gained an
astrolabe seal; §7 is three cards. Same eight chapters, same facts, far less wall.
Uses existing `dark-alchemy-vibe` art — **no image generation** (Higgsfield is not
available in this environment; confirmed by tool-registry search).

### 7 · Modules.MD + Higgsfield prompt pack

Added `Modules.MD` (root) — a tick-box audit checklist of all 46 routes grouped
by user level (public / student / teacher / admin) with route links, for the
owner's self-audit. Added `docs/HIGGSFIELD_PROMPTS.md` — the art brief for
per-section landing backgrounds + one tall overlapping field, baked to
`DESIGN_DIRECTION`. **No landing code changed**; wiring waits on the generated
art landing in `public/backdrops/`.

---

## 2026-10-11 (Sunday)

### 1 · The inked landing page (guest page redesign)

The marketing landing (`/`) rebuilt around the owner's new "inked mysterious
fantasy" art set in `public/Hero-Section/` and `public/Modal-Texture/`
(vintage-ink dusk sky, cloud sea, cliff + alchemical monolith, a wizard split
into body + wand-arm layers, a gold transmutation ring, parchment + scroll
rollers). Same token palette, both themes.

- **Hero** — a layered parallax scene: sky backdrop (shifted so the moon
  clears the headline), slowly revolving transmutation ring
  (`mix-blend: screen` drops its dark fills into the sky), the Alchemist on
  the summit with a gently conjuring wand arm (`wizard-arm` / `wand-ember`
  keyframes), and a height-capped drifting cloud sea in front, fading into
  `var(--color-mist)` so both themes take over below. Owner review round:
  wizard + cliff enlarged and pushed to the edge, clouds reduced (38→26vh).
  A scene-on-the-left variant (cliff mirrored) was tried and rejected — the
  sky's moon is baked near the art's centre, so on the left the moon, ring,
  wizard and nav pile up; the scene lives on the RIGHT where the moon gets
  open sky. Hero text uses fixed cream/gold inks because the artwork is fixed.
- **Chapter I — The Chronicle** ("What is AlcheMix?") — an unrolled scroll:
  `scroll-parchment` utility (parchment texture, fixed sepia inks) flanked by
  the roller artwork, with a tally row (12 cards · 118 elements · 20+
  modules · 2 sides).
- **Chapter II — The Rite** ("How does it work?") — a LIVE forging demo: all
  12 base cards from `src/lib/cards.ts`, two altar slots, and the real
  `combine()` engine. Valid mixes pop a forged compound card (formula, name,
  common name, bond badge, uses line; unstable results jitter); impossible
  mixes get the Alchemist's counsel (reason), per "failure teaches".
- **Chapter III — Marginalia** — six ink-panel feature notes (modules, AR
  scanning, element lore, AI mentor w/ keyless fallback, teacher console,
  trials/streaks) + apprentice/educator doors.
- New `styles.css` utilities: `ink-panel`, `ink-halftone`,
  `scroll-parchment`, `animate-spin-slower`, arm/ember/cloud keyframes.
- Chemistry casing guarded: element symbols and formulas render in the UI
  sans (the display font is all-caps — "NaCl", never "NACL"), matching the
  `/elements` precedent.
- Verified with Playwright screenshots (dark + light + mobile, forge
  clicked through: Na+Cl → NaCl ionic; Na+Fe → alloy counsel).

### 2 · Dark-alchemy direction study (static)

`public/design-implementation/index.html` — a standalone format test for a
possible "dark alchemy" art direction, NOT wired into the app. Fonts:
UnifrakturMaguntia (display, title-case only — it's blackletter) +
Crimson Pro (body). Art from `public/dark-alchemy-vibe/` (29 pieces: night
sky, conjurer, transmutation compass, grimoire, lens, astrolabe, crystals,
vaulted atelier, leather, torn-parchment divider, ornate frame, workbench,
plus a parallax batch: element-cliff columns H/O/C and Fe/Au/Na, the
H-C-N-O-Na-Cl stone row, gold-dust field, rune stones, ledges, archway,
lantern, cage). Owner-approved direction ("OMG I LOVE IT"), hero revised to
a CENTRED ceremony: conjurer dead-centre inside the spinning compass disc,
blackletter typography centred and layered over him (dark veil keeps it
readable), element-cliff wings + gold dust on scroll parallax (--py CSS var
so base transforms survive). The no-alpha art blends in via lighten/screen +
masks. View at `/design-implementation/index.html` on the dev server or open
the file directly. Owner is comparing this against the shipped inked landing.

Owner iteration (Canva mock supplied — `Typography.png`): hero rebuilt as a
composed SCENE matching the mock — ruined archway centred behind the
conjurer, rune cliff on the left with the floating Au crest, Cl/Mg/Si stones
on the right, grass ledge bottom-left, rock shelf bottom-right, all on
stacked depth-layer parallax (the "layers" meaning of parallax — side-wing
columns rejected). Background removal: flood-fill script
(scratchpad `cutout.py`, Pillow) produced `cut-*.png` cutouts in
`dark-alchemy-vibe/` — originals untouched. Sections reordered to Hero →
What is AlcheMix → How Does It Work (+ a WORKING mix-and-match altar: the
app's `combineCards` valence rules ported verbatim to vanilla JS, hex-stone
chips in the art's language) → Why Schools Should Implement This (astrolabe
+ roman-numeral ledger) → quote band → Marginalia → Summons → workbench.
All glyph/emoji icons removed per owner ("no generic icons / vibe-coded
look") — typography and the owner's art only.

### 3 · The ceremony hero — built, then BENCHED (owner)

Owner reverted the landing to the inked dusk hero the same night — the
ceremony component stays in the repo, fully working but UNUSED
(`src/components/AlchemistHero.tsx`; re-import into `src/routes/index.tsx`
to bring it back). Original write-up:

The landing hero (`/`) rebuilt as a layered parallax scene in TanStack
Start — `src/components/AlchemistHero.tsx`, driven by the owner's split
layers in `public/hero/` (`body`, `hand-left/right` with pivots, 17 gems,
`layers.json`; canvas 1792×2432, halo_centre [900,760]).

- **Stage**: absolute layers in canvas coordinates, one scale transform —
  everything stays registered at any size. Stack: body → halo → hands.
- **Motion**: body drifts 8px/6s alternate; hands sway ±1.5° about their
  `pivot_local` (phase-offset); pointer parallax (body .4 / halo 1.0 /
  hands 1.6) eased per frame; all neutralised by prefers-reduced-motion
  (which gets the static `gems-ring` composite instead).
- **3D halo**: Three.js overlay (alpha, orthographic camera in canvas
  units) — 12 GLB crystals (H→Mg) on the gems' ellipse, ring revolving
  ~90s/turn, each crystal spinning 0.2–0.4 rad/s; MeshStandardMaterial
  tinted per element (opacity .86, rough .18, metal .25, low emissive);
  key + dim ambient; the painted gem ring sits underneath blurred as the
  glow. Element symbols are REAL HTML labels from
  `public/crystals/manifest.json` (real Z + crystal systems) — the baked
  art lettering is not used (it isn't real chemistry).
- **Crystal assets**: `public/crystals/` generated in-repo (scratchpad
  `gen_crystals.py`) — minimal GLBs whose silhouettes follow each
  element's actual crystal system (cubic/hexagonal/monoclinic/
  rhombohedral) + manifest. Swap for authored GLBs any time; same names.
- **Performance**: devicePixelRatio capped at 2, render loop paused
  offscreen via IntersectionObserver, GLTFLoader dynamically imported,
  PNGs served as WebP with PNG fallback (`<picture>`; body 4.6MB→569KB),
  no-WebGL fallback = flat gem PNGs on CSS ring/counter rotation.
- Verified: `npx tsc --noEmit`, `npm run build`, Playwright screenshots
  (halo revolve + pointer parallax). Hydration warning on load is
  pre-existing (theme no-flash script), confirmed on /schools too.

### 4 · The overnight build — adviser P0/P1 sweep + grimoire voice

Owner went to sleep with instructions: revert the landing hero to the Bohr
atom, then clear `docs/ADVISER_FEEDBACK.md` top-to-bottom, then make the UI
prettier in the approved dark-alchemy voice. NOT pushed — owner reviews
first. Full status per item: `docs/ADVISER_RESPONSES.md`.

- **Hero reverted** to the original living Bohr atom (owner request); the
  dark-alchemy sections (scroll, live forge, marginalia) stay beneath it.
  The AlchemistHero ceremony component remains in the repo, unused.
- **Periodic table (P0 1–3, 19):** one shared `PeriodicGrid` component on
  BOTH /periodic-table and /elements; Traditional ⇄ Interactive toggle
  (Traditional default: classic cells — Z top-left, mass opposite, big
  symbol, name); /elements rebuilt from 44 blobs to the full standard 118
  chart (public), with live search + a visible Search button and bigger
  category labels.
- **Element details (P0 4):** every element card now shows melt/boil
  (K + °C), electronegativity, discovery, shells AND electron configuration
  — new `src/lib/electron-config.ts` (Aufbau + the real exception set,
  verified against textbook values incl. Cr/Cu/Pd/Au/U). Unmeasured
  constants listed in `docs/DATA_GAPS.md`, shown as "Not established".
- **Class codes (P0 5):** `joinCode` + `joinCodeExpiresAt` fields decouple
  the active code from the doc id — regenerable any time, 30-day expiry,
  revoked/expired codes get their own student-facing messages (School Door
  + Bench join card). Legacy doc-id codes still work.
- **Educator console (P0 6):** roster rows with Remove; Archive/Restore
  classes; archived classes leave the working tabs. `firestore.rules`
  updated (teachers may clear a removed student's class stamp) — REMEMBER:
  `firebase deploy --only firestore:rules`.
- **Back/Home (P0 7):** PageHeader now carries ← Back and ⌂ Home on every
  page that uses it (all modules, teacher, admin, assignments).
- **Theme (P1 9–10):** light mode lifts more (firmer glass borders, deeper
  shadows, darker muted text); ThemeToggle moved OUT of the student rail
  back to the top-right; duplicate removed.
- **Atomic Builder (P1 14 + P2 17):** Legends control (proton/neutron/
  electron colours + nucleus note); particles accept typed numbers.
- **The Lexicon (P1 15–16):** `src/lib/lexicon.ts` — 28 chemistry terms,
  each with hover preview + full page at /lexicon citing NAMED sources
  (Britannica + standard textbooks; Wikipedia explicitly avoided per
  adviser). `Term` component = Wikipedia-style hover preview; integrated on
  /elements + Atomic Builder; glossary of invented vocabulary on /lexicon
  and in `docs/GLOSSARY.md` (manuscript appendix). Lexicon added to the
  public nav.
- **Grimoire voice everywhere:** public pages wear `grimoire-skin`
  (blackletter display + Crimson Pro body); the app shells wear
  `grimoire-display` (blackletter page titles only — body stays sans for
  dense UIs). Small headings and JOIN CODES are excluded from blackletter
  (codes render in bold sans — unambiguous characters matter).
- Verified: `npx tsc --noEmit` + `npm run build` green; Playwright sweep of
  landing/elements/lexicon/learn/about/login/schools in both themes.
- Deliberately NOT built without her confirmation: item 12's category-
  control redesign and item 13's mystery typeface (see ADVISER_RESPONSES).
- **Generated backdrops (owner follow-up, same night):** two page
  backgrounds generated with Higgsfield gpt_image_2_5 (0.5 credits total) —
  `public/backdrops/night-ink.png` (engraved navy sky, gold dust, faint
  transmutation circle that lands behind the hero's Bohr atom) and
  `parchment-day.png` (aged manuscript with ghosted compass marginalia for
  LIGHT mode). Served as WebP (53/43 KB) via the new `bg-grimoire-page`
  utility (theme-gradient overlay keeps text dominant; fixed attachment on
  desktop, scroll on phones). Landing also gained the torn-parchment seam
  under the hero and drifting crystal shards behind the forge (both
  dark-only; light stays clean manuscript).

  Owner then supplied a full THEME-PAIRED art set in
  `public/real-app-hero-page/` (renamed by purpose, WebP'd): hero backdrops
  (nebula glyph arch dark / sunlit atelier hall light), grain overlays
  (gold-dust specks / ink stains), crystal frames for the forge (neon /
  inked), side accents for the chronicle (chained monolith / rope cliff),
  and summons figures (hooded conjurer / apprentice with grimoire). All
  wired into the landing with `dark:`-paired layers, readability scrims,
  and blend modes. Gotcha fixed twice: transforms AND z-index stacking
  contexts isolate mix-blend-mode — blended layers must sit on the plain
  section (no z-10, outside Reveal wrappers) to blend with the page.
  Duplicate copies of the generated backdrops in that folder were removed
  (byte-identical to `public/backdrops/`).

  Final owner round — the static page's ceremony comes to the real app:
  - **Hero rebuilt centred**: the Alchemist is the middle hero, big
    (min(86vh)) — the hooded conjurer by night, the apprentice with her
    grimoire by day (both backgrounds flood-cut; bottom fade mask grounds
    them). The interactive Bohr atom floats THEME-AWARE: between the
    conjurer's raised arms at night, levitating above the apprentice's
    open palm by day (drag-to-spin kept).
  - **Layered parallax like the static study**: backdrop, grain, figure
    and headline each drift on scroll AND lean with the cursor, eased per
    frame via rAF + refs; paused offscreen; skipped under
    prefers-reduced-motion.
  - **Theme ripple**: switching themes now FILLS the page — a circle
    growing from the toggle click (View Transitions API in
    `lib/theme.ts` + `::view-transition` CSS; instant fallback for old
    browsers and reduced-motion). Works app-wide, captured mid-animation
    in Playwright.
  - **Full hero parallax stack (owner: the whole art set is hero-only).**
    Bohr atom removed (owner). Seven theme-paired layers, each with its
    own `data-par="mouseX,mouseY,scroll"` depth: hall backdrop → grain →
    crystal frame → LEFT wing (ruined arch + thorn vines dark / ivy
    column light — the two late "random name" additions, renamed
    `side-ruins-dark` / `side-column-light`) → RIGHT wing (monolith /
    rope cliff) → centred Alchemist figure. Crystal frames and side
    accents REMOVED from the forge/chronicle/summons sections
    accordingly. Rule enforced: blend modes live on the SAME element as
    the parallax transform (ancestor transforms isolate blending).
  - **Chronicle rebuilt: typography + the deck box.** "What is AlcheMix?"
    is now two columns — the words left, and on the right a GENERATED
    card-box interaction (owner spec: must be images, not SVG): four new
    Higgsfield pieces in `public/chronicle/` (closed box, open box made
    via image_references so it is the SAME box, Hydrogen card, Oxygen
    card; ~1 credit total; white backgrounds flood-cut, WebP'd). Hover or
    tap: the box opens (teal glow inside), dips down slightly, and the
    two cards rise out into a line above it, staggered, with a spring
    curve. The parchment scroll + rollers left the landing (Modal-Texture
    assets now unused there). Owner follow-up: a NIGHT EDITION of the
    whole set (midnight box w/ glowing seal, teal-H and ember-O cards;
    4 more reference-chained generations, ~1 credit) — the deck now swaps
    editions with the theme like everything else.
  - **Performance pass (owner: "parallax feels laggy, site heavy").**
    Fixes, in order of impact: (1) `background-attachment: fixed` on the
    page backdrop repainted the entire page every scroll frame — replaced
    with a GPU-composited `position:fixed` div (`bg-grimoire-fixed`);
    (2) the hero tagline's `backdrop-filter: blur` re-blurred the moving
    figure every frame — now a plain veil; (3) every parallax layer got
    `will-change-transform` (own compositor layer, no re-raster);
    (4) all decorative WebP textures downscaled to ~display size
    (e.g. light hall 966→443 KB, backdrops 1792 px wide; PNG sources kept
    full-res); (5) pointer-ease 0.06→0.12 (the "slow" feel) plus an idle
    guard that skips all style writes when nothing moved. Measured: ~58
    FPS during scripted continuous scroll in Playwright.
  - **Theme-switch lag (follow-up):** three fixes — (1) idle-time prefetch
    + decode of BOTH themes' artwork (CSS backgrounds on display:none
    layers are not fetched until shown, so the first flip used to stall
    on network+decode mid-ripple); (2) the hero parallax loop holds still
    while the ripple plays (`data-theme-ripple` attr set by lib/theme.ts);
    (3) ripple shortened 0.9→0.55 s; `content-visibility:auto` on the
    below-fold landing sections so the theme's full style recalc skips
    offscreen content. Note for posterity: in-page rAF measurements
    during a view transition are throttled by the API itself (42 FPS even
    on the near-empty /lexicon) — the ripple animation runs on the
    compositor and is smoother than those numbers suggest.

Note: `public/` still holds ~35 raw `hf_*.png` generation leftovers (~45 MB)
plus duplicate `wizard-*.png` and `Inked-fantasy-illustration…png` at the
root — the curated copies live in `Hero-Section/`. Worth pruning before a
deploy; left untouched pending owner say-so.

## 2026-10-01 (Thursday)

A full consultation-feedback + feature day: thirteen commits, pushed to
`main` (`464fd7c` → `184a816`).

### Context

Prof's consultation log (CCS Form 04A) reviewed. Marketing page (`/schools`)
and school-code-at-signup were already shipped; the CMS item was explicitly
deferred by the owner; card-set bundling belongs in the CBA costing document
(the `/schools` page deliberately shows no pricing). The actionable item was
UI/UX polish — plus a day of owner-directed feature work.

### 1 · Public-pages UI/UX pass — `464fd7c`

- Display font (Cyberjunkies) removed from every small label on `/`,
  `/about`, `/schools`, the floating nav and auth buttons — interface sans
  per SCOPE rule 8. Display stays on h1/h2/hero text.
- Neon text glows now ignite in dark mode only (they smudged on parchment).
- **Bug fix:** `MoleculeCanvas` passed CSS `var()` into canvas paint styles
  (unresolvable there) — decorative molecules rendered as grey blobs. Now
  resolves the computed colour first.
- Copy consistency: 42 explorer elements / 12 physical cards / 118 in the
  app table, stated the same everywhere. `/elements` h1 rejoined the
  display-font heading system; oversized section gaps tightened.

### 2 · Chapter-rail horizontal-scroll fix — `dafb8b6`

Hover name-chips were absolutely positioned outside the rail *inside* its
`overflow-y-auto` box — clipped AND creating a horizontal scrollbar. A
single fixed-position chip now floats beside the rail (flyout-panel
technique); the rail is `overflow-x-hidden`.

### 3 · Gemini goes live + overload resilience — `3539fe2`

- Owner's API key installed in `.env` (`GEMINI_API_KEY`, server-only,
  git-ignored). All server functions verified end-to-end returning
  `source: "gemini"`.
- `askGemini` hardened: one retry on 503/429, then a hop to
  `gemini-flash-lite-latest` before surrendering to the rule-based
  fallback. The primary Flash pool's "high demand" 503s were reproducible
  that day; the Lite hop kept every capability live.

### 4 · The School Door — `9c99241`

Consultation feedback implemented as dedicated pages: `/school-signup` and
`/school-login` (shared `SchoolDoor` component). The school code is the
first field, looked up live so the student sees *which class* they are
joining before the account exists; enrolment happens on auth. The general
`/signup` and `/login` carry a "Have a School Code ready?" link instead of
an inline field. `firestore.rules`: public single-doc `get` on
`classes/{code}` (listing stays signed-in) — **deploy with
`firebase deploy --only firestore:rules`**.

### 5 · Element Identifier → the Assayer's Lens — `48c55f8`, `43e5141`, part of `408da21`

- Rebuilt as a camera experience: every item in the frame is identified and
  broken into the chemical elements it genuinely contains (new
  `aiIdentifyItems` server fn; Gemini is the source of truth). Keyless
  fallback: on-device COCO-SSD + the curated composition map. Element chips
  deep-link to `/periodic-table?element=X`. The original clue-deduction
  trial survives as a second tab.
- Made **phone-only** like the AR Scanner (shared `MobileHandoff` QR panel
  extracted from the scanner).
- Moved from "Prove Your Craft" to **Field Work** (rail chapter, hub group,
  guide step marked phone-side).

### 6 · Arcade benched — `2492fbf`

Owner request: the whole Arcade (Duel, Class Duels, Placement Trials, Hall
of Records, Emporium) hidden from every nav surface and the hub section via
one `ARCADE_HIDDEN` flag in `StudentShell.tsx`. Routes stay reachable by
URL; the `/modules` curator still lists them. Flip the flag to restore.

### 7 · Daily Starters, Duolingo-style — `9167020`, `408da21`

- "Starters for Ten" became **Daily Starters**: three AI-written questions
  a day (`aiStarterQuiz`), each anchored to a curriculum concept (due
  spaced-review first) so SM-2 keeps feeding; bank questions step in
  keyless. Wrong answers name the correct choice and teach why.
- **The Ledger**: every tracked run stored (last 60) — date, score, each
  question with your answer vs the correct one.
- Streaks track a personal best; the intro cauldron bubbles while the
  streak lives and **cracks** when it lapses.
- **The Mending Trial** (`408da21`): a lapsed streak (≥2 days, broken ≤7
  days ago) is restored only by *earning* it — 4 of 5 bank patch questions.
  Failing teaches and offers another patch; no free restore button.
- The "AI-written daily" badge was removed the same day (owner request) —
  the `source` tag stays internal.

### 8 · Equilibrium goes apparatus — `aff5370`

The abstract particle box became the bench demo it simulates: a drawn
round-bottom flask (bulb area ∝ V) over a burner whose flame grows as you
open the new **`ValveWheel`** — a rotary 270° hand-wheel replacing the
temperature slider. Particles bounce off the curved glass; injection
squirts down the neck. Same stochastic engine, same emergent K.

### 9 · Tap toys — `ece259b`, `c1b60cc`, removal in `184a816`

- The **Great Cauldron** (Bench): tap to stir, 1 ladle per 10 stirs, 1000
  cap → Alchemist's-surprise message. *Removed again the same day on owner
  request* (`184a816`); the cauldron mascot itself remains in Starters.
- **Daily drop vessels** (`c1b60cc`, kept): the **Alembic** on `/molecules`
  and the **Phial** on `/atomic-builder` — one tap a day drops ONE animated
  drop into the glass, 300-drop cap, same surprise message at full.

### 10 · The flask shatters — `184a816`

Equilibrium's glassware gained honest limits: ideal-gas pressure proxy
(n·T/V) + a scorching-flame threshold build visible strain (rattle, red
stress cracks, pulsing warning); ~3 s of sustained abuse shatters the flask
(shards, escaped vapour, pilot flame). Framing is deliberately warm —
"Perfectly normal. Every alchemist breaks a flask or two." — with a
one-button fresh-flask reset. Easing off in time lets the glass recover.

### 11 · Mobile home-bar — the rail laid flat

The phone bottom bar no longer shows four hand-picked tabs + "More": it now
mirrors the desktop rail one-to-one — a Home crest plus one orb per chapter
(Bench, I–V, Field), and tapping a chapter opens the SAME flyout as desktop,
rendered as a bottom sheet of that chapter's pages. Same chapter set, same
curation (config/modules + ARCADE_HIDDEN), same active-chapter highlight.

### 12 · Email sign-up verification via Brevo (server-side)

Student sign-up is now **verify-before-create**: the Firebase Auth account is
only created after a 6-digit code emailed through **Brevo** checks out, so
unverified addresses never enter Auth.

- **`src/lib/server/brevo.ts`** (SERVER-ONLY, never imported client-side): the
  code is signed as a **stateless HMAC token** (`${expiry}.${hmac(email|code|
  expiry)}`, Web-Crypto `subtle`) — no Firestore store needed, edge-safe. The
  code lives only in the email; the token carries just expiry + signature.
  10-minute TTL, constant-time compare. Keyless fallback: with no
  `BREVO_API_KEY`, the code is logged to the server console so dev still works.
- **`src/lib/email-verify.ts`**: `requestEmailCode` / `verifyEmailCode`
  `createServerFn` handlers. The **password never reaches the server** — it
  stays in the browser and is only passed to `createUserWithEmailAndPassword`
  after `verifyEmailCode` returns ok.
- **`src/routes/signup.tsx`**: two steps — details → 6-slot OTP (`InputOTP`,
  on-theme gold slots) with a 30s resend cooldown and a "keyless dev mode" hint.
- **The email** is an on-theme grimoire HTML (table layout, inline styles,
  ink-navy / antique-gold / teal, serif stack) — subject "Your AlcheMix sigil".
- **Env:** took Gemini + Brevo + Cloudinary from the owner's paste; **Firebase
  left untouched** (still hard-coded `alchemix-grimoire` in `firebase.ts`).
  Brevo is **server-side** (`BREVO_API_KEY`, no `VITE_`) unlike the source
  project's browser-send pattern, so the key stays off the bundle.

### 13 · MODULE_CATALOG completed — all modules assignable

`MODULE_CATALOG` (`src/lib/teacher.ts`) grew from 15 to **24** entries so a
teacher's Mission can target every practice-logging module. Added:
`solutions`, `thermo`, `rates`, `equilibrium`, `electro`, `forces`, `grimoire`
(/cards), `identifier`, `scanner` — each with its real route + `practiceKey`
(verified against the `logPractice(...)` call sites). Quizzes remain
curriculum-topic based (no `moduleId`) by design.

### 14 · Super-admin console — rebuilt in the app's design language

`/admin` (`src/routes/admin.tsx`) was restyled from the flat header + pill-tabs
layout to match the student side's quality:
- A floating **`glass-strong` left sidebar** (desktop) — logo, labeled section
  nav with `orb-rune` icons + active spine marker (wraith accent), theme toggle
  + sign-out pinned at the foot. Mobile: `glass-strong` top bar + a horizontal
  scrollable section strip.
- `bg-arcane` + `bg-aurora` ambience (same as `StudentShell`), content cleared
  to `md:pl-[16.5rem]`, capped `max-w-5xl`.
- Every panel is now a `glass` card; stat tiles, quick-action cards, the
  verification/teacher/user/class/school cards all use `orb-rune` badges and
  `SectionHead` (blackletter title + eyebrow). All data hooks and actions
  (`usePendingVerifications`, `approveTeacher`, `createSchool`, …) unchanged.

### 15 · Separate, role-locked technical logins

Each admin tier now has its OWN minimalistic sign-in (no shared login):
`/admin/login`, `/school/signin` (NOT `/school/login` — that id collides with
the student class-code door `/school-login` in the generated route tree),
`/teacher/login`. All render `src/components/TechLogin.tsx`, which signs in,
checks the role matches, and bounces a wrong-role account back out. Three test
accounts were seeded (see `docs/TEST_ACCOUNTS.md`); `superadmin@gmail.com` was
added to `ADMIN_EMAILS` + `isAdmin()` and the rules deployed.

### 16 · Super admin CREATES the school-admin account (not an email invite)

The `/admin` → Schools flow changed: **New school** now collects the school name
*and* the admin's name/email/password, and creates both in one step
(`createSchoolWithAdmin` in `schools.ts`). The admin's real Firebase Auth account
is minted on a **throwaway secondary Firebase app** (`admin-create-*`) so the
super admin's own session is never hijacked by `createUserWithEmailAndPassword`;
the new user's `users/{uid}` profile is written AS that user (satisfying the
create rule via the `schoolAdminInvites` doc written first). Each school card can
mint more admins (`createSchoolAdminAccount`). The admin signs in at
`/school/signin` immediately — no self-signup, no verification code. The moving
`ArcaneField` backdrop was also added to `/admin`.

### 17 · Super-admin build — Phase 1 (core CRUD + audit log)

Scoped per owner: super-admin routes first; reuse components for school-scoped
admin later. **No separate school-admin console in this pass.**
- **Audit log** (`src/lib/audit.ts`) — append-only `auditLog/{id}` collection;
  `logAudit(action, target, details)` (best-effort, never throws) is called by
  every privileged mutation; `useAuditLog(n)` drives a read-only **Audit log**
  tab (newest first).
- **User CRUD** (`admin.ts`): `updateUserAdmin` (role/status/schoolId/displayName
  ONLY — grades/mastery/practice are never editable, per scope), `deleteUserProfile`
  (profile doc only — the Auth credential can't be removed client-side),
  `createUserAdmin` (student/teacher/school_admin via the secondary-app helper +
  the right invite). Users tab gained search, **New user**, per-row edit/delete.
- **School CRUD** (`schools.ts`): `updateSchool` (name/brand/active), `deleteSchool`
  (no cascade — warns), plus the existing create+code+admin. Cards gained
  edit/delete + an inactive badge. Extracted `createAuthUserWithProfile` (generic
  secondary-app account creator).
- **Verification review** unchanged in behaviour; now audited.
- **Rules (MUST DEPLOY):** `users` delete → `isAdmin()`; new `auditLog` match
  (read `isAdmin`, create `isAdmin || isSchoolAdmin`, no update/delete).
- Out of scope (owner): editing grades/mastery/practice, live quiz, analytics.
- **Next:** Phase 2 (class management, card catalogue, Emporium catalogue);
  Phase 3 (overview dashboard, system status, DPA export/erasure) if time allows.

### 18 · Teacher + school-admin consoles — polish pass

Brought `/teacher` and `/school` up to the superadmin look (owner: "somewhat
polished, I'll do bongga next time"): swapped the static `bg-aurora`/
`bg-arcane-stars` backdrops for the moving **`ArcaneField`**, and cleared the
same blackletter-on-data bug — `.font-display` on names/labels/scores/buttons/
indices → readable `font-ui` (empty-state titles promoted to `<h3>`, which
renders Crimson Pro). Headings keep blackletter. A fuller glass pass on the
teacher tab-rail/cards is still available for later.

### 19 · School-admin: full teacher accounts + embedded class code; no code regen

Per owner: the school admin can **no longer regenerate the school code** (removed
from `/school` CodeCard — only a super admin can). "Add teacher" now **creates
the full account** (name + email + password) via `createTeacherAccount`
(`schools.ts`, secondary-app pattern): the teacher is bound to the school
(`schoolId` + `schoolCode` embedded), auto-approved, and a **class is
auto-created at the same moment** so a shareable join code is embedded from day
one. Students who enter that code are grouped with that teacher — which is what
the class-based assignment loop needs. The console shows each teacher's class
code (copyable) via the new `useSchoolClasses` hook.

Verified the data-flow simulation is adequate end-to-end: teacher assigns
(class doc) → student (joined via the code, teacher-accepted) sees it at
`/assignments` → takes the quiz (score persisted to `assignmentResults`) →
student sees their score + teacher sees it in `QuizResults` → teacher exports
via `buildClassGradesCsv`/`downloadCsv`. No NEW rules needed (teacher-invite +
class-create-by-teacher are already permitted); the pending Phase-1 deploy
(auditLog + user-delete) is still the only outstanding rules change.

### 20 · Code wording fix, console nav, demo guide

- Student door (`SchoolDoor`): the field was mislabeled **"School code"** but it
  resolves a **class** code — relabeled to **"Class code"** everywhere (label,
  hint, errors, the `/login` + AuthDoor prompts). Lookup logic unchanged. Model
  locked: **school code groups** the institution; **class code enrols** a student
  to a specific teacher/section.
- `PageHeader` gained `hideNav`; the Back/Home pills are removed from the
  **teacher** and **school** consoles (they ARE home) but kept on student module
  pages (adviser item 7).
- New `docs/SIMULATION_GUIDE.md` — a step-by-step demo script for presenting the
  full data-flow to the adviser (Mam Lucy), with page links + test accounts.
- **Owner chose Option B** for missions (lock a module's trial until assigned,
  record the trial score back to the teacher) — NOT yet built; it changes the
  student trial experience across ~15 module routes, so sequence it AFTER the
  presentation to keep the demo stable.

### Decisions & reminders

- **Brevo/Cloudinary keys are from the owner's paste (originally a different
  project) — rotate before a public demo**, same caution as the Gemini key.
  Sender `jherlyndelacruz24@gmail.com` is a verified Brevo sender; **deactivate
  Brevo "Authorised IPs"** (serverless egress is dynamic). In prod set
  `BREVO_API_KEY` via `wrangler secret put`, not `VITE_`.
- **Known rules hole:** `firestore.rules` leaves the `config` collection
  `allow read, write: if true` (TEMP) — restore `allow write: if isAdmin()`
  before public use.
- CMS: deferred by owner — do not start.
- Module direction discussion: parked for later (owner).
- `firebase deploy --only firestore:rules` still required for the School
  Door's pre-auth code lookup.
- The pasted Gemini key is dev-only: rotate before public demo; use
  `wrangler secret put GEMINI_API_KEY` in production.
- "Send us your account details" surprise copy flagged once as
  phishing-adjacent for a school app; owner kept it.

---

## 2026-11-11 — Living-docs sync to the present system

Full documentation pass bringing every living doc in line with the shipped
code (verified against `main @ 412bfdf`; no code changes):

- **`DESIGN_DIRECTION.md`** — new **§12 Console design direction** capturing
  the current teacher / school-admin / super-admin UI rules: one
  `grimoire-display` family with three accents (teacher emerald, school amber,
  admin wraith); teacher = student-shell icon rail + `max-w-6xl` content;
  school/admin = labeled `w-64` glass sidebar + FULL-BLEED content
  (`md:pl-[17.75rem]`, no max-w cap) with the shared toolbar
  (search + filter) + `Pager` list pattern; blackletter-on-data ban;
  role-locked doors (`AdminLogin` "Warden's Door", amber `SchoolLogin`
  portal, plain `TechLogin` for teachers); the custom 404 ("The Lost
  Transmutation"). The two superseded §11 console/TechLogin bullets now point
  at §12.
- **`FLOW.md`** — lifecycle rewritten to the multi-tenant present: super admin
  creates school + admin account (D11/D12) → school admin provisions teachers
  (D16, auto class) → class code → **request → accept** enrolment (D13) +
  `schoolId` self-heal → DepEd weighted gradebook (config D4 + raw marks D2,
  grades computed) → AI insights → CSV export → school/`/admin` oversight.
  Data trail updated; "step-1 actor" gap marked resolved; `/school-login`
  retirement noted.
- **`SYSTEM_TECHNICALITIES.md`** — fonts row (Cinzel/Crimson Pro via the
  grimoire skins), route surface (~55 routes, 3 consoles + role doors +
  custom 404), §3 rewritten for 4 roles/invites/allowlist + current rules
  highlights (incl. `weightedScores`), AI table now 8 capabilities
  (+`aiClassInsights`), data-model summary + TEMP states refreshed.
- **`ALGORITHM_OF_THE_SYSTEM.md`** — new **§9 DepEd weighted grading**
  (PS → WS → initial → transmutation floor 60; entered-items-only; computed
  never stored; pass 75).
- **`SYSTEM_OVERVIEW.md`** — roles & entrances (4 role-locked doors),
  teacher/school-admin/super-admin console sections, Firestore map D1–D16,
  TEMP flags refreshed.
- **`SCOPE.md`** — last-updated, font rule 8 (Cinzel revision), shipped
  surface (weighted gradebook, school-admin console, super-admin CRUD), key
  libs (8 AI capabilities, grading/schools/backup/audit).
- **`DATA_INVENTORY.md`** — verified date bump + the School Door row reflects
  the `/school-login` → `/login` redirect.

### School Admin console — Apple-minimal rebuild (owner request)

The owner asked for the `/school` UI to be "as clean and minimalistic as
Apple's designs". Done, same data/logic, presentation only:
- New standing reference folder **`reference_ui/`** — Apple's macOS Tahoe
  press screenshots (Music sidebar, Safari, Control Center, Notes, Messages),
  WWDC component sheets, and `APPLE_DESIGN_NOTES.md` (the distilled HIG
  system + AlcheMix adaptation rules). Consult it for any UI discussion.
- `src/routes/school.tsx`: dropped ArcaneField/glass/grimoire-display for a
  flat `--color-mist` canvas; flat `--color-card` + hairline cards (no tints);
  flat `w-60` text-row sidebar with soft amber active pill; big bold sans h1
  replaces PageHeader; `font-ui` everywhere (no display font, no uppercase
  eyebrows); neutral stat numbers (semantic pass/fail colors kept); quiet
  hairline chips/inputs; edge-to-edge blurred mobile bars; flat accent
  primary buttons replace `btn-arcane`.
- Precedent recorded as `DESIGN_DIRECTION.md` **§13** (wins over §12 for
  consoles the owner asks to clean up). `tsc` + `npm run build` clean.

### Super-admin console — Apple-minimal rebuild (same §13 treatment)

`/admin` (`src/routes/admin.tsx`) restyled to match the `/school` rebuild,
presentation only (all CRUD/backup/audit logic untouched): flat `--color-mist`
canvas (ArcaneField/glass/grimoire dropped); flat `w-60` text-row sidebar with
soft wraith active pill (Verifications badge kept); SectionHead = bold sans
title + gray sub (no eyebrow/blackletter/serif); flat hairline cards replace
every `glass` panel incl. modals and the row-action menu; QuickStat tiles →
flat caption + big neutral number (the "To verify" tile keeps its accent fill
when attention is needed); badges/chips quieted to tinted-text pills; gold/teal
decorative codes → neutral; filled wraith primary buttons replace `btn-arcane`;
blurred edge-to-edge mobile bars. `tsc` + `npm run build` clean.

### School-admin Overview — full management dashboard

`/school` Overview now shows everything the admin needs at a glance (owner
request), all computed client-side from the already-subscribed school-scoped
docs (no new storage, reads only):
- Primary tiles (unchanged): Teachers / Classes / Students / At-risk.
- **Engagement**: active today (practice.lastActiveAt < 24 h), active this
  week, daily-starter streak holders, total assignment quiz submissions.
- **Collections & inventory**: Grimoire cards scanned, Codex compounds,
  forged cards, badges, aurum in circulation, Emporium items owned — summed
  across every student profile.
- **Teaching content**: quizzes / missions / bulletins authored across the
  school's classes, gradebooks set up (x/y classes with score items), active
  vs archived classes, and a red count of ACTIVE classes whose join code has
  expired.
- Pending-teacher-approval banner moved up next to the tiles; grade snapshot
  and school-code cards unchanged. `SchoolClass` type gained loose
  `quizzes/missions/announcements` arrays (data was already on the doc).
  New `MiniStat` primitive keeps it in the §13 Apple-minimal language.

### School-admin console — every tab made data-dense (owner: "intricate")

All five remaining `/school` tabs enriched, read-only, same §13 language:
- **Teachers**: six-stat summary strip (approved/pending/revoked, classes run,
  students covered); each row now shows last sign-in (`lastLoginAt`, added to
  the `SchoolTeacher` type), an avg-final-grade chip across the teacher's
  classes, and a gradebook-set / no-gradebook-yet chip.
- **Classes**: summary strip (active, avg class size, gradebooks set x/y, avg
  of class averages, expired codes in red); each row lists its quiz/mission/
  notice counts + score items (or "gradebook not set up"), and an expired join
  code renders the code chip red with an "expired" tag.
- **Students**: strip grew to 6 stats (+average final, active today); the
  table gained Q1–Q4 computed quarterly grades, Grimoire card count, starter
  streak, and a relative "last active" column (practice timestamp, falling
  back to last sign-in); CSV export now includes all new columns.
- **Analytics**: two new cards — school-wide Quarter averages bars and a
  DepEd-descriptor Grade distribution histogram (Outstanding → Did not meet,
  below-75 in red).
- **School**: new read-only **System records** card counting everything the
  school stores (profiles, classes, quizzes/missions/bulletins, score items,
  raw marks entered, join codes, provisioned emails, admins).
New shared helpers: `timeAgo`, `lastSeenMs`, `gradingItemCount`. No new
storage, no new queries — all computed from the already-subscribed docs.
`tsc` + `npm run build` clean.

### Owner rule: data management = tables; filter in the database

- New root **`REQUIREMENTS.md`** (R1: record lists render as real tables —
  no card rows; R2: structural filters belong in Firestore queries with
  `limit`/`startAfter` pagination — never load-all-then-filter; current
  consoles' client-side filtering noted as debt, fine at pilot scale but
  required query-side before real deployment). `CLAUDE.md` now points at it;
  rule mirrored into `DESIGN_DIRECTION.md` §13.
- `/school` **Teachers** list converted from card rows to a 9-column table
  (teacher, signed-in, class code, classes, students, avg, gradebook,
  status, actions) with the ID/selfie review expanding as a `colSpan` row.
- `/school` **Classes** list converted to a 9-column table (class, teacher,
  students, avg, quizzes, missions, notices, score items, join code with
  red expired state). Students tab was already a table. `tsc` + build clean.

### Super-admin console — R1 table conversion

Every record list in `/admin` now renders as a real table (REQUIREMENTS.md
R1), matching the school console; logic untouched:
- **Teachers**: Teacher / Email / Class / Status / Actions (Approve–Revoke).
- **Users**: User / Email / Role / Status / School / Class / Actions
  (edit, delete). (The Overview's ManageUsers was already a table.)
- **Classes**: Class / Teacher / Join code / Status / Actions.
- **Schools**: card grid → table (School / Code / Teachers / Students /
  Classes / Admins / Status / Actions) with an "Admins" `colSpan` expansion
  row holding the admin-email list, Add-admin form, and school-code regen.
- **Verifications**: card grid → table (Educator / Email / AI face check /
  Submitted / Actions) with the ID + selfie images expanding as a row.
- **Audit log**: Action / Target / Actor / When columns.
- **Version Machine** snapshots: Snapshot / Created / Docs / Size /
  Collections / Restorable / Actions.
Shared `ROW_BORDER`/`TH`/`THEAD_ROW` table conventions added; unused `Orb` +
`CountChip` primitives removed. `tsc` + `npm run build` clean.

### School console de-templated (owner: "feels templated and vibe coded")

`/school` shell refined from generic-flat to a branded macOS-style portal:
- Sidebar is now a grouped **source list**: quiet AlcheMix anchor → the
  school's own identity block (uploaded logo or brand-colour monogram + name
  + "School portal") → nav grouped under Manage / Insights / Settings
  captions (no more flat "Menu") → one-row footer (avatar · email · theme ·
  sign-out).
- **Tenant-branded accent**: the console root sets `--school-accent` from
  `schools.brandColor` (amber fallback) and every accent use (active nav,
  buttons, focus rings, monogram) reads it — each school re-skins its own
  console from the School tab's colour picker.
- Content `h1` is now the active section (school name lives in the sidebar);
  per-tab subtitles. Cards gained a whisper of shadow; table rows a faint
  hover fill. Precedent recorded in DESIGN_DIRECTION §13. tsc + build clean.

### School console: final direction — "rich shell, disciplined data"

Owner rejected the flat Apple-minimal look ("templated and vibe coded") and
asked for the student side's richness. `/school` now wears the grimoire-glass
chrome again — ArcaneField over bg-arcane, floating glass-strong sidebar
(school seal with accent ring+glow, gold hairline flourish, gold→accent spine
on the active row), Cinzel section titles with the school name as eyebrow,
serif subtitles, glass cards (blur + deep soft shadow) — while KEEPING all the
Apple-derived data discipline: R1 tables, grouped Manage/Insights/Settings
nav, neutral tabular numbers, tenant `--school-accent` from brandColor.
DESIGN_DIRECTION §13 rewritten as the settled synthesis (flat mist-canvas
consoles explicitly rejected). `/admin` still wears the flat pass — convert on
request. tsc + build clean.

### School console: professional register pass

Owner: the console "shouldn't look like a school student is using it". Kept
the rich grimoire-glass chrome but made every word administrator-grade:
sidebar eyebrow "School portal" → "Administration"; tab subtitles rewritten
in plain institutional English; "Collections & inventory" → "Platform usage ·
collections" with feature names framed as usage metrics ("element cards
(Grimoire)", "aurum in circulation", "reward-shop purchases"); "Streak
holders" → "Daily streaks"; "✦ AI" badge → "AI-generated"/"Rule-based";
seal glow softened. Rule recorded in DESIGN_DIRECTION §13 ("professional
register"). tsc + build clean.

## 2026-11-16 (Sunday)

### School console: reviewer-feedback UX pass (layout, charts, pills, sticky actions)

Applied the external UX review of `/school` (reference boards: Student Result
Management System / Eduplex), all inside the §13 "rich shell, disciplined
data" direction — `src/routes/school.tsx` only:

- **Overview restructured**: greeting strip ("Good morning, <name>" + copyable
  school-code chip top-right); FIVE KPI tiles max (Teachers / Classes /
  Students / School average / At risk), each a tinted icon plate + big number
  (`StatTile` reshaped); "needs attention" banners (pending approvals, expired
  join codes) surfaced directly under the KPIs instead of buried at the
  bottom; then a **2/3 main column + 1/3 side rail** grid. Rail = Quick access
  icon grid (6 shortcuts), **Notice board** (latest class bulletins across the
  school, pinned first, "View all"), and the school-code card. The 18-stat
  flood (collections / teaching content) demoted below the fold in the main
  column. Content column widened `max-w-5xl` → `max-w-6xl`.
- **Charts**: new `SDonut` (SVG donut) — Analytics "Grade distribution" now
  renders donut + legend with counts/percentages (DepEd bands, school avg in
  the centre); new `SSpark` sparkline — Engagement card charts students by
  day-of-last-activity over 14 days. "Export report" CSV button added to
  Analytics (summary + per-class + quarter + component + topic averages).
- **Status pills**: shared `SPill` (good/warn/bad/muted). Teacher status
  ("rejected" now reads **Revoked**), gradebook Set/Not set, class Archived,
  score-items "Not set" all render as tinted pill chips, not bare words.
- **Sticky action columns**: `STICKY_CELL` pins the trailing column
  (Teachers → Actions incl. Review ID/Revoke; Classes → Join code) while the
  table scrolls, near-opaque bg + edge shadow — actions never off-screen.
- **Empty states now carry a primary CTA**: Students → "Copy school code",
  Classes → "Add a teacher" (jumps to Teachers), Analytics → "Check gradebook
  setup" (jumps to Classes).
- **Fixes folded in**: "Avg of class avgs" replaced with the student-weighted
  **School average** (averaging averages distorts with uneven class sizes);
  stray hardcoded `75` in `SBar` now uses `PASS`; Add-a-teacher form got
  proper labels above each field (name / email / temporary password).

tsc + build clean. Not done (bigger scope, flagged to owner): school-wide
bulletin authoring, terms/attendance/CSV-import/parent layer, school-scoped
audit-log viewer, light-mode brand richening.

### School console: always-on charts + "Data access" (own-database) card

Owner follow-up: graphs were all data-gated (a school with no grades saw
zero charts), and a school admin had no way to get at their own records.

- **Charts that exist from day one** (Overview): Engagement card now leads
  with an `SDonut` (Active today / earlier this week / inactive 7 d+, active
  count in the centre) beside the stat grid, with the 14-day last-activity
  `SSpark` below (always rendered); new **Enrolment by class** card — accent
  bar per active class (top 8 by size) — needs only classes + students, no
  grades. The grade-gated visuals (snapshot bars, Analytics donut) still
  appear once grades exist.
- **Data access card** (School tab): per-collection CSV exports (teachers /
  student roster / classes) + a **full JSON export** of everything the school
  stores (school doc, teachers, classes, student profiles incl. grades), all
  client-side downloads of data the admin is already authorised to read.
- **School-scoped audit trail**: `logAudit` now stamps each entry with the
  actor's `schoolId` (cached per session); new `useSchoolAuditLog(schoolId)`
  (DB-side equality filter per R2, client sort — avoids a composite index);
  `firestore.rules` auditLog read extended to
  `isSchoolAdmin() && resource.data.schoolId == me().schoolId`. The Data
  access card renders the last 50 entries (when / by / action / target).
  Pre-stamping entries stay super-admin-only.
- NOTE: `firebase deploy --only firestore:rules` FAILED from this machine
  (403 — CLI account lacks serviceusage on alchemix-grimoire). Rules edit is
  committed in `firestore.rules` but NOT live until the owner deploys.

tsc + build clean.

### School console: "The Administrator's Ledger" pass

Implemented the owner-supplied design concept (ceremony in the chrome,
clarity in the data) across `/school`:

- **One alert per page**: new `AlertBanner` (single card, red/gold left
  spine, one truncating row per issue) replaces the two wrapped attention
  tiles the owner flagged as "ugly placement" — Overview (expired codes +
  pending approvals), Teachers (pending), Classes (expired), Students
  (below pass mark). Always above the KPIs.
- **Palette jobs**: school/class codes now render via gold `CodeChip`
  (official, not interactive); violet removed from KPI tiles and committed
  as data-viz only; `--chart-1…5` tokens (teal/gold/amber/violet/muted) set
  on the console root — SSpark, the engagement donut and enrolment bars now
  draw from them.
- **Rail pattern everywhere**: Teachers, Classes and Students are now 2/3
  main + 1/3 rail like Overview. Teachers rail = Add-a-teacher form (moved
  out of the roster card, stacked labeled fields, full-width button) +
  school code. Classes rail = Expired join codes list + Gradebooks-not-set
  list. Students rail = Export CSV card (moved out of the toolbar, shows
  current-view count) + At-risk top-5 (click → full report) + directory
  note.
- **Counters demoted**: the 18 platform/content counters on Overview sit
  behind a native `<details>` "Platform usage" disclosure.
- **Kit formalised**: `EmptyState` (icon + line + one CTA) now used by
  Students/Classes/Analytics empty states; `AlertBanner`, `CodeChip` added.
- **Type pass**: 10px tier eliminated (sed sweep 10→11px, 9→10px); page
  subtitle serif dropped in the console (sans 13px). NOTE: Cyberjunkies IS
  properly loaded (public/fonts/*.ttf + @font-face) — kept; EB Garamond
  stays a global token for student surfaces, no longer used in /school.

tsc + build clean.

### Design-skill audit of /school + revision pass

Ran the installed design skills' rubrics (hallmark Floor, unslop, impeccable
craft-floor, frontend-design, ui-ux-pro-max priorities, Web Interface
Guidelines) against the console via three parallel audit agents, then applied
the surviving findings (project DESIGN_DIRECTION wins on conflicts):

- Removed `transition-all` animating width/height on every bar/sparkline.
- Un-nested the AI-narrative cards-in-cards (inner rows → hairline borders);
  recommendation accent-dot bullets → muted dashes.
- Table column heads de-capsed (sentence case, untracked) — chrome eyebrows
  and nav group labels stay per §13.
- One input voice: `INPUT`/`INPUT_CLS` retired, every form field uses SINPUT
  (visible accent focus border); placeholder opacity raised /30→/50.
- A11y: StudentReport modal got role=dialog/aria-modal/Escape/focus-in/focus-
  restore; SFilterSelect takes a required aria-label (3 call sites); search
  inputs labelled; desktop sidebar nav sets aria-current; `scope="col"` on
  every th; Reject now confirms like Revoke; avg cells carry a "Below pass
  mark" title so pass/fail isn't color-only; AlertBanner rows without an
  action render as text, not no-op buttons; spinners get
  motion-reduce:animate-none.
- Palette jobs enforced: KPI icon plates neutralized (semantic color only on
  School average / At risk); engagement MiniStats de-tinted; `text-white` →
  `text-mist`; last `text-[10px]` remnants → 11px; `› ` glyph affordances →
  ChevronRight icon / dropped from link copy.
- Overview dedup: Grade snapshot no longer repeats avg/passing/at-risk as 4xl
  numbers (KPI row owns them; snapshot keeps the quarter bars); greeting-
  strip code chip removed (rail card + quick action remain).
- Card padding unified p-6→p-5; hover fills standardized to 5% mix.

Deferred (logged, not applied): 13px band collapse, CodeChip unification in
table rows, Button extraction, on-accent contrast computation for arbitrary
brandColors, shadow tokens, sub-44px desktop targets. Skipped as
owner-settled: gold divider/spine gradients, seal glow, chrome eyebrows.

Also: docs/SKILLS_GUIDE.pdf — a guide to the 15 installed skills (usage,
trigger modes, invocation formats, combos), rendered via headless Chrome.

tsc + build clean.

## 2026-11-16 (Sunday) — school-admin console audit fixes (all findings applied)

Full design + UX/a11y audit of the school-admin surfaces (`/school`, sign-in
flow) against the installed skills (unslop, web-design-guidelines,
ui-ux-pro-max, tasteskill) + DESIGN_DIRECTION/REQUIREMENTS; every finding
implemented.

R2 / data:
- `useSchoolStudents` now narrows `role == "student"` in the QUERY; all three
  school hooks (`students/teachers/classes`) expose `loading` + `error`.
- Console data is subscribed ONCE in `SchoolDashboard` and shared with every
  tab via a `SchoolData` prop — tab switches no longer re-subscribe and
  re-download the collections.

Robustness:
- `getSchool` failure no longer strands the admin on "Loading your school…"
  — error card with Retry. BrandingCard save failures surface inline; hook
  snapshot errors render a console-wide alert strip instead of fake-empty
  tables; Classes tab gates on loading (no empty-state flash).

Accent / theming:
- Contrast-guarded tenant accent: brandColor is derived into a per-theme pair
  (darkened vs the light surface, lightened vs the dark one, to 4.5:1) via a
  `.school-shell` style pair — the "on-accent contrast computation" deferred
  on 11-16 is now DONE. Branding card notes the auto-deepening.
- Donut "Satisfactory" band ACCENT→`--chart-3`; duplicate emerald band
  stepped; student-name hover amber→accent; created-class code teal→gold;
  `#9a6207` hoisted to `DEFAULT_BRAND`; activity spark fed `--chart-1`.

Light-mode / slop fixes:
- `bg-black/40` ID backdrop → slate-sunken mix; sticky-cell shadow 50%→18%
  black; active-nav gradient spine marker deleted (soft fill only, §13);
  fontWeight 450→400; SDonut 9px caption→11px; sub-45% small text raised to a
  /55 floor file-wide; Sparkles "✨ AI" button → plain text; Loader2 spinners →
  FlaskMark (§11); StatTile reading order aligned with MiniStat.

UX / a11y:
- Tab lives in the URL (`?tab=` via validateSearch) — refresh/Back work.
- Native `confirm()` replaced by a themed `ConfirmDialog` (Reject, Revoke,
  full-JSON export w/ privacy caution). SPager windows page numbers (1 … n).
- Teacher temp password: reveal toggle, `autoComplete="new-password"`, and
  shown once in the success panel (was unrecoverable on typo).
- Mobile bottom bar 6→4 tabs + More sheet (§7b); 44px-class touch targets on
  mobile header; aria-expanded/controls on Review ID; aria-live "Code copied"
  on every copy affordance; sr-only values for sparklines/quarter bars;
  below-pass quarter cells underlined + titled (not color-only); truncated
  names/notices carry `title`; Notice board "View all" dead-end removed.
- SchoolLogin/SchoolDoor: htmlFor/id on all labels, role=alert errors, focus
  rings on SchoolDoor inputs, debounced+race-guarded class-code lookup,
  🔑/⚠/×/✓ glyphs → lucide, softened card shadow, 10px→11px, sentence-case
  labels, serif-italic console subtitle → sans.
- StudentReport dialog: real focus trap added (Tab wraps inside).

Docs: DESIGN_DIRECTION §13 de-contradicted (flat-Apple bullets struck as
superseded; settled synthesis + addenda are the single authority).

tsc + eslint + build clean.

## 2026-11-16 (Sunday) — teacher + platform-admin console enhancement pass

Deep audits (design skills + DESIGN_DIRECTION + R1/R2) of the remaining two
console sides, then full implementation — bringing /teacher and /admin up to
the conventions set on /school earlier today.

Shared kit (new `src/components/console-kit.tsx`):
- `ConfirmDialog` (generalized: tone/accentColor/cardStyle), `pageWindow`,
  and `CodeChip` (gold, aria-live "Code copied") extracted from school.tsx;
  all three consoles now import them.

Platform admin (`/admin`, AdminLogin, lib/admin+backup+audit):
- Tab in URL; all 8 native confirm() → ConfirmDialog; deleting a school now
  requires TYPING its name (RESTORE-gate pattern); Overview user table
  paginated; both pagers windowed; stuck-busy rows fixed (try/catch/finally
  everywhere); every mutation surfaces role="alert" errors; hooks expose
  loading+error (useAllClasses finally has loading) so tabs show FlaskMark
  panes instead of fake-empty states; DataTab messages carry ok/error kind;
  Modal got dialog semantics + focus trap; bulk delete chunks via
  allSettled with a deleted/failed report; chart tokens --chart-1..5 power
  MembersBySchool (sr-only values, "+N more schools" note); 10px/9px purged;
  text-white → text-mist; QuickStat hardcoded whites tokenized + dead prop
  removed; CodeChip on all school/class codes; label associations, aria on
  menus/checkbox indeterminate/search fields; truncation titles; AuditTab
  database-side "Load more" + filter; export/restore progress callbacks;
  AdminLogin pill eyebrow flattened, emoji → lucide, role="alert".

Teacher console (`/teacher`, TechLogin, lib/teacher):
- classId lifted to the console with a resync effect — tabs no longer render
  fake-empty on first load or after archiving; classes loading gates tabs;
  tab in URL; 5 window.confirm → ConfirmDialog; createClass and every
  mutation (join requests, quiz/mission/notice deletes, pin, evidence
  review) now catch + surface role="alert" errors; upsert/removeClassArray
  run in a Firestore TRANSACTION (concurrent-save loss fixed);
  acceptJoinRequest is a writeBatch.
- R1: roster, Starters, Collections, QuizResults converted from card piles
  to real tables with search + windowed pagers (also on Matrix).
- 11 Loader2 spinners → FlaskMark/busy text; focus styles on every field
  (was outline-none with nothing); visible labels/aria on all authoring
  fields + radios; 14px icon buttons → 32px hits; 9/10px → 11px; muted
  floor /55; text-white → text-mist; StatTile numbers de-Cinzel'd.
- Direction: teal→violet spine gradient deleted; chart tokens on root;
  mastery bar recoloured + sr-only counts; craft tier counts inline;
  aria-pressed on pills/toggles; mobile More sheet is a real dialog;
  rail tooltips on keyboard focus; uppercase-tracked buttons sentence-
  cased; h1 = active section (greeting demoted); game-voice labels →
  professional register; record titles font-ui; ★/→ glyphs → icons/words;
  hover-lift motion removed; shared fmtDate; Performance nav icon
  Sparkles → TrendingUp.
- TechLogin: label association, show/hide password + caps-lock hint,
  role="alert", 11px floor, any-cast removed.

Gradebook + verification (WeightedGradebook, TeacherVerification):
- Grade writes no longer fail silently (ScoreCell/Setup save errors surface
  as role="alert"); "✦ AI" badge → "AI-generated"/"Rule-based"; gradient
  avatar flattened; serif console copy → sans; FlaskMark loaders; sr-only
  pass/fail + underline in the entry grid; aria-pressed on pills/tabs; CSV
  reuses BOM'd downloadCsv; item editor got visible labels.
- Verification flow can't get stuck (catch + retry on load, guarded
  submit), camera stream leak on unmount fixed, spinning flask → FlaskMark,
  gold glow ≤16%, black-slab backdrops tokenized.

tsc + eslint + build clean across all fifteen touched files.

## 2026-11-16 (Sunday, late) — school console unslop composition pass

Owner flagged /school as still looking vibecoded. Root cause: earlier passes
fixed craft details (tokens/contrast/a11y) but not composition — every card
had equal visual weight, a Cinzel heading, and accent-tinted decoration.
Applied the unslop method (quiet chrome, one bright element):

- 27 Cinzel card titles → sans 15px semibold; font-display now only on the
  h1, mobile header title, and seal monogram.
- Seal glow removed; gold gradient sidebar divider → plain hairline;
  "Administration" + nav group labels de-tracked/de-uppercased and
  neutralized; page eyebrow de-accented (0.14em, parchment/55).
- Greeting headline ("Good morning, X") → date-led strip ("Sunday,
  November 16" + supporting line).
- Quick access: 3x2 accent-chip tile grid → quiet shortcut list rows
  (neutral icons, chevron, hover tint only).
- Engagement donut: one highlight hue (teal) + neutral parchment steps —
  the screen's single bright element; gold/muted multi-hue ring retired.
- New DESIGN_DIRECTION addendum records the precedent for all consoles.

tsc + eslint + build clean.

## 2026-11-16 (Sunday, night) — school Overview: surface hierarchy + empty-state hero

Owner shared a light-mode screenshot: everything was one muddy beige (CARD
mixed translucent slate-sunken — in light mode nearly the same value as the
canvas), the header was doubled (Overview block + date strip, school name
3x, "…stands today, School." name-fallback bug), and a 0-student school
rendered as a dead grid of zeros.

- CARD now derives from the `--card` token (white in light, twilight navy
  in dark) at 90% + blur — real card-vs-canvas separation in light mode;
  shadow softened 0.18→0.08. STICKY_CELL follows the token too.
- ONE title block: eyebrow (school) + h1 (section) + date right-aligned on
  the baseline; the duplicate date strip and its name-fallback bug removed;
  per-tab filler subtitles dropped; h1 sized down (2xl/3xl).
- New first-run hero on Overview while students == 0: "Set up {school}" —
  a 3-step checklist (add teachers ✓/CTA, share class codes, students
  join + live CodeChip of the first class code). Engagement and Enrolment
  cards hidden until students exist (a ring of zeros says nothing).

tsc + eslint + build clean.

## 2026-11-16 (Sunday, later) — school console: Administrator's Ledger shell

Owner: still generic — colors not clean, sidebar a template. Redesigned the
shell around a concept from the product's world (the registrar's ledger):

- New constant tokens --ledger/--ledger-ink/--ledger-gold (styles.css):
  full-height flush night-navy spine, gold-ringed round school seal, gold
  active page + gold hairline right edge; same in both themes.
- ArcaneField + bg-arcane removed from /school — calm --mist paper canvas,
  bright --card record cards (the muddy wash is gone).
- Gold double hairline rule under the page title (single ornament).
- KPI row → one hairline-divided ledger strip (gap-px grid, filler cell for
  odd layouts); StatTile is now a bare cell, frame on the container.
- DESIGN_DIRECTION addendum records the ledger-shell precedent.

tsc + eslint + build clean.

## 2026-11-25 (Wednesday) — data-flow simulation + readiness guide (docs only, no code changes)

Owner asked to simulate how data flows between the four user levels, as an
interactive page, then for a guide to what is still left on the system.

- **`docs/DATA_FLOW_SIMULATOR.html`** (standalone, double-click to open; also
  published as a private claude.ai artifact). 19 scripted steps — super-admin
  bootstrap → school + admin → teacher provisioning (auto class) → quiz/mission/
  bulletin → student join requests → accept → school admin sees 0 students →
  schoolId self-heal → practice + roster sync → quiz results → DepEd gradebook
  (computed, not stored) → CSV → school oversight → audit + backup. Each step
  shows the acting role, the stores read/written (D1–D16), the exact
  `firestore.rules` clause that admits the write, the resulting documents with
  changed keys highlighted, and a "verify in the running app" checklist. Plus
  14 boundary probes traced clause by clause, a role × store access matrix,
  and 11 findings.
- **Findings surfaced by the simulation** (not yet actioned — tracked in the
  guide below): `config/{docId}` still world-writable (launch blocker, repeat
  of the 2026-10-28 audit); accepted students invisible to the school admin
  until their next sign-in (teacher can't write `schoolId`; fix: stamp it in
  `requestToJoinClass`); `syncRosterStats` only fires from `recordTrial`/
  `recordDuel` so leaderboard streak/compounds/aurum lag; `buildClassGradesCsv`
  exports the legacy 5-topic grades while the real export is component-local
  in `WeightedGradebook.tsx` (FLOW/DATA_INVENTORY still describe the helper);
  the public `classes` get now exposes quiz answer keys + grading schema;
  transfers leave the old roster entry; invites are listable by any signed-in
  user; rosters unreadable to school/super admins (and absent from backups).
- **`docs/SYSTEM_READINESS_GUIDE.html`** (standalone). Tiered to-do with
  persistent ticks: Tier 0 launch blockers (config rule, rules deploy parity,
  key rotation, ID/selfie consent + retention, `firestore.indexes.json`),
  Tier 1 data-correctness fixes above, Tier 2 open decisions (adviser items
  12/13/17, Option B missions, Arcade benched), Tier 3 defense prep (demo
  rehearsal, phone pass, DFD/ERD, glossary + manual, test-case table, doc
  refresh), Tier 4 roadmap (SCOPE "next"). Includes a verification run-sheet.
- Scratch Node simulation harness started earlier in the session was deleted
  before any commit (owner chose the artifact route).

No source files touched; tsc/build not run (docs only).
- **`docs/FEATURE_AUDIT.html`** (standalone, same day). Feature/module view per
  user level: 26 hub modules + 5 benched Arcade routes, 10 teacher sections,
  6 school tabs, 8 admin sections, public pages; each with what it does and
  what is thin/missing vs STUDENT-REQUIREMENTS, teacher_features_v3,
  PHET_FEATURES and FEATURE_BRAINSTORM; spec-coverage tables; a 12-item
  feature build list. Headline product gaps: **students never see the DepEd
  weighted grade** (`/app` reads only legacy `grades`/`mastery`); Quiz Builder
  is MCQ-only vs the spec's three interactive types, and `assignmentResults`
  stores score/outOf only (no per-question review); no due dates; one badge
  ever awarded; Molecule Shapes view-only (no bonding workspace); scavenger
  missions not teacher-configurable; Option B unbuilt; 2/12 AR targets.
- **Correction to the simulator** (both copies): step 16 previously claimed the
  student sees Q1 = 91 on `/app`; corrected to the actual behaviour and a new
  GAP finding added. FLOW.md G18 / DATA_INVENTORY (titration AI grading) still
  carry the stale claims — fix with the code change.
- `docs/screenshots/` — 15 viewport captures (1440×900, dark) taken with
  Playwright against the local dev server: landing ×3 (`/`, `/about`, `/login`),
  student ×3 (`/app`, `/periodic-table`, `/molecules`), teacher ×3 (Overview,
  Gradebook, Quiz Builder), school admin ×3 (Overview, Teachers, Analytics),
  super admin ×3 (Overview, Schools, Audit log). Used the seeded test accounts
  from `docs/TEST_ACCOUNTS.md`; a throwaway student
  `screenshot.student@alchemix.test` (`Password123!`) was created in the live
  Auth project for the student shots — delete from Admin → Users when done.
- Dev-env note: `node_modules` on this PC was copied from macOS; added the
  win32 native bindings (`@rolldown/binding-win32-x64-msvc`,
  `lightningcss-win32-x64-msvc`, `@tailwindcss/oxide-win32-x64-msvc`) with
  `npm install --no-save` so `vite dev` starts. `npm run dev` itself fails
  (`vite` not on PATH via npm shim) — run `node node_modules/vite/bin/vite.js dev`.

## 2026-11-28 (Saturday) — reviewer round: My Class, lessons, 3-step School Door, CMS, marketing restructure

Owner pasted the reviewer's notes (Taglish) and asked to act on everything in
the web app's scope (physical card design and the CBA document were explicitly
out of scope). One build; verified with `npx tsc --noEmit` + `npm run build`.

**Students — "separate the class from AlcheMix" / "no logout"**
- New **My Class** page at `/class` (`src/routes/class.tsx`): the SCHOOL side of
  the book — the teacher's **lessons** (new), the noticeboard (moved here from
  `/assignments`), a counts-doorway to Assignments, and missions at a glance.
  `HubTabs` (`src/components/HubTabs.tsx`) sits at the top of both `/app` and
  `/class` as the "SCHOOL CLASS | ALCHEMIX" separator the reviewer asked for.
  `My Class` is also in the student NAV (The Bench) and the walkthrough.
- Hub (`/app`) module cards are now **portrait**: a large emblem over the name,
  the one-line summary folded away until hover/focus (always shown on touch).
  Six-up grid on wide screens. Hub header lost its redundant Back/Home pills.
- `ClassJoinCard` (`src/components/ClassJoinCard.tsx`) replaces the hub's
  inline ClassRow; enrolled → links to My Class.
- **AccountMenu** (`src/components/AccountMenu.tsx`): avatar + first name,
  top-right on desktop beside the theme toggle and in the mobile top bar —
  name/email/role, My Class, **Sign out**. Phones had no sign-out before.
- **Idle sign-out** (`src/lib/session.ts`, `useIdleSignOut`, 45 min): ends the
  session on shared school machines; `/login` shows a one-line "you were signed
  out after 45 minutes" notice (flag in sessionStorage).

**School code vs class code — "nakakalito"; "not connected sila"**
- The **School Door** (`/school-signup`) is now **three steps**: school code →
  class code (must belong to that school) → account. Each code is labelled with
  what it is for; the page states the security story (leaked class code alone
  admits no one: must match the school, codes expire/regenerate, teacher
  approves). Share link `?school=…&code=…` prefills both.
- New public lookup **`schoolCodes/{CODE}`** (`src/lib/schools.ts`:
  `resolveSchoolCodePublic`, `ensureSchoolCodeLookup`) — `schools` is
  signed-in-only, so each school's code is mirrored to a get-only doc (id,
  name, logo). Written on create/regenerate/branding-save; self-healed when the
  school admin or super admin opens their console.
- `schoolId` is now stamped on the student **at request time** (student's own
  write) and **again at accept** (teacher write — rule widened), so the school
  admin sees the student immediately (closes the 2026-11-25 simulator finding).
- Teacher Classes tab: a **ShareCodes** block shows both codes (school in gold,
  class in teal) and copies the two-code sign-up link.
- **Confirm-password** fields on every account-creation form: new school (+
  admin), add school admin (`/admin`), add teacher (`/school`).

**Teacher — "lesson posted by teacher wala"**
- New **Lessons** tab in `/teacher` (`LessonsTab`): title, body, outside links
  (label + URL, validated http(s)), AlcheMix modules to practise with (chips
  from `MODULE_CATALOG`), pin, edit, delete. Stored as `classes/{id}.lessons[]`
  (`LessonDef`, `saveLesson`/`deleteLesson`/`validateLesson` in
  `src/lib/teacher.ts`); `useClassAssignments` now also returns `lessons` and
  `teacherName`. Bulletin copy now says "My Class page".

**CMS — "CMS required (CRUD), halos lahat"**
- New content layer `src/lib/content.ts`: Firestore `content/{landing|about|
  plans|lexicon}` (store **D17**), `CONTENT_DEFAULTS` = the shipped copy so
  every page renders fully with an empty database; `useContent`, `saveContent`,
  `resetContent`; `useLexicon` merges built-in terms with admin additions/
  overrides/hides. Rules: public read, super-admin write.
- New super-admin **Content** tab (`/admin?tab=content`,
  `src/components/content-admin/*`): draft-and-save editors for the landing
  copy, About sections/colophon/privacy, For-Schools **plan tiers**, and the
  Lexicon (R1 tables; override/hide built-ins; add terms with a mandatory
  non-Wikipedia source). Reset-to-defaults behind a confirm.

**Marketing pages — "kalat", "too much info", "no labels on the demos"**
- `/` is one start-to-end read: hero → what it is (12 cards — the stray
  "Twenty" is gone) → the five-step journey → the live forge demo under a
  "What you're looking at" label → two doors → summons. Marginalia removed.
- `/learn` is the sole home of the labelled 3D + forge demos and absorbs "How
  the chemistry stays honest" + "What AlcheMix doesn't do" as "Our principles".
- `/schools` drops the duplicated demos (callout → /learn), gains a **Plans**
  section from the content doc (empty price → "Ask for a quote" — the owner
  enters amounts in Admin → Content → Plans), rollout copy updated to the
  two-code flow. `/about` trimmed to what/why/who/privacy, all from the CMS.
- Public nav reordered start-to-end; `/grimoire` renamed **The Cards**.

**Pending / not done here**
- `firebase deploy --only firestore:rules` is required for: `content/*`,
  `schoolCodes/*`, and the teacher's `schoolId` stamp on accept.
- Plan tier **amounts** are blank until the owner enters them (CMS).
- Reviewer items outside this scope: physical card presentation (logo,
  palette, 3D elements) and the CBA figures.

## 2026-11-30 (Monday) — End-to-end run of the student × teacher journey

The owner asked whether the system works the way they want. Drove the live
dev server (port 8080, against the real `alchemix-grimoire` project) with
Playwright + the installed Chrome, as teacher, a throwaway student, school
admin and super admin; desktop and a 390-px touch profile. Harness and 60+
screenshots live in the session scratchpad (`e2e/`), not the repo. Test data
(E2E lesson, notice, quiz, mission, score item, the student's roster entry,
profile doc and Auth account) was removed afterwards; the class's expired
join code was replaced with a fresh one because the run needed a valid code.

**Works as mapped in `docs/JOURNEY.md`:** teacher/student/school/admin logins
(role-locked doors) · join request → Accept → roster · Lessons, Bulletin,
Quiz Builder (seed + save) and Missions all appear on the student's My Class /
Assignments · quiz taken 2/3 → live results in Quiz Builder · Lithium
mission in Atomic Builder auto-ticks the teacher's mission · Overview,
Performance, Daily Starters, Collections, Evidence read the new student ·
Gradebook Setup / Class record / CSV export / Insights render · Daily
Starters with Gemini live · My Profile picture upload (inline JPEG) shows in
the account menu · chapter pillars hover/pin/Escape on desktop · School-admin
and super-admin consoles. Zero console errors on every page visited.

**Fixed in this entry:**
- `WeightedGradebook` add-item sent `topic: undefined` when the optional topic
  was blank; the Firestore client rejects `undefined`, so EVERY topic-less
  score item failed with "Couldn't save — check your connection". The key is
  now omitted when empty.
- Chapter pillars on touch: a tap's focus counted as hover and the face
  re-laid-out before pointerup, so phones needed three taps and could not
  close a pillar. Only `:focus-visible` (keyboard) opens now, and closing
  clears both pinned and hovered.

**Found, NOT fixed (owner-side or decisions):**
- **The deployed Firestore rules are stale** (REST probes against the live
  project): public `schoolCodes/*` read → 403 (the School Door's step 1 says
  "Couldn't check that code right now" — new students cannot register),
  public `content/*` read → 403 (CMS edits never reach the public pages; the
  shipped defaults render), teacher write of `users.weightedScores` → 403
  (no DepEd mark can be saved; legacy `grades` writes still pass). One
  `firebase deploy --only firestore:rules` fixes all three; afterwards the
  school/super admin opens their console once so `ensureSchoolCodeLookup`
  backfills `schoolCodes/LSBTST`.
- `PREVIEW_ALWAYS_OFFER = true` in `Walkthrough.tsx` re-offers the tour on
  every Bench visit even after "I'll explore on my own" — owner preview mode,
  must be `false` before students use it.
- No console UI writes the legacy `grades`/`mastery` any more (only the
  weighted gradebook exists), so the "Teacher's mark" column of the My
  Progress ledger and the Overview's "grade a topic in the Gradebook and it
  appears here" hint are unreachable — strengthens JOURNEY.md direction A.
- Three of the four rostered students have no `schoolId` (enrolled before the
  stamp-on-accept change), so the school console counts 1 student; they
  self-heal on their next sign-in.
- Copy nits: every teacher tab repeats the Overview subtitle; My Class shows
  "You're not in a class yet … enter it here" above the "Request sent" card.

## 2026-11-30 (Monday) — Student × Teacher journey map

**New doc: `docs/JOURNEY.md`.** The owner asked for a student × teacher
journey "with graphs" to decide direction. Seven Mermaid diagrams (whole loop,
student stages, student journey feel, teacher stages, the handshake sequence,
impact-vs-effort quadrant, a December gantt) plus status tables per stage and
per handshake. Verified against the code, not the older docs.

**Finding worth acting on:** the DepEd weighted gradebook
(`users.weightedScores`, `lib/grading.ts`) is never read by any student page —
My Progress and My Profile show only the legacy 5-topic `grades`/`mastery`.
Recorded as the one ❌ on a live handshake. Other friction: silent join /
lesson / notice handshakes (no badges), Arcade benched, 2 of 12 AR targets.

**Recommendation in the doc:** direction A (close the classroom loop — weighted
report card on My Progress, new-content badges on My Class, pending nudges)
before B (unbench Arcade, Battles v3) or C (live quiz, invites). Nothing in
the app changed in this entry; code work waits on the owner's pick.

## 2026-11-29 (Sunday) — Nov-17 touch-base items closed: trust strip, one forging legend, labels

Cross-checked the 2026-11-17 touch-base notes (Fathom summary) against what the
2026-11-28 reviewer round already shipped, and closed the gaps.

**Already done by the 11-28 round:** About condensed; "How to Support" section
gone (removed with the landing rewrite); How It Works is the one home of the
labelled demos; CMS exists (`/admin?tab=content`).

**Landing — "move IUPAC / sources from About to the landing"**
- New **trust strip** (`TrustStrip` in `src/routes/index.tsx`, id `#sources`)
  directly under Chapter I: eyebrow + title + one tile per source. Defaults:
  IUPAC · UN GHS · DepEd K to 12 · OECD PISA 2022. Editable in Admin →
  Content → Landing → "Where the chemistry comes from" (`LandingContent.
  trustEyebrow / trustTitle / trust[]`, store D17). Renders nothing when the
  list is empty.
- The meeting notes also name "UMHS" as a source; that acronym is not in the
  codebase or the docs, so it was NOT added — the owner can add it from the
  CMS once it is confirmed what it stands for.

**Forging — "inconsistent visuals and no legend across About / How It Works /
For Schools"**
- New `src/components/ForgeLegend.tsx`: the one legend (base cards → forged
  compound in gold with a bond pill, or the amber dashed "The Alchemist
  counsels") plus the exported styles `FORGED_STYLE`, `COUNSEL_STYLE`,
  `BOND_PILL_STYLE`, `baseTileStyle()` and `COUNSEL_LABEL`.
- Placed on `/` (inside the forge's "What you're looking at" panel), `/learn`
  (under the MiniForge, compact), `/schools` (own panel above the "Want to try
  it?" pointer) and `/about` (compact, under "What it is").
- The landing `ForgeRite` and `MiniForge` now draw their result states from
  those shared styles, so the legend matches what the live forges show.

**Labels — "add labels to all UI elements"**
- `MiniForge`: "First card" / "Second card" / "Result" captions, a "The 12
  base-element cards — tap two" label over the deck, counsel label on refused
  mixes, `aria-pressed`/`title` on the deck buttons.

**Physical card count — NOT changed.** The 11-17 notes say 20 cards (H–Ca);
the later 11-28 reviewer note says "12 physical cards — update", and
`BASE_CARDS` is 12. The site says 12 everywhere. Flagged to the owner.

Verification: `npx tsc --noEmit` clean, `npm run build` exit 0.

**Home grid → chapter pillars (owner, same day)**
- `/app` no longer lists every module under chapter rules. Each chapter is one
  tall pillar (`renderPillar` in `src/routes/app.tsx`, `CHAPTER_META` for the
  chapter icon + one-line promise). Hover (mouse) or tap (touch) opens the
  pillar in place and shows the module cards inside (`renderModule`: compact
  emblem + name + summary rows; recommended dot, "soon"/"ai" status and
  "On mobile" kept). Click pins, Escape unpins, keyboard focus opens; one
  pillar open at a time. The Arcade is a pillar at the end when unbenched.
  `DESIGN_DIRECTION.md` precedent updated.

**My Progress → a ledger (owner: "hate this" at the bare empty state)**
- The section no longer shows a section rule over one grey sentence. It is a
  `glass` table (R1): one row per graded topic (`GRADE_TOPICS`), with the
  apprentice's OWN evidence in a "Your study" column (Study path stage via
  `pathProgress` + best %, trial stars via `trials`) beside the "Teacher's
  mark" column (score/outOf + mastery, or "Not yet posted"). Topic names link
  to The Study / 3D Quiz; "Not started" cells link too. Footer says which
  column is whose; a "Begin in The Study" link shows when nothing is studied.
  Practice is displayed beside the mark, never turned into one.
  `PROGRESS_ROWS` maps topic → curriculum id → trial id in `src/routes/app.tsx`.

**My Profile page (owner: "a dedicated profile page so I can see myself, can
also upload images")**
- New route `/profile` (`src/routes/profile.tsx`, student-gated, StudentShell):
  picture card (upload / change / remove), name card (first · middle · last,
  edited in place; `displayName` recomposed), account card (email, role,
  school name via `getSchool`, class or pending class or "Join a class", member
  since + last sign-in from Auth metadata), craft + tallies card (rank, next
  rank, streak/best, aurum, cards, compounds + forged, trial stars, duel
  record, badges — labelled "not grades"), session row with Sign out.
- Picture storage: no Firebase Storage bucket exists (and new ones need Blaze),
  so `src/lib/avatar.ts` centre-crops to a square, draws at 256 px and
  re-encodes JPEG at falling quality until ≤48 KB, then `setProfilePhoto`
  writes the data URL to `users/{uid}.photoURL` (the owner clause of the users
  rule already allows it — no rules change). `AccountMenu`, rosters and duels
  that read `photoURL` show it unchanged. Swap the helper for an upload when
  Storage arrives.
- `updateNameParts` / `setProfilePhoto` added to `src/lib/profile.ts`.
  `AccountMenu` gains **My Profile**; `StudentShell` NAV lists it under The
  Bench (non-primary) so the rail, pager and active state know the page.
- `npx tsc --noEmit` clean, `npm run build` exit 0.

## 2026-11-30 (Monday, evening) — One public-page system · nav pill left · hub pillars three-up

**Public nav (`FloatingNav`)** — owner: "FAR LEFT SIDE", "no margins, I need
margins", "logo far left instead of it being in the middle".
- The pill is pinned to the LEFT edge (was centred) with a side margin that
  grows with the viewport (`px-3` / `md:px-8` / `xl:px-12`); the theme + auth
  controls on the right use the same inset so both sides breathe equally.
- The logo orb is the FIRST item in the pill; the six links follow in reading
  order (the two three-link "wings" around a centred orb are gone). Mobile:
  orb → menu button → theme/auth; the menu sheet aligns left under the pill.

**Public-page kit (`src/components/PublicPage.tsx`)** — owner: "landing page
and about page and every other page … should at least be consistent in layout
and page styling" (Elements excluded by instruction).
- The audit found six different shells: three backdrops (parchment/night-ink
  on `/`, the crystal-valley painting on /about, `bg-arcane` + stars on the
  other four), six hero recipes, four eyebrow/title scales, section gaps from
  56 to 160 px, four card treatments, three footer strings, the workbench band
  missing on `/`, and `useReveal` copy-pasted into three routes.
- New kit: `PublicShell` (bg-arcane + stars · FloatingNav · workbench band ·
  ONE footer line), `PageHero` (eyebrow · display title · lede · ✦-contents ·
  actions · optional `art` / `emblem` slots), `Section` (`py-12 md:py-16`
  rhythm, `spacing="tight"` for a run of panels, `WIDTH` containers),
  `SectionHead` (the one `EYEBROW` + `TITLE` scale, optional `mg-num` numeral
  and emblem), `ClosingPlate` (the ink-panel CTA every page ends on),
  `Reveal`/`useReveal`, `InkDivider`, `Seal`, `PLATE`.
- `/`, /about, /learn, /grimoire, /lexicon and /schools are rebuilt on it.
  Page-specific art lives in the hero only (the landing ceremony, the About
  hall); About's full-page backdrop and the landing's parchment backdrop are
  retired (their CSS stays). Panels are `ink-panel` everywhere —
  `parchment-border` survives only on The Cards' depictions of the printed
  cards. The Cards' tier "badge" pills became plain labels (§11 rule).
- `npx tsc --noEmit` clean, `npm run build` exit 0; all six pages
  screenshot-verified at 1400 px in dark mode.

**Student hub (`/app`)** — owner: "3 big cards in 1 row", "remove the my
progress", "if this is an account with a class code, at the top, must see the
amount of assignments assigned in the dashboard".
- Chapter pillars render three per row (1 / 2 / 3 columns by breakpoint) with
  a larger emblem (`h-24`), `text-lg` title and `text-sm` blurb.
- The My Progress ledger is removed (`PROGRESS_ROWS`, `STAGE_META`,
  `MASTERY_META` gone); earned badges moved into the header stats so nothing
  earned disappears from the page.
- Enrolled students get an **Assignments** card in the top band (continue
  card · assignments · class card): the total assigned (quizzes + missions via
  `useClassAssignments`) and a live "N still to do" (a quiz with no
  `assignmentResults` entry, a mission with an unpractised target). It links
  to /assignments. Students without a class see no card.

**Audit pass (owner: "impeccable audit pls")** — a fresh reviewer agent read
every changed file against CLAUDE.md / REQUIREMENTS.md / DESIGN_DIRECTION.md;
29 findings, 26 fixed, 3 left by design.
- Fixed: hero titles wrap long words on phones (`[overflow-wrap:anywhere]`);
  `InkDivider` no longer clips its label on phones; Lexicon tab pill fits a
  360 px phone (counts hidden below `sm`), active tab uses
  `--primary-foreground`, tab + A–Z buttons carry `aria-pressed`; Lexicon
  ends on a `ClosingPlate`; icon-only nav links get `aria-label`; the open
  mobile menu backdrop no longer covers the pill (`relative z-20`); About hero
  art fades out with a mask (no seam against the tinted page) and has a veil
  floor under the contents line; The Cards' symbol ink is mixed toward the
  page ink for light mode, tier copy no longer calls uranium/thorium
  "synthetics" or forging "elements"; small Cinzel on non-heading divs → serif
  semibold; kit ≤12 px text raised to `text-parchment/80` for light-mode
  contrast; landing sections use `Section` + the `EYEBROW`/`TITLE` constants
  and the forge plate lost its rounded corners; `missionDone()` in
  `lib/teacher.ts` is the ONE completion rule for the hub badge and the
  Assignments page (catalog practiceKey wins, empty mission never done); hub
  pillars are two-up on phones again (11-29 rule) and three-up from `lg`;
  `/profile` "See My Progress" → "Back to the hub"; dead `.about-page-backdrop`
  CSS and the two retired backdrop prefetches removed; `@media (scripting:
  none)` reveals every `[data-reveal]`; `PublicShell` wraps the page in
  `<main>`; reduced-motion skips the reveal. All changed files run through
  Prettier (they had drifted from the repo's formatting).
- Left by design: the For Schools console mock keeps its tab pills (they
  depict the real console's tabs, not decorative labels); the gold Shopee
  button keeps its fixed ink colour (fixed gold surface, same rule as the
  scripture scroll); the nav's `to={href as any}` is pre-existing.

## 2026-12-01 (Tuesday) — The deck is 20 cards: hydrogen to calcium

Owner pasted the 2026-11-28 reviewer notes again and asked (a) which items
were done and (b) to move the system from 12 to **20 base cards** ("its now
20 base cards. Not 12 anymore"). The Nov-17 touch-base had already named the
set as H–Ca, and `public/crystals/` was already cut in atomic order, so the
deck is elements **1–20 in atomic order**: H, He, Li, Be, B, C, N, O, F, Ne,
Na, Mg, Al, Si, P, S, Cl, Ar, K, Ca. **Iron (26) is retired** — it was in the
old 12 but is not among the first twenty.

**Engine — `src/lib/cards.ts`**
- `BASE_CARDS` is the 20, in atomic order, with electron configurations from
  `periodic-table-data.ts`. The nine new cards: He/Ne/Ar (`val: 0`, Noble
  Gas), Li, Be, B (Metalloid, anion root "Bor"), F ("Fluor"), Si ("Silic"),
  P ("Phosph", en 2.19 so PH₃ is written phosphorus-first).
- **Noble gases refuse honestly**: a `nobleRefusal()` guard runs first in
  both `combineCards()` and `combine()` ("Helium is a noble gas — its outer
  shell is already full, so it refuses to bond with anything"), including the
  polyatomic-ion path, which would otherwise divide by zero. The For Schools
  copy had promised this ("noble gases politely refuse") for weeks.
- `RETIRED_CARDS` (Iron only) exists so `mix:FeO` / `mix:FeS` / `mix:FeCl2`
  ids already in student profiles still resolve: `forged.ts` pre-registers
  pairs over `BASE ∪ RETIRED`. Nothing in the UI offers a retired card.
- 18 new documented compounds for the new cards (HF, NaF, CaF₂, MgF₂, OF₂,
  CF₄, LiH, Li₂O, LiCl, BeO, B₂O₃, BN, SiO₂, SiC, SiCl₄, PH₃, PCl₃, Ca₃P₂),
  each keyed by the exact formula the valence rules produce (verified by
  script). Of the 190 pairs: 115 forge, 21 are refused by the rules, 54 are
  noble-gas refusals; 28 forged compounds are documented.

**Duel engine — `src/lib/duel.ts`** (the physical deck IS the duel deck)
- Stats for the nine new cards by the same rule (HP = 6 + 2·shells +
  valence; ATK = |oxidation state| × 2). Noble gases have no oxidation
  state, so their ATK floors at **1** — walls, not strikers (Ar 20 HP / 1 ATK).
- Seven new abilities, each on a real property: **Inert** (He/Ne/Ar: cannot
  be burned or dazzled, 1 less from abilities), **Recharge** (Li: +1 HP each
  own turn), **Spring Steel** (Be: strikers take 1 recoil), **Control Rod**
  (B: 2 damage + eats one of the target's ability uses), **Electron Ripper**
  (F: 4 piercing damage — ignores Oxide Skin, Triple-Bond Shield and Inert),
  **Semiconductor** (Si: +2 ATK on even rounds), **Self-Ignite** (P: 3 +
  burn, 1 to itself). Iron's *Rusts* and its end-of-turn tick are gone.
- The hard AI's damage estimator knows the new actives. Smoke test: 400
  seeded matches (hard vs easy/medium/hard) plus forced drafts of the new
  cards all finish, no HP leaves `[0, maxHp]`, every AI move is legal.

**Pages** — every "12" is now "20 (hydrogen to calcium)": landing (what-it-is
copy, stats, journey step, forge demo labels, the "deck of 20" peek), How It
Works (band caption), The Cards (`SAMPLE_CARDS` is now *derived from
`BASE_CARDS`* — one source of truth; grid `2 / 4 / 5` so twenty fill the
rows), For Schools (pillar, physical-set head, credibility stat), the plan
tiers, the forge legend, MiniForge, both duel draft screens. The two "try Na +
Fe" hints now say "He + O" so the refusal demo shows a noble gas.

**Owner-side**
- If `content/landing` or `content/plans` was ever **saved** from Admin →
  Content, the saved copy still says 12 — the CMS merge keeps saved fields
  over the new defaults. Reset those two docs (or edit the numbers) once.
- 18 of the 20 AR trigger images are not compiled yet (`targets.mind` has
  Alchemix, He, H). `AR_ELEMENTS` + `public/3d-models/` need the rest.
- The reviewer's remaining non-system items are unchanged: physical card
  presentation (logo, palette, one 3D element per card) and the CBA figures.

Verified: `npx tsc --noEmit` 0, eslint clean on the touched files, Prettier
applied, `npm run build` 0; The Cards at 1400 px (dark) and 390 px (light)
and the landing forge at 1400 px screenshotted — four tidy rows of five, two
rows of ten hexes.

### Addendum — the seeder (`scripts/seed.ts`)

Owner: "I need a lot of data to work with … Students, Teachers, Assignments
and stuff." New **`npm run seed`** (`npx tsx scripts/seed.ts`), on the Firebase
**Admin SDK** (`firebase-admin` + `tsx` added as dev dependencies) because
only the Admin SDK can create hundreds of Auth accounts without the sign-up
quota and write past the rules. It needs a service-account key at
`scripts/serviceAccount.json` (git-ignored; `--key <path>` or
`GOOGLE_APPLICATION_CREDENTIALS` also work).

- `--scale small | medium | large` (default medium — owner: "5 schools and 20
  students each, 3000 is too much": 5 schools, 21 teachers, 34 classes of ~20,
  ~670 students, 692 Auth accounts), plus `--schools / --teachers / --classes
  / --students N` to resize; `--dry-run` prints the plan and writes only the
  two docs; **`--wipe`** removes everything again. Each run writes
  `docs/SEED_CREDENTIALS.md` (the one password, every school and join code)
  and `docs/SEED_DATA.md` (every student).
- Deterministic (seeded PRNG): the same people, codes and ids every run, so
  re-running updates in place. Every uid starts with `seed-`, every email ends
  in `@alchemix-seed.test`, every doc carries `seed: true` (duels are found by
  id, since the app's DuelDoc already uses `seed` for the engine seed).
  Password for every seeded account: `Seed12345!`.
- Writes the whole model: schools + `schoolCodes` + both invite collections;
  school admins; teachers (approved, pending-with-verification, one rejected);
  classes with quizzes (built from the curriculum's concept questions),
  missions, lessons, notices, a DepEd grading config, `roster` and `requests`
  subcollections; students with five archetypes (star / steady / struggling /
  dormant / new) and a full profile — practice counters with `lastActiveAt`,
  grimoire + compounds from the real `combine()` engine, forged ids,
  trials, starters streak + history, path progress + SM-2 reviews, aurum,
  shop items, duel records, assignment results, teacher grades + mastery,
  weighted scores, craft ladder, scavenger `evidence`; class duels simulated
  with the real duel engine; an audit trail. Unattached students and pending
  join requests are included; a few classes have expired or regenerated codes
  and one per school is archived.
- The existing test accounts (`superadmin@` / `schooladmin@` /
  `teacher@gmail.com`, school `lsb-test`) are not touched.

### Addendum — For Schools deck calculator

Owner: "in the for school tab, I want a deck calculator like, how many decks
they take × the classroom … so they know how much they will pay". New
`src/components/DeckCalculator.tsx`, an ink-panel under the plan tiers on
`/schools`: steppers for **sections**, **students per section** and **decks
per section** (suggested = ceil(students ÷ students-per-deck)), a Classroom /
School plan toggle, and an order panel — decks, cards (× 20), deck cost,
platform cost, estimated total and per-section figure. Prices come from the
CMS only: `content/plans.calculator` (`deckPrice`, `classroomPrice`,
`schoolPrice` in ₱ or `null`, `studentsPerDeck`, `note`), edited in Admin →
Content → Plans → **Deck calculator**. While a price is `null` the panel shows
"₱ —" / "Quote" and the counts; **Request this quote** is the plans
`contactHref` with the sections × decks summary (and the estimate, when
priced) prefilled into the email. No icon library on the marketing page — the
steppers are plain glyphs; the active toggle reuses the Lexicon tab style so
both themes hold. Verified at 1400 px dark (unpriced + priced) and 390 px
light; `npx tsc --noEmit` 0, `npm run build` 0.

### Addendum — Lexicon sources are links

Owner: "in lexicon the sources should have hyperlinks". New
`src/lib/lexicon-sources.ts` (`sourceSegments`) splits a source line into
plain and linked segments: raw URLs link to themselves, `Encyclopædia
Britannica — "Atom"` links to that article's search on britannica.com, and the
two standard textbooks link to their WorldCat records (checkable in any
library). The Lexicon article page renders the segments as anchors
(`target=_blank`, gold underline); admin-added terms get the same treatment,
so a pasted URL in the CMS source field becomes a link. All 29 built-in
entries now carry at least one link (checked by script).

### Addendum — Firestore rules finally deployed (School Door step 1 fixed)

Owner: the School Door "doesn't work, the codes are correct". Cause: the LIVE
ruleset was still the 2026-10-14 one (no `schoolCodes`, `content`,
`teacherInvites` blocks), so the public school-code lookup returned 403 while
the class-code lookup (an older rule) returned 200. Deployed `firestore.rules`
with the Admin SDK (`getSecurityRules().releaseFirestoreRulesetFromSource`,
using `scripts/serviceAccount.json`) — the Firebase CLI route fails for this
service account (it lacks `serviceusage` permission for the CLI's pre-check).
Verified unauthenticated: `schoolCodes/KHD2RE` 200, `content/plans` 404 (readable,
not yet saved), `users/*` 403. This also unblocks the CMS saves and the
teacher's `schoolId` stamp on accept. To redeploy later: the same three lines
in a node script, or fix the service account's roles and use the CLI.

Follow-up: `LSBTST` still said "No school matches that code" after the rules
deploy — the four schools created before 2026-11-28 (lsb-test, Olongapo City
NHS, Comteq, Gordon Heights) had no `schoolCodes/{CODE}` lookup doc yet (the
app only self-heals it when a school/super admin opens their console).
Backfilled all four with the Admin SDK; every school now resolves publicly.

### Addendum — teacher console rail: hover labels

Owner: "when hovered I need labels (teacher account)". The rail HAD a hover
chip per icon, but the rail scrolls (`overflow-y-auto`), and any overflow
value clips absolutely-positioned children on both axes — the chip was drawn
to the right of the rail and clipped every time. Replaced by `useRailLabel()`
in `teacher.tsx`: one fixed-position label rendered as the rail's sibling,
positioned from the hovered/focused item's bounding box (mouse and keyboard).
Verified by signing in as a seeded teacher in headless Chrome and hovering
the third icon → "Gradebook" appears beside it.

### Addendum — lessons ↔ assignments, interconnected

Owner: "Teachers can post lessons then create an assignment based on the
lesson, interconnected." `QuizDef` and `MissionDef` gain an optional
**`lessonId`** (the `LessonDef.id` the assignment was built from; omitted,
never `undefined`, inside the class-doc arrays). `assignmentsForLesson()`
(lib/teacher.ts) resolves the links.

- **Teacher · Lessons tab** — every lesson card lists the assignments built
  from it and has **Quiz from this lesson** / **Mission from this lesson**.
  Both jump to the builder via the URL (`/teacher?tab=quizzes&lesson=<id>`),
  which opens the editor pre-linked and titled after the lesson — the mission
  starts with the lesson's own practise-with modules as its checklist — then
  drops the `lesson` param (replace, so Back is clean).
- **Quiz builder / Missions** — a "Based on lesson" picker in both editors
  (any lesson, or standalone); list cards carry a gold *From lesson: …* chip.
- **Student · My Class** — each lesson card ends with *Assignments for this
  lesson*: quizzes with their score or "Take the quiz →", missions with
  done/total, all linking to Assignments. **Assignments** cards show *From
  lesson: …* linking back to My Class.
- Seeder: about half of the seeded quizzes and missions are linked to one of
  their class's lessons. The live seed data was wiped and re-run so every
  class doc carries the links (codes unchanged — `docs/SEED_CREDENTIALS.md`
  stays the source of truth).

### Addendum — four owner reports from the phone and the consoles

1. **"Mobile view is not complete"** — chapter II was missing from the bottom
   bar (and the desktop rail). Cause: `config/modules.hidden` still held
   `/study` from a 2026-09-09 Curator-page test, and The Study is chapter II's
   only page, so the whole chapter dropped out. Cleared the hidden list (data
   fix). Reminder: the `config` write rule is still `allow write: if true`.
2. **"Try Na again"** → the scavenger retry button now reads
   "Try Sodium (Na) again" (`element.name (symbol)`).
3. **School admin's Students shows 1 of 2** — two Grade 9 - Hope students
   joined before the school stamp existed, so `users.schoolId` was empty and
   the directory query (`schoolId ==`) never saw them. Stamped both with the
   Admin SDK, and added `useHealSchoolStamps` (lib/teacher.ts, called from the
   teacher Overview): when a class with a school loads, any rostered student
   still missing the stamp gets it (approved teachers may write `schoolId`).
4. **Lexicon overrides** — the term NAME is now editable when overriding a
   built-in (the id stays, so the override still replaces the original). The
   "added term didn't appear" report: nothing had been saved — `content/
   lexicon` did not exist; "Apply to draft" only edits the draft and the bar
   still read "Using defaults". Both dialogs now say so under the button
   ("press Save in the bar below to publish").

