# AlcheMix — System Overview
_Last updated: 2026-11-11 (reflects the live codebase on main @ 412bfdf)_

## What it is
An alchemy-themed chemistry education platform for middle/high-school
students ("apprentices"), built around physical AR trading cards and a
fantasy narrative wrapped around real, accurate chemistry. Two-sided:
the website (desktop) is for deep study; mobile / installed PWA is the
capture companion (AR scanner, scavenger hunt).

## Stack
- TanStack Start (React, file routes in src/routes/) · Vite 8 · Nitro
- Tailwind v4 with CSS custom-property tokens — full dark + light themes
- Firebase: Auth (email/password + Google) · Firestore (all app data)
- Three.js (Bohr models, molecules) · MindAR (card tracking)
- AI: Gemini via server functions, keyless rule-based fallback everywhere
- Hosting target: Firebase Hosting (.output/public), deploy via nitro

## Roles & entrances (multi-tenant since 2026-10-14)
Four roles on users/{uid}.role: student · teacher · school_admin · admin
(super admin, email-allowlisted in src/lib/admin.ts + firestore.rules).

- Student      → /login (grimoire door) or /school-signup (class-code door,
                 request → teacher accepts)            → lands at /app
- Teacher      → /teacher/login (plain TechLogin)       → lands at /teacher
                 (also /educator, the gold Educator's Door)
- School admin → /school/signin (amber SchoolLogin)     → lands at /school
- Super admin  → /admin/login ("The Warden's Door")     → lands at /admin

All doors are role-locked (wrong role is signed out and bounced); sign-in is
role-aware via homeForRole(). /school-login is retired → redirects to /login.
Teachers are normally PROVISIONED by their school admin (auto-approved, a
class auto-created); self-signed-up teachers go through ID + face-match
verification and approval. Hierarchy: super admin creates schools (+ school
code, onboards teachers) → school admin runs one school → teacher runs
classes (class code enrols students).

## Student side
Shell (src/components/StudentShell.tsx):
- Desktop: floating glass CHAPTER RAIL on the left — crest (home), one
  rune per chapter opening an ORB FLYOUT of its pages (staggered
  materialise, hover-intent), then Contents (⌘K), theme toggle, sign-out.
  No top bar. Bottom PAGER flips pages in book order.
- Mobile: glass top bar + bottom tab bar (Home, Grimoire, Scanner,
  Scavenger, More) — "More" opens the full chapter sheet in orb style.
- Table of Contents overlay on ⌘K.

Chapters & modules (31 routes, see NAV in StudentShell):
  The Bench:        Home · Grimoire · The Guide · Starters for Ten · Assignments
  I  Foundations:   Lab Safety · Atomic Builder · Periodic Table · States of Matter
  II The Study:     The Study (5 topics × learn/practise/assess + SM-2)   [HIDDEN]
  III Molecules:    Molecule Shapes · Invisible Bonds · Reaction Theatre ·
                    Equation Balancer · Compound Codex
  IV Advanced Labs: Gas Laws · Elixir Bench · Cauldron of Heat · Reaction
                    Rates · Equilibrium · Voltaic Forge · Titration · Decay [HIDDEN]
  V  Prove Craft:   3D Quiz                                                [HIDDEN]
  The Arcade:       Duel · Class Duels · Placement Trials · Hall of
                    Records · The Emporium                                 [HIDDEN]
  Field Work:       AR Scanner · Scavenger Hunt (mobile)

Hub (/app): welcome header with streak/aurum/card stats · "Continue your
path" card (Guide's next visible step, whole-card link) · class card
(join by 6-char code, or enrolled state) · THE CRAFT ladder · module grid
by chapter.

The Craft (src/lib/craft.ts): tiered mastery ladder — a module is
"mastered" only on proof (its Trial at ≥2★, 3/5 Study topics done, or
5+ compounds forged). 15 crafts; tiers Novice → Initiate(1) →
Apprentice(3) → Adept(6) → Magister(10) → Archalchemist(15). Derived
from existing profile signals, synced to users/{uid}.craft for teachers.

First-login walkthrough (src/components/Walkthrough.tsx): modal offer on
first arrival at the Bench; accepting runs a user-paced spotlight tour —
each stop dims the page around a real element (data-tour anchors), docks
a guide card with a bobbing arrow, Back/Next, progress bar, resumable via
localStorage. Tour covers every VISIBLE module. Declining/finishing
stamps walkthroughDone on the profile.

Module guidance: ModuleShell accepts a `guide` prop — a numbered "What to
do here" strip under any module header (States of Matter wired so far).

## Teacher side (/teacher)
Student-shell design language: slim glass icon rail (10 sections: Overview,
Classes, Gradebook, Performance, Starters, Collections, Evidence, Quizzes,
Missions, Bulletin), emerald accent, content max-w-6xl; mobile top bar +
bottom tabs + "More" sheet.
- Classes: create/rename/archive → 6-char join code (regenerable, 30-day
  expiry); join-request inbox (accept/reject)
- Gradebook: DepEd K-12 WEIGHTED model — WW/PT/QA components (default
  40/40/20, editable per class), 4 quarters, flexible score items; quarterly
  grade via the DepEd transmutation table (floor 60), final = quarter average,
  pass 75. Raw marks on users/{uid}.weightedScores; grades computed, never
  stored. CSV export (buildClassGradesCsv). AI class insights (weak areas /
  at-risk / recommendations, keyless fallback). Legacy 5-topic grades+mastery
  remain. Practice counters are engagement only — never grades.
- Performance: live class matrix (topic stages, craft tier, trial stars,
  engagement) + struggling-concepts radar
- Evidence: scavenger-hunt submission review (approve fallback finds)
- Quiz Builder, Missions, Bulletin: authored content stored on the class doc

## School admin (/school)
School-scoped console (amber accent, labeled w-64 glass sidebar, full-bleed
content): Overview · Teachers (provision full teacher accounts —
name/email/password, auto-approved, class auto-created; approve/revoke) ·
Classes (each teacher's class code, copyable) · Students (school-wide) ·
Analytics (school-wide AI insights via aiClassInsights, keyless fallback) ·
School (branding: name, logo, color; school code is super-admin-only to
regenerate). All reads/writes rules-gated on matching schoolId.

## Super admin (/admin)
Email allowlist (ADMIN_EMAILS in src/lib/admin.ts, mirrored in
firestore.rules isAdmin()). Violet (wraith) accent, labeled sidebar,
full-bleed. 8 sections: Overview · Schools (create school + its admin
account in one step, secondary-app pattern) · Verifications (ID + face-match
review, live badge count) · Teachers · Users (full CRUD; role/status/school
only — grades are never admin-editable) · Classes · Data & Backups (JSON
export, Version Machine snapshots in backups/{id}, import/rollback) ·
Audit log (append-only auditLog, super-admin read).

## Data (Firestore) — see docs/DATA_INVENTORY.md for the full D1–D16 map
- users/{uid}             profile: role/status/schoolId, grades, mastery,
                          weightedScores, practice, grimoire/compounds/forged,
                          trials, aurum, streaks, craft, walkthroughDone, …
- users/{uid}/evidence    scavenger submissions
- classes/{ID}            class + quizzes[]/missions[]/announcements[] +
                          grading config + schoolId; roster + requests subcols
- schools/{id}            school: name, 6-char code, branding, teacherEmails[]
- schoolAdminInvites/{em} email → schoolId (promotes to school_admin)
- teacherInvites/{email}  email → schoolId (promotes to approved teacher)
- duels/{id}              async PvP battles
- verifications/{uid}     teacher ID verification
- auditLog/{id}           append-only record of privileged mutations
- backups/{id}            Version Machine snapshots (super admin)
- config/modules          curator visibility doc: hidden: string[]

## Module curation (hiding unfinished work)
Two layers, composed as a union:
1. MANUAL_HIDDEN_ROUTES (src/lib/moduleVisibility.ts) — code list,
   currently hiding The Study, Advanced Labs, Prove Your Craft, Arcade.
2. config/modules doc — togglable live from the public /modules
   "Curator" page (chaptered checklist; code-hidden rows shown locked).
Hidden modules disappear from: rail, flyouts, ⌘K contents, pager, mobile
nav, hub grid (incl. the separate Arcade section), the Guide page +
progress + next-step, and the walkthrough tour. Home is never hideable.
NOTE: this is curation, not access control — direct URLs still work.

## Current TEMP flags (restore before students arrive)
1. firestore.rules: config/{docId} `allow write: if true` (testing) —
   restore `if isAdmin();` and re-publish.
2. Walkthrough PREVIEW_ALWAYS_OFFER = true (offer pops on every /app
   visit) — set false for first-login-only.
3. Live rules in the Firebase console may lag the repo's
   firestore.rules — re-deploy after rules changes (most recently:
   weightedScores in the teacher-writable keys, auditLog, backups,
   user-delete) via `firebase deploy --only firestore:rules`
   (owner runs the interactive login).
4. Test teacher account: teacher@alchemix.test / Cauldron#2026
   (role teacher, status approved).

## Verification workflow
npx tsc --noEmit && npm run build   (routeTree.gen.ts regenerates; never
hand-edit). AR/camera flows verify only on a phone over HTTPS.

## Key documents
SCOPE.md (scope contract, design principles, roadmap) ·
docs/DATA_INVENTORY.md (stores D1–D10, DFD/ERD source) ·
FEATURE_BRAINSTORM.md + docs/brainstorm/ (research).
