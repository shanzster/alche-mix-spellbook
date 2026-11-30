import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  GraduationCap,
  Users,
  ClipboardCheck,
  Plus,
  Copy,
  Check,
  LogOut,
  BookOpen,
  Layers,
  Sparkles,
  TrendingUp,
  ChevronLeft,
  ScanSearch,
  Clock,
  X,
  ImageOff,
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronRight,
  Flame,
  FlaskConical,
  Star,
  ListChecks,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Wand2,
  LayoutDashboard,
  BookMarked,
  Megaphone,
  Pin,
  BookOpenText,
  Link2,
  MoreHorizontal,
  UserX,
} from "lucide-react";
import { FlaskMark } from "../components/AlcheLoader";
import { ConfirmDialog, pageWindow } from "../components/console-kit";
import { PageHeader } from "../components/PageHeader";
import { ArcaneField } from "../components/ArcaneField";
import { RequireRole } from "../components/RequireRole";
import { ThemeToggle } from "../components/ThemeToggle";
import { signOut } from "../lib/auth";
import { useUserProfile, type PathProgress, type PathStage } from "../lib/profile";
import { CURRICULUM, conceptById } from "../lib/curriculum";
import {
  createClass,
  useTeacherClasses,
  useRoster,
  activeJoinCode,
  joinCodeExpired,
  joinCodeMillisLeft,
  regenerateJoinCode,
  setClassArchived,
  removeStudentFromClass,
  useJoinRequests,
  acceptJoinRequest,
  rejectJoinRequest,
  type JoinRequest,
  useClassProfiles,
  practiceTotal,
  lastActiveMillis,
  aggregateConceptTrouble,
  useClassAssignments,
  useHealSchoolStamps,
  assignmentsForLesson,
  saveQuiz,
  deleteQuiz,
  saveMission,
  deleteMission,
  validateQuiz,
  validateMission,
  newAssignmentId,
  MODULE_CATALOG,
  moduleById,
  saveAnnouncement,
  deleteAnnouncement,
  saveLesson,
  deleteLesson,
  validateLesson,
  todayKey,
  starterStreakState,
  activeTodayCount,
  idleStudents,
  masteryTally,
  classCollectionTotals,
  topForgedCompounds,
  type StreakState,
  type ClassInfo,
  type RosterEntry,
  type StudentSnapshot,
  type QuizDef,
  type QuizQuestion,
  type MissionDef,
  type MissionTarget,
  type AnnouncementDef,
  type LessonDef,
  type LessonLink,
} from "../lib/teacher";
import { getSchool } from "../lib/schools";
import {
  useClassEvidence,
  reviewEvidence,
  isPendingReview,
  type TeacherEvidenceEntry,
} from "../lib/scavenger";
import { CRAFTS, TIERS } from "../lib/craft";
import { WeightedGradebook } from "../components/WeightedGradebook";

type TeacherTab =
  | "overview"
  | "classes"
  | "gradebook"
  | "matrix"
  | "starters"
  | "collections"
  | "evidence"
  | "quizzes"
  | "missions"
  | "lessons"
  | "bulletin";

const TAB_KEYS: TeacherTab[] = [
  "overview",
  "classes",
  "gradebook",
  "matrix",
  "starters",
  "collections",
  "evidence",
  "quizzes",
  "missions",
  "lessons",
  "bulletin",
];

export const Route = createFileRoute("/teacher")({
  // The active tab lives in the URL so refresh keeps your place and Back
  // returns to the previous section instead of exiting the console.
  // `lesson` carries a "build an assignment from this lesson" intent from the
  // Lessons tab into the Quiz builder / Missions tab (cleared once consumed).
  validateSearch: (search: Record<string, unknown>): { tab?: TeacherTab; lesson?: string } => ({
    ...(TAB_KEYS.includes(search.tab as TeacherTab) ? { tab: search.tab as TeacherTab } : {}),
    ...(typeof search.lesson === "string" && search.lesson ? { lesson: search.lesson } : {}),
  }),
  component: () => (
    <RequireRole role="teacher">
      <TeacherConsole />
    </RequireRole>
  ),
});

/** Shared date formatting — "16 Nov 2026"-style, locale-aware. */
const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

/** Props every class-scoped tab receives — the selected class is owned by
 *  TeacherConsole so switching tabs never loses (or desyncs) the selection. */
type TabProps = {
  classes: ClassInfo[];
  classId: string | null;
  setClassId: (id: string) => void;
  /** Jump to another tab, optionally carrying a lesson to build from. */
  goTo?: (tab: TeacherTab, lesson?: string) => void;
  /** A lesson id handed over by the Lessons tab ("quiz/mission from this lesson"). */
  fromLesson?: string;
};

/** "From lesson: …" chip on a quiz or mission card. */
function LessonChip({ title }: { title: string }) {
  return (
    <span
      className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px]"
      style={{
        color: "var(--color-gold)",
        background: "color-mix(in oklab, var(--color-gold) 10%, transparent)",
        border: "1px solid color-mix(in oklab, var(--color-gold) 30%, transparent)",
      }}
    >
      <BookOpenText className="h-3 w-3 flex-shrink-0" />
      <span className="truncate">From lesson: {title}</span>
    </span>
  );
}

/** "Based on lesson" picker shared by the quiz and mission editors. */
function LessonPicker({
  id,
  lessons,
  value,
  onChange,
}: {
  id: string;
  lessons: LessonDef[];
  value: string;
  onChange: (lessonId: string) => void;
}) {
  return (
    <>
      <label htmlFor={id} className="mb-1.5 block text-[11px] text-parchment/60">
        Based on lesson{" "}
        <span className="text-parchment/40">
          (optional — students see the link on My Class and on the assignment)
        </span>
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${FIELD_CLS} mb-4 w-full px-3 py-2.5 text-sm`}
        style={fieldStyle}
      >
        <option value="">No lesson — a standalone assignment</option>
        {lessons.map((l) => (
          <option key={l.id} value={l.id}>
            {l.title}
          </option>
        ))}
      </select>
    </>
  );
}

// ── Roster + join code for one class ────────────────────────────────────────
// Adviser items 5–6: the code is regenerable and expires; students can be
// removed from the roster; whole classes can be archived and restored.
function JoinRequestsBlock({ cls }: { cls: ClassInfo }) {
  const requests = useJoinRequests(cls.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (requests.length === 0) return null;

  const accept = async (r: JoinRequest) => {
    setBusy(r.uid);
    setError(null);
    try {
      await acceptJoinRequest(cls.id, cls.name, r, cls.schoolId ?? null);
    } catch {
      setError("Could not accept the request — check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };
  const reject = async (r: JoinRequest) => {
    setBusy(r.uid);
    setError(null);
    try {
      await rejectJoinRequest(cls.id, r.uid);
    } catch {
      setError("Could not reject the request — check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="mt-4 rounded-xl p-3"
      style={{
        background: "color-mix(in oklab, var(--color-gold) 8%, transparent)",
        border: "1px solid color-mix(in oklab, var(--color-gold) 30%, transparent)",
      }}
    >
      <p className="mb-2 text-[11px] uppercase tracking-[0.2em] text-gold">
        Join requests · {requests.length}
      </p>
      {error && (
        <p role="alert" className="mb-2 text-[11px] text-crimson">
          {error}
        </p>
      )}
      <div className="space-y-1.5">
        {requests.map((r) => (
          <div
            key={r.uid}
            className="flex items-center justify-between gap-3 rounded-lg px-3 py-1.5"
            style={{
              background: "color-mix(in oklab, var(--color-mist) 50%, transparent)",
              border: "1px solid var(--color-border)",
            }}
          >
            <span className="truncate text-xs text-parchment">
              {r.name ?? r.email ?? "Student"}
            </span>
            <div className="flex flex-shrink-0 items-center gap-2">
              <button
                onClick={() => accept(r)}
                disabled={busy === r.uid}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
                style={{ background: "var(--color-emerald-elixir)" }}
              >
                <Check className="h-3 w-3" /> Accept
              </button>
              <button
                onClick={() => reject(r)}
                disabled={busy === r.uid}
                className="text-[11px] font-semibold text-crimson/75 transition hover:text-crimson disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The two codes a new student needs, plus a one-tap sign-up link carrying both. */
function ShareCodes({ cls, code }: { cls: ClassInfo; code: string }) {
  const [schoolCode, setSchoolCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!cls.schoolId) {
      setSchoolCode(null);
      return;
    }
    getSchool(cls.schoolId)
      .then((s) => {
        if (alive) setSchoolCode(s?.code ?? null);
      })
      .catch(() => {
        if (alive) setSchoolCode(null);
      });
    return () => {
      alive = false;
    };
  }, [cls.schoolId]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const link = `${origin}/school-signup?${schoolCode ? `school=${schoolCode}&` : ""}code=${code}`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      className="mt-4 flex flex-col gap-2 rounded-xl px-4 py-3 text-xs sm:flex-row sm:items-center"
      style={{
        background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
        border: "1px solid var(--color-border)",
      }}
    >
      <div className="flex-1 text-parchment/70">
        <span className="font-ui font-semibold text-spectral">New students need both codes</span>
        {" — "}
        school{" "}
        <span className="font-sans font-bold tracking-[0.2em] text-gold">
          {schoolCode ?? (cls.schoolId ? "…" : "none")}
        </span>
        {" then class "}
        <span className="font-sans font-bold tracking-[0.2em] text-teal">{code}</span>
        {". Or send the sign-up link, which fills both in."}
      </div>
      <button
        onClick={copyLink}
        className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-teal transition hover:brightness-110"
        style={{
          border: "1px solid color-mix(in oklab, var(--color-emerald-elixir) 35%, transparent)",
        }}
      >
        {copied ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}{" "}
        {copied ? "Copied" : "Copy sign-up link"}
      </button>
    </div>
  );
}

const ROSTER_PAGE = 15;

function ClassCard({ cls }: { cls: ClassInfo }) {
  const roster = useRoster(cls.id);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<
    { kind: "regen" } | { kind: "remove"; s: RosterEntry } | null
  >(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const code = activeJoinCode(cls);
  const expired = joinCodeExpired(cls);
  const msLeft = joinCodeMillisLeft(cls);
  const daysLeft = msLeft !== null ? Math.max(0, Math.ceil(msLeft / 86_400_000)) : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };
  const regen = async () => {
    setBusy(true);
    setError(null);
    try {
      await regenerateJoinCode(cls.id);
    } catch {
      setError("Could not issue a new code — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  const toggleArchive = async () => {
    setBusy(true);
    setError(null);
    try {
      await setClassArchived(cls.id, !cls.archived);
    } catch {
      setError(`Could not ${cls.archived ? "restore" : "archive"} the class — try again.`);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (s: RosterEntry) => {
    setRemoving(s.uid);
    setError(null);
    try {
      await removeStudentFromClass(cls.id, s.uid);
    } catch {
      setError("Could not remove the student — check your connection and try again.");
    } finally {
      setRemoving(null);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = q
    ? roster.filter(
        (s) =>
          (s.name ?? "").toLowerCase().includes(q) || (s.email ?? "").toLowerCase().includes(q),
      )
    : roster;
  const totalPages = Math.max(1, Math.ceil(filtered.length / ROSTER_PAGE));
  const cur = Math.min(page, totalPages);
  const pageRows = filtered.slice((cur - 1) * ROSTER_PAGE, cur * ROSTER_PAGE);

  return (
    <div className="glass rounded-2xl p-5" style={cls.archived ? { opacity: 0.75 } : undefined}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="orb-rune h-10 w-10 flex-shrink-0 text-gold">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-ui text-lg font-semibold">
              {cls.name}
              {cls.archived && (
                <span
                  className="ml-2 rounded-full px-2 py-0.5 text-[11px] uppercase tracking-[0.15em] text-parchment/70"
                  style={{ border: "1px solid var(--color-border)" }}
                >
                  Archived
                </span>
              )}
            </h3>
            <p className="text-xs text-parchment/60 mt-0.5 inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> {roster.length} enrolled
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <button
            onClick={copy}
            aria-label="Copy join code"
            className="flex items-center gap-2 rounded-lg px-3 py-2 transition hover:brightness-110"
            style={{
              background: "color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent)",
              border: `1px solid color-mix(in oklab, ${expired ? "var(--color-crimson)" : "var(--color-emerald-elixir)"} 35%, transparent)`,
            }}
          >
            <span className="font-sans text-lg font-bold tracking-[0.3em] text-teal">{code}</span>
            {copied ? (
              <Check className="h-4 w-4 text-teal" />
            ) : (
              <Copy className="h-4 w-4 text-parchment/60" />
            )}
            <span aria-live="polite" className="sr-only">
              {copied ? "Code copied" : ""}
            </span>
          </button>
          <span className={`text-[11px] ${expired ? "text-crimson" : "text-parchment/55"}`}>
            {expired
              ? "Code expired — issue a new one"
              : daysLeft !== null
                ? `Code valid for ${daysLeft} day${daysLeft === 1 ? "" : "s"}`
                : "No expiry (issue a new code to add one)"}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => setConfirm({ kind: "regen" })}
          disabled={busy}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-teal transition hover:brightness-110 disabled:opacity-50"
          style={{
            border: "1px solid color-mix(in oklab, var(--color-emerald-elixir) 40%, transparent)",
          }}
        >
          {busy ? "Working…" : "New code"}
        </button>
        <button
          onClick={toggleArchive}
          disabled={busy}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-parchment transition hover:brightness-110 disabled:opacity-50"
          style={{ border: "1px solid var(--color-border)" }}
        >
          {cls.archived ? "Restore class" : "Archive class"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs text-crimson">
          {error}
        </p>
      )}

      <JoinRequestsBlock cls={cls} />

      {roster.length > 0 ? (
        <div className="mt-4">
          {roster.length > ROSTER_PAGE && (
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search roster"
              placeholder="Search students…"
              className={`${FIELD_CLS} mb-2 w-full max-w-xs px-3 py-1.5 text-xs`}
              style={fieldStyle}
            />
          )}
          <div
            className="overflow-hidden rounded-xl"
            style={{ border: "1px solid var(--color-border)" }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left" style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr
                    style={{
                      background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
                    }}
                  >
                    <th className="px-3 py-2 text-[11px] font-normal text-parchment/55">Student</th>
                    <th className="px-3 py-2 text-[11px] font-normal text-parchment/55">Email</th>
                    <th className="px-3 py-2 text-right text-[11px] font-normal text-parchment/55">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((s) => (
                    <tr
                      key={s.uid}
                      style={{
                        borderTop: "1px solid var(--color-border)",
                        background: "color-mix(in oklab, var(--color-mist) 50%, transparent)",
                      }}
                    >
                      <td className="max-w-[12rem] truncate px-3 py-1.5 text-xs text-parchment">
                        {s.name ?? "Student"}
                      </td>
                      <td className="max-w-[14rem] truncate px-3 py-1.5 text-xs text-parchment/70">
                        {s.email ?? "—"}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        <button
                          onClick={() => setConfirm({ kind: "remove", s })}
                          disabled={removing === s.uid}
                          className="text-[11px] font-semibold text-crimson/75 transition hover:text-crimson disabled:opacity-50"
                        >
                          {removing === s.uid ? "Removing…" : "Remove"}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {pageRows.length === 0 && (
                    <tr style={{ borderTop: "1px solid var(--color-border)" }}>
                      <td colSpan={3} className="px-3 py-3 text-xs text-parchment/55">
                        No students match "{search}".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <TPager total={filtered.length} page={cur} pageSize={ROSTER_PAGE} onPage={setPage} />
        </div>
      ) : (
        <p className="mt-4 text-xs text-parchment/55">
          No students enrolled yet — share the codes below and accept their requests.
        </p>
      )}

      {/* What to give students: BOTH codes (school → class), or one link that
          carries both. The school code is the school admin's; the class code is
          this class's. (Reviewer 2026-11-28: the two codes were confused.) */}
      {!cls.archived && !expired && <ShareCodes cls={cls} code={code} />}

      {confirm?.kind === "regen" && (
        <ConfirmDialog
          title="Issue a fresh join code?"
          body="The current code stops working immediately — students already enrolled are unaffected."
          confirmLabel="Issue new code"
          tone="accent"
          accentColor="var(--color-emerald-elixir)"
          cardStyle={DIALOG_CARD}
          onConfirm={regen}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm?.kind === "remove" && (
        <ConfirmDialog
          title="Remove this student?"
          body={`Remove ${confirm.s.name ?? confirm.s.email ?? "this student"} from ${cls.name}? They can rejoin only with a valid code.`}
          confirmLabel="Remove student"
          cardStyle={DIALOG_CARD}
          onConfirm={() => remove(confirm.s)}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

function ClassesTab({
  teacherId,
  teacherName,
  schoolId,
  classes,
}: {
  teacherId: string;
  teacherName: string | null;
  schoolId?: string | null;
  classes: ClassInfo[];
}) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setCreateError(null);
    try {
      await createClass(teacherId, teacherName, name.trim(), schoolId);
      setName("");
    } catch {
      setCreateError("Could not create the class — check your connection and try again.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <form onSubmit={create} className="mb-6">
        <label htmlFor="new-class-name" className="mb-1.5 block text-[11px] text-parchment/60">
          Class name
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="new-class-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New class name (e.g. Grade 10 — Mendeleev)"
            className={`${FIELD_CLS} flex-1 px-4 py-2.5 text-sm`}
            style={fieldStyle}
          />
          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="btn-arcane btn-arcane-hover justify-center disabled:opacity-60"
          >
            {creating ? (
              "Creating…"
            ) : (
              <>
                <Plus className="h-4 w-4" /> Create class
              </>
            )}
          </button>
        </div>
        {createError && (
          <p role="alert" className="mt-2 text-xs text-crimson">
            {createError}
          </p>
        )}
      </form>

      {classes.length === 0 ? (
        <div className="glass rounded-2xl px-5 py-10 text-center">
          <span className="orb-rune mx-auto flex h-12 w-12 text-gold">
            <Users className="h-5 w-5" />
          </span>
          <h3 className="font-ui text-[15px] font-semibold mb-1 mt-3">No classes yet</h3>
          <p className="text-sm text-parchment/60">
            Create your first class to generate a join code students can use.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {classes
              .filter((c) => !c.archived)
              .map((c) => (
                <ClassCard key={c.id} cls={c} />
              ))}
          </div>
          {classes.some((c) => c.archived) && (
            <div className="mt-8">
              <p className="mb-3 text-xs uppercase tracking-[0.25em] text-parchment/55">
                Archived classes
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                {classes
                  .filter((c) => c.archived)
                  .map((c) => (
                    <ClassCard key={c.id} cls={c} />
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Gradebook — the DepEd weighted gradebook now lives in a dedicated
//    component (src/components/WeightedGradebook.tsx): per-quarter score entry
//    with automatic grade computation, a class record (4 quarters + final), and
//    a per-student report-card preview. Rendered for the "gradebook" tab below.

// ── Evidence review inbox (AI Scavenger Hunt) ───────────────────────────────
const T_ACCENT = "var(--color-emerald-elixir)";

function EvidenceReviewCard({ e }: { e: TeacherEvidenceEntry }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = isPendingReview(e);
  const good = e.correct || e.teacherApproved === true;
  const tone = pending ? "var(--color-gold)" : good ? T_ACCENT : "var(--color-crimson)";
  const StatusIcon = pending ? Clock : good ? Check : X;

  const review = async (approved: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await reviewEvidence(e.studentUid, e.id, approved);
    } catch {
      setError("Could not save the review — check your connection and try again.");
    }
    setBusy(false);
  };

  return (
    <div
      className="rounded-2xl overflow-hidden flex flex-col"
      style={{ border: `1px solid color-mix(in oklab, ${tone} 32%, transparent)` }}
    >
      <div className="relative bg-slate-sunken" style={{ aspectRatio: "4/3" }}>
        {e.image ? (
          <img src={e.image} alt={`${e.elementName} find`} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-parchment/55">
            <ImageOff className="h-7 w-7" />
          </div>
        )}
        <span
          className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-ui font-semibold backdrop-blur-sm"
          style={{ background: "color-mix(in oklab, #000 45%, transparent)", color: "#fff" }}
        >
          <span style={{ color: e.correct || e.teacherApproved ? T_ACCENT : "var(--color-gold)" }}>
            {e.element}
          </span>{" "}
          {e.elementName}
        </span>
        <span
          className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-sm"
          style={{ background: `color-mix(in oklab, ${tone} 55%, #000 25%)`, color: "#fff" }}
        >
          <StatusIcon className="h-4 w-4" />
        </span>
      </div>

      <div
        className="p-4 flex flex-col flex-1"
        style={{ background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)" }}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="font-ui font-semibold text-sm truncate">
            {e.studentName ?? "Student"}
          </span>
          <span
            className="text-[11px] tracking-[0.18em] uppercase flex-shrink-0"
            style={{ color: e.source === "gemini" ? T_ACCENT : "var(--color-gold)" }}
          >
            {e.source === "gemini" ? "AI-graded" : "Needs review"}
          </span>
        </div>
        {e.answer && <p className="text-xs text-parchment/70 mb-1">“{e.answer}”</p>}
        <p className="text-xs text-parchment/55 leading-relaxed flex-1">{e.feedback}</p>
        {error && (
          <p role="alert" className="mt-2 text-[11px] text-crimson">
            {error}
          </p>
        )}

        {pending ? (
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => review(true)}
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-ui font-semibold transition disabled:opacity-60"
              style={{
                background: `color-mix(in oklab, ${T_ACCENT} 18%, transparent)`,
                color: T_ACCENT,
                border: `1px solid color-mix(in oklab, ${T_ACCENT} 40%, transparent)`,
              }}
            >
              {busy ? (
                "Working…"
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" /> Approve
                </>
              )}
            </button>
            <button
              onClick={() => review(false)}
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-ui font-semibold transition disabled:opacity-60"
              style={{
                background: "color-mix(in oklab, var(--color-crimson) 14%, transparent)",
                color: "var(--color-crimson)",
                border: "1px solid color-mix(in oklab, var(--color-crimson) 35%, transparent)",
              }}
            >
              <X className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[11px] tracking-[0.15em] uppercase" style={{ color: tone }}>
              {good ? "Approved" : "Rejected"}
            </span>
            {e.needsManualReview && (
              <button
                onClick={() => review(!good)}
                disabled={busy}
                className="text-[11px] text-parchment/55 hover:text-teal transition"
              >
                {busy ? "Working…" : good ? "Undo (reject)" : "Undo (approve)"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EvidenceTab({ classes, classId, setClassId }: TabProps) {
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const roster = useRoster(classId);
  const evidence = useClassEvidence(roster);

  if (classes.length === 0)
    return (
      <p className="text-sm text-parchment/60">Create a class first to review student evidence.</p>
    );

  const pendingCount = evidence.filter(isPendingReview).length;
  const shown = filter === "pending" ? evidence.filter(isPendingReview) : evidence;

  return (
    <div>
      <ClassPills classes={classes} classId={classId} onPick={setClassId} />

      {/* Filter toggle */}
      <div className="flex items-center gap-3 mb-5">
        <div
          className="inline-flex rounded-full p-1"
          style={{
            background: "color-mix(in oklab, var(--color-slate-sunken) 70%, transparent)",
            border: "1px solid var(--color-border)",
          }}
        >
          {(["pending", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className="rounded-full px-3.5 py-1 text-[11px] transition"
              style={
                filter === f
                  ? {
                      background: `color-mix(in oklab, ${T_ACCENT} 18%, transparent)`,
                      color: T_ACCENT,
                    }
                  : { color: "var(--color-parchment)" }
              }
            >
              {f === "pending" ? "Needs review" : "All finds"}
            </button>
          ))}
        </div>
        {pendingCount > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs text-gold">
            <Clock className="h-3.5 w-3.5" /> {pendingCount} awaiting review
          </span>
        )}
      </div>

      {roster.length === 0 ? (
        <p className="text-sm text-parchment/55">No students enrolled in this class yet.</p>
      ) : shown.length === 0 ? (
        <div
          className="rounded-2xl px-5 py-12 text-center"
          style={{
            background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
            border: "1px dashed color-mix(in oklab, var(--color-parchment) 30%, transparent)",
          }}
        >
          <ScanSearch className="h-8 w-8 text-parchment/55 mx-auto mb-3" />
          <h3 className="font-ui text-[15px] font-semibold mb-1">
            {filter === "pending" ? "Nothing to review" : "No finds yet"}
          </h3>
          <p className="text-sm text-parchment/60">
            {filter === "pending"
              ? "Scavenger-hunt submissions that need a human decision will appear here."
              : "When students photograph elements in the Scavenger Hunt, their finds show up here."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => (
            <EvidenceReviewCard key={`${e.studentUid}/${e.id}`} e={e} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Class Performance Matrix ────────────────────────────────────────────────
const STAGE_META: Record<
  PathStage | "not-started",
  { label: string; color: string; fill: number }
> = {
  "not-started": { label: "—", color: "var(--color-parchment)", fill: 6 },
  learn: { label: "Learn", color: "var(--color-wraith)", fill: 16 },
  practise: { label: "Practise", color: "var(--color-gold)", fill: 16 },
  assess: { label: "Assess", color: "var(--color-emerald-elixir)", fill: 12 },
  done: { label: "Done", color: "var(--color-emerald-elixir)", fill: 26 },
};

/** "reaction-theatre" → "Reaction Theatre" (trial ids are kebab-cased module ids). */
const prettyId = (id: string) => id.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function daysAgoLabel(ms: number | null): string | null {
  if (ms == null) return null;
  const d = Math.floor((Date.now() - ms) / 86_400_000);
  return d <= 0 ? "today" : d === 1 ? "1 day ago" : `${d} days ago`;
}

function StageChip({ pp }: { pp?: PathProgress }) {
  const meta = STAGE_META[pp?.stage ?? "not-started"];
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span
        className="rounded-full px-2 py-0.5 text-[11px] tracking-[0.08em] uppercase whitespace-nowrap"
        style={{
          color: meta.color,
          background: `color-mix(in oklab, ${meta.color} ${meta.fill}%, transparent)`,
          border: `1px solid color-mix(in oklab, ${meta.color} ${meta.fill + 14}%, transparent)`,
        }}
      >
        {meta.label}
      </span>
      {pp?.best != null && (
        <span className="text-[11px] text-parchment/60">{Math.round(pp.best * 100)}%</span>
      )}
    </div>
  );
}

/** Expanded per-student drill-down under a matrix row. */
function StudentDetail({ s }: { s: StudentSnapshot }) {
  const d = s.data;
  if (!d)
    return (
      <p className="text-xs text-parchment/55">No profile data recorded for this student yet.</p>
    );
  const trials = Object.entries(d.trials ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const stats: { icon: typeof Flame; label: string; value: string; color: string }[] = [
    {
      icon: Flame,
      label: "Starter streak",
      value: `${d.starterStreak?.count ?? 0} day${(d.starterStreak?.count ?? 0) === 1 ? "" : "s"}`,
      color: "var(--color-gold)",
    },
    {
      icon: Award,
      label: "Badges",
      value: String(d.badges?.length ?? 0),
      color: "var(--color-emerald-elixir)",
    },
    {
      icon: FlaskConical,
      label: "Compounds forged",
      value: String(d.compounds?.length ?? 0),
      color: "var(--color-wraith)",
    },
    {
      icon: BookOpen,
      label: "Grimoire cards",
      value: String(d.grimoire?.length ?? 0),
      color: "var(--color-emerald-elixir)",
    },
    { icon: Sparkles, label: "Aurum", value: String(d.aurum ?? 0), color: "var(--color-gold)" },
  ];

  return (
    <div className="space-y-4">
      {/* Quick stats */}
      <div className="flex flex-wrap gap-2">
        {stats.map((st) => (
          <span
            key={st.label}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px]"
            style={{
              background: `color-mix(in oklab, ${st.color} 10%, transparent)`,
              border: `1px solid color-mix(in oklab, ${st.color} 25%, transparent)`,
            }}
          >
            <st.icon className="h-3 w-3" style={{ color: st.color }} />
            <span className="text-parchment/70">{st.label}</span>
            <span className="font-ui font-bold" style={{ color: st.color }}>
              {st.value}
            </span>
          </span>
        ))}
      </div>

      {/* Lesson-path breakdown */}
      <div>
        <p className="text-[11px] tracking-[0.18em] uppercase text-parchment/55 mb-2">
          Lesson paths
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CURRICULUM.map((t) => {
            const pp = d.pathProgress?.[t.id];
            return (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2"
                style={{
                  background: "color-mix(in oklab, var(--color-mist) 40%, transparent)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <span className="text-xs truncate">{t.title}</span>
                <StageChip pp={pp} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Trial results */}
      <div>
        <p className="text-[11px] tracking-[0.18em] uppercase text-parchment/55 mb-2">Trials</p>
        {trials.length === 0 ? (
          <p className="text-xs text-parchment/55">No trials attempted yet.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {trials.map(([id, t]) => (
              <div
                key={id}
                className="rounded-lg px-3 py-2"
                style={{
                  background: "color-mix(in oklab, var(--color-mist) 40%, transparent)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs truncate">{prettyId(id)}</span>
                  <span className="flex gap-0.5 flex-shrink-0">
                    {[0, 1, 2].map((i) => (
                      <Star
                        key={i}
                        className="h-3 w-3"
                        style={
                          i < t.stars
                            ? { color: "var(--color-gold)", fill: "var(--color-gold)" }
                            : {
                                color:
                                  "color-mix(in oklab, var(--color-parchment) 30%, transparent)",
                              }
                        }
                      />
                    ))}
                  </span>
                </div>
                <p className="text-[11px] text-parchment/55 mt-1">
                  Best {t.best}/{t.outOf} · {t.plays} play{t.plays === 1 ? "" : "s"}
                  {t.timeSec != null ? ` · ${t.timeSec}s` : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Misconception radar — concepts the class is collectively struggling with. */
function StrugglePanel({
  students,
  rosterSize,
}: {
  students: StudentSnapshot[];
  rosterSize: number;
}) {
  const trouble = aggregateConceptTrouble(students.map((s) => s.data)).slice(0, 6);
  return (
    <div
      className="rounded-2xl p-5"
      style={{
        background: "color-mix(in oklab, var(--color-slate-sunken) 60%, transparent)",
        border: "1px solid var(--color-border)",
      }}
    >
      <h3 className="font-ui text-[15px] font-semibold mb-1 inline-flex items-center gap-2">
        <AlertTriangle className="h-4 w-4" style={{ color: "var(--color-gold)" }} /> Struggling
        concepts
      </h3>
      <p className="text-xs text-parchment/55 mb-4">
        Aggregated from each student's spaced-repetition reviews — overdue cards and repeated lapses
        flag likely misconceptions.
      </p>
      {trouble.length === 0 ? (
        <p className="text-xs text-parchment/55">
          No trouble signals yet — no overdue reviews or lapses across this class.
        </p>
      ) : (
        <div className="space-y-2">
          {trouble.map((t) => {
            const hit = conceptById(t.conceptId);
            return (
              <div
                key={t.conceptId}
                className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 rounded-xl px-3 py-2.5"
                style={{
                  background: "color-mix(in oklab, var(--color-mist) 40%, transparent)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="flex-1 min-w-0">
                  <span className="text-sm">{hit?.concept.title ?? prettyId(t.conceptId)}</span>
                  {hit && (
                    <span className="ml-2 text-[11px] tracking-[0.12em] uppercase text-parchment/55">
                      {hit.topic.title}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0 text-[11px]">
                  {t.overdue > 0 && (
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: "var(--color-gold)" }}
                    >
                      <Clock className="h-3 w-3" /> {t.overdue} of {rosterSize} overdue
                    </span>
                  )}
                  {t.lapses > 0 && (
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: "var(--color-crimson)" }}
                    >
                      <X className="h-3 w-3" /> {t.lapses} lapse{t.lapses === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const MATRIX_PAGE = 15;

function MatrixTab({ classes, classId, setClassId }: TabProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const roster = useRoster(classId);
  const { students, loading } = useClassProfiles(roster);

  if (classes.length === 0)
    return (
      <p className="text-sm text-parchment/60">
        Create a class first to see its performance matrix.
      </p>
    );

  // The class's trial set — the union of every trial anyone has attempted.
  const trialIds = Array.from(new Set(students.flatMap((s) => Object.keys(s.data?.trials ?? {}))));
  const maxStars = trialIds.length * 3;
  const columnCount = CURRICULUM.length + 4; // name + topics + craft + trials + engagement

  const q = search.trim().toLowerCase();
  const filtered = q ? students.filter((s) => (s.name ?? "").toLowerCase().includes(q)) : students;
  const totalPages = Math.max(1, Math.ceil(filtered.length / MATRIX_PAGE));
  const cur = Math.min(page, totalPages);
  const pageRows = filtered.slice((cur - 1) * MATRIX_PAGE, cur * MATRIX_PAGE);

  return (
    <div className="space-y-6">
      <ClassPills
        classes={classes}
        classId={classId}
        onPick={(id) => {
          setClassId(id);
          setExpanded(null);
          setSearch("");
          setPage(1);
        }}
      />

      {roster.length === 0 ? (
        <p className="text-sm text-parchment/55">No students enrolled in this class yet.</p>
      ) : loading ? (
        <LoadingPane label="Gathering class data…" />
      ) : (
        <>
          {students.length > MATRIX_PAGE && (
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search students"
              placeholder="Search students…"
              className={`${FIELD_CLS} -mb-2 w-full max-w-xs px-3 py-2 text-xs`}
              style={fieldStyle}
            />
          )}
          {/* Matrix */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{ border: "1px solid var(--color-border)" }}
          >
            <div className="overflow-x-auto">
              <table
                className="w-full text-left"
                style={{ minWidth: "760px", borderCollapse: "collapse" }}
              >
                <thead>
                  <tr
                    style={{
                      background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
                    }}
                  >
                    <th className="px-4 py-3 text-[11px] text-parchment/55 font-normal">Student</th>
                    {CURRICULUM.map((t) => (
                      <th
                        key={t.id}
                        className="px-2 py-3 text-center text-[11px] text-parchment/55 font-normal"
                      >
                        {t.title}
                      </th>
                    ))}
                    <th className="px-2 py-3 text-center text-[11px] text-parchment/55 font-normal">
                      Craft
                    </th>
                    <th className="px-2 py-3 text-center text-[11px] text-parchment/55 font-normal">
                      Trials
                    </th>
                    <th className="px-2 py-3 text-center text-[11px] text-parchment/55 font-normal">
                      Engagement
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((s) => {
                    const open = expanded === s.uid;
                    const stars = Object.values(s.data?.trials ?? {}).reduce(
                      (sum, t) => sum + t.stars,
                      0,
                    );
                    const total = practiceTotal(s.data?.practice);
                    const active = daysAgoLabel(lastActiveMillis(s.data?.practice));
                    const Chevron = open ? ChevronDown : ChevronRight;
                    return (
                      <Fragment key={s.uid}>
                        <tr
                          onClick={() => setExpanded(open ? null : s.uid)}
                          className="cursor-pointer transition hover:bg-teal/5"
                          style={{
                            borderTop: "1px solid var(--color-border)",
                            background: open
                              ? "color-mix(in oklab, var(--color-emerald-elixir) 6%, transparent)"
                              : "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
                          }}
                        >
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5 font-ui font-semibold text-sm">
                              <Chevron className="h-3.5 w-3.5 text-parchment/55 flex-shrink-0" />{" "}
                              {s.name ?? "Student"}
                            </span>
                          </td>
                          {CURRICULUM.map((t) => (
                            <td key={t.id} className="px-2 py-3 text-center">
                              <StageChip pp={s.data?.pathProgress?.[t.id]} />
                            </td>
                          ))}
                          <td className="px-2 py-3 text-center">
                            {(() => {
                              const craft = s.data?.craft;
                              const tierName =
                                TIERS[Math.min(craft?.tier ?? 0, TIERS.length - 1)].name;
                              return (
                                <span
                                  className="text-xs tabular-nums whitespace-nowrap"
                                  style={{
                                    color:
                                      (craft?.count ?? 0) > 0
                                        ? "var(--color-gold)"
                                        : "color-mix(in oklab, var(--color-parchment) 55%, transparent)",
                                  }}
                                >
                                  {tierName} · {craft?.count ?? 0}/{CRAFTS.length}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-2 py-3 text-center">
                            {maxStars === 0 ? (
                              <span className="text-xs text-parchment/55">—</span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 text-xs tabular-nums whitespace-nowrap"
                                style={{
                                  color:
                                    stars > 0
                                      ? "var(--color-gold)"
                                      : "color-mix(in oklab, var(--color-parchment) 55%, transparent)",
                                }}
                              >
                                <Star aria-hidden className="h-3 w-3" /> {stars} of {maxStars}
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-3 text-center">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="text-xs text-parchment/80 whitespace-nowrap">
                                {total} action{total === 1 ? "" : "s"}
                              </span>
                              {active && (
                                <span className="text-[11px] text-parchment/55 whitespace-nowrap">
                                  {active}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                        {open && (
                          <tr style={{ borderTop: "1px solid var(--color-border)" }}>
                            <td
                              colSpan={columnCount}
                              className="px-4 py-4"
                              style={{
                                background:
                                  "color-mix(in oklab, var(--color-slate-sunken) 40%, transparent)",
                              }}
                            >
                              <StudentDetail s={s} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <TPager total={filtered.length} page={cur} pageSize={MATRIX_PAGE} onPage={setPage} />

          {/* Misconception radar */}
          <StrugglePanel students={students} rosterSize={roster.length} />
        </>
      )}
    </div>
  );
}

// ── Shared bits for the authoring tabs ──────────────────────────────────────
function ClassPills({
  classes,
  classId,
  onPick,
}: {
  classes: ClassInfo[];
  classId: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 mb-5">
      {classes.map((c) => (
        <button
          key={c.id}
          onClick={() => onPick(c.id)}
          aria-pressed={classId === c.id}
          className="rounded-full px-4 py-1.5 text-xs transition"
          style={
            classId === c.id
              ? { background: `color-mix(in oklab, ${T_ACCENT} 18%, transparent)`, color: T_ACCENT }
              : { color: "var(--color-parchment)", border: "1px solid var(--color-border)" }
          }
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}

// Field chrome lives in classes (not inline style) so the focus ring can win:
// inputs/selects/textareas get a visible emerald focus border.
const FIELD_CLS =
  "rounded-lg border border-[var(--color-border)] text-spectral placeholder:text-parchment/50 outline-none " +
  "focus:border-[color-mix(in_oklab,var(--color-emerald-elixir)_55%,transparent)]";
const fieldStyle = {
  background: "color-mix(in oklab, var(--color-slate-sunken) 70%, transparent)",
} as const;
const cardStyle = {
  background: "color-mix(in oklab, var(--color-slate-sunken) 60%, transparent)",
  border: "1px solid var(--color-border)",
} as const;
// A dialog needs a solid pane — the translucent card style would let the page
// bleed through the modal.
const DIALOG_CARD = {
  background: "var(--color-card)",
  border: "1px solid var(--color-border)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
} as const;

/** Loading pane — the FlaskMark, announced to screen readers. */
function LoadingPane({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl py-12"
      style={cardStyle}
    >
      <FlaskMark size={56} />
      <p className="text-xs text-parchment/60">{label}</p>
    </div>
  );
}

/** Windowed pager (same shape as the school console's) — long lists never
 *  render every row. */
function TPager({
  total,
  page,
  pageSize,
  onPage,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPage: (p: number) => void;
}) {
  if (total <= pageSize) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(page, totalPages);
  const start = (cur - 1) * pageSize;
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-parchment/55">
        Showing{" "}
        <span className="text-spectral">
          {start + 1}–{Math.min(start + pageSize, total)}
        </span>{" "}
        of <span className="text-spectral">{total}</span>
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPage(cur - 1)}
          disabled={cur <= 1}
          className="min-h-9 rounded-lg px-3 py-2 text-xs text-parchment/70 transition hover:text-spectral disabled:opacity-40"
          style={{ border: "1px solid var(--color-border)" }}
        >
          Prev
        </button>
        {pageWindow(cur, totalPages).map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-1 text-xs text-parchment/55">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p)}
              aria-current={p === cur ? "page" : undefined}
              className="h-9 min-w-9 rounded-lg px-2 text-xs font-semibold transition"
              style={
                p === cur
                  ? {
                      background: `color-mix(in oklab, ${T_ACCENT} 16%, transparent)`,
                      color: T_ACCENT,
                      border: `1px solid color-mix(in oklab, ${T_ACCENT} 35%, transparent)`,
                    }
                  : { color: "var(--color-parchment)", border: "1px solid var(--color-border)" }
              }
            >
              {p}
            </button>
          ),
        )}
        <button
          onClick={() => onPage(cur + 1)}
          disabled={cur >= totalPages}
          className="min-h-9 rounded-lg px-3 py-2 text-xs text-parchment/70 transition hover:text-spectral disabled:opacity-40"
          style={{ border: "1px solid var(--color-border)" }}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function AuthorEmpty({
  icon: Icon,
  title,
  desc,
}: {
  icon: typeof Layers;
  title: string;
  desc: string;
}) {
  return (
    <div className="glass rounded-2xl px-5 py-10 text-center">
      <span className="orb-rune mx-auto flex h-12 w-12 text-gold">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="font-ui text-[15px] font-semibold mb-1 mt-3">{title}</h3>
      <p className="text-sm text-parchment/60">{desc}</p>
    </div>
  );
}

// ── Quiz Builder ────────────────────────────────────────────────────────────
const BLANK_QUESTION = (): QuizQuestion => ({
  prompt: "",
  choices: ["", "", "", ""],
  answer: 0,
  hint: "",
});

function QuizEditor({
  classId,
  initial,
  lessons,
  onDone,
}: {
  classId: string;
  initial: QuizDef;
  lessons: LessonDef[];
  onDone: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [lessonId, setLessonId] = useState(initial.lessonId ?? "");
  const [questions, setQuestions] = useState<QuizQuestion[]>(
    initial.questions.length
      ? initial.questions.map((q) => ({ ...q, choices: [...q.choices], hint: q.hint ?? "" }))
      : [BLANK_QUESTION()],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const patchQ = (i: number, patch: Partial<QuizQuestion>) =>
    setQuestions((prev) => prev.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const save = async () => {
    const err = validateQuiz(title, questions);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveQuiz(classId, { ...initial, title, questions, lessonId: lessonId || undefined });
      onDone();
    } catch (e) {
      console.error("saveQuiz failed:", e);
      setError("Could not save the quiz — check your connection and try again.");
    }
    setSaving(false);
  };

  return (
    <div>
      <button
        onClick={onDone}
        className="inline-flex items-center gap-1.5 text-xs text-parchment/60 hover:text-teal transition mb-4"
      >
        <ChevronLeft className="h-3.5 w-3.5" /> Back to quizzes
      </button>

      <LessonPicker
        id={`quiz-lesson-${initial.id}`}
        lessons={lessons}
        value={lessonId}
        onChange={setLessonId}
      />

      <label
        htmlFor={`quiz-title-${initial.id}`}
        className="mb-1.5 block text-[11px] text-parchment/60"
      >
        Quiz title
      </label>
      <input
        id={`quiz-title-${initial.id}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Quiz title (e.g. Atomic Structure check-in)"
        className={`${FIELD_CLS} w-full px-4 py-2.5 text-sm mb-4`}
        style={fieldStyle}
      />

      <div className="space-y-4">
        {questions.map((q, i) => (
          <div key={i} className="rounded-2xl p-4" style={cardStyle}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <label
                htmlFor={`q-prompt-${initial.id}-${i}`}
                className="text-[11px] tracking-[0.18em] uppercase text-parchment/55"
              >
                Question {i + 1}
              </label>
              <button
                onClick={() => setQuestions((prev) => prev.filter((_, j) => j !== i))}
                disabled={questions.length === 1}
                className="inline-flex items-center gap-1 text-[11px] text-parchment/55 hover:text-crimson transition disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
            <input
              id={`q-prompt-${initial.id}-${i}`}
              value={q.prompt}
              onChange={(e) => patchQ(i, { prompt: e.target.value })}
              placeholder="The question prompt…"
              className={`${FIELD_CLS} w-full px-3 py-2 text-sm mb-3`}
              style={fieldStyle}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              {q.choices.map((c, ci) => (
                <label
                  key={ci}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 cursor-pointer"
                  style={{
                    background: "color-mix(in oklab, var(--color-mist) 45%, transparent)",
                    border:
                      q.answer === ci
                        ? `1px solid color-mix(in oklab, ${T_ACCENT} 55%, transparent)`
                        : "1px solid var(--color-border)",
                  }}
                >
                  <input
                    type="radio"
                    name={`correct-${initial.id}-${i}`}
                    checked={q.answer === ci}
                    onChange={() => patchQ(i, { answer: ci })}
                    className="accent-current flex-shrink-0"
                    style={{ accentColor: T_ACCENT }}
                    aria-label={`Mark choice ${ci + 1} as correct`}
                  />
                  <input
                    value={c}
                    placeholder={`Choice ${ci + 1}`}
                    aria-label={`Choice ${ci + 1}`}
                    onChange={(e) =>
                      patchQ(i, {
                        choices: q.choices.map((x, xi) => (xi === ci ? e.target.value : x)),
                      })
                    }
                    className="flex-1 min-w-0 rounded bg-transparent text-sm text-spectral placeholder:text-parchment/50 outline-none focus-visible:ring-1 focus-visible:ring-[color-mix(in_oklab,var(--color-emerald-elixir)_55%,transparent)]"
                  />
                  {q.answer === ci && (
                    <Check className="h-3.5 w-3.5 flex-shrink-0" style={{ color: T_ACCENT }} />
                  )}
                </label>
              ))}
            </div>
            <label
              htmlFor={`q-hint-${initial.id}-${i}`}
              className="mt-2 mb-1 block text-[11px] text-parchment/60"
            >
              Hint (optional)
            </label>
            <input
              id={`q-hint-${initial.id}-${i}`}
              value={q.hint ?? ""}
              onChange={(e) => patchQ(i, { hint: e.target.value })}
              placeholder="Optional hint (shown after a miss)"
              className={`${FIELD_CLS} w-full px-3 py-2 text-xs`}
              style={fieldStyle}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-4">
        <button
          onClick={() => setQuestions((prev) => [...prev, BLANK_QUESTION()])}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition hover:brightness-110"
          style={{ color: "var(--color-parchment)", border: "1px solid var(--color-border)" }}
        >
          <Plus className="h-3.5 w-3.5" /> Add question
        </button>
        <button
          onClick={save}
          disabled={saving}
          className="btn-arcane btn-arcane-hover disabled:opacity-60"
        >
          {saving ? (
            "Saving…"
          ) : (
            <>
              <Check className="h-4 w-4" /> Save quiz
            </>
          )}
        </button>
        {error && (
          <span
            role="alert"
            className="inline-flex items-center gap-1.5 text-xs"
            style={{ color: "var(--color-crimson)" }}
          >
            <AlertTriangle className="h-3.5 w-3.5" /> {error}
          </span>
        )}
      </div>
    </div>
  );
}

/** Per-quiz class results, read live from the rostered students' own docs. */
function QuizResults({ quiz, students }: { quiz: QuizDef; students: StudentSnapshot[] }) {
  const [open, setOpen] = useState(false);
  const taken = students.filter((s) => s.data?.assignmentResults?.[quiz.id]);
  const avg = taken.length
    ? Math.round(
        (taken.reduce((sum, s) => {
          const r = s.data!.assignmentResults![quiz.id];
          return sum + (r.outOf ? r.score / r.outOf : 0);
        }, 0) /
          taken.length) *
          100,
      )
    : null;
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--color-border)" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between text-left"
      >
        <span className="inline-flex items-center gap-1.5 text-xs text-parchment/70">
          <Chevron className="h-3.5 w-3.5 text-parchment/55" />
          {students.length === 0
            ? "No students enrolled yet"
            : `${taken.length} of ${students.length} taken${avg != null ? ` · class average ${avg}%` : ""}`}
        </span>
        <span className="text-[11px] text-parchment/55">Results</span>
      </button>
      {open && students.length > 0 && (
        <div
          className="mt-2.5 overflow-hidden rounded-xl"
          style={{ border: "1px solid var(--color-border)" }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left" style={{ borderCollapse: "collapse" }}>
              <thead>
                <tr
                  style={{
                    background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
                  }}
                >
                  <th className="px-3 py-2 text-[11px] font-normal text-parchment/55">Student</th>
                  <th className="px-3 py-2 text-right text-[11px] font-normal text-parchment/55">
                    Score
                  </th>
                  <th className="px-3 py-2 text-right text-[11px] font-normal text-parchment/55">
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const r = s.data?.assignmentResults?.[quiz.id];
                  const pct = r?.outOf ? Math.round((r.score / r.outOf) * 100) : null;
                  const tone =
                    pct == null
                      ? "var(--color-parchment)"
                      : pct >= 70
                        ? T_ACCENT
                        : pct >= 40
                          ? "var(--color-gold)"
                          : "var(--color-crimson)";
                  return (
                    <tr
                      key={s.uid}
                      style={{
                        borderTop: "1px solid var(--color-border)",
                        background: "color-mix(in oklab, var(--color-mist) 40%, transparent)",
                      }}
                    >
                      <td className="max-w-[14rem] truncate px-3 py-1.5 text-xs text-parchment/80">
                        {s.name ?? "Student"}
                      </td>
                      <td
                        className="px-3 py-1.5 text-right text-xs font-ui font-semibold tabular-nums"
                        style={{ color: tone }}
                      >
                        {r ? `${r.score}/${r.outOf}` : "—"}
                      </td>
                      <td className="px-3 py-1.5 text-right text-xs tabular-nums text-parchment/70">
                        {pct != null ? `${pct}%` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function QuizBuilderTab({ classes, classId, setClassId, goTo, fromLesson }: TabProps) {
  const [editing, setEditing] = useState<QuizDef | null>(null);
  const [seedTopic, setSeedTopic] = useState(CURRICULUM[0]?.id ?? "");
  const [confirmDelete, setConfirmDelete] = useState<QuizDef | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { quizzes, lessons, loading } = useClassAssignments(classId);
  const roster = useRoster(classId);
  const { students } = useClassProfiles(roster);

  // "Quiz from this lesson" (Lessons tab): open the editor pre-linked and
  // titled after the lesson, then drop the intent from the URL.
  useEffect(() => {
    if (!fromLesson || loading) return;
    const lesson = lessons.find((l) => l.id === fromLesson);
    if (lesson) {
      setEditing({
        id: newAssignmentId("qz"),
        title: `${lesson.title} — quiz`,
        questions: [],
        createdAt: Date.now(),
        lessonId: lesson.id,
      });
    }
    goTo?.("quizzes");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromLesson, loading]);

  if (classes.length === 0)
    return <p className="text-sm text-parchment/60">Create a class first to author quizzes.</p>;

  if (editing && classId)
    return (
      <QuizEditor
        classId={classId}
        initial={editing}
        lessons={lessons}
        onDone={() => setEditing(null)}
      />
    );

  const startBlank = () =>
    setEditing({ id: newAssignmentId("qz"), title: "", questions: [], createdAt: Date.now() });

  const seedFromCurriculum = () => {
    const topic = CURRICULUM.find((t) => t.id === seedTopic);
    if (!topic) return;
    setEditing({
      id: newAssignmentId("qz"),
      title: `${topic.title} — concept check`,
      questions: topic.concepts.map((c) => ({
        prompt: c.question.prompt,
        choices: [...c.question.choices],
        answer: c.question.answer,
        hint: c.question.hint,
      })),
      createdAt: Date.now(),
    });
  };

  return (
    <div>
      <ClassPills
        classes={classes}
        classId={classId}
        onPick={(id) => {
          setClassId(id);
          setEditing(null);
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <button onClick={startBlank} className="btn-arcane btn-arcane-hover justify-center">
          <Plus className="h-4 w-4" /> New quiz
        </button>
        <div className="flex items-center gap-2">
          <select
            value={seedTopic}
            onChange={(e) => setSeedTopic(e.target.value)}
            aria-label="Seed topic"
            className={`${FIELD_CLS} px-3 py-2 text-sm`}
            style={fieldStyle}
          >
            {CURRICULUM.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <button
            onClick={seedFromCurriculum}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition hover:brightness-110 whitespace-nowrap"
            style={{
              background: "color-mix(in oklab, var(--color-gold) 12%, transparent)",
              color: "var(--color-gold)",
              border: "1px solid color-mix(in oklab, var(--color-gold) 35%, transparent)",
            }}
          >
            <Wand2 className="h-3.5 w-3.5" /> Seed from curriculum
          </button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="mb-4 text-xs text-crimson">
          {actionError}
        </p>
      )}

      {loading ? (
        <LoadingPane label="Loading quizzes…" />
      ) : quizzes.length === 0 ? (
        <AuthorEmpty
          icon={Layers}
          title="No quizzes yet"
          desc="Build one from scratch, or seed it with a curriculum topic's concept questions and edit from there. Students see it on their Assignments page."
        />
      ) : (
        <div className="space-y-4">
          {quizzes.map((q) => (
            <div key={q.id} className="rounded-2xl p-5" style={cardStyle}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-ui text-base font-semibold truncate">{q.title}</h3>
                  <p className="text-xs text-parchment/55 mt-0.5">
                    {q.questions.length} question{q.questions.length === 1 ? "" : "s"} · created{" "}
                    {fmtDate(q.createdAt)}
                  </p>
                  {q.lessonId && lessons.some((l) => l.id === q.lessonId) && (
                    <div className="mt-1.5">
                      <LessonChip title={lessons.find((l) => l.id === q.lessonId)!.title} />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => setEditing(q)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                    style={{
                      color: T_ACCENT,
                      border: `1px solid color-mix(in oklab, ${T_ACCENT} 35%, transparent)`,
                    }}
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                  <button
                    onClick={() => setConfirmDelete(q)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                    style={{
                      color: "var(--color-crimson)",
                      border:
                        "1px solid color-mix(in oklab, var(--color-crimson) 35%, transparent)",
                    }}
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
              <QuizResults quiz={q} students={students} />
            </div>
          ))}
        </div>
      )}

      {confirmDelete && classId && (
        <ConfirmDialog
          title="Delete this quiz?"
          body={`Delete “${confirmDelete.title}”? Students will no longer see it.`}
          confirmLabel="Delete quiz"
          cardStyle={DIALOG_CARD}
          onConfirm={async () => {
            setActionError(null);
            try {
              await deleteQuiz(classId, confirmDelete.id);
            } catch {
              setActionError("Could not delete the quiz — check your connection and try again.");
            }
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

// ── Mission Configurator ────────────────────────────────────────────────────
function MissionEditor({
  classId,
  initial,
  lessons,
  onDone,
}: {
  classId: string;
  initial: MissionDef;
  lessons: LessonDef[];
  onDone: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [note, setNote] = useState(initial.note ?? "");
  const [lessonId, setLessonId] = useState(initial.lessonId ?? "");
  const [targets, setTargets] = useState<MissionTarget[]>(initial.targets.map((t) => ({ ...t })));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const picked = new Set(targets.map((t) => t.moduleId));
  const add = (id: string) => {
    const m = moduleById(id);
    if (!m || picked.has(id)) return;
    setTargets((prev) => [...prev, { moduleId: m.id, label: m.label, practiceKey: m.practiceKey }]);
  };
  const move = (i: number, dir: -1 | 1) =>
    setTargets((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const save = async () => {
    const err = validateMission(title, targets);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveMission(classId, {
        ...initial,
        title,
        note,
        targets,
        lessonId: lessonId || undefined,
      });
      onDone();
    } catch (e) {
      console.error("saveMission failed:", e);
      setError("Could not save the mission — check your connection and try again.");
    }
    setSaving(false);
  };

  return (
    <div>
      <button
        onClick={onDone}
        className="inline-flex items-center gap-1.5 text-xs text-parchment/60 hover:text-teal transition mb-4"
      >
        <ChevronLeft className="h-3.5 w-3.5" /> Back to missions
      </button>

      <LessonPicker
        id={`mission-lesson-${initial.id}`}
        lessons={lessons}
        value={lessonId}
        onChange={setLessonId}
      />

      <label
        htmlFor={`mission-title-${initial.id}`}
        className="mb-1.5 block text-[11px] text-parchment/60"
      >
        Mission title
      </label>
      <input
        id={`mission-title-${initial.id}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Mission title (e.g. Week 3 — Atoms & the Table)"
        className={`${FIELD_CLS} w-full px-4 py-2.5 text-sm mb-3`}
        style={fieldStyle}
      />
      <label
        htmlFor={`mission-note-${initial.id}`}
        className="mb-1.5 block text-[11px] text-parchment/60"
      >
        Note to the class (optional)
      </label>
      <textarea
        id={`mission-note-${initial.id}`}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="A note to the class (optional) — what to focus on, due date, encouragement…"
        className={`${FIELD_CLS} w-full px-4 py-2.5 text-sm resize-y mb-4`}
        style={fieldStyle}
      />

      <div className="grid gap-4 md:grid-cols-2">
        {/* Catalog */}
        <div className="rounded-2xl p-4" style={cardStyle}>
          <p className="text-[11px] tracking-[0.18em] uppercase text-parchment/55 mb-3">
            Module catalog — tap to add
          </p>
          <div className="flex flex-wrap gap-2">
            {MODULE_CATALOG.map((m) => {
              const used = picked.has(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => add(m.id)}
                  disabled={used}
                  className="rounded-full px-3 py-1.5 text-xs transition disabled:cursor-default"
                  style={
                    used
                      ? {
                          background: `color-mix(in oklab, ${T_ACCENT} 12%, transparent)`,
                          color: T_ACCENT,
                          border: `1px solid color-mix(in oklab, ${T_ACCENT} 30%, transparent)`,
                          opacity: 0.55,
                        }
                      : { color: "var(--color-parchment)", border: "1px solid var(--color-border)" }
                  }
                >
                  {used ? (
                    <Check className="inline h-3 w-3 mr-1 -mt-px" />
                  ) : (
                    <Plus className="inline h-3 w-3 mr-1 -mt-px" />
                  )}
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ordered checklist */}
        <div className="rounded-2xl p-4" style={cardStyle}>
          <p className="text-[11px] tracking-[0.18em] uppercase text-parchment/55 mb-3">
            Checklist — in order
          </p>
          {targets.length === 0 ? (
            <p className="text-xs text-parchment/55">
              Nothing picked yet. Add modules from the catalog; students complete them in this
              order.
            </p>
          ) : (
            <div className="space-y-1.5">
              {targets.map((t, i) => (
                <div
                  key={t.moduleId}
                  className="flex items-center gap-2 rounded-lg px-3 py-2"
                  style={{
                    background: "color-mix(in oklab, var(--color-mist) 45%, transparent)",
                    border: "1px solid var(--color-border)",
                  }}
                >
                  <span className="font-ui font-semibold text-xs text-parchment/55 w-5 flex-shrink-0">
                    {i + 1}.
                  </span>
                  <span className="text-sm flex-1 min-w-0 truncate">{t.label}</span>
                  <button
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-parchment/55 hover:text-teal transition disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => move(i, 1)}
                    disabled={i === targets.length - 1}
                    className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-parchment/55 hover:text-teal transition disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setTargets((prev) => prev.filter((_, j) => j !== i))}
                    className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-parchment/55 hover:text-crimson transition"
                    aria-label="Remove"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-4">
        <button
          onClick={save}
          disabled={saving}
          className="btn-arcane btn-arcane-hover disabled:opacity-60"
        >
          {saving ? (
            "Saving…"
          ) : (
            <>
              <Check className="h-4 w-4" /> Save mission
            </>
          )}
        </button>
        {error && (
          <span
            role="alert"
            className="inline-flex items-center gap-1.5 text-xs"
            style={{ color: "var(--color-crimson)" }}
          >
            <AlertTriangle className="h-3.5 w-3.5" /> {error}
          </span>
        )}
      </div>
    </div>
  );
}

function MissionsTab({ classes, classId, setClassId, goTo, fromLesson }: TabProps) {
  const [editing, setEditing] = useState<MissionDef | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<MissionDef | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { missions, lessons, loading } = useClassAssignments(classId);

  // "Mission from this lesson": the checklist starts as the lesson's own
  // practise-with modules, linked and titled after the lesson.
  useEffect(() => {
    if (!fromLesson || loading) return;
    const lesson = lessons.find((l) => l.id === fromLesson);
    if (lesson) {
      const targets = (lesson.moduleIds ?? [])
        .map((id) => moduleById(id))
        .filter((m): m is NonNullable<typeof m> => !!m)
        .map((m) => ({ moduleId: m.id, label: m.label, practiceKey: m.practiceKey }));
      setEditing({
        id: newAssignmentId("ms"),
        title: `${lesson.title} — practice`,
        note: "",
        targets,
        createdAt: Date.now(),
        lessonId: lesson.id,
      });
    }
    goTo?.("missions");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromLesson, loading]);

  if (classes.length === 0)
    return <p className="text-sm text-parchment/60">Create a class first to compose missions.</p>;
  if (editing && classId)
    return (
      <MissionEditor
        classId={classId}
        initial={editing}
        lessons={lessons}
        onDone={() => setEditing(null)}
      />
    );

  return (
    <div>
      <ClassPills
        classes={classes}
        classId={classId}
        onPick={(id) => {
          setClassId(id);
          setEditing(null);
        }}
      />

      <button
        onClick={() =>
          setEditing({
            id: newAssignmentId("ms"),
            title: "",
            note: "",
            targets: [],
            createdAt: Date.now(),
          })
        }
        className="btn-arcane btn-arcane-hover mb-6"
      >
        <Plus className="h-4 w-4" /> New mission
      </button>

      {actionError && (
        <p role="alert" className="mb-4 text-xs text-crimson">
          {actionError}
        </p>
      )}

      {loading ? (
        <LoadingPane label="Loading missions…" />
      ) : missions.length === 0 ? (
        <AuthorEmpty
          icon={ListChecks}
          title="No missions yet"
          desc="Compose an ordered checklist of modules with a note to the class. Students tick items off automatically as they practise."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {missions.map((m) => (
            <div key={m.id} className="rounded-2xl p-5" style={cardStyle}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-ui text-base font-semibold truncate">{m.title}</h3>
                  {m.note ? (
                    <p className="text-xs text-parchment/60 mt-1 leading-relaxed">“{m.note}”</p>
                  ) : null}
                  {m.lessonId && lessons.some((l) => l.id === m.lessonId) && (
                    <div className="mt-1.5">
                      <LessonChip title={lessons.find((l) => l.id === m.lessonId)!.title} />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => setEditing(m)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                    style={{
                      color: T_ACCENT,
                      border: `1px solid color-mix(in oklab, ${T_ACCENT} 35%, transparent)`,
                    }}
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                  <button
                    onClick={() => setConfirmDelete(m)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                    style={{
                      color: "var(--color-crimson)",
                      border:
                        "1px solid color-mix(in oklab, var(--color-crimson) 35%, transparent)",
                    }}
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
              <ol className="mt-3 space-y-1">
                {m.targets.map((t, i) => (
                  <li key={t.moduleId} className="text-xs text-parchment/70">
                    <span className="font-ui font-semibold text-parchment/55 mr-1.5">{i + 1}.</span>
                    {t.label}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}

      {confirmDelete && classId && (
        <ConfirmDialog
          title="Delete this mission?"
          body={`Delete “${confirmDelete.title}”? Students will no longer see it.`}
          confirmLabel="Delete mission"
          cardStyle={DIALOG_CARD}
          onConfirm={async () => {
            setActionError(null);
            try {
              await deleteMission(classId, confirmDelete.id);
            } catch {
              setActionError("Could not delete the mission — check your connection and try again.");
            }
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

// ── Overview — the console home, the class at a glance ──────────────────────
function StatTile({
  icon: Icon,
  label,
  value,
  tone = "var(--color-emerald-elixir)",
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: React.ReactNode;
  tone?: string;
  hint?: string;
}) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{
        background: `color-mix(in oklab, ${tone} 8%, transparent)`,
        border: `1px solid color-mix(in oklab, ${tone} 25%, transparent)`,
      }}
    >
      <div className="mb-2 flex items-center gap-2">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ background: `color-mix(in oklab, ${tone} 14%, transparent)`, color: tone }}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-[11px] uppercase tracking-[0.14em] text-parchment/60">{label}</span>
      </div>
      <p className="font-ui text-3xl font-semibold leading-none tabular-nums text-spectral">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-[11px] text-parchment/55">{hint}</p>}
    </div>
  );
}

function OverviewTab({ classes, classId, setClassId }: TabProps) {
  const roster = useRoster(classId);
  const { students, loading } = useClassProfiles(roster);
  const requests = useJoinRequests(classId);
  const evidence = useClassEvidence(roster);
  // Stamp the school on legacy students so the school admin's directory sees them.
  useHealSchoolStamps(
    classes.find((c) => c.id === classId),
    students,
  );

  if (classes.length === 0)
    return <p className="text-sm text-parchment/60">Create a class first to see its overview.</p>;

  const profiles = students.map((s) => s.data);
  const today = todayKey();
  const active = activeTodayCount(profiles, today);
  const pending = requests.length + evidence.filter(isPendingReview).length;
  const mt = masteryTally(profiles);
  const masterySum = mt["not-started"] + mt.developing + mt.proficient + mt.mastered;
  const brewedToday = profiles.filter(
    (p) => starterStreakState(p?.starterStreak, today) === "today",
  ).length;
  const streaksLive = profiles.filter((p) => {
    const st = starterStreakState(p?.starterStreak, today);
    return st === "today" || st === "yesterday";
  }).length;
  const longest = profiles.reduce((m, p) => Math.max(m, p?.starterStreak?.count ?? 0), 0);
  const col = classCollectionTotals(profiles);
  const trouble = aggregateConceptTrouble(profiles).slice(0, 3);
  const idle = idleStudents(students, 7);

  // Chart tokens, not the interactive accent — the pulse bar is data-viz.
  const masterySeg = [
    { k: "mastered", label: "Mastered", color: "var(--chart-1)", n: mt.mastered },
    { k: "proficient", label: "Proficient", color: "var(--chart-2)", n: mt.proficient },
    { k: "developing", label: "Developing", color: "var(--chart-4)", n: mt.developing },
    { k: "not-started", label: "Not started", color: "var(--chart-5)", n: mt["not-started"] },
  ];

  return (
    <div className="space-y-6">
      <ClassPills classes={classes} classId={classId} onPick={setClassId} />
      {roster.length === 0 ? (
        <p className="text-sm text-parchment/55">
          No students enrolled in this class yet — share the join code from the Classes tab.
        </p>
      ) : loading ? (
        <LoadingPane label="Gathering class data…" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              icon={Users}
              label="Enrolled"
              value={roster.length}
              tone="var(--color-emerald-elixir)"
            />
            <StatTile
              icon={Flame}
              label="Active today"
              value={active}
              tone="var(--color-gold)"
              hint={`${Math.round((active / roster.length) * 100)}% of the class`}
            />
            <StatTile
              icon={Clock}
              label="Needs review"
              value={pending}
              tone={pending > 0 ? "var(--color-gold)" : "var(--color-emerald-elixir)"}
              hint={pending > 0 ? "join requests + evidence" : "all clear"}
            />
            <StatTile
              icon={FlaskConical}
              label="Compounds forged"
              value={col.compounds}
              tone="var(--color-wraith)"
              hint={`${col.cards} cards scanned`}
            />
          </div>

          <div className="rounded-2xl p-5" style={cardStyle}>
            <h3 className="font-ui text-[15px] font-semibold mb-3">Mastery pulse</h3>
            {masterySum === 0 ? (
              <p className="text-xs text-parchment/55">
                No mastery levels set yet — grade a topic in the Gradebook and it appears here.
              </p>
            ) : (
              <>
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full"
                  style={{ border: "1px solid var(--color-border)" }}
                >
                  {masterySeg
                    .filter((s) => s.n > 0)
                    .map((s) => (
                      <span
                        key={s.k}
                        style={{ width: `${(s.n / masterySum) * 100}%`, background: s.color }}
                      >
                        <span className="sr-only">
                          {s.label}: {s.n} of {masterySum}
                        </span>
                      </span>
                    ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                  {masterySeg.map((s) => (
                    <span
                      key={s.k}
                      className="inline-flex items-center gap-1.5 text-[11px] text-parchment/70"
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{" "}
                      {s.label} <span className="font-ui font-bold text-spectral">{s.n}</span>
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl p-5" style={cardStyle}>
              <h3 className="font-ui text-[15px] font-semibold mb-3 inline-flex items-center gap-2">
                <Flame className="h-4 w-4 text-gold" /> Daily starters
              </h3>
              <div className="space-y-1.5 text-sm">
                <p className="flex justify-between">
                  <span className="text-parchment/60">Completed today</span>{" "}
                  <span className="font-ui font-bold tabular-nums">
                    {brewedToday}/{roster.length}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span className="text-parchment/60">Active streaks</span>{" "}
                  <span className="font-ui font-bold tabular-nums text-gold">{streaksLive}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-parchment/60">Longest streak</span>{" "}
                  <span className="font-ui font-bold">
                    {longest} day{longest === 1 ? "" : "s"}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl p-5" style={cardStyle}>
              <h3 className="font-ui text-[15px] font-semibold mb-3 inline-flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-gold" /> Needs attention
              </h3>
              {trouble.length === 0 && idle.length === 0 ? (
                <p className="text-xs text-parchment/55">
                  Nothing flagged — no overdue reviews and everyone's been active this week.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {trouble.length > 0 && (
                    <div>
                      <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-parchment/55">
                        Struggling concepts
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {trouble.map((t) => {
                          const hit = conceptById(t.conceptId);
                          return (
                            <span
                              key={t.conceptId}
                              className="rounded-full px-2.5 py-1 text-[11px]"
                              style={{
                                background:
                                  "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
                                border:
                                  "1px solid color-mix(in oklab, var(--color-crimson) 28%, transparent)",
                              }}
                            >
                              {hit?.concept.title ?? prettyId(t.conceptId)}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {idle.length > 0 && (
                    <div>
                      <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-parchment/55">
                        Quiet 7+ days
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {idle.slice(0, 8).map((s) => (
                          <span
                            key={s.uid}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-parchment/70"
                            style={{ border: "1px solid var(--color-border)" }}
                          >
                            <UserX className="h-3 w-3" /> {s.name ?? "Student"}
                          </span>
                        ))}
                        {idle.length > 8 && (
                          <span className="self-center text-[11px] text-parchment/55">
                            +{idle.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Daily Starters — streak oversight (engagement, never a grade) ───────────
const STARTERS_PAGE = 15;

function StartersTab({ classes, classId, setClassId }: TabProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const roster = useRoster(classId);
  const { students, loading } = useClassProfiles(roster);

  if (classes.length === 0)
    return (
      <p className="text-sm text-parchment/60">
        Create a class first to see daily-starter engagement.
      </p>
    );

  const today = todayKey();
  const rows = students
    .map((s) => ({
      s,
      streak: s.data?.starterStreak,
      state: starterStreakState(s.data?.starterStreak, today),
      last: s.data?.starterHistory?.[0],
    }))
    .sort((a, b) => (b.streak?.count ?? 0) - (a.streak?.count ?? 0));
  const brewedToday = rows.filter((r) => r.state === "today").length;
  const live = rows.filter((r) => r.state === "today" || r.state === "yesterday").length;
  const longest = rows.reduce((m, r) => Math.max(m, r.streak?.count ?? 0), 0);

  const STATE_META: Record<StreakState, { label: string; color: string }> = {
    today: { label: "Completed today", color: "var(--color-emerald-elixir)" },
    yesterday: { label: "Due today", color: "var(--color-gold)" },
    lapsed: { label: "Lapsed", color: "var(--color-crimson)" },
    none: {
      label: "Not started",
      color: "color-mix(in oklab, var(--color-parchment) 55%, transparent)",
    },
  };

  const q = search.trim().toLowerCase();
  const filtered = q ? rows.filter((r) => (r.s.name ?? "").toLowerCase().includes(q)) : rows;
  const totalPages = Math.max(1, Math.ceil(filtered.length / STARTERS_PAGE));
  const cur = Math.min(page, totalPages);
  const pageRows = filtered.slice((cur - 1) * STARTERS_PAGE, cur * STARTERS_PAGE);

  return (
    <div className="space-y-6">
      <ClassPills
        classes={classes}
        classId={classId}
        onPick={(id) => {
          setClassId(id);
          setSearch("");
          setPage(1);
        }}
      />
      {roster.length === 0 ? (
        <p className="text-sm text-parchment/55">No students enrolled in this class yet.</p>
      ) : loading ? (
        <LoadingPane label="Gathering streaks…" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              icon={Flame}
              label="Completed today"
              value={`${brewedToday}/${roster.length}`}
              tone="var(--color-emerald-elixir)"
            />
            <StatTile icon={Flame} label="Active streaks" value={live} tone="var(--color-gold)" />
            <StatTile
              icon={Award}
              label="Longest streak"
              value={`${longest}d`}
              tone="var(--color-wraith)"
            />
          </div>
          <p className="-mb-2 text-xs text-parchment/55">
            Engagement only — the daily starter is never a grade.
          </p>
          {rows.length > STARTERS_PAGE && (
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search students"
              placeholder="Search students…"
              className={`${FIELD_CLS} w-full max-w-xs px-3 py-2 text-xs`}
              style={fieldStyle}
            />
          )}
          <div
            className="overflow-hidden rounded-2xl"
            style={{ border: "1px solid var(--color-border)" }}
          >
            <div className="overflow-x-auto">
              <table
                className="w-full text-left"
                style={{ minWidth: "560px", borderCollapse: "collapse" }}
              >
                <thead>
                  <tr
                    style={{
                      background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
                    }}
                  >
                    <th className="px-4 py-3 text-[11px] font-normal text-parchment/55">Student</th>
                    <th className="px-3 py-3 text-right text-[11px] font-normal text-parchment/55 tabular-nums">
                      Last score
                    </th>
                    <th className="px-3 py-3 text-right text-[11px] font-normal text-parchment/55 tabular-nums">
                      Streak
                    </th>
                    <th className="px-3 py-3 text-right text-[11px] font-normal text-parchment/55 tabular-nums">
                      Best
                    </th>
                    <th className="px-4 py-3 text-right text-[11px] font-normal text-parchment/55">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ s, streak, state, last }) => {
                    const m = STATE_META[state];
                    return (
                      <tr
                        key={s.uid}
                        style={{
                          borderTop: "1px solid var(--color-border)",
                          background:
                            "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
                        }}
                      >
                        <td className="max-w-[14rem] truncate px-4 py-2.5 font-ui text-sm font-semibold">
                          {s.name ?? "Student"}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs tabular-nums text-parchment/70">
                          {last ? `${last.score}/${last.outOf}` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className="inline-flex items-center gap-1 text-sm tabular-nums"
                            style={{ color: m.color }}
                          >
                            <Flame aria-hidden className="h-3.5 w-3.5" /> {streak?.count ?? 0}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs tabular-nums text-parchment/70">
                          {streak?.best ?? streak?.count ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px]"
                            style={{
                              color: m.color,
                              background: `color-mix(in oklab, ${m.color} 12%, transparent)`,
                            }}
                          >
                            {m.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {pageRows.length === 0 && (
                    <tr style={{ borderTop: "1px solid var(--color-border)" }}>
                      <td colSpan={5} className="px-4 py-3 text-xs text-parchment/55">
                        No students match "{search}".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <TPager total={filtered.length} page={cur} pageSize={STARTERS_PAGE} onPage={setPage} />
        </>
      )}
    </div>
  );
}

// ── Collections — Grimoire & Compound Codex oversight ───────────────────────
const COLLECTIONS_PAGE = 15;

function CollectionsTab({ classes, classId, setClassId }: TabProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const roster = useRoster(classId);
  const { students, loading } = useClassProfiles(roster);

  if (classes.length === 0)
    return <p className="text-sm text-parchment/60">Create a class first to see collections.</p>;

  const profiles = students.map((s) => s.data);
  const col = classCollectionTotals(profiles);
  const top = topForgedCompounds(profiles, 10);
  const rows = students
    .map((s) => ({
      s,
      cards: s.data?.grimoire?.length ?? 0,
      compounds: s.data?.compounds?.length ?? 0,
      forged: s.data?.forged?.length ?? 0,
    }))
    .sort((a, b) => b.compounds + b.cards - (a.compounds + a.cards));

  const q = search.trim().toLowerCase();
  const filtered = q ? rows.filter((r) => (r.s.name ?? "").toLowerCase().includes(q)) : rows;
  const totalPages = Math.max(1, Math.ceil(filtered.length / COLLECTIONS_PAGE));
  const cur = Math.min(page, totalPages);
  const pageRows = filtered.slice((cur - 1) * COLLECTIONS_PAGE, cur * COLLECTIONS_PAGE);

  return (
    <div className="space-y-6">
      <ClassPills
        classes={classes}
        classId={classId}
        onPick={(id) => {
          setClassId(id);
          setSearch("");
          setPage(1);
        }}
      />
      {roster.length === 0 ? (
        <p className="text-sm text-parchment/55">No students enrolled in this class yet.</p>
      ) : loading ? (
        <LoadingPane label="Gathering collections…" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              icon={BookMarked}
              label="Cards scanned"
              value={col.cards}
              tone="var(--color-emerald-elixir)"
            />
            <StatTile
              icon={FlaskConical}
              label="Compounds forged"
              value={col.compounds}
              tone="var(--color-gold)"
            />
            <StatTile
              icon={Sparkles}
              label="Forged variants"
              value={col.forged}
              tone="var(--color-wraith)"
            />
          </div>

          {top.length > 0 && (
            <div className="rounded-2xl p-5" style={cardStyle}>
              <h3 className="font-ui text-[15px] font-semibold mb-3">Most-forged compounds</h3>
              <div className="flex flex-wrap gap-2">
                {top.map((t) => (
                  <span
                    key={t.formula}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px]"
                    style={{
                      background: "color-mix(in oklab, var(--color-gold) 10%, transparent)",
                      border: "1px solid color-mix(in oklab, var(--color-gold) 28%, transparent)",
                    }}
                  >
                    <span className="font-ui font-bold text-spectral">{t.formula}</span>
                    <span className="text-parchment/60">×{t.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {rows.length > COLLECTIONS_PAGE && (
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Search students"
              placeholder="Search students…"
              className={`${FIELD_CLS} w-full max-w-xs px-3 py-2 text-xs`}
              style={fieldStyle}
            />
          )}
          <div
            className="overflow-hidden rounded-2xl"
            style={{ border: "1px solid var(--color-border)" }}
          >
            <div className="overflow-x-auto">
              <table
                className="w-full text-left"
                style={{ minWidth: "480px", borderCollapse: "collapse" }}
              >
                <thead>
                  <tr
                    style={{
                      background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
                    }}
                  >
                    <th className="px-4 py-3 text-[11px] font-normal text-parchment/55">Student</th>
                    <th className="px-3 py-3 text-right text-[11px] font-normal text-parchment/55 tabular-nums">
                      Cards
                    </th>
                    <th className="px-3 py-3 text-right text-[11px] font-normal text-parchment/55 tabular-nums">
                      Compounds
                    </th>
                    <th className="px-4 py-3 text-right text-[11px] font-normal text-parchment/55 tabular-nums">
                      Forged
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ s, cards, compounds, forged }) => (
                    <tr
                      key={s.uid}
                      style={{
                        borderTop: "1px solid var(--color-border)",
                        background:
                          "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
                      }}
                    >
                      <td className="max-w-[14rem] truncate px-4 py-2.5 font-ui text-sm font-semibold">
                        {s.name ?? "Student"}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums text-parchment/70">
                        {cards}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums text-parchment/70">
                        {compounds}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs tabular-nums text-parchment/70">
                        {forged}
                      </td>
                    </tr>
                  ))}
                  {pageRows.length === 0 && (
                    <tr style={{ borderTop: "1px solid var(--color-border)" }}>
                      <td colSpan={4} className="px-4 py-3 text-xs text-parchment/55">
                        No students match "{search}".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <TPager total={filtered.length} page={cur} pageSize={COLLECTIONS_PAGE} onPage={setPage} />
        </>
      )}
    </div>
  );
}

// ── Bulletin — notices the class sees on their Assignments page ─────────────
function BulletinTab({ classes, classId, setClassId }: TabProps) {
  const { announcements, loading } = useClassAssignments(classId);
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [posting, setPosting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AnnouncementDef | null>(null);

  if (classes.length === 0)
    return <p className="text-sm text-parchment/60">Create a class first to post notices.</p>;

  const post = async () => {
    if (!classId || !body.trim()) return;
    setPosting(true);
    setActionError(null);
    try {
      await saveAnnouncement(classId, {
        id: newAssignmentId("an"),
        body: body.trim(),
        pinned,
        createdAt: Date.now(),
      });
      setBody("");
      setPinned(false);
    } catch {
      setActionError("Could not post the notice — check your connection and try again.");
    }
    setPosting(false);
  };
  const togglePin = async (a: AnnouncementDef) => {
    if (!classId) return;
    setActionError(null);
    try {
      await saveAnnouncement(classId, { ...a, pinned: !a.pinned });
    } catch {
      setActionError("Could not update the notice — check your connection and try again.");
    }
  };

  return (
    <div>
      <ClassPills classes={classes} classId={classId} onPick={setClassId} />
      <div className="mb-6 rounded-2xl p-4" style={cardStyle}>
        <label htmlFor="bulletin-body" className="mb-1.5 block text-[11px] text-parchment/60">
          Notice to the class
        </label>
        <textarea
          id="bulletin-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="Post a notice to the class — a reminder, a nudge, a word of encouragement. Students see it on their My Class page."
          className={`${FIELD_CLS} w-full resize-y px-3 py-2.5 text-sm`}
          style={fieldStyle}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-parchment/70">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              style={{ accentColor: T_ACCENT }}
            />{" "}
            <Pin className="h-3.5 w-3.5" /> Pin to top
          </label>
          <button
            onClick={post}
            disabled={posting || !body.trim()}
            className="btn-arcane btn-arcane-hover ml-auto disabled:opacity-60"
          >
            {posting ? (
              "Posting…"
            ) : (
              <>
                <Megaphone className="h-4 w-4" /> Post notice
              </>
            )}
          </button>
        </div>
        {actionError && (
          <p role="alert" className="mt-2 text-xs text-crimson">
            {actionError}
          </p>
        )}
      </div>

      {loading ? (
        <LoadingPane label="Loading notices…" />
      ) : announcements.length === 0 ? (
        <AuthorEmpty
          icon={Megaphone}
          title="No notices yet"
          desc="Post a notice and the whole class sees it on their My Class page — pinned notices stay on top."
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="rounded-2xl p-4" style={cardStyle}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {a.pinned && (
                    <span className="mb-1 inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-gold">
                      <Pin className="h-3 w-3" /> Pinned
                    </span>
                  )}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-parchment">
                    {a.body}
                  </p>
                  <p className="mt-1.5 text-[11px] text-parchment/55">
                    {fmtDate(a.createdAt)} ·{" "}
                    {new Date(a.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-2">
                  <button
                    onClick={() => togglePin(a)}
                    aria-pressed={!!a.pinned}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                    style={{
                      color: a.pinned ? "var(--color-gold)" : "var(--color-parchment)",
                      border: `1px solid ${a.pinned ? "color-mix(in oklab, var(--color-gold) 35%, transparent)" : "var(--color-border)"}`,
                    }}
                  >
                    <Pin className="h-3 w-3" /> {a.pinned ? "Unpin" : "Pin"}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(a)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                    style={{
                      color: "var(--color-crimson)",
                      border:
                        "1px solid color-mix(in oklab, var(--color-crimson) 35%, transparent)",
                    }}
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {confirmDelete && classId && (
        <ConfirmDialog
          title="Delete this notice?"
          body="Students will no longer see it on their My Class page."
          confirmLabel="Delete notice"
          cardStyle={DIALOG_CARD}
          onConfirm={async () => {
            setActionError(null);
            try {
              await deleteAnnouncement(classId, confirmDelete.id);
            } catch {
              setActionError("Could not delete the notice — check your connection and try again.");
            }
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

// ── Lessons — the teacher's own teaching material, posted to the class ──────
// Separate from AlcheMix's modules (reviewer 2026-11-28): a title, the lesson
// text, outside links (slides, videos, DepEd PDFs) and the AlcheMix modules to
// practise with it. Lands on the student's My Class page.
const BLANK_LINK = (): LessonLink => ({ label: "", url: "" });

function LessonsTab({ classes, classId, setClassId, goTo }: TabProps) {
  const { lessons, quizzes, missions, loading } = useClassAssignments(classId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [links, setLinks] = useState<LessonLink[]>([]);
  const [moduleIds, setModuleIds] = useState<string[]>([]);
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LessonDef | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  if (classes.length === 0)
    return <p className="text-sm text-parchment/60">Create a class first to post lessons.</p>;

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setLinks([]);
    setModuleIds([]);
    setPinned(false);
    setActionError(null);
  };
  const startEdit = (l: LessonDef) => {
    setEditingId(l.id);
    setTitle(l.title);
    setBody(l.body);
    setLinks(l.links?.length ? l.links.map((x) => ({ ...x })) : []);
    setModuleIds(l.moduleIds ?? []);
    setPinned(!!l.pinned);
    setActionError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const toggleModule = (id: string) =>
    setModuleIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const setLink = (i: number, patch: Partial<LessonLink>) =>
    setLinks((cur) => cur.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = async () => {
    if (!classId) return;
    const problem = validateLesson(title, body, links);
    if (problem) {
      setActionError(problem);
      return;
    }
    setSaving(true);
    setActionError(null);
    const existing = editingId ? lessons.find((l) => l.id === editingId) : null;
    try {
      await saveLesson(classId, {
        id: existing?.id ?? newAssignmentId("ls"),
        title,
        body,
        links,
        moduleIds,
        pinned,
        createdAt: existing?.createdAt ?? Date.now(),
      });
      resetForm();
    } catch {
      setActionError("Could not save the lesson — check your connection and try again.");
    }
    setSaving(false);
  };
  const togglePin = async (l: LessonDef) => {
    if (!classId) return;
    setActionError(null);
    try {
      await saveLesson(classId, { ...l, pinned: !l.pinned });
    } catch {
      setActionError("Could not update the lesson — check your connection and try again.");
    }
  };

  return (
    <div>
      <ClassPills classes={classes} classId={classId} onPick={setClassId} />

      {/* Composer */}
      <div ref={formRef} className="mb-6 rounded-2xl p-4 sm:p-5" style={cardStyle}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="font-ui text-[13px] font-semibold text-spectral">
            {editingId ? "Edit lesson" : "Post a lesson"}
          </p>
          {editingId && (
            <button
              onClick={resetForm}
              className="text-[11px] text-parchment/60 transition hover:text-spectral"
            >
              Cancel edit
            </button>
          )}
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="lesson-title" className="mb-1.5 block text-[11px] text-parchment/60">
              Title
            </label>
            <input
              id="lesson-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Week 3 — Ionic vs covalent bonding"
              className={`${FIELD_CLS} w-full px-3 py-2.5 text-sm`}
              style={fieldStyle}
            />
          </div>
          <div>
            <label htmlFor="lesson-body" className="mb-1.5 block text-[11px] text-parchment/60">
              Lesson
            </label>
            <textarea
              id="lesson-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={7}
              placeholder="Write the lesson here — notes, the key ideas, what to read before class, homework. Leave a blank line between paragraphs."
              className={`${FIELD_CLS} w-full resize-y px-3 py-2.5 text-sm`}
              style={fieldStyle}
            />
          </div>

          {/* Outside links */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] text-parchment/60">Resources (links)</span>
              <button
                type="button"
                onClick={() => setLinks((cur) => [...cur, BLANK_LINK()])}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal transition hover:text-spectral"
              >
                <Plus className="h-3 w-3" /> Add link
              </button>
            </div>
            {links.length === 0 ? (
              <p className="text-[11px] text-parchment/45">
                A slide deck, a video, a DepEd module PDF — anything with a web address.
              </p>
            ) : (
              <div className="space-y-2">
                {links.map((l, i) => (
                  <div key={i} className="flex flex-col gap-2 sm:flex-row">
                    <input
                      value={l.label}
                      onChange={(e) => setLink(i, { label: e.target.value })}
                      placeholder="Label (e.g. Slides)"
                      aria-label={`Link ${i + 1} label`}
                      className={`${FIELD_CLS} px-3 py-2 text-sm sm:w-44`}
                      style={fieldStyle}
                    />
                    <input
                      value={l.url}
                      onChange={(e) => setLink(i, { url: e.target.value })}
                      placeholder="https://…"
                      aria-label={`Link ${i + 1} address`}
                      className={`${FIELD_CLS} min-w-0 flex-1 px-3 py-2 text-sm`}
                      style={fieldStyle}
                    />
                    <button
                      type="button"
                      onClick={() => setLinks((cur) => cur.filter((_, j) => j !== i))}
                      aria-label="Remove link"
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-parchment/55 transition hover:text-crimson"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AlcheMix modules to practise with */}
          <div>
            <p className="mb-1.5 text-[11px] text-parchment/60">
              Practise with these AlcheMix modules{" "}
              <span className="text-parchment/40">(optional — students get a one-tap link)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MODULE_CATALOG.map((m) => {
                const on = moduleIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleModule(m.id)}
                    aria-pressed={on}
                    className="rounded-full px-2.5 py-1 text-[11px] font-medium transition"
                    style={
                      on
                        ? {
                            color: "var(--color-emerald-elixir)",
                            background:
                              "color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent)",
                            border:
                              "1px solid color-mix(in oklab, var(--color-emerald-elixir) 40%, transparent)",
                          }
                        : {
                            color: "var(--color-parchment)",
                            border: "1px solid var(--color-border)",
                          }
                    }
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-parchment/70">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                style={{ accentColor: T_ACCENT }}
              />{" "}
              <Pin className="h-3.5 w-3.5" /> Pin to top
            </label>
            <button
              onClick={save}
              disabled={saving || !title.trim()}
              className="btn-arcane btn-arcane-hover ml-auto disabled:opacity-60"
            >
              {saving ? (
                "Saving…"
              ) : editingId ? (
                <>
                  <Check className="h-4 w-4" /> Save changes
                </>
              ) : (
                <>
                  <BookOpenText className="h-4 w-4" /> Post lesson
                </>
              )}
            </button>
          </div>
          {actionError && (
            <p role="alert" className="text-xs text-crimson">
              {actionError}
            </p>
          )}
        </div>
      </div>

      {/* Posted lessons */}
      {loading ? (
        <LoadingPane label="Loading lessons…" />
      ) : lessons.length === 0 ? (
        <AuthorEmpty
          icon={BookOpenText}
          title="No lessons yet"
          desc="Post a lesson and the class sees it on their My Class page — with your links and the modules to practise."
        />
      ) : (
        <div className="space-y-3">
          {lessons.map((l) => {
            const mods = (l.moduleIds ?? []).map((id) => moduleById(id)?.label).filter(Boolean);
            return (
              <div key={l.id} className="rounded-2xl p-4" style={cardStyle}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {l.pinned && (
                      <span className="mb-1 inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-gold">
                        <Pin className="h-3 w-3" /> Pinned
                      </span>
                    )}
                    <h3 className="font-ui text-[15px] font-semibold text-spectral">{l.title}</h3>
                    {l.body && (
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-parchment">
                        {l.body}
                      </p>
                    )}
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-parchment/55">
                      <span>{fmtDate(l.createdAt)}</span>
                      {(l.links?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="h-3 w-3" /> {l.links!.length}{" "}
                          {l.links!.length === 1 ? "link" : "links"}
                        </span>
                      )}
                      {mods.length > 0 && <span>Practise: {mods.join(", ")}</span>}
                    </p>
                    {/* Assignments built from this lesson, and the two ways to add one. */}
                    {(() => {
                      const linked = assignmentsForLesson(l.id, quizzes, missions);
                      const names = [
                        ...linked.quizzes.map((q) => `Quiz “${q.title}”`),
                        ...linked.missions.map((m) => `Mission “${m.title}”`),
                      ];
                      return (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-parchment/10 pt-3">
                          <span className="text-[11px] text-parchment/55">
                            {names.length
                              ? `Assignments from this lesson: ${names.join(" · ")}`
                              : "No assignment built from this lesson yet."}
                          </span>
                          <span className="ml-auto flex flex-wrap gap-2">
                            <button
                              onClick={() => goTo?.("quizzes", l.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                              style={{
                                color: T_ACCENT,
                                border: `1px solid color-mix(in oklab, ${T_ACCENT} 35%, transparent)`,
                              }}
                            >
                              <Layers className="h-3 w-3" /> Quiz from this lesson
                            </button>
                            <button
                              onClick={() => goTo?.("missions", l.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                              style={{
                                color: T_ACCENT,
                                border: `1px solid color-mix(in oklab, ${T_ACCENT} 35%, transparent)`,
                              }}
                            >
                              <ListChecks className="h-3 w-3" /> Mission from this lesson
                            </button>
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                  <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2">
                    <button
                      onClick={() => startEdit(l)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                      style={{
                        color: "var(--color-parchment)",
                        border: "1px solid var(--color-border)",
                      }}
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      onClick={() => togglePin(l)}
                      aria-pressed={!!l.pinned}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                      style={{
                        color: l.pinned ? "var(--color-gold)" : "var(--color-parchment)",
                        border: `1px solid ${l.pinned ? "color-mix(in oklab, var(--color-gold) 35%, transparent)" : "var(--color-border)"}`,
                      }}
                    >
                      <Pin className="h-3 w-3" /> {l.pinned ? "Unpin" : "Pin"}
                    </button>
                    <button
                      onClick={() => setConfirmDelete(l)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition hover:brightness-110"
                      style={{
                        color: "var(--color-crimson)",
                        border:
                          "1px solid color-mix(in oklab, var(--color-crimson) 35%, transparent)",
                      }}
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmDelete && classId && (
        <ConfirmDialog
          title="Delete this lesson?"
          body="Students will no longer see it on their My Class page."
          confirmLabel="Delete lesson"
          cardStyle={DIALOG_CARD}
          onConfirm={async () => {
            setActionError(null);
            try {
              await deleteLesson(classId, confirmDelete.id);
              if (editingId === confirmDelete.id) resetForm();
            } catch {
              setActionError("Could not delete the lesson — check your connection and try again.");
            }
          }}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

/**
 * Hover name label for the console rail (owner, 2026-12-01: "when hovered I
 * need labels"). The rail scrolls (`overflow-y-auto`), and any overflow value
 * clips absolutely-positioned children on BOTH axes — so a chip rendered
 * inside the rail to its right was never visible. The label is therefore ONE
 * fixed-position element rendered as the rail's sibling, placed next to
 * whichever item is hovered or focused.
 */
function useRailLabel() {
  const [chip, setChip] = useState<{ label: string; x: number; y: number } | null>(null);
  const show = (label: string, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setChip({ label, x: r.right + 12, y: r.top + r.height / 2 });
  };
  const bind = (label: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => show(label, e.currentTarget),
    onFocus: (e: React.FocusEvent<HTMLElement>) => show(label, e.currentTarget),
    onMouseLeave: () => setChip(null),
    onBlur: () => setChip(null),
  });
  const node = chip ? (
    <span
      aria-hidden
      className="glass-strong pointer-events-none fixed z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium text-spectral md:block"
      style={{ left: chip.x, top: chip.y }}
    >
      {chip.label}
    </span>
  ) : null;
  return { bind, node };
}

/** Mobile bottom sheet for the overflow sections — a real dialog: Escape
 *  closes it, focus moves inside on open, and Tab wraps within it. */
function MoreSheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    root?.querySelector<HTMLElement>("button, [href]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>("button, [href]")).filter(
        (el) => !el.hasAttribute("disabled"),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="md:hidden">
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="More sections"
        className="glass-strong sheet-up fixed bottom-[5rem] inset-x-3 z-50 rounded-2xl p-2.5 pb-3"
      >
        {children}
      </div>
    </div>
  );
}

function TeacherConsole() {
  const { uid, profile } = useUserProfile();
  const navigate = useNavigate();
  // Tab lives in the URL (?tab=…): refresh keeps your place, Back works.
  const { tab: tabParam, lesson: lessonParam } = Route.useSearch();
  const tab: TeacherTab = tabParam ?? "overview";
  // The mobile "More" sheet (the tabs past the five that fit the bottom bar).
  const [moreOpen, setMoreOpen] = useState(false);
  const setTab = (t: TeacherTab, lesson?: string) => {
    void navigate({
      to: "/teacher",
      search: { ...(t === "overview" ? {} : { tab: t }), ...(lesson ? { lesson } : {}) },
      ...(lesson ? {} : { replace: !!lessonParam }),
    });
    setMoreOpen(false);
  };
  const { classes, loading: classesLoading } = useTeacherClasses(uid);

  // The selected class is owned here so it survives tab switches and stays in
  // sync once classes arrive async (or the current one is archived/removed).
  const [classId, setClassId] = useState<string | null>(null);
  useEffect(() => {
    const active = classes.filter((c) => !c.archived);
    if (classId === null || !active.some((c) => c.id === classId)) {
      setClassId(active[0]?.id ?? null);
    }
  }, [classes, classId]);

  // Full section list — order doubles as the desktop rail order. `primary`
  // marks the four that sit directly in the mobile bottom bar (the rest live
  // behind "More"), mirroring the student shell's bottom-nav density.
  const TABS = [
    { key: "overview", label: "Overview", short: "Overview", icon: LayoutDashboard, primary: true },
    { key: "classes", label: "Classes", short: "Classes", icon: Users, primary: true },
    { key: "gradebook", label: "Gradebook", short: "Grades", icon: ClipboardCheck, primary: true },
    { key: "matrix", label: "Performance", short: "Stats", icon: TrendingUp, primary: true },
    { key: "starters", label: "Daily starters", short: "Starters", icon: Flame, primary: false },
    { key: "collections", label: "Collections", short: "Cards", icon: BookMarked, primary: false },
    { key: "evidence", label: "Evidence", short: "Evidence", icon: ScanSearch, primary: false },
    { key: "quizzes", label: "Quiz builder", short: "Quizzes", icon: Layers, primary: false },
    { key: "missions", label: "Missions", short: "Missions", icon: ListChecks, primary: false },
    { key: "lessons", label: "Lessons", short: "Lessons", icon: BookOpenText, primary: false },
    { key: "bulletin", label: "Bulletin", short: "Bulletin", icon: Megaphone, primary: false },
  ] as const;

  const primaryTabs = TABS.filter((t) => t.primary);
  const overflowTabs = TABS.filter((t) => !t.primary);
  const inMore = overflowTabs.some((t) => t.key === tab);

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/" });
  };

  const activeClasses = classes.filter((c) => !c.archived);

  const rail = useRailLabel();
  return (
    <div
      className="grimoire-display bg-arcane min-h-screen text-spectral"
      style={{
        // Data-viz palette — charts draw from these five, never from the
        // interactive accent (same token block as the school console).
        ["--chart-1" as string]: "var(--color-teal)",
        ["--chart-2" as string]: "var(--color-gold)",
        ["--chart-3" as string]: "var(--color-amber-scry)",
        ["--chart-4" as string]: "var(--color-wraith)",
        ["--chart-5" as string]: "color-mix(in oklab, var(--color-parchment) 45%, transparent)",
      }}
    >
      <ArcaneField />

      {/* ── Desktop rail — the console's only chrome, like the student side ── */}
      <nav
        aria-label="Console sections"
        className="glass-strong scroll-slim hidden md:flex fixed left-3 top-1/2 z-40 max-h-[calc(100vh-4rem)] -translate-y-1/2 flex-col items-center gap-1 overflow-y-auto overflow-x-hidden rounded-2xl p-1.5"
      >
        <Link
          to="/"
          aria-label="AlcheMix home"
          className="group relative flex h-11 w-10 flex-shrink-0 items-center justify-center"
          {...rail.bind("AlcheMix · Educator")}
        >
          <img src="/images/logo-outline.png" alt="" className="h-7 w-7 object-contain" />
        </Link>

        <div
          className="my-1 h-px w-6 flex-shrink-0"
          style={{ background: "var(--color-border)" }}
        />

        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-label={t.label}
              className="group relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-teal/10"
              {...rail.bind(t.label)}
              style={{
                color: active ? "var(--color-emerald-elixir)" : "var(--color-parchment)",
                background: active
                  ? "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)"
                  : undefined,
              }}
            >
              <t.icon className="h-[18px] w-[18px]" />
            </button>
          );
        })}

        <div
          className="my-1 h-px w-6 flex-shrink-0"
          style={{ background: "var(--color-border)" }}
        />

        <div className="group relative flex-shrink-0" {...rail.bind("Theme")}>
          <ThemeToggle className="!h-10 !w-10 !rounded-xl !border-0 !bg-transparent" />
        </div>
        <button
          onClick={handleSignOut}
          aria-label="Sign out"
          className="group relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-parchment/60 transition-colors hover:bg-crimson/10 hover:text-crimson"
          {...rail.bind("Sign out")}
        >
          <LogOut className="h-4 w-4" />
        </button>
      </nav>
      {rail.node}

      {/* ── Mobile top bar ── */}
      <header className="glass-strong md:hidden fixed top-2 inset-x-2 z-40 flex h-14 items-center justify-between rounded-2xl px-4">
        <Link to="/" className="flex items-center gap-2">
          <img src="/images/logo-outline.png" alt="" className="h-7 w-7 object-contain" />
          <span className="font-ui text-sm font-medium tracking-[0.12em]">
            AlcheMix <span className="text-teal">Educator</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle className="!h-8 !w-8" />
          <button
            onClick={handleSignOut}
            aria-label="Sign out"
            className="flex h-8 w-8 items-center justify-center rounded-full text-parchment/60 transition-colors hover:bg-crimson/10 hover:text-crimson"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <div className="relative z-10 px-5 pt-20 pb-28 md:pl-24 md:pr-8 md:pt-10 md:pb-12">
        <div className="mx-auto max-w-6xl">
          <PageHeader
            home="/teacher"
            hideNav
            eyebrow={`Educator console${profile?.displayName ? ` · ${profile.displayName}` : ""}`}
            title={TABS.find((t) => t.key === tab)?.label ?? "Overview"}
            subtitle="Set up classes, enrol students with a join code, and grade their progress."
            icon={GraduationCap}
          />

          {classesLoading ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center justify-center gap-3 rounded-2xl py-16"
              style={cardStyle}
            >
              <FlaskMark size={56} />
              <p className="text-xs text-parchment/60">Loading your classes…</p>
            </div>
          ) : (
            <>
              {/* Working tabs see only active classes; the Classes tab manages
                  archived ones too. */}
              {tab === "overview" && (
                <OverviewTab classes={activeClasses} classId={classId} setClassId={setClassId} />
              )}
              {tab === "classes" && (
                <ClassesTab
                  teacherId={uid ?? ""}
                  teacherName={profile?.displayName ?? profile?.email ?? null}
                  schoolId={profile?.schoolId ?? null}
                  classes={classes}
                />
              )}
              {tab === "gradebook" && <WeightedGradebook classes={activeClasses} />}
              {tab === "matrix" && (
                <MatrixTab classes={activeClasses} classId={classId} setClassId={setClassId} />
              )}
              {tab === "starters" && (
                <StartersTab classes={activeClasses} classId={classId} setClassId={setClassId} />
              )}
              {tab === "collections" && (
                <CollectionsTab classes={activeClasses} classId={classId} setClassId={setClassId} />
              )}
              {tab === "evidence" && (
                <EvidenceTab classes={activeClasses} classId={classId} setClassId={setClassId} />
              )}
              {tab === "quizzes" && (
                <QuizBuilderTab
                  classes={activeClasses}
                  classId={classId}
                  setClassId={setClassId}
                  goTo={setTab}
                  fromLesson={lessonParam}
                />
              )}
              {tab === "missions" && (
                <MissionsTab
                  classes={activeClasses}
                  classId={classId}
                  setClassId={setClassId}
                  goTo={setTab}
                  fromLesson={lessonParam}
                />
              )}
              {tab === "lessons" && (
                <LessonsTab
                  classes={activeClasses}
                  classId={classId}
                  setClassId={setClassId}
                  goTo={setTab}
                />
              )}
              {tab === "bulletin" && (
                <BulletinTab classes={activeClasses} classId={classId} setClassId={setClassId} />
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Mobile "More" sheet — the overflow sections, as a bottom sheet
          (mirrors the student shell's chapter sheet) ── */}
      {moreOpen && (
        <MoreSheet onClose={() => setMoreOpen(false)}>
          <p className="px-2.5 pb-1 pt-2 text-[11px] uppercase tracking-[0.16em] text-parchment/55">
            More sections
          </p>
          <ul className="grid grid-cols-2 gap-x-1 gap-y-0.5">
            {overflowTabs.map((t, i) => {
              const active = tab === t.key;
              return (
                <li key={t.key} className="orb-in" style={{ animationDelay: `${i * 18}ms` }}>
                  <button
                    onClick={() => setTab(t.key)}
                    className="group flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5"
                    style={{
                      color: active ? "var(--color-emerald-elixir)" : "var(--color-spectral)",
                      background: active
                        ? "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)"
                        : undefined,
                    }}
                  >
                    <span className={`orb-rune h-8 w-8 ${active ? "orb-rune-active" : ""}`}>
                      <t.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 truncate text-[12px] font-medium">{t.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </MoreSheet>
      )}

      {/* ── Mobile section bar — the desktop rail, laid flat (mirrors the
          student shell's bottom tab nav). Five slots: four primary + More. ── */}
      <nav
        aria-label="Console sections"
        className="glass-strong md:hidden fixed bottom-2 inset-x-2 z-50 flex h-16 items-stretch justify-around overflow-hidden rounded-2xl"
      >
        {primaryTabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-label={t.label}
              aria-current={active ? "page" : undefined}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 transition-colors"
              style={{ color: active ? "var(--color-emerald-elixir)" : "var(--color-parchment)" }}
            >
              {active && (
                <span
                  className="absolute top-0 h-0.5 w-8 rounded-full"
                  style={{ background: "var(--color-emerald-elixir)" }}
                />
              )}
              <t.icon className="h-5 w-5" />
              <span className="text-[11px] font-medium">{t.short}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMoreOpen((o) => !o)}
          aria-label="More sections"
          aria-expanded={moreOpen}
          className="relative flex flex-1 flex-col items-center justify-center gap-1 transition-colors"
          style={{
            color: moreOpen || inMore ? "var(--color-emerald-elixir)" : "var(--color-parchment)",
          }}
        >
          {inMore && (
            <span
              className="absolute top-0 h-0.5 w-8 rounded-full"
              style={{ background: "var(--color-emerald-elixir)" }}
            />
          )}
          <MoreHorizontal className="h-5 w-5" />
          <span className="text-[11px] font-medium">More</span>
        </button>
      </nav>
    </div>
  );
}
