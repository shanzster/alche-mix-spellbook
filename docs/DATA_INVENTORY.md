# AlcheMix — Feature & Data-Storage Inventory

> **Purpose.** The single source of truth for building the Data Flow Diagrams
> (DFDs) and the Entity Relationship Diagram (ERD). Every feature (process),
> every data store, and every external entity in the shipped app is listed
> here, with the code file that owns it.
>
> **Guidance for AI sessions:** when asked to draw or update a DFD, use the
> processes in §1, the stores in §2 (IDs `D1`–`D9`), and the external entities
> in §3 — keep the store IDs stable across diagrams. When asked to build the
> ERD, use §4: Firestore documents are the entities; the embedded maps/arrays
> listed there are weak entities or multivalued attributes (call that out on
> the diagram rather than inventing new collections). If code and this file
> disagree, the code wins — update this file in the same commit.
>
> Last verified against the code: 2026-11-11 (console-surface re-check; full
> data-flow audit 2026-11-01).

---

## 1. Features (DFD processes)

### 1.1 Identity & access

| Feature | Route / file | Data touchpoints |
|---|---|---|
| Sign up / login (email+password, Google popup) | `/login`, `/signup` · `src/lib/auth.ts` | Firebase Auth **D1**; creates/merges `users/{uid}` **D2**; email signups go **verify-before-create** via `src/lib/email-verify.ts` → Brevo (**E7**) — stateless (HMAC token, no store), account only created after the 6-digit code checks out |
| School Door (three-step signup: **school code → class code → account**; `/school-login` is retired — it `beforeLoad`-redirects to `/login`) | `/school-signup` · `src/components/SchoolDoor.tsx` | Firebase Auth **D1**; step 1 resolves the SCHOOL code on the public lookup `schoolCodes/{CODE}` **D18**; step 2 resolves the class code on `classes/{CODE}` **D4** and rejects a class whose `schoolId` differs; step 3 creates the account with `schoolId` + `schoolName` stamped, then **request-based** enrolment — `requestToJoinClass` writes `classes/{ID}/requests/{uid}` **D13** + stamps `users/{uid}.pendingClassId/.pendingClassName` **and `schoolId`** (2026-11-28). The roster entry **D5** + `classId/className` stamp happen when the teacher accepts (`acceptJoinRequest`, which re-stamps `schoolId`). Share link `?school=…&code=…` prefills both codes. |
| Account menu + idle sign-out | `src/components/AccountMenu.tsx`, `src/lib/session.ts` | no store — Firebase Auth **D1** sign-out after 45 idle minutes (`useIdleSignOut` in the student shell); a sessionStorage flag (**D8**) tells `/login` to show the "signed out for inactivity" notice once |
| Site content CMS (landing/about copy, plan tiers, lexicon edits) | `/admin` → Content · `src/lib/content.ts`, `src/components/content-admin/*` | reads/writes `content/{key}` **D17**; public pages read it live with `CONTENT_DEFAULTS` as the fallback |
| My Profile (picture, name, account facts, tallies) | `/profile` · `src/routes/profile.tsx`, `src/lib/avatar.ts` | writes `users/{uid}.photoURL` (inline ≤48 KB JPEG data URL or null) and `firstName/middleName/lastName/displayName` **D1**; reads D1 + `schools` D11 for the school name |
| Role gating (student / teacher / admin) | `src/lib/auth.ts`, `src/lib/admin.ts` | reads `users/{uid}.role`, `.status`; admin allowlist is hardcoded (`ADMIN_EMAILS`) |
| Teacher ID + face-match verification | `/teacher` onboarding · `src/lib/admin.ts`, `src/lib/facematch.ts` | writes `verifications/{uid}` **D7** (downscaled ID + selfie JPEGs as data URLs); admin approval flips `users/{uid}.status` |
| Admin console (full user + class + school CRUD, verification review) | `/admin` · `src/lib/admin.ts` | reads/writes **D2**, **D4**, **D7**, **D11**; audits to **D14** |
| Admin · Data & Backups (export · Version Machine · import/rollback) | `/admin` → Data tab · `src/lib/backup.ts` | reads D2/D4/D7/D11/D14 → JSON; snapshots to **D15**; restore writes back where rules allow; audits to **D14** |
| School-admin console (Overview, Teachers, Classes, Students, Analytics, School) | `/school` · `src/routes/school.tsx`, `src/lib/schools.ts` | scoped to **one** school. Reads teachers (`useSchoolTeachers`, D2 where `schoolId`+`role=teacher`), classes (`useSchoolClasses`, D4 where `schoolId`), and now **students school-wide** (`useSchoolStudents`, D2 where `schoolId`); computes grades via D4 `grading` + D2 `weightedScores` (lib/grading.ts); the Overview additionally aggregates D2 engagement/collection fields (`practice.lastActiveAt`, `starterStreak`, `assignmentResults`, `grimoire`, `compounds`, `forged`, `badges`, `aurum`, `inventory`) and D4 content arrays (`quizzes`/`missions`/`announcements`) — read-only, nothing stored. Writes: provision teachers (`createTeacherAccount` → D2+D4), approve/revoke (`setTeacherStatus`, D2 `status`), branding (D11 name/logo/brandColor). School-wide **AI analytics** via `aiClassInsights` (**E3**, keyless fallback). All reads gated by matching `schoolId` (firestore.rules). |

### 1.2 Student learning modules

All modules log engagement to `users/{uid}.practice.*` (counts only, never
grades) and most persist best game runs to `users/{uid}.trials.*` via
`recordTrial()` in `src/lib/profile.ts`. Aurum rewards flow through
`earnAurum()`. Content itself is static in-code data (**D9**) — no CMS.

| Route | Module | Extra data touchpoints beyond practice/trials/aurum |
|---|---|---|
| /cards | Grimoire (card collection + Guide TOC) | reads `grimoire`, `grimoireScans`, `forged`, `forgedAt`, `equipped` |
| /guide | Grimoire Guide (recommended path) | reads whole profile to compute step completion (`src/lib/guide.ts`) |
| /starters | Daily Starters (3 AI-written questions/day via `aiStarterQuiz` (E3), bank fallback; Ledger of past runs; broken-cauldron streak state; Mending Trial restores a lapsed streak only after passing 4/5 bank questions) | `recordStarterRun()` → `starterStreak` (+`best`), `starterHistory` (capped 60); `restoreStarterStreak()` → `starterStreak` on `users/{uid}` **D2**; feeds SM-2 `reviews`; same-day question cache in localStorage **D8** |
| /lab-safety | Lab Safety (GHS study + scenario trials) | — |
| /atomic-builder | Atomic Builder (Bohr, Z ≤ 20) | — |
| /periodic-table | Periodic Table (Simplified poster view + Interactive lenses) | tap → `/element/{symbol}`; static data **D9**; practice counter on **D2** |
| /element/{symbol} | Element study page (atom, data, sample items, lore) | static data **D9** (`periodic-table-data`, `element-lore`, `element-rich`); practice counter on **D2** |
| /table-game | Placement Trials | — |
| /states | States of Matter | — |
| /study | The Study (5 topics × 3 concepts, learn→practise→assess) | `pathProgress` (gated path), `reviews` (SM-2) via `src/lib/learning.ts` |
| /molecules | Molecule Shapes (VSEPR 3D) | — |
| /reactions | Reaction Theatre | — |
| /equation-balancer | Equation Balancer (+ Time Attack) | persisted bests in `trials` |
| /codex | Compound Codex (discovery encyclopedia) | `compounds` (discovered formulas); intro flag in localStorage **D8** |
| /gas-laws | Gas Laws (PV=nRT + AI trial) | calls `aiGenerateProblem` (E3) |
| /solutions | The Elixir Bench (molarity) | — |
| /thermo | Cauldron of Heat (calorimetry) | — |
| /rates | Reaction Rates (collision theory) | — |
| /equilibrium | Equilibrium (N₂O₄⇌NO₂, Haber) | — |
| /electro | The Voltaic Forge (galvanic cells) | — |
| /forces | Invisible Bonds (IMFs) | — |
| /titration | Titration Lab | AI grading of the unknown assay (`aiGradeAnswer`, E3) |
| /decay | Radioactive Decay | — |
| /quiz | 3D Visual Quiz | persisted bests in `trials` |
| /identifier | Element Identifier (mobile-only, like /scanner: live camera lens, every item in frame → its elements via `aiIdentifyItems`; + the mystery-element clue game; desktop shows a QR handoff) | camera (E4); Gemini via `aiIdentifyItems` (E3) with on-device COCO-SSD fallback; persisted bests in `trials`; clues built from static periodic-table + lore data (**D9**); nothing new stored |
| /elements | Element Explorer (public, no auth) | static data **D9** only |

### 1.3 Capture companion (mobile / PWA)

| Route | Module | Data touchpoints |
|---|---|---|
| /scanner | AR Scanner (MindAR) | camera (E4); AR targets `public/targets.mind` (**D9**); Alche-mix ceremony (via `profile.ts` helpers `scanCard`/`recordCompound`/`registerForged`) writes `grimoire`, `grimoireScans`, `compounds`, `forged`, `forgedAt`. (`combine()` in `cards.ts` is a pure engine; **badges** are NOT written here — they're awarded by `awardBadge`, e.g. a perfect QuickCheck run.) |
| /scavenger | AI Scavenger Hunt (COCO-SSD + Gemini deep scan) | camera (E4); Gemini via `aiVerifyMission`/`aiScanFrame` (E3); writes `users/{uid}/evidence/{id}` **D3** + practice counters |

### 1.4 Arcade (games & rewards — separate hub section by design)

| Route | Module | Data touchpoints |
|---|---|---|
| /duel | Duel the Alchemist (vs AI) | `duelRecord`; engine is pure (`src/lib/duel.ts`) |
| /duels | Class Duels (async PvP) | `duels/{id}` **D6** (authoritative serialized `DuelState`); reads class roster **D5** for the challenge list; payout-dedupe + seen-bookmark flags in localStorage **D8** |
| /leaderboard | Hall of Records | reads denormalized stats on roster entries **D5** (written by `syncRosterStats()` in `profile.ts`) |
| /shop | The Emporium (aurum sink) | catalog is static in `src/routes/shop.tsx` (**D9**); `spendAurum()` → `aurum`, `inventory`; `equipItem()` → `equipped` |

### 1.5 Assignments & teacher console

| Feature | Route / file | Data touchpoints |
|---|---|---|
| Class creation + join codes | `/teacher` · `src/lib/teacher.ts` | creates `classes/{CODE}` **D4** (the join code IS the doc id) |
| Student joins a class | `/app` + `/class` join card (`ClassJoinCard`) · School Door (`/school-signup`) | enrolment is **request → teacher accept**: `requestToJoinClass` stamps `pendingClassId/.pendingClassName` **and `schoolId`** (student's own write, from `classes/{id}.schoolId`); `acceptJoinRequest` writes the roster entry **D5** + stamps `users/{uid}.classId/.className/.schoolId` (the teacher update rule now allows `schoolId`, 2026-11-28). The `ensureUserProfile` sign-in self-heal remains as a backstop for legacy students. (`joinClass()` is still unused — the live path is request/accept.) |
| **My Class** (student) | `/class` · `src/routes/class.tsx` | reads class doc **D4** (`lessons`, `announcements`, `quizzes`/`missions` counts, `name`, `teacherName`) + own profile **D2** (`assignmentResults`, `practice`); writes nothing except through the join card |
| **Lessons** (teacher posts teaching material) | `/teacher` → Lessons · `/class` | writes `classes/{id}.lessons[]` **D4** (`LessonDef`: id, title, body, links?[{label,url}], moduleIds?[], pinned?, createdAt-ms, updatedAt-ms); students read on `/class` |
| Gradebook — DepEd weighted (WW/PT/QA, 4 quarters, auto-computed) | `/teacher` · `src/lib/grading.ts`, `src/components/WeightedGradebook.tsx` | per-class config (component weights + per-quarter score items with optional topic tag) on `classes/{id}.grading` **D4**; per-student raw marks on `users/{uid}.weightedScores[classId][Qn][itemId]` **D2**; quarterly grade (DepEd transmutation, floor 60) + final (avg of quarters) are computed, never stored. Legacy `.grades`/`.mastery` (5 flat topics) retained on **D2** |
| Class insights (AI analytics — weak areas, at-risk, recommendations) | `/teacher` → Gradebook · `src/lib/ai.ts` `aiClassInsights` | reads the computed grade stats (D2/D4), sends only aggregates to Gemini (**E3**); rule-based keyless fallback over the same numbers; nothing stored |
| Quiz Builder (+ curriculum seeding, live results) | `/teacher` | quizzes stored as an **array field on the class doc** (`classes/{id}.quizzes[]`); results read from students' `assignmentResults` |
| Mission Configurator | `/teacher` | `classes/{id}.missions[]`; completion proven by students' `practice.*` counters |
| Performance tab (matrix, drill-downs, radar) | `/teacher` | read-only fan-in over every rostered student's `users/{uid}` doc |
| Overview tab (class dashboard — active today, mastery pulse, needs-attention) | `/teacher` | read-only aggregate over roster **D5** + every student **D2** (+ pending join requests & evidence **D3**) |
| Daily Starters tab (streak oversight / leaderboard) | `/teacher` | read-only over students' `starterStreak`, `starterHistory` **D2** |
| Collections tab (Grimoire & Codex oversight) | `/teacher` | read-only over students' `grimoire`, `compounds`, `forged` **D2** |
| Bulletin (teacher posts notices the class sees) | `/teacher` → `/class` | writes `classes/{id}.announcements[]` **D4**; students read them on **`/class`** (moved off `/assignments` 2026-11-28) |
| Scavenger evidence review inbox | `/teacher` | reads/updates **D3** (`teacherApproved`) |
| Assignments (student side) | `/assignments` | reads class doc **D4** (quizzes, missions); writes own `assignmentResults`; links to `/class` for lessons + notices |

### 1.6 Cross-cutting

| Feature | File | Data touchpoints |
|---|---|---|
| Ask the Alchemist (mentor chat, every student page) | `src/lib/ai.ts` → `aiAskAlchemist` | Gemini (E3) with keyless fallback; no persistence |
| AI plumbing (8 capabilities + status/ping) | `src/lib/ai.ts`, `useAI.ts` | server-only `createServerFn`; `GEMINI_API_KEY` env; every result tagged `source: "gemini" \| "fallback"`. Capabilities: verifyMission, scanFrame, starterQuiz, **classInsights**, identifyItems, generateProblem, gradeAnswer, askAlchemist |
| Theme (dark/light) | `src/lib/theme.ts` | localStorage `theme` **D8** |
| Offline shell | `public/sw.js` | Cache Storage **D8** (`alchemix-{version}`, conservative precache) |
| Badges | `src/lib/profile.ts` | `users/{uid}.badges[]` |
| Daily drop vessels (the Alembic on /molecules, the Phial on /atomic-builder: 1 drop/day, 300-drop cap → same surprise) | `src/components/DropVessel.tsx` | `users/{uid}.dropVessels.{id}` **D2** via `collectDailyDrop()` |

---

## 2. Data stores

### D1 — Firebase Auth (external managed store)
Identity records: email/password credentials, Google-linked accounts, `uid`,
`displayName`, `photoURL`. The `uid` is the foreign key into everything else.

### D2 — Firestore `users/{uid}` (THE student/teacher profile doc)
Owner: `src/lib/profile.ts` (`StudentProfile`). One doc per user, all roles.

| Field | Type | Notes |
|---|---|---|
| uid, email, displayName, photoURL | scalars | mirrored from Auth at creation; `photoURL` may later be an inline JPEG data URL (≤48 KB, square 256 px) the student uploads on /profile; name parts + displayName editable there (2026-11-29) |
| firstName, middleName, lastName, schoolName | string | from the signup form (`auth.ts`); `displayName` is composed from first+last |
| createdAt | Timestamp | set on first profile write |
| lastLoginAt | Timestamp | refreshed on every login (`auth.ts`); an allowed self-update key in the rules |
| role | "student" \| "teacher" \| "admin" \| "school_admin" | |
| status | "pending" \| "approved" \| "rejected" | teachers only |
| classId, className | string | denormalized from the joined class |
| grades | map topicId → {score, outOf, feedback?} | **teacher-entered** (legacy 5-topic gradebook) |
| mastery | map topicId → Mastery | teacher-entered |
| weightedScores | map classId → quarter → itemId → number | **teacher-entered** raw marks for the DepEd weighted gradebook; the quarterly/final grade is COMPUTED (`lib/grading.ts`), never stored |
| practice | map key → number (+ lastActiveAt) | engagement counters, never grades |
| grimoire | string[] (element symbols) | scanned cards |
| grimoireScans | map symbol → Timestamp | first-obtained times |
| compounds | string[] (formulas) | forged via `combine()` |
| forged, forgedAt | string[], map id → Timestamp | forged-card unlocks |
| badges | string[] | |
| pathProgress | map topicId → {stage, best?} | The Study's gated path |
| reviews | map conceptId → {ease, intervalDays, dueAt, reps, lapses} | SM-2 |
| trials | map trialId → {best, outOf, stars, timeSec?, plays} | module game bests |
| aurum | number | currency |
| starterStreak | {count, lastDay} | |
| starterHistory | StarterRunRecord[] (capped 60) | past daily-starter runs (Ledger) |
| inventory, equipped | string[], map slot → itemId | Emporium (`equipped` written by `equipItem`) |
| duelRecord | map difficulty → {wins, losses} | |
| assignmentResults | map assignmentId → {score, outOf} | written by the student; read by the teacher |
| dropVessels | map vesselId → {day, count} | daily-drop claim state (`collectDailyDrop`, 300 cap) |
| walkthroughDone | boolean | first-login tour offered (taken or declined) |
| craft | {mastered[], count, tier} | derived mastery ladder, synced by `lib/craft.ts` (trial ≥2★ / study / codex proof) |

### D3 — Firestore `users/{uid}/evidence/{autoId}` (subcollection)
Owner: `src/lib/scavenger.ts` (`EvidenceEntry`). One doc per scavenger-hunt
submission: element, elementName, question, answer, **image** (a Cloudinary
hosted URL when `VITE_CLOUDINARY_*` is configured, otherwise an inline data-URL
fallback — see `src/lib/image-upload.ts` and external entity **E8**),
correct, confidence, feedback, needsManualReview, source (gemini/fallback),
teacherApproved?, createdAt. **Inline is the current default** (Cloudinary env
is unset unless provisioned).

### D4 — Firestore `classes/{ID}`
Owner: `src/lib/teacher.ts`. Doc id = the permanent class id (historically
the join code; it still doubles as the ORIGINAL code). Since the adviser
review (2026-10-12) the ACTIVE code is a field so it can be regenerated and
expire: **joinCode** (6-char, unique), **joinCodeExpiresAt** (Timestamp —
codes stop admitting after `CODE_VALID_DAYS` = 30; regenerating issues a new
code and kills the old one instantly), **archived** (bool — archived classes
leave the working teacher tabs and refuse joins).
Other fields: name, teacherId, teacherName, createdAt, **schoolId** (the owning
school — stamped at creation; drives `useSchoolClasses`), **quizzes[]**
(`QuizDef`: id, title, questions[{prompt, choices×4, answer, hint?}],
createdAt-ms, **lessonId?** — the lesson it was built from, 2026-12-01),
**missions[]** (`MissionDef`: id, title, note?,
targets[{moduleId, label, practiceKey}], createdAt-ms, **lessonId?**), **announcements[]**
(`AnnouncementDef`: id, body, pinned?, createdAt-ms — the Bulletin; teacher
writes via `saveAnnouncement`, students read them on `/class` (My Class),
pinned first), **lessons[]** (`LessonDef`: id, title, body, links?[{label,
url}], moduleIds?[] from `MODULE_CATALOG`, pinned?, createdAt-ms, updatedAt-ms —
the teacher's own teaching material, `saveLesson`/`deleteLesson`; students read
them on `/class`, pinned first; added 2026-11-28), and **grading** (the DepEd weighted-grading config written by
`saveGradingConfig`, `lib/grading.ts` — `GradingConfig`: `weights{ww,pt,qa}` +
`items` per Quarter×component of `GradeItem{id, label, total, topic?}`; students'
raw marks live on `users/{uid}.weightedScores` **D2**, grades are computed).
Teacher-authored content lives on this doc — there are deliberately no separate
quiz/mission/announcement/grading collections.
Code lookup order (`resolveClassByCode`): doc-id get first (works pre-auth
for original codes), then a signed-in `where("joinCode"==…)` query for
regenerated codes; "expired" is a distinct result so the UI can say "ask
your teacher for a fresh code".

### D5 — Firestore `classes/{ID}/roster/{uid}` (subcollection)
Written on join (`teacher.ts`) and by `syncRosterStats()` (`profile.ts`).
Fields: uid, name, email, joinedAt + **denormalized leaderboard stats**:
displayName, stars, aurum, duelWins, compounds (count), streak, statsAt.
Classmates may read this; nothing sensitive is mirrored.
Deleted by the class teacher via `removeStudentFromClass()` (adviser item
6); the student's `users/{uid}.classId/.className` stamp is cleared
best-effort (needs the 2026-10-12 `firestore.rules` deploy).

### D6 — Firestore `duels/{autoId}`
Owner: `src/lib/duel-net.ts` (`DuelDoc`). Fields: players[2] (uids, index =
engine side), names[2], classId, seed, draft0?, draft1, **state** (the
authoritative serialized `DuelState`), status (pending/active/done),
winnerUid?, createdAt, updatedAt. Declined challenges are deleted.

### D7 — Firestore `verifications/{uid}`
Owner: `src/lib/admin.ts` (`Verification`). Fields: uid, name, email,
idImage + selfie (downscaled JPEG data URLs stored **in the doc** — no
Cloud Storage bucket), faceMatch?, faceMatched?, status, submittedAt,
reviewedAt. 1:1 with a teacher's user doc.

### D8 — Browser-local storage (per device, not synced)
| Key / cache | Owner | Purpose |
|---|---|---|
| `theme` | `src/lib/theme.ts` | "light" / "dark" |
| `alchemix-codex-intro` | `src/routes/codex.tsx` | intro-seen flag |
| `alchemix-duel-settled:{duelId}:{uid}` | `src/lib/duel-net.ts` | dedupes the one-time duel payout |
| `alchemix-duel-seen:{duelId}` | `src/lib/duel-net.ts` | "new since last visit" log bookmark |
| Cache Storage `alchemix-{SW_VERSION}` | `public/sw.js` | offline app shell + conservative runtime cache |

### D10 — Firestore `config/modules` (module visibility)
Owner: `src/lib/moduleVisibility.ts`. One doc: `hidden: string[]` (route
paths curated off the student navigation). Written from the public `/modules`
Curator page; read live by every `StudentShell` to filter the rail, Table of
Contents, pager, and mobile nav. `/app` is never filtered (shell anchor).
> ⚠️ **AUDIT (2026-11-01):** the rule is CURRENTLY `allow write: if true`
> (`firestore.rules` `match /config/{docId}`) — a **TEMP owner-testing opening
> so the Curator works without signing in; anyone can rewrite module
> visibility**. Restore `allow write: if isAdmin();` (and redeploy) before
> students use the app. Read stays public by design (the nav needs it pre-auth).

### D11 — Firestore `schools/{schoolId}` (multi-tenant)
Owner: `src/lib/schools.ts`. One doc per school. Fields: name, **code** (6-char
shareable SCHOOL code — onboards teachers), logoUrl + brandColor (branding),
adminEmails[], **teacherEmails[]** (lowercased emails provisioned as teachers,
maintained by `arrayUnion` alongside the `teacherInvites` docs **D16**),
createdBy, active. Created by the super admin; a school admin may edit only
their own school's `name`/`logoUrl`/`brandColor`/`code`/`teacherEmails` (the
`teacherEmails` `arrayUnion` happens during teacher provisioning — `firestore.rules`
`match /schools` `hasOnly([...])`).
See `docs/SCHOOL_MULTITENANCY.md` for the full hierarchy and flows.

### D12 — Firestore `schoolAdminInvites/{emailLower}` (multi-tenant)
Owner: `src/lib/schools.ts`. `{email, schoolId}`. The super admin designates an
email as a school's admin; `ensureUserProfile` reads it on login to promote the
account to `school_admin` + stamp `schoolId`.

### D16 — Firestore `teacherInvites/{emailLower}` (multi-tenant)
Owner: `src/lib/schools.ts` (`createTeacherInvite` / `resolveTeacherInvite`).
`{email, schoolId, createdAt}`. Teachers do **not** self-register — a school
admin provisions them by email; on first sign-in `ensureUserProfile` reads this
doc to auto-promote the account to an **approved** teacher and stamp `schoolId`.
Paired with `schools.teacherEmails[]` (**D11**) and the `hasTeacherInvite()`
rule that lets the owner self-write a `teacher` profile. Own rules block in
`firestore.rules` (`match /teacherInvites/{email}`).

### D13 — Firestore `classes/{ID}/requests/{uid}` (subcollection)
Owner: `src/lib/teacher.ts`. Pending student join requests `{uid, name, email,
requestedAt}`. A student with a valid code requests; the class teacher accepts
(→ roster **D5** + stamps the student) or rejects. Mirrored on the user doc as
`pendingClassId`/`pendingClassName` so the student dashboard shows the pending
state.

> **New `users/{uid}` (D2) fields (multi-tenant):** `schoolId` (school_admin /
> teacher / student); `schoolCode` (the 6-char school code the account joined
> under, stamped on teacher provisioning — `schools.ts`); `pendingClassId` +
> `pendingClassName` (a pending join request). **Roles** now: `admin` (= super admin) · `school_admin` · `teacher`
> · `student`. **New routes:** `/school` (school-admin console), `/teacher/login`
> (educator door). **`classes` (D4)** gained a `schoolId` field.

### D14 — Firestore `auditLog/{autoId}`
Owner: `src/lib/audit.ts`. Append-only, tamper-evident record of every
privileged mutation `{at, actorUid, actorEmail, schoolId (actor's tenant,
null for super admin — added 2026-11-16), action (dotted verb), targetType?,
targetId?, targetLabel?, details?}`. Written best-effort by the
school/user/verification/class/backup helpers. Read: super admin sees all;
a school admin reads entries matching their own `schoolId`
(`useSchoolAuditLog` — DB-side equality filter, client sort; surfaced in the
School tab's Data access card). Never updated or deleted (rules enforce it).

### D15 — Firestore `backups/{autoId}` (the super admin's "Version Machine")
Owner: `src/lib/backup.ts`. One doc per saved snapshot `{createdAt,
createdByEmail, note, counts (per collection), totalDocs, sizeBytes, hasPayload,
payload?}`. `payload` is the full Timestamp-safe backup JSON stored inline **only
when ≤ 700 KB** (Firestore's 1 MB doc cap) — larger backups keep metadata only
and are restored from the downloaded file. Super-admin read/create/delete only;
never updated (immutable). Export reads D2/D4/D7/D11/D14; restore writes back
where rules allow (`schools` fully; `users`/`classes`/`verifications` merge
existing docs — deleted docs can't be recreated from the client, by design).

### D17 — Firestore `content/{key}` (site content — the CMS)
Owner: `src/lib/content.ts`. One doc per key — `landing`, `about`, `plans`,
`lexicon` — holding plain JSON (strings + arrays of small objects) that the
public pages render: the landing copy (hero, the **trust strip** `trust[]`
`{label, body}` + its eyebrow/title — 2026-11-29, the five-step journey, forge
explainer, two doors), the About sections/colophon/privacy, the For-Schools
plan tiers (`PlanTier{id, name, price, period, blurb, features[], highlight?,
cta}` + `contactHref` + the deck **`calculator`** `{deckPrice, classroomPrice,
schoolPrice (₱ | null), studentsPerDeck, note}` behind the For Schools deck
calculator — 2026-12-01), and Lexicon edits (`terms[]`/`glossary[]` additions or
overrides, `hiddenTermIds[]`/`hiddenWords[]`). `CONTENT_DEFAULTS` is the shipped
copy, so a missing doc renders the full site; a stored doc is shallow-merged
over it (arrays replaced wholesale). `updatedAt` serverTimestamp on save.
Rules: `allow read: if true` (marketing pages are signed-out), write
`isAdmin()` only. Edited from `/admin?tab=content`.

### D18 — Firestore `schoolCodes/{CODE}` (public school-code lookup)
Owner: `src/lib/schools.ts` (`resolveSchoolCodePublic`, `ensureSchoolCodeLookup`).
Doc id = the 6-char SCHOOL code; `{schoolId, name, logoUrl, brandColor,
updatedAt}` — the minimum the School Door needs to show "Your school: …"
BEFORE an account exists (`schools` **D11** is signed-in-only). Written on
`createSchool`, `regenerateSchoolCode` (old code's doc deleted) and branding
saves; self-healed when a school admin or the super admin opens their console.
Rules: `allow get: if true; allow list: if false` (no enumeration); writes by
the super admin or a school admin for their own `schoolId`.

> **Test data:** `scripts/seed.ts` (`npm run seed`, Admin SDK) populates every
> store above with marked (`seed: true`, uid `seed-*`) records and removes them
> with `--wipe`; it is the quickest way to see D2/D4/D5/D6/D7/D3/D14 fully shaped.

### D9 — Static in-code datasets (read-only "reference stores")
Not databases, but they appear on DFDs as the content source every module
reads. All in `src/lib/` unless noted: `cards.ts` (12 base cards + the
`combine()` compound engine, ~25 compounds), `forged.ts` (forged-card
definitions), `curriculum.ts` + `learning.ts` (topics/concepts/question
bank + SM-2), `periodic-table-data.ts` (118 elements + physical data),
`element-lore.ts` (lore for all 118), `molecules.ts` (VSEPR set),
`guide.ts` (guide steps), `duel.ts` (pure duel engine), the Emporium
catalog in `src/routes/shop.tsx`, `lexicon.ts` (in-platform chemistry/term
reference), `electron-config.ts` (ground-state configs for all 118 elements),
`element-vision.ts` (COCO-class → plausible-elements map for the on-device
scavenger "AI eye"), per-module datasets inside each route
file (reactions, equations, isotopes, solubility, potentials, ΔH…), and
`public/targets.mind` (compiled AR image targets).

---

## 3. External entities (DFD terminators)

| ID | Entity | Interaction |
|---|---|---|
| E1 | Student ("apprentice") | all student modules, capture companion, arcade |
| E2 | Teacher | console, gradebook, authoring, evidence review; verification flow |
| E2b | Admin | approvals, user/class management |
| E3 | Google Gemini API | server-only via `createServerFn` (`src/lib/ai.ts`), `GEMINI_API_KEY`; **every call has a deterministic keyless fallback** |
| E4 | Device camera | AR scanner (MindAR), scavenger hunt (COCO-SSD runs on-device), teacher selfie/ID capture |
| E5 | Firebase (Auth + Firestore) | the managed backend; no self-hosted server DB |
| E6 | Printer | forged-card printing from the Grimoire |
| E7 | Brevo transactional email | server-only (`src/lib/server/brevo.ts`, `BREVO_API_KEY`); sends the signup verification code. Stateless (HMAC token, no store); keyless console fallback |
| E8 | Cloudinary image CDN | optional scavenger-evidence image host (`src/lib/image-upload.ts`, unsigned browser upload via `VITE_CLOUDINARY_*`); only the hosted URL is stored. Inline data-URL fallback when unset |

---

## 4. ERD guidance

**Entities = Firestore docs.** Six strong entities: `User` (D2),
`Class` (D4), `RosterEntry` (D5), `Duel` (D6), `Verification` (D7),
`Evidence` (D3). Firebase Auth's identity record can be shown as a
seventh external entity keyed by the same `uid`.

**Relationships & cardinality:**
- `User` 0..1 —— 1 `Class` — membership via `users.classId` (a student
  belongs to at most one class; the join code is the class PK).
- `Class` 1 —— * `RosterEntry`; each `RosterEntry` 1 —— 1 `User`
  (associative entity between Class and User, carrying denormalized stats).
- `Class` 1 —— 1 `User` (teacher) via `teacherId`.
- `User` 1 —— * `Evidence` (subcollection under the student).
- `Duel` * —— 2 `User` via `players[]`; `Duel` * —— 1 `Class`.
- `Verification` 1 —— 1 `User` (teachers only; shared PK `uid`).
- Teacher-authored `Quiz` and `Mission` are **embedded arrays on Class**
  — model them as weak entities owned by Class (composite key
  `classId + id`), not standalone tables.
- The maps on `User` (`trials`, `reviews`, `pathProgress`, `grades`,
  `mastery`, `duelRecord`, `assignmentResults`) are embedded weak entities
  keyed by `uid + mapKey`; the string arrays (`grimoire`, `compounds`,
  `forged`, `badges`, `inventory`) are multivalued attributes whose values
  reference **static catalog data (D9)**, not other documents.
- `assignmentResults` logically FK-references a `Quiz` embedded in the
  student's class — a cross-document soft reference worth a dashed line.

**Things the ERD should NOT contain:** no server-side database beyond
Firestore, no AI-conversation persistence, no separate assignments/shop/
leaderboard collections (they are class-doc arrays, static catalogs, and roster
denormalization respectively).

**Images:** there is no self-hosted Cloud Storage bucket. Verification
ID/selfie images (**D7**) are inline JPEG data URLs in the Firestore doc.
Scavenger-evidence images (**D3**) are inline by default too, but offload to
the **Cloudinary** CDN (**E8**) when `VITE_CLOUDINARY_*` is configured — in
which case the doc holds only the hosted URL, not the bytes. Show Cloudinary as
an external entity, not an entity/table.

## 5. DFD guidance

- **Context level:** E1/E2/E2b ↔ AlcheMix ↔ E3 (Gemini), E4 (camera),
  E5 (Firebase). The PWA/website split (`src/lib/platform.ts`) is a
  presentation concern — one system bubble is correct at context level.
- **Level 1 processes** that carve the system cleanly: 1 Identity &
  Verification · 2 Learning Modules · 3 Capture Companion (AR + scavenger)
  · 4 Arcade (duels, leaderboard, shop) · 5 Teacher Console · 6 AI
  Services (server functions with fallback) · 7 Offline Shell.
- Reuse the store IDs D1–D9 verbatim so diagrams stay cross-referenced
  with this file.
- Notable flows worth drawing explicitly: `recordTrial`/`earnAurum` fan-in
  from every module into D2; `syncRosterStats` D2 → D5 denormalization;
  the scavenger flow camera → on-device COCO-SSD → server Gemini → D3 →
  teacher review; the duel flow where clients take turns rewriting the
  authoritative `state` in D6.
