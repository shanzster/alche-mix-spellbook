import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpenText,
  ClipboardList,
  ExternalLink,
  Layers,
  ListChecks,
  Loader2,
  Megaphone,
  Pin,
  Users,
} from "lucide-react";
import { StudentShell } from "../components/StudentShell";
import { PageHeader } from "../components/PageHeader";
import { RequireRole } from "../components/RequireRole";
import { HubTabs } from "../components/HubTabs";
import { ClassJoinCard } from "../components/ClassJoinCard";
import { useUserProfile, type StudentProfile } from "../lib/profile";
import {
  assignmentsForLesson,
  missionDone,
  moduleById,
  useClassAssignments,
  type AnnouncementDef,
  type LessonDef,
  type MissionDef,
  type QuizDef,
} from "../lib/teacher";

/**
 * My Class — the student's SCHOOL side of the app, separated from AlcheMix's
 * own modules (reviewer, 2026-11-28: "entire section pala sya … asan ung
 * lesson posted by teacher? another landing page much better"; "dedicated
 * module ung naka enter na sa class"). Everything the teacher posts lands
 * here: lessons (new), the noticeboard (moved from Assignments), and a
 * doorway to the quizzes and missions.
 */
export const Route = createFileRoute("/class")({
  component: () => (
    <RequireRole role="student">
      <MyClassPage />
    </RequireRole>
  ),
});

const GOLD = "var(--color-gold)";
const TEAL = "var(--color-emerald-elixir)";
const WRAITH = "var(--color-wraith)";
const LABEL = "text-[11px] uppercase tracking-[0.14em] text-parchment/50";

const cardStyle = {
  background: "color-mix(in oklab, var(--color-slate-sunken) 60%, transparent)",
  border: "1px solid var(--color-border)",
} as const;

function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function SectionHead({
  icon: Icon,
  color,
  title,
  sub,
}: {
  icon: typeof Users;
  color: string;
  title: string;
  sub: string;
}) {
  return (
    <>
      <h2 className="mb-1 inline-flex items-center gap-2 font-ui text-lg font-medium">
        <Icon className="h-4 w-4" style={{ color }} /> {title}
      </h2>
      <p className="mb-4 text-xs text-parchment/55">{sub}</p>
    </>
  );
}

function EmptyCard({
  icon: Icon,
  title,
  desc,
}: {
  icon: typeof Users;
  title: string;
  desc: string;
}) {
  return (
    <div
      className="rounded-2xl px-5 py-10 text-center"
      style={{
        background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
        border: "1px dashed color-mix(in oklab, var(--color-parchment) 30%, transparent)",
      }}
    >
      <Icon className="mx-auto mb-3 h-8 w-8 text-parchment/50" />
      <p className="mb-1 font-ui text-base font-medium">{title}</p>
      <p className="mx-auto max-w-md text-sm text-parchment/60">{desc}</p>
    </div>
  );
}

// ── A posted lesson ─────────────────────────────────────────────────────────
function LessonCard({
  lesson,
  quizzes,
  missions,
  profile,
}: {
  lesson: LessonDef;
  quizzes: QuizDef[];
  missions: MissionDef[];
  profile: StudentProfile | null;
}) {
  const paragraphs = lesson.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const modules = (lesson.moduleIds ?? [])
    .map((id) => moduleById(id))
    .filter((m): m is NonNullable<typeof m> => !!m);
  // Assignments the teacher built from this lesson (QuizDef/MissionDef.lessonId).
  const linked = assignmentsForLesson(lesson.id, quizzes, missions);
  const results = profile?.assignmentResults ?? {};
  const practice = profile?.practice ?? {};
  return (
    <article
      className="rounded-2xl p-5"
      style={{
        ...cardStyle,
        ...(lesson.pinned
          ? { border: "1px solid color-mix(in oklab, var(--color-gold) 35%, transparent)" }
          : {}),
      }}
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-ui text-base font-semibold leading-snug text-spectral">
          {lesson.title}
        </h3>
        <span className="text-[11px] text-parchment/50">
          {lesson.pinned && (
            <span className="mr-2 inline-flex items-center gap-1 uppercase tracking-[0.14em] text-gold">
              <Pin className="h-3 w-3" /> Pinned
            </span>
          )}
          {fmtDate(lesson.createdAt)}
        </span>
      </div>
      {paragraphs.length > 0 && (
        <div className="space-y-2.5">
          {paragraphs.map((p, i) => (
            <p key={i} className="whitespace-pre-wrap text-sm leading-relaxed text-parchment">
              {p}
            </p>
          ))}
        </div>
      )}
      {(lesson.links?.length ?? 0) > 0 && (
        <div className="mt-4">
          <p className={`${LABEL} mb-1.5`}>Resources</p>
          <ul className="space-y-1">
            {lesson.links!.map((l) => (
              <li key={l.url}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-teal underline-offset-2 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" /> {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {modules.length > 0 && (
        <div className="mt-4">
          <p className={`${LABEL} mb-1.5`}>Practise with</p>
          <div className="flex flex-wrap gap-2">
            {modules.map((m) => (
              <Link
                key={m.id}
                to={m.route as "/app"}
                className="rounded-full px-3 py-1 text-xs font-semibold text-spectral transition hover:-translate-y-px"
                style={{
                  background: "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)",
                  border:
                    "1px solid color-mix(in oklab, var(--color-emerald-elixir) 30%, transparent)",
                }}
              >
                {m.label} →
              </Link>
            ))}
          </div>
        </div>
      )}
      {(linked.quizzes.length > 0 || linked.missions.length > 0) && (
        <div className="mt-4">
          <p className={`${LABEL} mb-1.5`}>Assignments for this lesson</p>
          <ul className="space-y-1.5">
            {linked.quizzes.map((q) => {
              const r = results[q.id];
              return (
                <li key={q.id}>
                  <Link
                    to="/assignments"
                    className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm transition hover:bg-teal/5"
                    style={cardStyle}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Layers className="h-3.5 w-3.5 flex-shrink-0" style={{ color: GOLD }} />
                      <span className="truncate font-ui font-medium text-spectral">{q.title}</span>
                    </span>
                    <span
                      className="flex-shrink-0 font-ui text-xs"
                      style={{ color: r ? TEAL : GOLD }}
                    >
                      {r ? `${r.score}/${r.outOf}` : "Take the quiz →"}
                    </span>
                  </Link>
                </li>
              );
            })}
            {linked.missions.map((m) => {
              const done = m.targets.filter(
                (t) => (practice[moduleById(t.moduleId)?.practiceKey ?? t.practiceKey] ?? 0) > 0,
              ).length;
              const complete = missionDone(m, practice);
              return (
                <li key={m.id}>
                  <Link
                    to="/assignments"
                    className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm transition hover:bg-teal/5"
                    style={cardStyle}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <ListChecks className="h-3.5 w-3.5 flex-shrink-0" style={{ color: WRAITH }} />
                      <span className="truncate font-ui font-medium text-spectral">{m.title}</span>
                    </span>
                    <span
                      className="flex-shrink-0 font-ui text-xs"
                      style={{ color: complete ? TEAL : WRAITH }}
                    >
                      {complete ? "Complete" : `${done}/${m.targets.length}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}

function NoticeCard({ a }: { a: AnnouncementDef }) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{
        ...cardStyle,
        ...(a.pinned
          ? { border: "1px solid color-mix(in oklab, var(--color-gold) 35%, transparent)" }
          : {}),
      }}
    >
      {a.pinned && (
        <span className="mb-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-gold">
          <Pin className="h-3 w-3" /> Pinned
        </span>
      )}
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-parchment">{a.body}</p>
      <p className="mt-1.5 text-[11px] text-parchment/45">{fmtDate(a.createdAt)}</p>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
function MyClassPage() {
  const { uid, profile, loading: profileLoading } = useUserProfile();
  const classId = profile?.classId ?? null;
  const {
    lessons,
    announcements,
    quizzes,
    missions,
    className,
    teacherName,
    loading: classLoading,
  } = useClassAssignments(classId);
  const loading = profileLoading || (classId != null && classLoading);

  const taken = (profile as StudentProfile | null)?.assignmentResults ?? {};
  const untaken = quizzes.filter((q) => !taken[q.id]).length;

  return (
    <StudentShell title="My Class">
      <PageHeader
        eyebrow="School class"
        title={className ?? "My Class"}
        subtitle={
          classId
            ? `Everything ${teacherName ? teacherName : "your teacher"} posts for ${className ?? "your class"} — lessons, notices and assignments.`
            : "The class your teacher runs on AlcheMix. Join it with your class code and your teacher's lessons will gather here."
        }
        icon={Users}
        accent={GOLD}
        hideNav
      />

      <HubTabs active="class" className={className} />

      {loading ? (
        <div
          className="flex items-center justify-center gap-2 rounded-2xl py-14 text-sm text-parchment/60"
          style={cardStyle}
        >
          <Loader2 className="h-4 w-4 animate-spin" /> Consulting the class ledger…
        </div>
      ) : !classId ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <EmptyCard
            icon={Users}
            title="You're not in a class yet"
            desc="Ask your teacher for your 6-character class code and enter it here. Once your teacher accepts you, their lessons, notices and assignments appear on this page."
          />
          <ClassJoinCard uid={uid} profile={profile} compact />
        </div>
      ) : (
        <div className="space-y-10">
          {/* Assignments doorway — counts, then the full page */}
          <Link
            to="/assignments"
            className="group glass flex items-center gap-4 rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <span className="orb-rune orb-rune-active h-12 w-12" style={{ color: WRAITH }}>
              <ClipboardList className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className={LABEL}>Assignments</p>
              <p className="mt-0.5 font-ui text-base font-semibold text-spectral">
                {quizzes.length} {quizzes.length === 1 ? "quiz" : "quizzes"} · {missions.length}{" "}
                {missions.length === 1 ? "mission" : "missions"}
              </p>
              <p className="mt-0.5 font-serif text-sm text-parchment/70">
                {untaken > 0
                  ? `${untaken} ${untaken === 1 ? "quiz" : "quizzes"} not taken yet.`
                  : "Nothing waiting — you're up to date."}
              </p>
            </div>
            <span
              className="flex flex-shrink-0 items-center gap-1.5 text-sm font-semibold"
              style={{ color: TEAL }}
            >
              Open <Layers className="h-4 w-4" />
            </span>
          </Link>

          {/* Lessons */}
          <section>
            <SectionHead
              icon={BookOpenText}
              color={GOLD}
              title="Lessons"
              sub={`What ${teacherName ?? "your teacher"} has posted for the class — pinned lessons stay on top.`}
            />
            {lessons.length === 0 ? (
              <EmptyCard
                icon={BookOpenText}
                title="No lessons posted yet"
                desc="When your teacher posts a lesson — notes, a reading, a video, modules to practise — it appears here."
              />
            ) : (
              <div className="space-y-4">
                {lessons.map((l) => (
                  <LessonCard
                    key={l.id}
                    lesson={l}
                    quizzes={quizzes}
                    missions={missions}
                    profile={profile}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Noticeboard */}
          <section>
            <SectionHead
              icon={Megaphone}
              color={TEAL}
              title="Noticeboard"
              sub="Short notices from your teacher."
            />
            {announcements.length === 0 ? (
              <EmptyCard
                icon={Megaphone}
                title="No notices"
                desc="Reminders and announcements from your teacher will show here."
              />
            ) : (
              <div className="space-y-3">
                {announcements.map((a) => (
                  <NoticeCard key={a.id} a={a} />
                ))}
              </div>
            )}
          </section>

          {/* Missions at a glance */}
          {missions.length > 0 && (
            <section>
              <SectionHead
                icon={ListChecks}
                color={WRAITH}
                title="Missions in progress"
                sub="Checklists of AlcheMix modules — practising a module ticks it off."
              />
              <ul className="grid gap-2 sm:grid-cols-2">
                {missions.map((m) => {
                  const practice = profile?.practice ?? {};
                  const done = m.targets.filter(
                    (t) =>
                      (practice[moduleById(t.moduleId)?.practiceKey ?? t.practiceKey] ?? 0) > 0,
                  ).length;
                  return (
                    <li key={m.id}>
                      <Link
                        to="/assignments"
                        className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm transition hover:bg-teal/5"
                        style={cardStyle}
                      >
                        <span className="truncate font-ui font-medium text-spectral">
                          {m.title}
                        </span>
                        <span
                          className="flex-shrink-0 font-ui text-xs"
                          style={{ color: done === m.targets.length ? TEAL : WRAITH }}
                        >
                          {done}/{m.targets.length}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </StudentShell>
  );
}
