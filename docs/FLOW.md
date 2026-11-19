# AlcheMix — System Flows (end-to-end lifecycle)

> What actually happens, step by step, as a class uses AlcheMix — the actors,
> the routes/functions they touch, and the data stores that change. Store IDs
> (`D1`–`D10`) and external entities (`E1`–`E6`) are the ones defined in
> `docs/DATA_INVENTORY.md`; this file is the *verb* view (who does what, in what
> order), that file is the *noun* view (what data exists). If code and this file
> disagree, the code wins — update both in the same commit.
>
> Last verified against the code: 2026-11-11.

---

> **Update (2026-10-14): multi-tenancy shipped.** AlcheMix is now multi-school.
> The "admin creates the code" step below is resolved: a **super admin** creates
> SCHOOLS + school codes, **school admins** run each school, **teachers** join via
> the school code and create classes, **students** request a class and the teacher
> accepts. Full design + flows: `docs/SCHOOL_MULTITENANCY.md`. The §0 table below
> is the ORIGINAL single-tenant audit, kept for history.
>
> **Update (2026-10-28): weighted grading + school console shipped.** The
> teacher gradebook is now the **DepEd K-12 weighted model** (WW/PT/QA × 4
> quarters, `classes/{id}.grading` config **D4** + raw marks on
> `users/{uid}.weightedScores` **D2**, grades computed never stored —
> `lib/grading.ts`); enrolment is **request → teacher accept** (**D13**, not
> instant `joinClass`); teachers are normally **provisioned by the school
> admin** (`createTeacherAccount` — auto-approved, a class auto-created so a
> join code exists day one); the school-admin console `/school` (6 modules) and
> super-admin console `/admin` (8 sections, incl. Data & Backups **D15** and
> the audit log **D14**) are live; grade **CSV export is DONE**; the student
> `/school-login` door was retired (redirects to `/login`). §1 below reflects
> all of this.

## 0. The proposed flow vs. the real system

The flow this was checked against:

> admin creates school code → teacher shares it → students register with it →
> student uses the system → teacher assigns assignment → students answer it →
> students duel each other → teacher grades students → student sees grades →
> teacher exports grades (formatted) → repeat.

Audit result — **8 of 10 steps are implemented as proposed; 1 differs; 1 is
missing; 1 works but is currently hidden:**

| # | Proposed step | Reality in code | Status |
|---|---|---|---|
| 1 | **Admin** creates school code | The **teacher** creates the class, and the join code IS the class (`createClass`, `classes/{CODE}` **D4**). Admin never creates codes. | ⚠️ **Differs** — teacher, not admin |
| 2 | Teacher shares school code | Teacher owns `joinCode` (regenerable, 30-day expiry) and shares it | ✅ |
| 3 | Students register with code | `SchoolDoor` → `joinClass()` → roster entry **D5** + stamps `users/{uid}.classId` **D2** | ✅ |
| 4 | Student uses the system | All learning modules (§1.2 of DATA_INVENTORY) | ✅ |
| 5 | Teacher assigns assignment | Quiz Builder → `classes/{id}.quizzes[]`; Mission Configurator → `.missions[]` **D4** | ✅ |
| 6 | Students answer assignment | `/assignments` → `recordAssignmentResult()` → `users/{uid}.assignmentResults` **D2** | ✅ |
| 7 | Students duel each other | `/duels` Class Duels over `duels/{id}` **D6** — fully built | ⚠️ **Hidden** — `ARCADE_HIDDEN = true` removes it from nav; reachable by direct URL only |
| 8 | Teacher grades students | Gradebook → `setStudentGrade()` → `users/{uid}.grades`/`.mastery` **D2** (the only real grades) | ✅ |
| 9 | Student sees grades/scores | `/app` (the Bench) renders `grades` + `mastery` back to the student | ✅ |
| 10 | Teacher exports grades (formatted) | **No export exists** — no CSV/print/download anywhere in the teacher console | ❌ **Missing** |

**Bottom line:** the core loop (code → join → learn → assign → answer → grade →
see grades) is real and wired. The gaps are (1) the actor on step 1, (10) the
export feature, and (7) duels being benched. See §3 for the fixes.

---

## 1. The actual lifecycle flow

Actors: **E1** student · **E2** teacher · **E2b** super admin ·
**E2c** school admin · **E5** Firebase.

### A0. School provisioning (super admin — precedes everything)
0. Super admin (email allowlist — `ADMIN_EMAILS` in `src/lib/admin.ts`,
   mirrored in `firestore.rules` `isAdmin()`) opens `/admin` → **New school**
   collects the school name AND the school admin's name/email/password →
   `createSchoolWithAdmin()` writes `schools/{id}` **D11** (+ 6-char school
   code), `schoolAdminInvites/{email}` **D12**, and mints the admin's real Auth
   account on a throwaway secondary Firebase app. Audited to **D14**. The school
   admin signs in at `/school/signin`.

### A. Teacher onboarding — **school admin provisions**
1. School admin opens `/school` → Teachers → **Add teacher** (name + email +
   password) → `createTeacherAccount()`: writes `teacherInvites/{email}` **D16**
   + `schools.teacherEmails[]` **D11**, creates the Auth account (secondary-app
   pattern), profile `users/{uid}` **D2** with `role:"teacher"`,
   `status:"approved"`, `schoolId` + `schoolCode` stamped — and **auto-creates a
   class** **D4** so a shareable join code exists from day one.
2. *(Legacy path, still wired:)* a self-signed-up teacher
   (`/signup?role=teacher`) lands `status:"pending"`, is gated into
   `TeacherVerification` (ID + selfie → `verifications/{uid}` **D7**,
   face-match), and waits for approval at `/admin` (or `/school` Teachers).
3. Teacher signs in at `/teacher/login` (role-locked `TechLogin`) → `/teacher`.

### B. Class + code creation — **the teacher does this**
4. Teacher opens `/teacher` → `createClass(teacherId, name)` writes
   `classes/{CODE}` **D4** (stamped with the teacher's `schoolId`) with a 6-char
   `joinCode` (`joinCodeExpiresAt` = +30 days). The doc id is the original code;
   the active code lives in `joinCode` and can be `regenerateJoinCode()`-ed
   (old code dies instantly).
5. Teacher shares the **class code** with the class (verbally / on the board —
   no in-app send). The **school code** (D11) is for onboarding teachers, never
   students.

### C. Student enrolment — **request → teacher accept**
6. Student goes to `/school-signup` → `SchoolDoor`. (`/school-login` is retired —
   it redirects to `/login`; returning students just sign in there.)
7. As they type the 6 chars, `resolveClassByCode()` looks up **D4** live and shows
   *which class* they're about to join (found / missing / expired / archived).
8. On auth, `requestToJoinClass()` writes `classes/{ID}/requests/{uid}` **D13**
   and stamps `users/{uid}.pendingClassId/.pendingClassName` **D2**. The teacher
   accepts in `/teacher` (`acceptJoinRequest`) → roster entry **D5** + the
   student's `classId`/`className` stamp. `schoolId` self-heals onto the student
   on their next sign-in (`ensureUserProfile` reads the class doc) — that's what
   makes them visible to the school admin.

### D. Student learning (the daily use)
9. Student works through modules (§1.2). Engagement → `practice.*`; game bests →
   `recordTrial()` → `trials`; currency → `earnAurum()`; study path → `pathProgress`
   + SM-2 `reviews`; cards → `grimoire`/`compounds`/`forged` — all on `users/{uid}` **D2**.
10. `syncRosterStats()` denormalises stars/aurum/streak/… onto the roster entry **D5**
    so classmates' leaderboards and the duel challenge list can read them cheaply.

### E. Assignments
11. Teacher authors in `/teacher`: **Quiz Builder** → `classes/{id}.quizzes[]`;
    **Mission Configurator** → `classes/{id}.missions[]` **D4** (embedded arrays,
    not separate collections).
12. Student opens `/assignments` → reads the class doc **D4** → answers a quiz →
    `recordAssignmentResult()` → `users/{uid}.assignmentResults[quizId] = {score,outOf}`
    **D2**. Missions are proven by the student's own `practice.*` counters.
13. Teacher watches live results in the Quiz Builder (reads students' `assignmentResults`).

### F. Duels (peer play) — built, currently benched
14. `/duels` (Class Duels) pairs rostered classmates over `duels/{id}` **D6**; each
    client rewrites the authoritative serialized `DuelState` in turn; winner + payout
    settle once (localStorage dedupe **D8**). **Hidden from nav today** (`ARCADE_HIDDEN`).

### G. Grading & reporting — DepEd weighted gradebook
15. Teacher configures the class's grading in `/teacher` → Gradebook
    (`WeightedGradebook`): component weights (WW/PT/QA, default 40/40/20) and
    per-quarter score items (label + highest-possible + optional topic tag) →
    `saveGradingConfig()` → `classes/{id}.grading` **D4**.
16. Teacher enters raw marks per student per item →
    `users/{uid}.weightedScores[classId][Qn][itemId]` **D2**. Quarterly grade
    (PS → weighted → initial → DepEd transmutation, floor 60) and the final
    grade (average of quarters, pass 75) are **computed, never stored**
    (`lib/grading.ts`). Legacy `grades`/`mastery` (5 flat topics) remain on D2.
17. **AI class insights** (weak areas, at-risk students, recommendations):
    `aiClassInsights` sends only aggregates to Gemini (**E3**) with a rule-based
    keyless fallback; used by the teacher Gradebook AND school-wide in `/school`
    Analytics. Nothing stored.
18. Student sees grades at `/app` (the Bench); teacher exports the formatted
    **CSV** (`buildClassGradesCsv`/`downloadCsv` — roster **D5** × grades **D2**,
    UTF-8 BOM for Excel).

### G2. School oversight
19. School admin's `/school` console (Overview, Teachers, Classes, Students,
    Analytics, School) reads everything scoped to its `schoolId`: teachers +
    students (**D2** where `schoolId` matches), classes (**D4**), per-class
    `grading` configs; writes branding on `schools/{id}` **D11** and teacher
    status. All reads/writes gated on matching `schoolId` in `firestore.rules`.
20. Super admin's `/admin` console does platform-wide CRUD (users, classes,
    schools, verifications), reads the append-only **audit log D14**, and runs
    **Data & Backups** (export JSON, Version Machine snapshots **D15**,
    import/rollback).

### H. Repeat
21. Teacher issues the next quiz/mission (E), regenerates the code if needed (B4),
    enters the next quarter's marks (G); the student loop (D–F) continues.

---

## 2. One-line data trail

```
E2b super admin ── createSchoolWithAdmin ──▶ schools (D11) + schoolAdminInvites (D12)
E2c school admin ── createTeacherAccount ──▶ teacherInvites (D16) + users (D2) + auto class (D4)
E2 teacher ── createClass ──▶ classes/{CODE} (D4, joinCode, schoolId)
E2 teacher ── shares class code (offline)
E1 student ── SchoolDoor/requestToJoinClass ──▶ requests (D13) + users.pending* (D2)
E2 teacher ── acceptJoinRequest ──▶ roster (D5) + users.classId (D2)
E1 student ── next sign-in self-heal ──▶ users.schoolId (D2)
E1 student ── modules ──▶ practice/trials/aurum/… (D2) ──syncRosterStats──▶ roster (D5)
E2 teacher ── Quiz/Mission builder ──▶ classes.quizzes[]/missions[] (D4)
E1 student ── /assignments ──▶ users.assignmentResults (D2)
E1 ⇄ E1    ── /duels ──▶ duels/{id} state (D6)                [nav-hidden]
E2 teacher ── grading config ──▶ classes.grading (D4)
E2 teacher ── raw marks ──▶ users.weightedScores (D2)   [grades COMPUTED, not stored]
E1 student ── /app ──◀ reads grades (D2)
E2 teacher ── Export CSV ──▶ download (buildClassGradesCsv)
E2c school admin ── /school ──◀ school-scoped D2/D4/D11 reads + aiClassInsights (E3)
E2b super admin ── /admin ──▶ CRUD D2/D4/D7/D11 · audit (D14) · backups (D15)
```

---

## 3. Gaps & recommendations

1. **Grade export (step 10) — ✅ DONE (2026-10-14).**
   `buildClassGradesCsv` + `downloadCsv` in `src/lib/teacher.ts`; **Export CSV**
   button in the `/teacher` Gradebook tab. Fans the roster **D5** × each student's
   teacher-entered `grades`/`mastery` **D2** into a formatted CSV (per-topic
   score/outOf, %, mastery, + average), client-side Blob download with a UTF-8 BOM
   for Excel. The proposed flow (step 10) is now fully covered.

2. **Step 1 actor — ✅ RESOLVED by multi-tenancy (2026-10-14 → 2026-10-28).**
   The "school code" now exists: the super admin creates `schools/{id}` **D11**
   with a 6-char **school code** that onboards TEACHERS; the **class code**
   (D4 `joinCode`) is what enrols students, and the teacher still mints that.
   Model locked (owner): *school code groups the institution; class code enrols
   a student to a specific teacher/section.*

3. **Duels (step 7) — built but benched.**
   `/duels` fully works; it's hidden by `ARCADE_HIDDEN = true` in
   `StudentShell.tsx` (owner decision: "not too gamified"). Flip that flag to put
   peer duels back in the student nav; no new code needed.
