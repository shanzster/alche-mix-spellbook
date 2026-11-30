# AlcheMix — Student × Teacher Journey Map

> One page to decide **which way to go**. It draws the two journeys as they
> exist in the code today (2026-11-30), marks where they meet, where they
> break, and lays out three candidate directions with a recommendation.
> Diagrams are Mermaid — they render on GitHub, in VS Code (Markdown Preview
> Mermaid extension) and in Obsidian. The nouns (`D2`, `D4` …) are the data
> stores from `docs/DATA_INVENTORY.md`; the verbs are in `docs/FLOW.md`.
>
> Legend used throughout: ✅ shipped and in the nav · 🟡 shipped but hidden,
> half-wired or one-sided · ❌ not built · 🔀 needs an owner decision.

---

## 1 · The whole loop on one screen

```mermaid
flowchart LR
  subgraph SA["Super admin · /admin"]
    A1[Create school + school admin]
  end
  subgraph SCH["School admin · /school"]
    B1[Provision teacher<br/>auto-class + join code]
  end
  subgraph T["Teacher · /teacher"]
    C1[Share school code + class code]
    C2[Accept join request]
    C3[Post lesson / notice]
    C4[Author quiz / mission]
    C5[Watch Overview · Performance<br/>Starters · Collections · Evidence]
    C6[Enter marks<br/>DepEd weighted gradebook]
    C7[Export CSV]
  end
  subgraph S["Student · /app"]
    D1[School Door<br/>school code → class code → account]
    D2[My Class<br/>lessons · notices · assignments]
    D3[The Bench<br/>chapter pillars · Daily Starters]
    D4[Modules · trials · forging<br/>scanner · scavenger]
    D5[My Progress ledger]
    D6[My Profile]
  end
  subgraph DB["Firestore"]
    F1[(users/uid · D2)]
    F2[(classes/CODE · D4 + roster D5)]
  end

  A1 --> B1 --> C1 --> D1
  D1 -- request D13 --> C2
  C2 -- roster D5 --> D2
  C3 -- lessons[] announcements[] --> F2 --> D2
  C4 -- quizzes[] missions[] --> F2
  D2 --> D3 --> D4
  D4 -- practice · trials · aurum · cards --> F1
  F1 -- live read --> C5
  C6 -- grades · mastery · weightedScores --> F1 --> D5
  C6 --> C7
  D5 --> D3
  F1 --> D6
```

**Reading it:** every arrow is live code. The loop closes (code → join →
learn → assign → answer → grade → see grade → export). The weak links are
not missing arrows but *thin* ones — see §5.

---

## 2 · The student journey

### 2.1 Stages

```mermaid
flowchart TD
  L[Landing /<br/>trust strip · forge demo · How It Works] --> SU{Has codes?}
  SU -- yes --> SD[School Door /school-signup<br/>① school code ② class code ③ account]
  SU -- no --> SG[Plain signup /signup<br/>joins a class later from /class]
  SD --> V[Email code verify<br/>Brevo]
  SG --> V
  V --> P[Pending state<br/>waiting for the teacher to accept]
  P -. meanwhile .-> B
  P -- accepted --> MC[My Class /class<br/>lessons · noticeboard · assignments]
  MC --> B[The Bench /app<br/>8 chapter pillars · hover/tap to open]
  B --> DS[Daily Starters<br/>3 questions · streak · Mending Trial]
  B --> ST[The Study<br/>learn → practise → assess · SM-2 review]
  B --> MOD[25 modules<br/>sims · trials · Codex · forging]
  B --> CAP[Phone companion<br/>AR Scanner · Scavenger · Identifier]
  MOD --> PR[My Progress ledger<br/>own study + teacher's mark side by side]
  DS --> PR
  ST --> PR
  B --> PF[My Profile /profile<br/>picture · name · tallies]
  MC --> AS[Assignments<br/>take quiz · tick missions]
  AS --> PR
  B -.-> AR["The Arcade 🟡 hidden<br/>Duel · Class Duels · Hall of Records · Emporium"]
```

### 2.2 How each stage feels today

```mermaid
journey
  title Student — first two weeks
  section Arrive
    Read landing, see IUPAC/DepEd sources: 4: Student
    Sign up with school + class code: 4: Student
    Wait for teacher to accept: 2: Student
  section First session
    Open My Class, read the lesson: 4: Student
    Open The Bench, find chapter pillars: 4: Student
    Brew Daily Starters: 5: Student
    Scan a card on the phone: 3: Student
  section Settle in
    Work The Study path: 4: Student
    Take the teacher's quiz: 4: Student
    Check My Progress ledger: 3: Student
    See a real grade from the teacher: 2: Student
```

Scores are my read of the current build, not user research. The two lows are
the ones to fix: the **pending wait** (nothing tells the student how long, and
the teacher gets no nudge) and **seeing a real grade** (see §5 — the weighted
gradebook never reaches the student).

### 2.3 Stage status

| Stage | Route | What writes | Status |
|---|---|---|---|
| Landing + trust strip + forge legend | `/`, `/learn`, `/about`, `/schools` | — (CMS `content/*` D17) | ✅ |
| School Door, 3 steps | `/school-signup` | `requests` D13, `users.pending*` D2 | ✅ |
| Email verification | `/signup` | none (HMAC token) | ✅ |
| Pending → accepted | `/class` join card | roster D5, `users.classId` | ✅ but silent 🟡 |
| My Class (lessons, notices, assignments) | `/class` | reads class doc D4 | ✅ |
| The Bench, chapter pillars | `/app` | — | ✅ (2026-11-29) |
| Daily Starters | `/starters` | `starterStreak`, `starterHistory` | ✅ |
| The Study + SM-2 | `/study` | `pathProgress`, `reviews` | ✅ |
| 25 modules + trials | many | `practice`, `trials`, `aurum` | ✅ |
| Forging (scanner, Codex) | `/scanner`, `/codex` | `grimoire`, `compounds`, `forged` | ✅ web · 🟡 AR (2 of 12 targets compiled) |
| My Progress ledger | `/app` | reads `grades`, `mastery`, `pathProgress`, `trials` | ✅ legacy grades · ❌ weighted grades |
| My Profile | `/profile` | `photoURL`, name parts | ✅ (2026-11-29) |
| Arcade (duels, leaderboard, shop) | `/duel`, `/duels`, `/leaderboard`, `/shop` | `duels` D6, roster stats D5 | 🟡 hidden by `ARCADE_HIDDEN` |

---

## 3 · The teacher journey

### 3.1 Stages

```mermaid
flowchart TD
  P0[Provisioned by school admin<br/>account + auto-class + join code] --> L[Sign in /teacher/login]
  L --> OV[Overview<br/>active today · mastery pulse · needs attention]
  OV --> CL[Classes<br/>both codes · share link · accept requests]
  CL --> AUTH{Author}
  AUTH --> LE[Lessons<br/>title · text · links · modules to practise]
  AUTH --> BU[Bulletin<br/>notices, pinned]
  AUTH --> QB[Quiz Builder<br/>seed from curriculum · live results]
  AUTH --> MI[Missions<br/>module checklist, auto-ticks from practice]
  OV --> WATCH{Watch}
  WATCH --> PE[Performance<br/>class matrix · struggling-concepts radar]
  WATCH --> DSt[Daily Starters<br/>streak board]
  WATCH --> CO[Collections<br/>cards · compounds forged]
  WATCH --> EV[Evidence inbox<br/>scavenger finds, approve/reject]
  WATCH --> GB[Gradebook<br/>DepEd WW/PT/QA × 4 quarters]
  GB --> AI[AI class insights<br/>keyless fallback]
  GB --> CSV[Export CSV]
  GB -. legacy .-> G5[5-topic grades + mastery<br/>what the student actually sees]
  CSV --> R[Repeat next week / quarter]
```

### 3.2 Stage status

| Stage | Tab | Reads / writes | Status |
|---|---|---|---|
| Provisioning | `/school` → Teachers | D16, D2, auto D4 | ✅ |
| Overview dashboard | overview | aggregate D2 + D5 | ✅ |
| Classes, codes, requests | classes | D4, D13 | ✅ |
| Lessons | lessons | `classes.lessons[]` | ✅ (2026-11-28) |
| Bulletin | bulletin | `classes.announcements[]` | ✅ |
| Quiz Builder + live results | quizzes | `classes.quizzes[]`, `assignmentResults` | ✅ |
| Missions | missions | `classes.missions[]` ← `practice.*` | ✅ |
| Performance matrix + radar | performance | D2 fan-in | ✅ |
| Daily Starters oversight | starters | `starterStreak`, `starterHistory` | ✅ |
| Collections | collections | `grimoire`, `compounds`, `forged` | ✅ |
| Evidence inbox | evidence | D3 | ✅ |
| Weighted gradebook | gradebook | `classes.grading`, `users.weightedScores` | ✅ teacher side · ❌ student side |
| Legacy 5-topic grades | gradebook | `users.grades`, `users.mastery` | ✅ both sides |
| CSV export | gradebook | computed | ✅ |
| Live hosted quiz | — | — | ❌ roadmap #4 |
| Invite students by email / in-app | — | — | ❌ codes shared offline |

---

## 4 · Where the two journeys meet

```mermaid
sequenceDiagram
  autonumber
  participant S as Student
  participant F as Firestore
  participant T as Teacher
  S->>F: requestToJoinClass (D13, users.pending*)
  Note over T: no nudge — teacher must open Classes
  T->>F: acceptJoinRequest → roster D5 + users.classId
  F-->>S: My Class unlocks (live listener)
  T->>F: post Lesson / Notice (classes.lessons[], announcements[])
  F-->>S: appears on /class on next visit (no badge, no notification)
  T->>F: author Quiz / Mission (classes.quizzes[], missions[])
  S->>F: recordAssignmentResult (users.assignmentResults)
  F-->>T: live results in Quiz Builder
  S->>F: practice counters, trials, cards, streaks
  F-->>T: Overview · Performance · Starters · Collections (read-only)
  S->>F: scavenger evidence (D3)
  T->>F: approve / reject
  T->>F: weightedScores (DepEd marks)
  Note over S,F: ❌ never read by any student page
  T->>F: grades + mastery (legacy 5 topics)
  F-->>S: My Progress ledger — "Teacher's mark"
  T->>T: Export CSV
```

### Touchpoint table

| # | Handshake | Direction | Latency the user feels | Status |
|---|---|---|---|---|
| 1–3 | Join request → accept | S → T → S | Until the teacher happens to look | ✅ works · 🟡 no nudge either way |
| 4–5 | Lesson / notice | T → S | Until the student opens My Class | ✅ · 🟡 no "new" badge |
| 6–8 | Quiz / mission → result | T → S → T | Live | ✅ |
| 9–10 | Practice → oversight | S → T | Live | ✅ |
| 11–12 | Evidence → review | S → T → S | Until the teacher opens Evidence | ✅ |
| 13 | Weighted marks → student | T → S | **Never** | ❌ |
| 14–15 | Legacy marks → ledger | T → S | Live | ✅ |
| 16 | Export | T | Instant | ✅ |

---

## 5 · Friction found (honest list)

1. **Two gradebooks, one visible.** The teacher's real gradebook is the DepEd
   weighted one (`weightedScores`, computed in `lib/grading.ts`). The My
   Progress ledger and My Profile read only the legacy 5-topic `grades` and
   `mastery`. A teacher who uses the weighted book exclusively produces a
   student who sees "Not yet posted" forever. `grep weightedScores src/routes`
   returns nothing on the student side.
2. **Silent handshakes.** Join requests, new lessons and new notices have no
   badge, count or email. Both sides find out by visiting the right tab.
3. **The Arcade is benched.** Duels, Class Duels, Hall of Records and the
   Emporium work and are hidden (`ARCADE_HIDDEN = true`). Aurum is earned
   everywhere but has no sink in the nav, so it reads as a dead number on My
   Profile.
4. **The phone half is thin.** Two of twenty AR targets are compiled (H and
   He); the card count is now settled at 20, H–Ca (owner, 2026-12-01), and the
   code and site say 20 — the other 18 trigger images are owner-side work.
5. **Codes travel offline.** The teacher copies a two-code link, but there is
   no in-app or email invite and no roster import.
6. **Owner-side blockers still open:** plan prices in Admin → Content →
   Plans, `firebase deploy --only firestore:rules` for `content/*` and
   `schoolCodes/*`, the UMHS source, the card-count decision.

### Verified live on 2026-11-30 (end-to-end run, see LOGS)

Everything marked ✅ above was driven for real as teacher, student, school
admin and super admin with zero console errors. Three things the map could
not see from the code alone:

- **The live rules are behind the repo.** Against the real project, public
  `schoolCodes/*` and `content/*` reads and the teacher's `weightedScores`
  write are all refused. So today the School Door's first step fails, CMS
  edits never show on the public pages, and no DepEd mark can be saved.
  `firebase deploy --only firestore:rules` fixes all three at once.
- **The Gradebook could not add a score item without a topic** (an
  `undefined` reached Firestore). Fixed in code the same day.
- **No console writes the legacy grades any more**, so friction 1 is
  sharper than stated: the ledger's "Teacher's mark" column cannot be filled
  from any screen. Direction A is the only way it gets a value.
- Phone taps on the chapter pillars needed three taps and could not close
  one. Fixed the same day.

---

## 6 · Three directions

```mermaid
quadrantChart
  title Candidate work — impact on the December defense vs. effort
  x-axis Low effort --> High effort
  y-axis Low impact --> High impact
  quadrant-1 Plan for January
  quadrant-2 Do first
  quadrant-3 Skip for now
  quadrant-4 Only if asked
  "Show weighted grades to students": [0.30, 0.92]
  "Deploy rules + enter plan prices": [0.08, 0.80]
  "New-content badges on My Class": [0.25, 0.65]
  "Pending-request nudge for teachers": [0.20, 0.60]
  "Unbench the Arcade (flip flag)": [0.05, 0.45]
  "Report-card view + print": [0.45, 0.70]
  "Live hosted quiz (Kahoot-style)": [0.85, 0.75]
  "Battles v3 live duels + trading": [0.90, 0.55]
  "More AR targets (needs artwork)": [0.60, 0.50]
  "Aurum consumables (hint scrolls)": [0.40, 0.30]
  "Email invites / roster import": [0.55, 0.45]
```

### A · Close the classroom loop (teacher-first) — **recommended**

The loop is built but leaks at the one place a reviewer will press: *"Where
does the student see the grade the teacher entered?"* Everything here is small
and reuses existing libs.

- Student-side **weighted grade card**: My Progress gains a "Report card" panel
  that calls `computeAllQuarters` with the class's `grading` config and the
  student's own `weightedScores` — quarterly grades, final, pass/fail at 75.
  Same numbers the teacher sees, same code path.
- **Badges** for new lessons and notices on My Class (compare `createdAt` to
  a `lastSeenClassAt` stamp on the user doc).
- **Pending-request count** on the teacher's Overview and a "waiting for
  your teacher" line with the request time on the student's join card.
- Owner blockers: deploy rules, enter plan prices, confirm UMHS.

### B · Make the habit stick (student-first)

- Flip `ARCADE_HIDDEN`, giving aurum a sink and classmates a reason to
  return. Zero code.
- Aurum consumables (hint scrolls), Battles v3, more AR targets once artwork
  arrives, decide 12 vs 20.
- Risk: the owner's 2026-09-02 "not too gamified" stance. Needs an explicit
  reversal before building.

### C · Sell to schools (school-first)

- Live hosted quiz mode (roadmap #4) as the demo centrepiece.
- Email invites and roster import for teachers.
- School analytics polish, report-card printing, plan tiers with real prices.
- Highest cost per item and most dependent on the Blaze plan or new server
  functions.

### Why A first

A fixes the only ❌ on a live handshake, costs days not weeks, and makes every
other direction demo cleanly: a reviewer can follow one student from the
School Door to a DepEd report card without being told "that part is hidden".
B is a flag flip when the owner wants it. C is the January story.

---

## 7 · A December sequence (if A is chosen)

```mermaid
gantt
  title December — close the loop before the defense
  dateFormat  YYYY-MM-DD
  axisFormat  %b %d
  section Owner
    Deploy Firestore rules           :crit, o1, 2026-12-01, 1d
    Plan prices + UMHS in CMS        :o2, 2026-12-01, 2d
    Compile the other 18 AR targets  :o3, 2026-12-03, 5d
  section Build
    Weighted report card on My Progress :a1, 2026-12-02, 3d
    New-content badges on My Class      :a2, after a1, 2d
    Pending nudges (teacher + student)  :a3, after a2, 1d
    Docs + walkthrough refresh          :a4, after a3, 1d
  section Rehearse
    End-to-end run on test accounts     :r1, after a4, 2d
    Fix list from the run               :r2, after r1, 2d
```

Dates are placeholders anchored to today; shift the whole chart to the real
defense date.

---

## 8 · Decisions this map is waiting on

| 🔀 Decision | Options | Default if unanswered |
|---|---|---|
| Direction for December | A · B · C | A |
| Arcade | stay hidden · unbench | stay hidden |
| Card count | ~~12 · 20~~ | **Decided 2026-12-01: 20 (H–Ca)** — code and site updated |
| Student sees weighted grades | yes · legacy only | build it (A) |
| New-content signals | badges only · badges + email | badges only |
