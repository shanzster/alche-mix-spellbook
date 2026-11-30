import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  School as SchoolIcon,
  Copy,
  Check,
  X,
  LogOut,
  Upload,
  GraduationCap,
  IdCard,
  Camera,
  KeyRound,
  LayoutDashboard,
  BookOpen,
  Clock,
  Archive,
  Eye,
  EyeOff,
  Users,
  TrendingUp,
  Search,
  ChevronDown,
  ChevronRight,
  Download,
  Lightbulb,
  AlertTriangle,
  UserX,
  Database,
  FileJson,
  MoreHorizontal,
  RotateCcw,
} from "lucide-react";
import { RequireRole } from "../components/RequireRole";
import { AlcheLoader, FlaskMark } from "../components/AlcheLoader";
import { CodeChip, ConfirmDialog, pageWindow } from "../components/console-kit";
import { ThemeToggle } from "../components/ThemeToggle";
import { signOut } from "../lib/auth";
import {
  fileToDataUrl,
  downscale,
  approveTeacher,
  rejectTeacher,
  setTeacherStatus,
  getVerification,
  type Verification,
} from "../lib/admin";
import { useUserProfile, type StudentProfile } from "../lib/profile";
import {
  getSchool,
  ensureSchoolCodeLookup,
  updateSchool,
  useSchoolTeachers,
  createTeacherAccount,
  useSchoolClasses,
  useSchoolStudents,
  type School,
  type SchoolTeacher,
  type SchoolClass,
} from "../lib/schools";
import {
  normalizeConfig,
  computeAllQuarters,
  PASS,
  QUARTERS,
  COMPONENTS,
  scoresFor,
  type GradingConfig,
} from "../lib/grading";
import { StudentReport } from "../components/WeightedGradebook";
import { useAI } from "../lib/useAI";
import { useSchoolAuditLog } from "../lib/audit";
import type { ClassInsightsInput, ClassInsightsResult } from "../lib/ai";

const TAB_KEYS = ["overview", "teachers", "classes", "students", "analytics", "school"] as const;
type SchoolTab = (typeof TAB_KEYS)[number];

/** Live school data, subscribed once at the shell and shared by every tab. */
interface SchoolData {
  teachers: SchoolTeacher[];
  teachersLoading: boolean;
  classes: SchoolClass[];
  classesLoading: boolean;
  students: StudentProfile[];
  studentsLoading: boolean;
  dataError: string | null;
}

export const Route = createFileRoute("/school")({
  // The active tab lives in the URL so refresh keeps your place and Back
  // returns to the previous section instead of exiting the console.
  validateSearch: (search: Record<string, unknown>): { tab?: SchoolTab } =>
    TAB_KEYS.includes(search.tab as SchoolTab) ? { tab: search.tab as SchoolTab } : {},
  component: () => (
    <RequireRole role="school_admin">
      <SchoolDashboard />
    </RequireRole>
  ),
});

// "Rich shell, disciplined data" (DESIGN_DIRECTION §13): the chrome wears the
// student side's grimoire-glass voice; the DATA stays in clean tables (R1).
// Cards are soft glass panes over the arcane backdrop.
const CARD = {
  // Surface hierarchy comes from the CARD token: bright white over the warm
  // canvas in light mode, translucent twilight glass in dark. (The old
  // slate-sunken mix was the same value as the light canvas — everything
  // merged into one beige.)
  background: "color-mix(in oklab, var(--color-card) 90%, transparent)",
  border: "1px solid var(--color-border)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  boxShadow: "0 8px 28px rgba(0,0,0,0.08)",
} as const;

// The console accent is the SCHOOL'S OWN brand colour (set in the School tab),
// falling back to amber. The shell sets `--school-accent` on the root, so the
// whole console re-skins itself per tenant — active nav, buttons, highlights.
const ACCENT = "var(--school-accent)";

// ── Tenant accent with a contrast guard ─────────────────────────────────────
// A school admin can pick ANY brand colour; raw pastels silently break 4.5:1
// on buttons and accent links. Like `--amber-scry` itself, the accent gets a
// per-theme variant: darkened until it reads on the light surface, lightened
// until it reads on the dark one. Surfaces here = the card colours in styles.css.
function hexLum(hex: string): number | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(l1: number, l2: number): number {
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}
/** Step the hex toward black (or white) until it hits 4.5:1 against `surface`. */
function guardAccent(hex: string, surface: string, lighten: boolean): string {
  const sl = hexLum(surface);
  if (sl === null || hexLum(hex) === null) return hex;
  let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let i = 0; i < 24; i++) {
    const lum = hexLum(`#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`)!;
    if (contrastRatio(lum, sl) >= 4.5) break;
    rgb = rgb.map((c) =>
      lighten ? Math.min(255, Math.round(c + (255 - c) * 0.12)) : Math.round(c * 0.88),
    );
  }
  return `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

// KPI tile — tinted icon plate left, big number right (reference-dashboard pattern).
function StatTile({
  icon: Icon,
  label,
  value,
  tone = ACCENT,
  hint,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  tone?: string;
  hint?: string;
}) {
  // A cell of the ledger strip — the frame (border, radius, shadow, hairline
  // dividers) belongs to the row container, not each tile.
  return (
    <div className="flex h-full items-center gap-3 p-4" style={{ background: "var(--color-card)" }}>
      <span
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl"
        style={{ background: `color-mix(in oklab, ${tone} 14%, transparent)`, color: tone }}
      >
        <Icon className="h-4 w-4" />
      </span>
      {/* Caption over number — the same reading order as MiniStat. */}
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium text-parchment/55">{label}</p>
        <p className="mt-1 font-ui text-2xl font-semibold leading-none tracking-tight tabular-nums text-spectral">
          {value}
        </p>
        {hint && <p className="mt-1 truncate text-[11px] text-parchment/55">{hint}</p>}
      </div>
    </div>
  );
}

// Semantic status pill — one shared chip so status never renders as bare text.
const PILL_TONES = {
  good: "var(--color-emerald-elixir)",
  warn: "var(--color-gold)",
  bad: "var(--color-crimson)",
  muted: "color-mix(in oklab, var(--color-parchment) 70%, transparent)",
} as const;
function SPill({ tone, children }: { tone: keyof typeof PILL_TONES; children: React.ReactNode }) {
  const c = PILL_TONES[tone];
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
      style={{
        color: c,
        background: `color-mix(in oklab, ${c} 12%, transparent)`,
        border: `1px solid color-mix(in oklab, ${c} 28%, transparent)`,
      }}
    >
      {children}
    </span>
  );
}

/**
 * One alert banner per page ("what needs me?" before any counters).
 * Items render as single rows inside one card with a red/gold spine.
 */
function AlertBanner({
  items,
}: {
  items: {
    icon: ComponentType<{ className?: string; style?: React.CSSProperties }>;
    strong: string;
    rest: string;
    tone: "bad" | "warn";
    onClick?: () => void;
  }[];
}) {
  if (items.length === 0) return null;
  const spine = items.some((i) => i.tone === "bad") ? "var(--color-crimson)" : "var(--color-gold)";
  return (
    <div
      className="overflow-hidden rounded-2xl"
      style={{ ...CARD, borderLeft: `3px solid ${spine}` }}
    >
      {items.map((it, i) => {
        const c = it.tone === "bad" ? "var(--color-crimson)" : "var(--color-gold)";
        const body = (
          <>
            <it.icon className="h-4 w-4 flex-shrink-0" style={{ color: c }} />
            <span className="min-w-0 flex-1 truncate text-[13px]">
              <span className="font-semibold text-spectral">{it.strong}</span>{" "}
              <span className="text-parchment/60">{it.rest}</span>
            </span>
          </>
        );
        const row = i > 0 ? { borderTop: "1px solid var(--color-border)" } : undefined;
        // Only render a button when there is a real action — a focusable no-op
        // is worse for keyboard users than plain text.
        return it.onClick ? (
          <button
            key={i}
            onClick={it.onClick}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
            style={row}
          >
            {body}
            <ChevronRight className="h-4 w-4 flex-shrink-0 text-parchment/55" />
          </button>
        ) : (
          <div key={i} className="flex w-full items-center gap-3 px-4 py-3" style={row}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** Standard empty state: icon + one line + ONE primary CTA. */
function EmptyState({
  icon: Icon,
  title,
  body,
  cta,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  body: string;
  cta?: { icon: ComponentType<{ className?: string }>; label: string; onClick: () => void };
}) {
  return (
    <div className="rounded-2xl px-5 py-12 text-center" style={CARD}>
      <span
        className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl"
        style={{
          background: "color-mix(in oklab, var(--color-spectral) 6%, transparent)",
          color: "color-mix(in oklab, var(--color-parchment) 60%, transparent)",
        }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="font-ui text-[15px] font-semibold mb-1">{title}</h3>
      <p className="mx-auto max-w-sm text-[13px] text-parchment/60">{body}</p>
      {cta && (
        <button
          onClick={cta.onClick}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-mist transition hover:brightness-110"
          style={{ background: ACCENT }}
        >
          <cta.icon className="h-3.5 w-3.5" /> {cta.label}
        </button>
      )}
    </div>
  );
}

/** Tiny bar sparkline (values left→right, scaled to the max). The bars are
 *  decorative; `label` renders an sr-only summary so the values aren't
 *  hover-only (touch/keyboard users get the numbers too). */
function SSpark({
  values,
  color = "var(--chart-1)",
  height = 36,
  label,
}: {
  values: number[];
  color?: string;
  height?: number;
  label?: string;
}) {
  const max = Math.max(1, ...values);
  return (
    <>
      {label && (
        <span className="sr-only">
          {label}: {values.join(", ")}
        </span>
      )}
      <div className="flex items-end gap-[3px]" style={{ height }} aria-hidden>
        {values.map((v, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-sm"
            title={String(v)}
            style={{
              height: `${Math.max(v > 0 ? 12 : 4, (v / max) * 100)}%`,
              background: color,
              opacity: v > 0 ? 0.9 : 0.15,
            }}
          />
        ))}
      </div>
    </>
  );
}

/** Donut chart — segments sum to the whole; centre shows a headline figure. */
function SDonut({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: { label: string; n: number; color: string }[];
  centerValue: React.ReactNode;
  centerLabel: string;
}) {
  const total = Math.max(
    1,
    segments.reduce((a, s) => a + s.n, 0),
  );
  const R = 52,
    C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="h-36 w-36" role="img" aria-label={centerLabel}>
      <circle
        cx="70"
        cy="70"
        r={R}
        fill="none"
        strokeWidth="16"
        stroke="color-mix(in oklab, var(--color-spectral) 8%, transparent)"
      />
      {segments
        .filter((s) => s.n > 0)
        .map((s) => {
          const len = (s.n / total) * C;
          const el = (
            <circle
              key={s.label}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              strokeWidth="16"
              stroke={s.color}
              strokeDasharray={`${Math.max(0, len - 2)} ${C - len + 2}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              transform="rotate(-90 70 70)"
            />
          );
          offset += len;
          return el;
        })}
      <text
        x="70"
        y="67"
        textAnchor="middle"
        className="font-ui"
        style={{ fill: "var(--color-spectral)", fontSize: 24, fontWeight: 700 }}
      >
        {centerValue}
      </text>
      <text
        x="70"
        y="85"
        textAnchor="middle"
        style={{
          fill: "color-mix(in oklab, var(--color-parchment) 60%, transparent)",
          fontSize: 11,
        }}
      >
        {centerLabel}
      </text>
    </svg>
  );
}

/** Caption-over-number stat for the dashboard's grouped cards. */
function MiniStat({
  label,
  value,
  hint,
  color = "var(--color-spectral)",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  color?: string;
}) {
  return (
    <div>
      <div className="text-xs font-medium text-parchment/55">{label}</div>
      <div
        className="mt-1 font-ui text-2xl font-semibold leading-none tracking-tight tabular-nums"
        style={{ color }}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-[11px] text-parchment/55">{hint}</div>}
    </div>
  );
}

/** `practice.lastActiveAt` is a server Timestamp at runtime (typed as a plain
 *  counter map) — read it defensively. */
function lastActiveMs(s: StudentProfile): number | null {
  const v = (s.practice as Record<string, unknown> | undefined)?.lastActiveAt as
    { seconds?: number } | undefined;
  return typeof v?.seconds === "number" ? v.seconds * 1000 : null;
}

/** Last sign-of-life for a student: module practice first, else last sign-in. */
function lastSeenMs(s: StudentProfile): number | null {
  const act = lastActiveMs(s);
  if (act !== null) return act;
  const login = (s as unknown as Record<string, unknown>).lastLoginAt as
    { seconds?: number } | undefined;
  return typeof login?.seconds === "number" ? login.seconds * 1000 : null;
}

function timeAgo(ms: number | null): string {
  if (ms === null) return "never";
  const mins = Math.floor((Date.now() - ms) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

/** Total score items defined across a grading config (0 = gradebook not set up). */
function gradingItemCount(cfg: GradingConfig | undefined): number {
  if (!cfg) return 0;
  return QUARTERS.reduce(
    (a, qk) => a + COMPONENTS.reduce((b, c) => b + cfg.items[qk][c.key].length, 0),
    0,
  );
}

/** One row of the first-run setup checklist (Overview's empty-state hero). */
function SetupStep({
  n,
  done,
  title,
  body,
  action,
}: {
  n: number;
  done: boolean;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[12px] font-semibold"
        style={
          done
            ? {
                color: "var(--color-emerald-elixir)",
                background: "color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent)",
                border:
                  "1px solid color-mix(in oklab, var(--color-emerald-elixir) 35%, transparent)",
              }
            : { color: "var(--color-parchment)", border: "1px solid var(--color-border)" }
        }
      >
        {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : n}
        {done && <span className="sr-only">Done:</span>}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-spectral">{title}</p>
        <p className="mt-0.5 text-[13px] text-parchment/60">{body}</p>
        {action && <div className="mt-2.5">{action}</div>}
      </div>
    </li>
  );
}

// ── Overview — the school at a glance ───────────────────────────────────────
function SchoolOverview({
  school,
  data,
  onJump,
}: {
  school: School;
  data: SchoolData;
  onJump: (t: SchoolTab) => void;
}) {
  const { teachers, classes, students } = data;
  const cfgByClass = useMemo(() => configByClass(classes), [classes]);
  const [copied, setCopied] = useState(false);
  const pending = teachers.filter((t) => (t.status ?? "pending") === "pending").length;
  const activeClasses = classes.filter((c) => !c.archived).length;

  const finals = students
    .map((s) => studentFinal(s, cfgByClass))
    .filter((g): g is number => g !== null);
  const schoolAvg = finals.length
    ? Math.round(finals.reduce((a, b) => a + b, 0) / finals.length)
    : null;
  const atRisk = finals.filter((g) => g < PASS).length;
  const passing = finals.filter((g) => g >= PASS).length;

  // Engagement + collections/inventory, aggregated across every student doc.
  const agg = useMemo(() => {
    const now = Date.now();
    const a = {
      activeToday: 0,
      activeWeek: 0,
      streaks: 0,
      answers: 0,
      cards: 0,
      compounds: 0,
      forged: 0,
      badges: 0,
      aurum: 0,
      items: 0,
    };
    for (const s of students) {
      const ms = lastActiveMs(s);
      if (ms !== null) {
        if (now - ms < 24 * 3600_000) a.activeToday++;
        if (now - ms < 7 * 24 * 3600_000) a.activeWeek++;
      }
      if ((s.starterStreak?.count ?? 0) > 0) a.streaks++;
      a.answers += Object.keys(s.assignmentResults ?? {}).length;
      a.cards += s.grimoire?.length ?? 0;
      a.compounds += s.compounds?.length ?? 0;
      a.forged += s.forged?.length ?? 0;
      a.badges += s.badges?.length ?? 0;
      a.aurum += s.aurum ?? 0;
      a.items += s.inventory?.length ?? 0;
    }
    return a;
  }, [students]);

  // Teacher-authored content across the school's classes.
  const content = useMemo(() => {
    const c = { quizzes: 0, missions: 0, bulletins: 0, gradedClasses: 0, expiredCodes: 0 };
    const now = Date.now();
    for (const cls of classes) {
      c.quizzes += cls.quizzes?.length ?? 0;
      c.missions += cls.missions?.length ?? 0;
      c.bulletins += cls.announcements?.length ?? 0;
      const cfg = cfgByClass.get(cls.id);
      const items = cfg
        ? QUARTERS.reduce(
            (a, qk) => a + COMPONENTS.reduce((b, comp) => b + cfg.items[qk][comp.key].length, 0),
            0,
          )
        : 0;
      if (items > 0) c.gradedClasses++;
      const exp = cls.joinCodeExpiresAt?.seconds;
      if (!cls.archived && typeof exp === "number" && exp * 1000 < now) c.expiredCodes++;
    }
    return c;
  }, [classes, cfgByClass]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(school.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  // Last-activity histogram: how many students were last seen N days ago (13 → today).
  const activitySpark = useMemo(() => {
    const now = Date.now();
    const days = Array.from({ length: 14 }, () => 0);
    for (const s of students) {
      const ms = lastSeenMs(s);
      if (ms === null) continue;
      const d = Math.floor((now - ms) / (24 * 3600_000));
      if (d < 14) days[13 - d]++;
    }
    return days;
  }, [students]);

  // Enrolment per active class (largest first) — chartable from day one,
  // before any grades exist.
  const enrolment = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of students) if (s.classId) m.set(s.classId, (m.get(s.classId) ?? 0) + 1);
    return classes
      .filter((c) => !c.archived)
      .map((c) => ({ name: c.name, n: m.get(c.id) ?? 0 }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 8);
  }, [students, classes]);
  const maxEnrol = Math.max(1, ...enrolment.map((e) => e.n));

  // Latest class notices across the school, for the side-rail notice board.
  const notices = useMemo(() => {
    const all: { body: string; cls: string; at: number; pinned: boolean }[] = [];
    for (const cls of classes) {
      for (const a of (cls.announcements ?? []) as {
        body?: string;
        createdAt?: number;
        pinned?: boolean;
      }[]) {
        if (a?.body)
          all.push({ body: a.body, cls: cls.name, at: a.createdAt ?? 0, pinned: !!a.pinned });
      }
    }
    return all.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at).slice(0, 4);
  }, [classes]);

  const QUICK_ACTIONS: {
    icon: ComponentType<{ className?: string }>;
    label: string;
    onClick: () => void;
  }[] = [
    { icon: Copy, label: copied ? "Copied!" : "Copy school code", onClick: copy },
    { icon: GraduationCap, label: "Add teacher", onClick: () => onJump("teachers") },
    { icon: Users, label: "Student directory", onClick: () => onJump("students") },
    { icon: Download, label: "Export roster", onClick: () => onJump("students") },
    { icon: TrendingUp, label: "Analytics", onClick: () => onJump("analytics") },
    { icon: SchoolIcon, label: "School settings", onClick: () => onJump("school") },
  ];

  return (
    <div className="space-y-5">
      {/* ONE alert banner, before any counters — "what needs me?" first */}
      <AlertBanner
        items={[
          ...(content.expiredCodes > 0
            ? [
                {
                  icon: KeyRound,
                  strong: `${content.expiredCodes} join code${content.expiredCodes === 1 ? "" : "s"} expired.`,
                  rest: "Students can't join until the teacher regenerates.",
                  tone: "bad" as const,
                  onClick: () => onJump("classes"),
                },
              ]
            : []),
          ...(pending > 0
            ? [
                {
                  icon: Clock,
                  strong: `${pending} teacher${pending === 1 ? "" : "s"} awaiting approval.`,
                  rest: "Review their ID in Teachers.",
                  tone: "warn" as const,
                  onClick: () => onJump("teachers"),
                },
              ]
            : []),
        ]}
      />

      {/* KPI ledger strip — ONE ruled row of figures divided by hairlines,
          not five floating cards. */}
      <div
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl sm:grid-cols-3 xl:grid-cols-5"
        style={{
          background: "var(--color-border)",
          border: "1px solid var(--color-border)",
          boxShadow: "0 8px 28px rgba(0,0,0,0.08)",
        }}
      >
        <button onClick={() => onJump("teachers")} className="h-full text-left">
          <StatTile
            icon={GraduationCap}
            label="Teachers"
            value={teachers.length}
            tone="var(--color-spectral)"
            hint={pending > 0 ? `${pending} pending` : "all approved"}
          />
        </button>
        <button onClick={() => onJump("classes")} className="h-full text-left">
          <StatTile
            icon={BookOpen}
            label="Classes"
            value={classes.length}
            tone="var(--color-spectral)"
            hint={`${activeClasses} active`}
          />
        </button>
        <button onClick={() => onJump("students")} className="h-full text-left">
          <StatTile
            icon={Users}
            label="Students"
            value={students.length}
            tone="var(--color-spectral)"
            hint={`${finals.length} graded`}
          />
        </button>
        <button onClick={() => onJump("analytics")} className="h-full text-left">
          <StatTile
            icon={TrendingUp}
            label="School average"
            value={schoolAvg ?? "—"}
            tone={schoolAvg === null ? "var(--color-spectral)" : sGradeColor(schoolAvg)}
            hint={finals.length ? `${passing} passing` : "no grades yet"}
          />
        </button>
        <button onClick={() => onJump("analytics")} className="h-full text-left">
          <StatTile
            icon={AlertTriangle}
            label="At risk"
            value={atRisk}
            tone={atRisk ? "var(--color-crimson)" : "var(--color-emerald-elixir)"}
            hint={atRisk ? `below ${PASS} — review` : "none failing"}
          />
        </button>
        {/* Filler keeps the odd 6th slot card-colored on 2/3-column layouts. */}
        <div aria-hidden className="xl:hidden" style={{ background: "var(--color-card)" }} />
      </div>

      {/* Main 2/3 column + side rail */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* School grade snapshot */}
          {finals.length > 0 && (
            <div className="rounded-2xl p-5" style={CARD}>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-ui text-[15px] font-semibold text-spectral">Grade snapshot</h3>
                <button
                  onClick={() => onJump("analytics")}
                  className="text-xs font-medium transition hover:brightness-110"
                  style={{ color: ACCENT }}
                >
                  Full analytics
                </button>
              </div>
              {/* The KPI row above already carries avg/at-risk — this card owns
                  only what the tiles don't: the per-quarter shape. */}
              <div className="flex flex-wrap items-end gap-6">
                <div className="h-16 min-w-[160px] flex-1">
                  <div className="flex h-full items-end gap-1">
                    {QUARTERS.map((qk) => {
                      const vals = students
                        .map((s) =>
                          s.classId
                            ? computeAllQuarters(
                                cfgByClass.get(s.classId) ?? normalizeConfig(null),
                                s,
                                s.classId,
                              ).quarters[qk].grade
                            : null,
                        )
                        .filter((g): g is number => g !== null);
                      const avg = vals.length
                        ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
                        : 0;
                      return (
                        <div
                          key={qk}
                          className="flex flex-1 flex-col items-center justify-end gap-1"
                        >
                          <div
                            className="w-full rounded-t"
                            style={{
                              height: `${Math.max(4, avg)}%`,
                              background: sGradeColor(avg || null),
                              opacity: avg ? 1 : 0.2,
                            }}
                            title={`${qk}: ${avg || "—"}`}
                          />
                          <span className="text-[11px] text-parchment/55">
                            {qk}
                            <span className="sr-only">{` average ${avg || "not graded"}`}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Setup hero — a dashboard of zeros is a dead screen. While the
              school has no students, the main moment is getting it running. */}
          {students.length === 0 && (
            <div className="rounded-2xl p-6" style={CARD}>
              <h3 className="font-ui text-[15px] font-semibold text-spectral">
                Set up {school.name}
              </h3>
              <p className="mt-1 text-[13px] text-parchment/60">
                Three steps bring your school online — live engagement and grade figures take over
                this page as soon as students join.
              </p>
              <ol className="mt-5 space-y-5">
                <SetupStep
                  n={1}
                  done={teachers.length > 0}
                  title="Add your teachers"
                  body="Create their accounts in the Teachers tab — each starts with a class and its own join code."
                  action={
                    teachers.length === 0 ? (
                      <button
                        onClick={() => onJump("teachers")}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-mist transition hover:brightness-110"
                        style={{ background: ACCENT }}
                      >
                        <GraduationCap className="h-3.5 w-3.5" /> Add a teacher
                      </button>
                    ) : undefined
                  }
                />
                <SetupStep
                  n={2}
                  done={classes.some((c) => !c.archived)}
                  title="Teachers share their class codes"
                  body="Students enter a class code to join. Every teacher's code is listed on the Teachers tab."
                />
                <SetupStep
                  n={3}
                  done={false}
                  title="Students join"
                  body="Once a student enters a code they appear here, with engagement and grades filling in."
                  action={
                    classes.find((c) => !c.archived) ? (
                      <CodeChip
                        code={
                          classes.find((c) => !c.archived)!.joinCode ??
                          classes.find((c) => !c.archived)!.id
                        }
                      />
                    ) : undefined
                  }
                />
              </ol>
            </div>
          )}

          {/* Engagement — donut + headline numbers + a 14-day last-activity
              sparkline. Hidden until students exist (a ring of zeros says nothing). */}
          {students.length > 0 && (
            <div className="rounded-2xl p-5" style={CARD}>
              <h3 className="mb-4 font-ui text-[15px] font-semibold text-spectral">Engagement</h3>
              <div className="flex flex-wrap items-center gap-6">
                <SDonut
                  segments={[
                    { label: "Active today", n: agg.activeToday, color: "var(--chart-1)" },
                    {
                      label: "Earlier this week",
                      n: Math.max(0, agg.activeWeek - agg.activeToday),
                      color: "color-mix(in oklab, var(--color-parchment) 45%, transparent)",
                    },
                    {
                      label: "Inactive 7 days+",
                      n: Math.max(0, students.length - agg.activeWeek),
                      color: "color-mix(in oklab, var(--color-parchment) 18%, transparent)",
                    },
                  ]}
                  centerValue={agg.activeWeek}
                  centerLabel="active / 7 d"
                />
                <div className="min-w-[220px] flex-1">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                    <MiniStat
                      label="Active today"
                      value={agg.activeToday}
                      hint="practised in the last 24 h"
                    />
                    <MiniStat label="Active this week" value={agg.activeWeek} hint="last 7 days" />
                    <MiniStat
                      label="Daily streaks"
                      value={agg.streaks}
                      hint="students with an active streak"
                    />
                    <MiniStat
                      label="Quiz submissions"
                      value={agg.answers}
                      hint="assignment answers recorded"
                    />
                  </div>
                </div>
              </div>
              <div className="mt-5">
                <SSpark
                  values={activitySpark}
                  color="var(--chart-1)"
                  label="Students by day of last activity, 14 days ago to today"
                />
                <div className="mt-1 flex justify-between text-[11px] text-parchment/55">
                  <span>14 days ago</span>
                  <span>students by day of last activity</span>
                  <span>today</span>
                </div>
              </div>
            </div>
          )}

          {/* Enrolment by class — a chart that exists before any grades do
              (but not before any students: the setup hero covers that state) */}
          {students.length > 0 && enrolment.length > 0 && (
            <div className="rounded-2xl p-5" style={CARD}>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-ui text-[15px] font-semibold text-spectral">
                  Enrolment by class
                </h3>
                <button
                  onClick={() => onJump("classes")}
                  className="text-xs font-medium transition hover:brightness-110"
                  style={{ color: ACCENT }}
                >
                  All classes
                </button>
              </div>
              <div className="space-y-3">
                {enrolment.map((e) => (
                  <div key={e.name}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="truncate text-parchment/70" title={e.name}>
                        {e.name}
                      </span>
                      <span className="font-ui font-semibold tabular-nums text-spectral">
                        {e.n}
                      </span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full"
                      style={{
                        background: "color-mix(in oklab, var(--color-spectral) 10%, transparent)",
                      }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(e.n / maxEnrol) * 100}%`,
                          background: "var(--chart-1)",
                          opacity: e.n ? 1 : 0,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Raw platform counters — reference, not a dashboard: behind a disclosure */}
          <details className="group">
            <summary
              className="flex cursor-pointer list-none items-center justify-between rounded-2xl px-5 py-4"
              style={CARD}
            >
              <span className="font-ui text-[15px] font-semibold text-spectral">
                Platform usage
              </span>
              <span className="flex items-center gap-2 text-[11px] text-parchment/55">
                reference counters{" "}
                <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
              </span>
            </summary>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <div className="rounded-2xl p-5" style={CARD}>
                <h3 className="mb-4 font-ui text-[15px] font-semibold text-spectral">
                  Platform usage · collections
                </h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
                  <MiniStat
                    label="Cards collected"
                    value={agg.cards}
                    hint="element cards (Grimoire)"
                  />
                  <MiniStat
                    label="Compounds discovered"
                    value={agg.compounds}
                    hint="Compound Codex entries"
                  />
                  <MiniStat
                    label="Cards created"
                    value={agg.forged}
                    hint="via the Alche-mix feature"
                  />
                  <MiniStat label="Badges awarded" value={agg.badges} hint="achievement badges" />
                  <MiniStat
                    label="Reward currency"
                    value={agg.aurum.toLocaleString()}
                    hint="aurum in circulation"
                  />
                  <MiniStat label="Reward items" value={agg.items} hint="reward-shop purchases" />
                </div>
              </div>
              <div className="rounded-2xl p-5" style={CARD}>
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-ui text-[15px] font-semibold text-spectral">
                    Teaching content
                  </h3>
                  <button
                    onClick={() => onJump("classes")}
                    className="text-xs font-medium transition hover:brightness-110"
                    style={{ color: ACCENT }}
                  >
                    Classes
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
                  <MiniStat label="Quizzes" value={content.quizzes} hint="authored by teachers" />
                  <MiniStat label="Missions" value={content.missions} hint="module assignments" />
                  <MiniStat
                    label="Bulletins"
                    value={content.bulletins}
                    hint="class notices posted"
                  />
                  <MiniStat
                    label="Gradebooks set up"
                    value={`${content.gradedClasses}/${classes.length}`}
                    hint="classes with score items"
                  />
                  <MiniStat
                    label="Active classes"
                    value={activeClasses}
                    hint={`${classes.length - activeClasses} archived`}
                  />
                  <MiniStat
                    label="Expired codes"
                    value={content.expiredCodes}
                    hint="active classes, join code lapsed"
                    color={content.expiredCodes ? "var(--color-crimson)" : "var(--color-spectral)"}
                  />
                </div>
              </div>
            </div>
          </details>
        </div>

        {/* Side rail — quick actions + notice board */}
        <aside className="space-y-4">
          <div className="rounded-2xl p-5" style={CARD}>
            <h3 className="mb-2 font-ui text-[15px] font-semibold text-spectral">Quick access</h3>
            {/* Quiet list rows, not a grid of accent chips — the sidebar already
                carries navigation; this is a shortcut list, not a feature wall. */}
            <div className="-mx-2">
              {QUICK_ACTIONS.map((a) => (
                <button
                  key={a.label}
                  onClick={a.onClick}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
                >
                  <a.icon className="h-4 w-4 flex-shrink-0 text-parchment/55" />
                  <span className="flex-1 text-[13px] text-parchment/85">{a.label}</span>
                  <ChevronRight className="h-3.5 w-3.5 text-parchment/55" aria-hidden />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-5" style={CARD}>
            {/* No "View all" — there is no fuller notices view to point at;
                the four latest posts ARE the school-wide notice surface. */}
            <h3 className="mb-3 font-ui text-[15px] font-semibold text-spectral">Notice board</h3>
            {notices.length === 0 ? (
              <p className="text-sm text-parchment/55">
                No class notices posted yet. Teachers' bulletin posts across the school appear here.
              </p>
            ) : (
              <ul className="space-y-3">
                {notices.map((n, i) => (
                  <li
                    key={i}
                    className="rounded-xl px-3 py-2.5"
                    style={{ border: "1px solid var(--color-border)" }}
                  >
                    <p className="line-clamp-2 text-sm text-parchment/85" title={n.body}>
                      {n.body}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-parchment/55">
                      {n.pinned && <SPill tone="warn">Pinned</SPill>}
                      <span className="font-medium text-parchment/60">{n.cls}</span>
                      {n.at > 0 && <>· {timeAgo(n.at)}</>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl p-5" style={CARD}>
            <h3 className="font-ui text-[15px] font-semibold text-spectral">School code</h3>
            <div className="mt-3">
              <CodeChip code={school.code} size="lg" />
            </div>
            <p className="mt-3 text-xs text-parchment/60">
              Teachers enter this code when they sign up to join{" "}
              <span className="font-medium text-spectral">{school.name}</span>. Each teacher then
              gets their own class code for students.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

// ── Classes — oversight of every class in the school (counts + grade avg) ────
function ClassRow({
  cls,
  teacherName,
  students,
  grade,
  items,
}: {
  cls: SchoolClass;
  teacherName: string;
  students: number;
  grade: number | null;
  items: number;
}) {
  const [copied, setCopied] = useState(false);
  const code = cls.joinCode ?? cls.id;
  const expired =
    !cls.archived &&
    typeof cls.joinCodeExpiresAt?.seconds === "number" &&
    cls.joinCodeExpiresAt.seconds * 1000 < Date.now();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };
  return (
    <tr
      className="border-t transition-colors hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
      style={{ borderColor: "color-mix(in oklab, var(--color-spectral) 8%, transparent)" }}
    >
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2 text-sm font-medium text-spectral">
          <span className="truncate" title={cls.name}>
            {cls.name}
          </span>
          {cls.archived && <SPill tone="muted">Archived</SPill>}
        </div>
      </td>
      <td className="px-3 py-2.5 text-xs text-parchment/60 whitespace-nowrap">{teacherName}</td>
      <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">{students}</td>
      <td
        className="px-3 py-2.5 text-center font-ui font-semibold tabular-nums"
        title={grade !== null && grade < PASS ? `Below pass mark (${PASS})` : undefined}
        style={{ color: sGradeColor(grade) }}
      >
        {grade ?? "—"}
      </td>
      <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
        {cls.quizzes?.length ?? 0}
      </td>
      <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
        {cls.missions?.length ?? 0}
      </td>
      <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
        {cls.announcements?.length ?? 0}
      </td>
      <td className="px-3 py-2.5 text-center">
        {items > 0 ? (
          <span className="font-ui tabular-nums text-parchment/70">{items}</span>
        ) : (
          <SPill tone="warn">Not set</SPill>
        )}
      </td>
      <td className="px-3 py-2.5 text-right" style={STICKY_CELL}>
        <button
          onClick={copy}
          title={
            expired
              ? "Join code EXPIRED — the teacher must regenerate it"
              : "Class join code — students enter this"
          }
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
          style={
            expired
              ? {
                  color: "var(--color-crimson)",
                  border: "1px solid color-mix(in oklab, var(--color-crimson) 40%, transparent)",
                }
              : { color: "var(--color-spectral)", border: "1px solid var(--color-border)" }
          }
        >
          <KeyRound
            className="h-3 w-3"
            style={{
              color: expired
                ? "var(--color-crimson)"
                : "color-mix(in oklab, var(--color-parchment) 45%, transparent)",
            }}
          />
          <span className="font-ui font-semibold tracking-[0.15em]">{code}</span>
          {expired && <span className="font-medium">expired</span>}
          {copied ? (
            <Check className="h-3 w-3" style={{ color: "var(--color-emerald-elixir)" }} />
          ) : (
            <Copy className="h-3 w-3 opacity-50" />
          )}
          <span aria-live="polite" className="sr-only">
            {copied ? "Code copied" : ""}
          </span>
        </button>
      </td>
    </tr>
  );
}

const CLASSES_PAGE = 12;
function ClassesOversight({
  school,
  data,
  onJump,
}: {
  school: School;
  data: SchoolData;
  onJump?: (t: SchoolTab) => void;
}) {
  const { teachers, classes, students, classesLoading } = data;
  const cfgByClass = useMemo(() => configByClass(classes), [classes]);
  const nameOf = (uid: string) => {
    const t = teachers.find((x) => x.uid === uid);
    return t?.displayName ?? t?.email ?? "Unknown teacher";
  };
  const countByClass = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of students) if (s.classId) m.set(s.classId, (m.get(s.classId) ?? 0) + 1);
    return m;
  }, [students]);
  const avgByClass = (c: SchoolClass): number | null => {
    const cfg = cfgByClass.get(c.id);
    const vals = students
      .filter((s) => s.classId === c.id)
      .map((s) => (cfg ? computeAllQuarters(cfg, s, c.id).final : null))
      .filter((g): g is number => g !== null);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const [q, setQ] = useState("");
  const [state, setState] = useState<"all" | "active" | "archived">("all");
  const [page, setPage] = useState(1);
  const reset =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return classes
      .filter((c) => {
        if (state === "active" && c.archived) return false;
        if (state === "archived" && !c.archived) return false;
        if (!needle) return true;
        return `${c.name} ${nameOf(c.teacherId)} ${c.joinCode ?? c.id}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => Number(!!a.archived) - Number(!!b.archived) || a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes, q, state, teachers]);
  const shown = paginate(filtered, page, CLASSES_PAGE);

  // Gate on loading so the "No classes yet" empty state can't flash while the
  // snapshot is still arriving.
  if (classesLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-4 py-16 text-sm text-parchment/60"
      >
        <FlaskMark size={48} /> Loading classes…
      </div>
    );
  }
  if (classes.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No classes yet"
        body={`Classes appear here as your teachers create them under ${school.name}. Each new teacher account starts with a class of their own.`}
        cta={
          onJump
            ? { icon: GraduationCap, label: "Add a teacher", onClick: () => onJump("teachers") }
            : undefined
        }
      />
    );
  }

  const now = Date.now();
  const activeCount = classes.filter((c) => !c.archived).length;
  const expiredCount = classes.filter(
    (c) =>
      !c.archived &&
      typeof c.joinCodeExpiresAt?.seconds === "number" &&
      c.joinCodeExpiresAt.seconds * 1000 < now,
  ).length;
  const gradedCount = classes.filter((c) => gradingItemCount(cfgByClass.get(c.id)) > 0).length;
  const enrolled = students.filter((s) => s.classId).length;
  const avgSize = activeCount ? Math.round(enrolled / activeCount) : 0;
  // Student-weighted school average (averaging class averages distorts with uneven class sizes).
  const allFinals = students
    .map((s) => studentFinal(s, cfgByClass))
    .filter((g): g is number => g !== null);
  const overallAvg = allFinals.length
    ? Math.round(allFinals.reduce((a, b) => a + b, 0) / allFinals.length)
    : null;

  const expiredClasses = classes.filter(
    (c) =>
      !c.archived &&
      typeof c.joinCodeExpiresAt?.seconds === "number" &&
      c.joinCodeExpiresAt.seconds * 1000 < now,
  );
  const ungraded = classes.filter(
    (c) => !c.archived && gradingItemCount(cfgByClass.get(c.id)) === 0,
  );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <AlertBanner
          items={
            expiredCount > 0
              ? [
                  {
                    icon: KeyRound,
                    strong: `${expiredCount} join code${expiredCount === 1 ? "" : "s"} expired.`,
                    rest: "Listed in the rail — ask the teacher to regenerate.",
                    tone: "bad",
                    onClick: () => setState("active"),
                  },
                ]
              : []
          }
        />

        <div className="rounded-2xl p-5" style={CARD}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
            <MiniStat
              label="Classes"
              value={classes.length}
              hint={`${classes.length - activeCount} archived`}
            />
            <MiniStat label="Active" value={activeCount} />
            <MiniStat label="Avg class size" value={avgSize} hint={`${enrolled} enrolled`} />
            <MiniStat label="Gradebooks set" value={`${gradedCount}/${classes.length}`} />
            <MiniStat
              label="School average"
              value={overallAvg ?? "—"}
              hint={`${allFinals.length} graded students`}
              color={sGradeColor(overallAvg)}
            />
            <MiniStat
              label="Expired codes"
              value={expiredCount}
              hint="need regeneration"
              color={expiredCount ? "var(--color-crimson)" : "var(--color-spectral)"}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/55" />
            <input
              aria-label="Search classes"
              value={q}
              onChange={(e) => reset(setQ)(e.target.value)}
              placeholder="Search class, teacher or code…"
              className={`${SINPUT} pl-9`}
            />
          </div>
          <SFilterSelect
            label="Filter classes by state"
            value={state}
            onChange={(v) => reset(setState)(v as "all" | "active" | "archived")}
          >
            <option value="all">All classes</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </SFilterSelect>
        </div>
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-parchment/50">No classes match.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
              <table className="w-full min-w-[880px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-parchment/55">
                    <th scope="col" className="px-3 pb-2 font-medium">
                      Class
                    </th>
                    <th scope="col" className="px-3 pb-2 font-medium">
                      Teacher
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Students
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Avg
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Quizzes
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Missions
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Notices
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Score items
                    </th>
                    <th
                      scope="col"
                      className="px-3 pb-2 text-right font-medium"
                      style={STICKY_CELL}
                    >
                      Join code
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <ClassRow
                      key={c.id}
                      cls={c}
                      teacherName={nameOf(c.teacherId)}
                      students={countByClass.get(c.id) ?? 0}
                      grade={avgByClass(c)}
                      items={gradingItemCount(cfgByClass.get(c.id))}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <SPager total={filtered.length} page={page} pageSize={CLASSES_PAGE} onPage={setPage} />
          </>
        )}
      </div>

      {/* ── Rail: this tab's working context ── */}
      <aside className="space-y-4">
        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">
            Expired join codes
          </h3>
          {expiredClasses.length === 0 ? (
            <p className="text-xs text-parchment/55">
              None — every active class has a live join code.
            </p>
          ) : (
            <>
              <p className="mb-3 text-xs text-parchment/55">
                Students can't join these until the teacher regenerates the code from their console.
              </p>
              <ul className="space-y-2">
                {expiredClasses.slice(0, 6).map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                    style={{ border: "1px solid var(--color-border)" }}
                  >
                    <span className="min-w-0 truncate text-[13px] text-parchment/85">{c.name}</span>
                    <SPill tone="bad">Expired</SPill>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">
            Gradebooks not set
          </h3>
          {ungraded.length === 0 ? (
            <p className="text-xs text-parchment/55">Every active class has score items defined.</p>
          ) : (
            <>
              <p className="mb-3 text-xs text-parchment/55">
                These classes have no score items yet, so their students can't be graded.
              </p>
              <ul className="space-y-2">
                {ungraded.slice(0, 6).map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                    style={{ border: "1px solid var(--color-border)" }}
                  >
                    <span className="min-w-0 truncate text-[13px] text-parchment/85">{c.name}</span>
                    <SPill tone="warn">Not set</SPill>
                  </li>
                ))}
              </ul>
              {ungraded.length > 6 && (
                <p className="mt-2 text-[11px] text-parchment/55">+{ungraded.length - 6} more</p>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

/** School Admin console — same shell as the teacher side (see DESIGN_DIRECTION §7b). */
// ── Shared helpers for the data-rich tabs ────────────────────────────────────
const SINPUT =
  "w-full rounded-lg px-3 py-2.5 text-sm text-spectral placeholder:text-parchment/50 outline-none transition " +
  "bg-[color-mix(in_oklab,var(--color-spectral)_4%,transparent)] " +
  "border border-[var(--color-border)] " +
  "focus:border-[color-mix(in_oklab,var(--school-accent)_55%,transparent)]";

// Sticky trailing cell — keeps row actions on-screen while a wide table
// scrolls horizontally (near-opaque so scrolled content doesn't bleed through).
const STICKY_CELL: React.CSSProperties = {
  position: "sticky",
  right: 0,
  background: "color-mix(in oklab, var(--color-card) 96%, var(--color-mist))",
  // Soft neutral edge shadow — the old 50%-black smeared in light mode.
  boxShadow: "-10px 0 14px -12px rgba(0,0,0,0.18)",
};

function sGradeColor(g: number | null): string {
  if (g === null) return "var(--color-parchment)";
  return g >= PASS ? "var(--color-emerald-elixir)" : "var(--color-crimson)";
}
function studentName(s: StudentProfile): string {
  return s.displayName ?? s.email ?? "Student";
}
function configByClass(classes: SchoolClass[]): Map<string, GradingConfig> {
  const m = new Map<string, GradingConfig>();
  for (const c of classes)
    m.set(c.id, normalizeConfig((c.grading as Partial<GradingConfig>) ?? null));
  return m;
}
function studentFinal(s: StudentProfile, cfgByClass: Map<string, GradingConfig>): number | null {
  if (!s.classId) return null;
  const cfg = cfgByClass.get(s.classId);
  if (!cfg) return null;
  return computeAllQuarters(cfg, s, s.classId).final;
}

function SFilterSelect({
  value,
  onChange,
  label,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={`${SINPUT} appearance-none py-2.5 pr-8`}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/55" />
    </div>
  );
}
function SPager({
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
  if (total === 0) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(page, totalPages);
  const start = (cur - 1) * pageSize;
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-parchment/55">
        Showing{" "}
        <span className="text-spectral">
          {start + 1}–{Math.min(start + pageSize, total)}
        </span>{" "}
        of <span className="text-spectral">{total}</span>
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            onClick={() => onPage(cur - 1)}
            disabled={cur <= 1}
            className="min-h-9 rounded-lg px-3 py-2 text-xs text-parchment/70 transition hover:text-spectral disabled:opacity-40"
            style={{ border: "1px solid var(--color-border)" }}
          >
            Prev
          </button>
          {/* Windowed page numbers — a 60-page roster must not render 60 buttons. */}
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
                        background: `color-mix(in oklab, ${ACCENT} 16%, transparent)`,
                        color: ACCENT,
                        border: `1px solid color-mix(in oklab, ${ACCENT} 35%, transparent)`,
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
      )}
    </div>
  );
}
function paginate<T>(list: T[], page: number, pageSize: number): T[] {
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const cur = Math.min(page, totalPages);
  return list.slice((cur - 1) * pageSize, (cur - 1) * pageSize + pageSize);
}
function SBar({
  label,
  value,
  suffix = "%",
}: {
  label: string;
  value: number | null;
  suffix?: string;
}) {
  const v = value ?? 0;
  const color =
    value === null
      ? "var(--color-parchment)"
      : v >= PASS
        ? "var(--color-emerald-elixir)"
        : v >= 50
          ? "var(--color-gold)"
          : "var(--color-crimson)";
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="truncate text-parchment/70">{label}</span>
        <span className="font-ui font-semibold tabular-nums" style={{ color }}>
          {value === null ? "—" : `${v}${suffix}`}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full"
        style={{ background: "color-mix(in oklab, var(--color-spectral) 10%, transparent)" }}
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, v)}%`, background: color }}
        />
      </div>
    </div>
  );
}
function csvCell(s: unknown) {
  const v = s == null ? "" : String(s);
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
function downloadText(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
function downloadCsv(name: string, rows: string[]) {
  downloadText(name, rows.join("\n"), "text/csv;charset=utf-8");
}

// ── Students directory ───────────────────────────────────────────────────────
const STUDENTS_PAGE = 20;
function StudentsTab({ school, data }: { school: School; data: SchoolData }) {
  const { students, studentsLoading: loading, classes } = data;
  const cfgByClass = useMemo(() => configByClass(classes), [classes]);
  const classNameById = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const [q, setQ] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<StudentProfile | null>(null);
  const reset =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return students
      .map((s) => {
        const cfg = s.classId ? cfgByClass.get(s.classId) : undefined;
        const all = cfg && s.classId ? computeAllQuarters(cfg, s, s.classId) : null;
        return {
          s,
          final: all?.final ?? null,
          quarters: QUARTERS.map((qk) => all?.quarters[qk].grade ?? null),
          cards: s.grimoire?.length ?? 0,
          streak: s.starterStreak?.count ?? 0,
          seen: lastSeenMs(s),
        };
      })
      .filter(({ s }) => {
        if (classFilter === "unassigned" && s.classId) return false;
        if (classFilter !== "all" && classFilter !== "unassigned" && s.classId !== classFilter)
          return false;
        if (!needle) return true;
        return `${studentName(s)} ${s.email ?? ""}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => studentName(a.s).localeCompare(studentName(b.s)));
  }, [students, q, classFilter, cfgByClass]);

  const finals = rows.map((r) => r.final).filter((g): g is number => g !== null);
  const atRisk = finals.filter((g) => g < PASS).length;
  const avgFinal = finals.length
    ? Math.round(finals.reduce((a, b) => a + b, 0) / finals.length)
    : null;
  const activeToday = rows.filter(
    (r) => r.seen !== null && Date.now() - r.seen < 24 * 3600_000,
  ).length;
  const shown = paginate(rows, page, STUDENTS_PAGE);

  const exportCsv = () => {
    const header = [
      "Student",
      "Email",
      "Class",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "Final grade",
      "Remarks",
      "Cards",
      "Streak",
      "Last active",
    ];
    const lines = [header.join(",")].concat(
      rows.map(({ s, final, quarters, cards, streak, seen }) =>
        [
          studentName(s),
          s.email ?? "",
          s.classId ? (classNameById.get(s.classId) ?? s.className ?? "") : "",
          ...quarters.map((g) => g ?? ""),
          final ?? "",
          final === null ? "" : final >= PASS ? "Passed" : "Failed",
          cards,
          streak,
          seen === null ? "never" : new Date(seen).toISOString().slice(0, 10),
        ]
          .map(csvCell)
          .join(","),
      ),
    );
    downloadCsv(`${school.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-students.csv`, lines);
  };

  const atRiskRows = rows
    .filter((r) => r.final !== null && r.final < PASS)
    .sort((a, b) => (a.final ?? 0) - (b.final ?? 0))
    .slice(0, 5);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <AlertBanner
          items={
            atRisk > 0
              ? [
                  {
                    icon: AlertTriangle,
                    strong: `${atRisk} student${atRisk === 1 ? "" : "s"} below the pass mark.`,
                    rest: `Final grade under ${PASS} — listed in the rail.`,
                    tone: "bad",
                  },
                ]
              : []
          }
        />

        <div className="rounded-2xl p-5" style={CARD}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
            <MiniStat label="Students" value={students.length} />
            <MiniStat label="Graded" value={finals.length} hint="have computed finals" />
            <MiniStat label="Average final" value={avgFinal ?? "—"} color={sGradeColor(avgFinal)} />
            <MiniStat
              label="At risk"
              value={atRisk}
              hint={`pass mark ${PASS}`}
              color={atRisk ? "var(--color-crimson)" : "var(--color-spectral)"}
            />
            <MiniStat label="Active today" value={activeToday} hint="last 24 h" />
            <MiniStat label="Classes" value={classes.length} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/55" />
            <input
              aria-label="Search students"
              value={q}
              onChange={(e) => reset(setQ)(e.target.value)}
              placeholder="Search students…"
              className={`${SINPUT} pl-9`}
            />
          </div>
          <SFilterSelect
            label="Filter students by class"
            value={classFilter}
            onChange={reset(setClassFilter)}
          >
            <option value="all">All classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="unassigned">No class</option>
          </SFilterSelect>
        </div>

        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center gap-4 py-12 text-sm text-parchment/60"
          >
            <FlaskMark size={48} /> Loading students…
          </div>
        ) : students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students yet"
            body="Students appear here once they join a class in your school. (Already-joined students appear after their next sign-in.)"
            cta={{
              icon: Copy,
              label: "Copy school code",
              onClick: () => {
                void navigator.clipboard.writeText(school.code).catch(() => {});
              },
            }}
          />
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-parchment/50">No students match.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
              <table className="w-full min-w-[880px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-parchment/55">
                    <th scope="col" className="px-3 pb-2 font-medium">
                      Student
                    </th>
                    <th scope="col" className="px-3 pb-2 font-medium">
                      Class
                    </th>
                    {QUARTERS.map((qk) => (
                      <th key={qk} className="px-2 pb-2 text-center font-medium">
                        {qk}
                      </th>
                    ))}
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Final
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Remarks
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Cards
                    </th>
                    <th scope="col" className="px-3 pb-2 text-center font-medium">
                      Streak
                    </th>
                    <th scope="col" className="px-3 pb-2 text-right font-medium">
                      Last active
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ s, final, quarters, cards, streak, seen }) => (
                    <tr
                      key={s.uid}
                      className="border-t transition-colors hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
                      style={{
                        borderColor: "color-mix(in oklab, var(--color-spectral) 8%, transparent)",
                      }}
                    >
                      <td className="px-3 py-2.5">
                        {/* Hover follows the tenant accent, not a hardcoded amber. */}
                        <button
                          onClick={() => setPreview(s)}
                          className="text-left"
                          title={`Open ${studentName(s)}'s report`}
                        >
                          <div className="text-sm font-medium text-spectral transition hover:[color:var(--school-accent)]">
                            {studentName(s)}
                          </div>
                          <div className="text-xs text-parchment/50">{s.email}</div>
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-parchment/70">
                        {s.classId ? (
                          (classNameById.get(s.classId) ?? s.className ?? "—")
                        ) : (
                          <span className="text-parchment/55">No class</span>
                        )}
                      </td>
                      {quarters.map((g, i) => (
                        <td
                          key={i}
                          className="px-2 py-2.5 text-center font-ui text-[13px] font-medium tabular-nums"
                          title={g !== null && g < PASS ? `Below pass mark (${PASS})` : undefined}
                          style={{
                            color:
                              g === null
                                ? "color-mix(in oklab, var(--color-parchment) 55%, transparent)"
                                : sGradeColor(g),
                            textDecoration: g !== null && g < PASS ? "underline" : undefined,
                            textUnderlineOffset: 3,
                          }}
                        >
                          {g ?? "·"}
                          {g !== null && g < PASS && <span className="sr-only"> (below pass)</span>}
                        </td>
                      ))}
                      <td
                        className="px-3 py-2.5 text-center font-ui text-base font-bold tabular-nums"
                        style={{ color: sGradeColor(final) }}
                      >
                        {final ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {final === null ? (
                          <span className="text-parchment/55">—</span>
                        ) : (
                          <SPill tone={final >= PASS ? "good" : "bad"}>
                            {final >= PASS ? "Passed" : "Failed"}
                          </SPill>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
                        {cards || <span className="text-parchment/55">·</span>}
                      </td>
                      <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
                        {streak || <span className="text-parchment/55">·</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-parchment/55 whitespace-nowrap">
                        {timeAgo(seen)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SPager total={rows.length} page={page} pageSize={STUDENTS_PAGE} onPage={setPage} />
          </>
        )}
      </div>

      {/* ── Rail: directory actions + who needs help ── */}
      <aside className="space-y-4">
        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">Export</h3>
          <p className="mb-3 text-xs text-parchment/55">
            Download the current view ({rows.length} student{rows.length === 1 ? "" : "s"}) with
            quarters, finals, remarks and activity as CSV.
          </p>
          <button
            onClick={exportCsv}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold text-mist transition hover:brightness-110"
            style={{ background: ACCENT }}
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>

        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">At risk</h3>
          {atRiskRows.length === 0 ? (
            <p className="text-xs text-parchment/55">
              No graded student is below the pass mark of {PASS}.
            </p>
          ) : (
            <>
              <p className="mb-3 text-xs text-parchment/55">
                Lowest final grades first — click a name for the full report.
              </p>
              <ul className="space-y-2">
                {atRiskRows.map((r) => (
                  <li key={r.s.uid}>
                    <button
                      onClick={() => setPreview(r.s)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
                      style={{ border: "1px solid var(--color-border)" }}
                    >
                      <span
                        className="min-w-0 truncate text-[13px] text-parchment/85"
                        title={studentName(r.s)}
                      >
                        {studentName(r.s)}
                      </span>
                      <span
                        className="font-ui text-[13px] font-bold tabular-nums"
                        style={{ color: "var(--color-crimson)" }}
                      >
                        {r.final}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">
            About this directory
          </h3>
          <p className="text-xs text-parchment/55">
            Students join by entering a class join code. A student who joined before your school was
            linked appears here after their next sign-in.
          </p>
        </div>
      </aside>

      {preview && (
        <StudentReport
          student={{ uid: preview.uid, name: studentName(preview), data: preview }}
          classId={preview.classId ?? "—"}
          config={
            preview.classId
              ? (cfgByClass.get(preview.classId) ?? normalizeConfig(null))
              : normalizeConfig(null)
          }
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

// ── School-wide analytics (+ AI) ─────────────────────────────────────────────
function buildSchoolInsights(
  schoolName: string,
  students: StudentProfile[],
  classes: SchoolClass[],
  cfgByClass: Map<string, GradingConfig>,
): ClassInsightsInput {
  const rows = students.map((s) => ({ s, final: studentFinal(s, cfgByClass) }));
  const finals = rows.map((r) => r.final).filter((g): g is number => g !== null);
  const classAverage = finals.length
    ? Math.round(finals.reduce((a, b) => a + b, 0) / finals.length)
    : null;
  const passing = finals.filter((g) => g >= PASS).length;

  // Quarter averages across the whole school (each student under their class cfg).
  const quarterAverages = QUARTERS.map((qk) => {
    const vals: number[] = [];
    for (const { s } of rows) {
      if (!s.classId) continue;
      const cfg = cfgByClass.get(s.classId);
      if (!cfg) continue;
      const g = computeAllQuarters(cfg, s, s.classId).quarters[qk].grade;
      if (g !== null) vals.push(g);
    }
    return {
      quarter: qk,
      average: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
    };
  });

  // Component + topic health from entered raw scores across every class.
  const comp: Record<string, { raw: number; high: number }> = {
    ww: { raw: 0, high: 0 },
    pt: { raw: 0, high: 0 },
    qa: { raw: 0, high: 0 },
  };
  const topicAcc: Record<string, { raw: number; high: number }> = {};
  const perStudentComp: Record<string, Record<string, { raw: number; high: number }>> = {};
  for (const { s } of rows) {
    if (!s.classId) continue;
    const cfg = cfgByClass.get(s.classId);
    if (!cfg) continue;
    const sc = (perStudentComp[s.uid] = {
      ww: { raw: 0, high: 0 },
      pt: { raw: 0, high: 0 },
      qa: { raw: 0, high: 0 },
    });
    for (const qk of QUARTERS)
      for (const c of COMPONENTS)
        for (const it of cfg.items[qk][c.key]) {
          const v = scoresFor(s, s.classId, qk)[it.id];
          if (typeof v !== "number") continue;
          comp[c.key].raw += v;
          comp[c.key].high += it.total;
          sc[c.key].raw += v;
          sc[c.key].high += it.total;
          if (it.topic) {
            const t = topicAcc[it.topic] ?? { raw: 0, high: 0 };
            t.raw += v;
            t.high += it.total;
            topicAcc[it.topic] = t;
          }
        }
  }
  const pct = (a: { raw: number; high: number }) =>
    a.high > 0 ? Math.round((a.raw / a.high) * 100) : null;
  const componentAverages = COMPONENTS.map((c) => ({
    component: c.label,
    average: pct(comp[c.key]),
  }));
  const topicAverages = Object.entries(topicAcc)
    .filter(([, a]) => a.high > 0)
    .map(([topic, a]) => ({ topic, average: Math.round((a.raw / a.high) * 100) }));

  const studentsOut = rows.map(({ s, final }) => {
    const acc = perStudentComp[s.uid];
    let weakest: string | null = null,
      worst = Infinity;
    if (acc)
      for (const c of COMPONENTS) {
        const p = pct(acc[c.key]);
        if (p !== null && p < worst) {
          worst = p;
          weakest = c.label;
        }
      }
    return { name: studentName(s), final, weakestComponent: weakest };
  });

  return {
    className: schoolName,
    passMark: PASS,
    classAverage,
    passing,
    total: rows.length,
    quarterAverages,
    componentAverages,
    topicAverages,
    students: studentsOut,
  };
}

function AnalyticsTab({
  school,
  data,
  onJump,
}: {
  school: School;
  data: SchoolData;
  onJump?: (t: SchoolTab) => void;
}) {
  const { students, studentsLoading: loading, classes } = data;
  const cfgByClass = useMemo(() => configByClass(classes), [classes]);
  const ai = useAI();
  const [result, setResult] = useState<ClassInsightsResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const input = useMemo(
    () => buildSchoolInsights(school.name, students, classes, cfgByClass),
    [school.name, students, classes, cfgByClass],
  );
  const hasData =
    input.students.some((s) => s.final !== null) ||
    input.componentAverages.some((c) => c.average !== null);

  // Per-class average comparison.
  const perClass = useMemo(
    () =>
      classes
        .map((c) => {
          const cfg = cfgByClass.get(c.id);
          const vals = students
            .filter((s) => s.classId === c.id)
            .map((s) => (cfg ? computeAllQuarters(cfg, s, c.id).final : null))
            .filter((g): g is number => g !== null);
          return {
            name: c.name,
            average: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
            n: vals.length,
          };
        })
        .sort((a, b) => (a.average ?? 999) - (b.average ?? 999)),
    [classes, students, cfgByClass],
  );

  const atRiskCount = input.students.filter((s) => s.final !== null && s.final < PASS).length;

  const generate = async () => {
    setBusy(true);
    setErr("");
    try {
      setResult(await ai.classInsights(input));
    } catch {
      setErr("Couldn't generate insights. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (loading)
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-4 py-12 text-sm text-parchment/60"
      >
        <FlaskMark size={48} /> Loading analytics…
      </div>
    );
  if (!hasData) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No grades to analyse yet"
        body="Once teachers set up their gradebooks and record scores, school-wide analytics appear here."
        cta={
          onJump
            ? { icon: BookOpen, label: "Check gradebook setup", onClick: () => onJump("classes") }
            : undefined
        }
      />
    );
  }

  const exportReport = () => {
    const lines = [
      "Section,Metric,Value",
      `Summary,School average,${input.classAverage ?? ""}`,
      `Summary,Passing,${input.passing}/${input.total}`,
      `Summary,At risk,${atRiskCount}`,
      ...perClass.map((c) => `Class average,${csvCell(c.name)},${c.average ?? ""}`),
      ...input.quarterAverages.map((q) => `Quarter average,${q.quarter},${q.average ?? ""}`),
      ...input.componentAverages.map((c) => `Component,${csvCell(c.component)},${c.average ?? ""}`),
      ...input.topicAverages.map((t) => `Topic,${csvCell(t.topic)},${t.average}`),
    ];
    downloadCsv(`${school.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-analytics.csv`, lines);
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          onClick={exportReport}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-mist transition hover:brightness-110"
          style={{ background: ACCENT }}
        >
          <Download className="h-3.5 w-3.5" /> Export report
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "School average",
            value: input.classAverage,
            color: sGradeColor(input.classAverage),
          },
          {
            label: "Passing",
            value: `${input.passing}/${input.total}`,
            color: "var(--color-spectral)",
          },
          {
            label: "At risk",
            value: atRiskCount,
            color: atRiskCount ? "var(--color-crimson)" : "var(--color-spectral)",
          },
          { label: "Classes", value: classes.length, color: "var(--color-spectral)" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl p-4" style={CARD}>
            <div className="mb-2 text-xs font-medium text-parchment/55">{s.label}</div>
            <div
              className="font-ui text-2xl font-semibold leading-none tracking-tight tabular-nums"
              style={{ color: s.color }}
            >
              {s.value ?? "—"}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-4 font-ui text-[15px] font-semibold">Class comparison</h3>
          {perClass.length === 0 ? (
            <p className="text-sm text-parchment/50">No classes.</p>
          ) : (
            <div className="space-y-3">
              {perClass.map((c) => (
                <SBar key={c.name} label={`${c.name} (${c.n})`} value={c.average} suffix="" />
              ))}
            </div>
          )}
        </div>
        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-4 font-ui text-[15px] font-semibold">Component health</h3>
          <div className="space-y-3">
            {input.componentAverages.map((c) => (
              <SBar key={c.component} label={c.component} value={c.average} />
            ))}
          </div>
          {input.topicAverages.length > 0 && (
            <>
              <h3 className="mb-3 mt-5 font-ui text-[15px] font-semibold">Weak spots by topic</h3>
              <div className="space-y-3">
                {[...input.topicAverages]
                  .sort((a, b) => a.average - b.average)
                  .map((t) => (
                    <SBar key={t.topic} label={t.topic} value={t.average} />
                  ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Quarter trend across the whole school */}
        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-4 font-ui text-[15px] font-semibold">Quarter averages</h3>
          <div className="space-y-3">
            {input.quarterAverages.map((qa) => (
              <SBar key={qa.quarter} label={qa.quarter} value={qa.average} suffix="" />
            ))}
          </div>
          <p className="mt-3 text-[11px] text-parchment/55">
            School-wide average of computed quarterly grades (DepEd transmutation, each student
            under their own class's grading config).
          </p>
        </div>

        {/* DepEd descriptor distribution of final grades */}
        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-4 font-ui text-[15px] font-semibold">Grade distribution</h3>
          {(() => {
            const finalsAll = input.students
              .map((s) => s.final)
              .filter((g): g is number => g !== null);
            // Chart tokens only — never the interactive accent (§13 addendum 2);
            // adjacent bands get distinct steps so meaning isn't colour-ambiguous.
            const bands = [
              {
                label: "90–100 · Outstanding",
                lo: 90,
                hi: 100,
                color: "var(--color-emerald-elixir)",
              },
              {
                label: "85–89 · Very satisfactory",
                lo: 85,
                hi: 89,
                color:
                  "color-mix(in oklab, var(--color-emerald-elixir) 55%, var(--color-parchment))",
              },
              { label: "80–84 · Satisfactory", lo: 80, hi: 84, color: "var(--chart-3)" },
              { label: "75–79 · Fairly satisfactory", lo: 75, hi: 79, color: "var(--color-gold)" },
              {
                label: "Below 75 · Did not meet expectations",
                lo: 0,
                hi: 74,
                color: "var(--color-crimson)",
              },
            ].map((b) => ({ ...b, n: finalsAll.filter((g) => g >= b.lo && g <= b.hi).length }));
            return (
              <div className="flex flex-wrap items-center gap-5">
                <SDonut
                  segments={bands.map((b) => ({ label: b.label, n: b.n, color: b.color }))}
                  centerValue={input.classAverage ?? "—"}
                  centerLabel="school avg"
                />
                <div className="min-w-[180px] flex-1 space-y-2">
                  {bands.map((b) => (
                    <div key={b.label} className="flex items-center gap-2 text-xs">
                      <span
                        className="h-2.5 w-2.5 flex-shrink-0 rounded-sm"
                        style={{ background: b.color, opacity: b.n ? 1 : 0.25 }}
                      />
                      <span className="flex-1 truncate text-parchment/70">{b.label}</span>
                      <span className="font-ui font-semibold tabular-nums text-spectral">
                        {b.n}
                      </span>
                      <span className="w-9 text-right font-ui text-[11px] tabular-nums text-parchment/55">
                        {finalsAll.length ? Math.round((b.n / finalsAll.length) * 100) : 0}%
                      </span>
                    </div>
                  ))}
                  <p className="pt-1 text-[11px] text-parchment/55">
                    {finalsAll.length} student{finalsAll.length === 1 ? "" : "s"} with a computed
                    final grade.
                  </p>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* AI narrative */}
      <div className="rounded-2xl p-5" style={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="inline-flex items-center gap-2 font-ui text-[15px] font-semibold">
            <Lightbulb className="h-4 w-4 text-gold" /> School analysis &amp; recommendations
          </h3>
          {/* No spinner (§11) and no "✨ AI" cliché — plain busy text does the job. */}
          <button
            onClick={generate}
            disabled={busy}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
            style={{ background: ACCENT }}
          >
            {busy ? "Analysing…" : result ? "Regenerate" : "Generate insights"}
          </button>
        </div>
        {err && <p className="mt-3 text-xs text-crimson">{err}</p>}
        {!result && !busy && (
          <p className="mt-3 text-sm text-parchment/60">
            Generate a written analysis across every class — weakest areas, students at risk of
            failing, and recommended actions.{" "}
            {ai.configured === false &&
              "(No AI key configured — a rule-based summary is produced from the same figures.)"}
          </p>
        )}
        {result && (
          <div className="mt-4 space-y-5">
            <div className="flex items-start gap-2">
              <span
                className="mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={
                  result.source === "gemini"
                    ? {
                        color: "var(--color-amber-scry)",
                        background: "color-mix(in oklab, var(--color-amber-scry) 14%, transparent)",
                      }
                    : {
                        color: "var(--color-parchment)",
                        background: "color-mix(in oklab, var(--color-parchment) 12%, transparent)",
                      }
                }
              >
                {result.source === "gemini" ? "AI-generated" : "Rule-based"}
              </span>
              <p className="flex-1 text-sm leading-relaxed text-parchment/80">{result.summary}</p>
            </div>
            {result.weakAreas.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-parchment/55">Weakest areas</p>
                <div className="space-y-2">
                  {result.weakAreas.map((w, i) => (
                    <div
                      key={i}
                      className="rounded-xl px-3.5 py-2.5"
                      style={{ border: "1px solid var(--color-border)" }}
                    >
                      <p className="text-sm font-semibold" style={{ color: ACCENT }}>
                        {w.area}
                      </p>
                      <p className="text-xs text-parchment/65">{w.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {result.atRisk.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-parchment/55">
                  At risk of failing ({result.atRisk.length})
                </p>
                <div className="space-y-1.5">
                  {result.atRisk.map((a, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl px-3.5 py-2.5"
                      style={{ border: "1px solid var(--color-border)" }}
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-crimson" />
                      <div>
                        <p className="text-sm font-semibold text-spectral">{a.name}</p>
                        <p className="text-xs text-parchment/65">{a.reason}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {result.recommendations.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-parchment/55">Recommendations</p>
                <ul className="space-y-1.5">
                  {result.recommendations.map((r, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-parchment/80">
                      <span aria-hidden className="flex-shrink-0 text-parchment/55">
                        –
                      </span>{" "}
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SchoolDashboard() {
  const { profile } = useUserProfile();
  const navigate = useNavigate();
  // Tab lives in the URL (?tab=…): refresh keeps your place, Back works.
  const { tab: tabParam } = Route.useSearch();
  const tab: SchoolTab = tabParam ?? "overview";
  const setTab = (t: SchoolTab) => {
    void navigate({ to: "/school", search: t === "overview" ? {} : { tab: t } });
  };
  const schoolId = profile?.schoolId;
  const adminEmail = profile?.email ?? profile?.displayName ?? "";
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!schoolId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    getSchool(schoolId)
      .then((s) => {
        if (alive) {
          setSchool(s);
          setLoading(false);
          // Keep the public school-code card (used by the School Door) in
          // step with this school — self-heals schools created before it existed.
          if (s) void ensureSchoolCodeLookup(s);
        }
      })
      .catch(() => {
        if (alive) {
          setLoadError(true);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [schoolId, retryTick]);

  // The console's live data, subscribed ONCE here and shared by every tab —
  // switching tabs no longer re-subscribes and re-downloads the collections (R2).
  const {
    teachers,
    loading: teachersLoading,
    error: teachersError,
  } = useSchoolTeachers(school?.id);
  const { classes, loading: classesLoading, error: classesError } = useSchoolClasses(school?.id);
  const {
    students,
    loading: studentsLoading,
    error: studentsError,
  } = useSchoolStudents(school?.id);
  const data: SchoolData = {
    teachers,
    teachersLoading,
    classes,
    classesLoading,
    students,
    studentsLoading,
    dataError: teachersError ?? classesError ?? studentsError,
  };

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/" });
  };

  const TABS = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "teachers", label: "Teachers", icon: GraduationCap },
    { key: "classes", label: "Classes", icon: BookOpen },
    { key: "students", label: "Students", icon: Users },
    { key: "analytics", label: "Analytics", icon: TrendingUp },
    { key: "school", label: "School", icon: SchoolIcon },
  ] as const;

  const body = loading ? (
    // §11 precedent: the flask mark, never a spinning icon.
    <div
      role="status"
      aria-live="polite"
      className="mt-16 flex flex-col items-center justify-center gap-4 text-sm text-parchment/60"
    >
      <FlaskMark size={56} /> Loading your school…
    </div>
  ) : loadError ? (
    <div className="mx-auto mt-16 max-w-sm rounded-2xl p-6 text-center" style={CARD}>
      <AlertTriangle className="mx-auto mb-3 h-6 w-6 text-crimson" aria-hidden />
      <p className="text-sm text-parchment/75">
        Couldn't load your school — check your connection and try again.
      </p>
      <button
        onClick={() => setRetryTick((t) => t + 1)}
        className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-mist transition hover:brightness-110"
        style={{ background: ACCENT }}
      >
        <RotateCcw className="h-3.5 w-3.5" /> Retry
      </button>
    </div>
  ) : !school ? (
    <p className="mt-10 text-center text-parchment/60">
      No school is linked to this account yet. Ask a super admin to assign you to a school.
    </p>
  ) : (
    <>
      {data.dataError && (
        <div
          className="mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm"
          role="alert"
          style={{ ...CARD, borderLeft: "3px solid var(--color-crimson)" }}
        >
          <AlertTriangle className="h-4 w-4 flex-shrink-0 text-crimson" aria-hidden />
          <span className="text-parchment/80">
            {data.dataError} Some lists below may be incomplete.
          </span>
        </div>
      )}
      {tab === "overview" && <SchoolOverview school={school} data={data} onJump={setTab} />}
      {tab === "teachers" && <TeachersCard school={school} data={data} />}
      {tab === "classes" && <ClassesOversight school={school} data={data} onJump={setTab} />}
      {tab === "students" && <StudentsTab school={school} data={data} />}
      {tab === "analytics" && <AnalyticsTab school={school} data={data} onJump={setTab} />}
      {tab === "school" && (
        <div className="space-y-5">
          <CodeCard school={school} />
          <BrandingCard school={school} onSaved={(s) => setSchool(s)} />
          <SchoolRecordsCard school={school} data={data} />
          <DataAccessCard school={school} data={data} />
        </div>
      )}
    </>
  );

  const activeLabel = TABS.find((t) => t.key === tab)?.label ?? "Overview";

  // Sidebar sections — grouped like a real macOS source list, not one flat "Menu".
  const NAV_GROUPS: { label?: string; keys: SchoolTab[] }[] = [
    { keys: ["overview"] },
    { label: "Manage", keys: ["teachers", "classes", "students"] },
    { label: "Insights", keys: ["analytics"] },
    { label: "Settings", keys: ["school"] },
  ];
  const tabOf = (k: SchoolTab) => TABS.find((t) => t.key === k)!;

  // Contrast-guarded tenant accent: a per-theme pair derived from brandColor
  // (darkened for the light surface, lightened for the dark one), exactly how
  // --amber-scry itself flips. Invalid/absent brand → theme-aware amber.
  const brand =
    school?.brandColor && /^#[0-9a-f]{6}$/i.test(school.brandColor) ? school.brandColor : null;

  return (
    <div
      // Calm paper canvas — the ledger spine carries the character; no arcane
      // orb wash behind administrative records.
      className="school-shell grimoire-display min-h-screen font-ui text-spectral"
      style={{
        background: "var(--color-mist)",
        ...(brand ? {} : { ["--school-accent" as string]: "var(--color-amber-scry)" }),
        // Data-viz palette — charts draw from these five, never from the
        // interactive accent (palette jobs: teal=interactive, gold=official,
        // red=urgent; violet lives ONLY here as a chart colour).
        ["--chart-1" as string]: "var(--color-teal)",
        ["--chart-2" as string]: "var(--color-gold)",
        ["--chart-3" as string]: "var(--color-amber-scry)",
        ["--chart-4" as string]: "var(--color-wraith)",
        ["--chart-5" as string]: "color-mix(in oklab, var(--color-parchment) 45%, transparent)",
      }}
    >
      {brand && (
        <style>{`.school-shell{--school-accent:${guardAccent(brand, "#e8e1d1", false)}}.dark .school-shell{--school-accent:${guardAccent(brand, "#141d2e", true)}}`}</style>
      )}

      {/* ── Desktop sidebar — the Administrator's Ledger spine: a constant
          night-navy panel (same in both themes, like a book's spine) with the
          school's seal and gold for the open page. Not a floating glass rail. ── */}
      <aside
        className="hidden md:flex fixed inset-y-0 left-0 z-40 w-60 flex-col px-3 pb-3 pt-5"
        style={{
          background: "var(--color-ledger)",
          borderRight: "1px solid color-mix(in oklab, var(--color-ledger-gold) 22%, transparent)",
        }}
      >
        {/* Platform anchor — quiet, the school is the star */}
        <Link
          to="/"
          className="flex items-center gap-1.5 px-2.5 text-[11px] font-medium tracking-[0.18em] uppercase text-ledger-ink/40 transition-colors hover:text-ledger-ink/70"
        >
          <img
            src="/images/logo-outline.png"
            alt=""
            className="h-3.5 w-3.5 object-contain opacity-70"
          />{" "}
          AlcheMix
        </Link>

        {/* School seal — a round gold-ringed mark, like a wax seal on the spine */}
        <div className="mt-5 flex items-center gap-3 px-2.5">
          <span
            className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-full"
            style={{
              background: "color-mix(in oklab, var(--color-ledger-gold) 10%, transparent)",
              border: "1px solid color-mix(in oklab, var(--color-ledger-gold) 45%, transparent)",
            }}
          >
            {school?.logoUrl ? (
              <img src={school.logoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="font-display text-base text-ledger-gold">
                {(school?.name?.[0] ?? "S").toUpperCase()}
              </span>
            )}
          </span>
          <div className="min-w-0">
            <p
              className="truncate text-[13px] font-semibold leading-tight text-ledger-ink"
              title={school?.name}
            >
              {school?.name ?? "Your school"}
            </p>
            <p className="mt-0.5 text-[11px] text-ledger-ink/50">Administration</p>
          </div>
        </div>

        <div
          className="mx-2.5 mt-4 h-px"
          style={{ background: "color-mix(in oklab, var(--color-ledger-gold) 25%, transparent)" }}
        />

        <nav className="mt-3 flex-1 space-y-4 overflow-y-auto scroll-slim">
          {NAV_GROUPS.map((g, gi) => (
            <div key={g.label ?? gi}>
              {g.label && (
                <p className="mb-1 px-2.5 text-[11px] font-medium text-ledger-ink/45">{g.label}</p>
              )}
              <div className="space-y-0.5">
                {g.keys.map((k) => {
                  const t = tabOf(k);
                  const active = tab === t.key;
                  return (
                    <button
                      key={t.key}
                      onClick={() => setTab(t.key)}
                      aria-current={active ? "page" : undefined}
                      className="relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--color-ledger-ink)_6%,transparent)]"
                      style={
                        active
                          ? {
                              background:
                                "color-mix(in oklab, var(--color-ledger-gold) 13%, transparent)",
                            }
                          : undefined
                      }
                    >
                      {/* The open page is marked in gold — the ledger's own accent. */}
                      <t.icon
                        className={`h-4 w-4 flex-shrink-0 ${active ? "text-ledger-gold" : "text-ledger-ink/45"}`}
                      />
                      <span
                        className={`flex-1 text-[13px] ${active ? "font-semibold text-ledger-ink" : "text-ledger-ink/70"}`}
                      >
                        {t.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div
          className="mt-2 border-t pt-2.5"
          style={{ borderColor: "color-mix(in oklab, var(--color-ledger-ink) 12%, transparent)" }}
        >
          <div className="flex items-center gap-2 px-1.5">
            <span
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-ledger-gold"
              style={{
                background: "color-mix(in oklab, var(--color-ledger-gold) 14%, transparent)",
                border: "1px solid color-mix(in oklab, var(--color-ledger-gold) 35%, transparent)",
              }}
            >
              {(adminEmail[0] ?? "S").toUpperCase()}
            </span>
            <p className="min-w-0 flex-1 truncate text-xs text-ledger-ink/60" title={adminEmail}>
              {adminEmail || "Signed in"}
            </p>
            <ThemeToggle className="!h-7 !w-7" />
            <button
              onClick={handleSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-ledger-ink/50 transition-colors hover:text-ledger-ink"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Mobile top bar ── */}
      <header className="glass-strong md:hidden fixed top-2 inset-x-2 z-40 flex h-14 items-center justify-between rounded-2xl px-4">
        <Link to="/" className="flex items-center gap-2">
          <img src="/images/logo-outline.png" alt="" className="h-6 w-6 object-contain" />
          <span className="font-display text-base">{activeLabel}</span>
        </Link>
        <div className="flex items-center gap-1.5">
          {/* 44px-class touch targets on the touch surface. */}
          <ThemeToggle className="!h-10 !w-10" />
          <button
            onClick={handleSignOut}
            aria-label="Sign out"
            className="flex h-10 w-10 items-center justify-center rounded-full text-parchment/55 transition-colors hover:text-crimson"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* ── Content ── */}
      <div className="relative z-10 px-5 pt-20 pb-28 md:pl-[16.5rem] md:pr-8 md:pt-9 md:pb-12">
        <div className="mx-auto max-w-6xl">
          {/* ONE title block: eyebrow + section + date on the baseline.
              (The old layout stacked a second "Monday 16 November" title
              under this one — two headers, the school name three times.) */}
          <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-parchment/55">
                {school?.name ?? "Your school"}
              </p>
              <h1 className="font-display mt-1 text-2xl leading-tight md:text-3xl">
                {activeLabel}
              </h1>
            </div>
            <p className="hidden text-[13px] text-parchment/60 sm:block">
              {new Date().toLocaleDateString(undefined, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </header>
          {/* The ledger's rule — one gold double hairline under the title,
              the single piece of ornament on the page. */}
          <div className="mb-7" aria-hidden>
            <div
              className="h-px"
              style={{ background: "color-mix(in oklab, var(--color-gold) 50%, transparent)" }}
            />
            <div
              className="mt-[3px] h-px"
              style={{ background: "color-mix(in oklab, var(--color-gold) 22%, transparent)" }}
            />
          </div>
          {body}
        </div>
      </div>

      {/* ── Mobile section bar — 4 primary tabs + a More sheet (≤5 items, §7b) ── */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-40"
          onClick={() => setMoreOpen(false)}
          aria-hidden
        />
      )}
      {moreOpen && (
        <div className="glass-strong md:hidden fixed bottom-20 right-2 z-50 w-48 overflow-hidden rounded-2xl p-1.5">
          {TABS.slice(4).map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => {
                  setTab(t.key);
                  setMoreOpen(false);
                }}
                aria-current={active ? "page" : undefined}
                className="flex w-full min-h-11 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] transition-colors hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
                style={
                  active
                    ? {
                        background: `color-mix(in oklab, ${ACCENT} 14%, transparent)`,
                        color: ACCENT,
                      }
                    : { color: "var(--color-spectral)" }
                }
              >
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            );
          })}
        </div>
      )}
      <nav
        aria-label="Console sections"
        className="glass-strong md:hidden fixed bottom-2 inset-x-2 z-50 flex h-16 items-stretch justify-around overflow-hidden rounded-2xl"
      >
        {TABS.slice(0, 4).map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => {
                setTab(t.key);
                setMoreOpen(false);
              }}
              aria-label={t.label}
              aria-current={active ? "page" : undefined}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 transition-colors"
              style={{
                color: active
                  ? ACCENT
                  : "color-mix(in oklab, var(--color-parchment) 70%, transparent)",
              }}
            >
              {active && (
                <span
                  className="absolute top-0 h-0.5 w-8 rounded-full"
                  style={{ background: ACCENT }}
                />
              )}
              <t.icon className="h-5 w-5" />
              <span className="text-[11px] font-medium">{t.label}</span>
            </button>
          );
        })}
        {(() => {
          const moreActive = tab === "analytics" || tab === "school";
          return (
            <button
              onClick={() => setMoreOpen((o) => !o)}
              aria-label="More sections"
              aria-expanded={moreOpen}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 transition-colors"
              style={{
                color: moreActive
                  ? ACCENT
                  : "color-mix(in oklab, var(--color-parchment) 70%, transparent)",
              }}
            >
              {moreActive && (
                <span
                  className="absolute top-0 h-0.5 w-8 rounded-full"
                  style={{ background: ACCENT }}
                />
              )}
              <MoreHorizontal className="h-5 w-5" />
              <span className="text-[11px] font-medium">More</span>
            </button>
          );
        })()}
      </nav>
    </div>
  );
}

function CodeCard({ school }: { school: School }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(school.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="rounded-2xl p-5" style={CARD}>
      <h3 className="font-ui text-[15px] font-semibold text-spectral">School code</h3>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="font-ui text-3xl font-semibold tracking-[0.18em] text-spectral tabular-nums">
          {school.code}
        </span>
        <button
          onClick={copy}
          aria-label="Copy code"
          className="flex h-10 w-10 items-center justify-center rounded-full text-parchment/60 transition hover:text-spectral"
          style={{ border: "1px solid var(--color-border)" }}
        >
          {copied ? (
            <Check className="h-4 w-4" style={{ color: "var(--color-emerald-elixir)" }} />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          <span aria-live="polite" className="sr-only">
            {copied ? "Code copied" : ""}
          </span>
        </button>
      </div>
      <p className="mt-3 text-sm text-parchment/60">
        Your school's permanent identifier. It is fixed — only a super admin can change it. Teachers
        you add below are bound to{" "}
        <span className="font-semibold text-spectral">{school.name}</span>, and each gets their own
        class code to share with students.
      </p>
    </div>
  );
}

// Default brand = the resolved light-theme --amber-scry (a color input needs a
// literal hex; never scatter invented hexes through components — one constant).
const DEFAULT_BRAND = "#b7791f";

function BrandingCard({ school, onSaved }: { school: School; onSaved: (s: School) => void }) {
  const [name, setName] = useState(school.name);
  const [logo, setLogo] = useState<string | null>(school.logoUrl ?? null);
  const [color, setColor] = useState(school.brandColor ?? DEFAULT_BRAND);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty =
    name.trim() !== school.name ||
    logo !== (school.logoUrl ?? null) ||
    color !== (school.brandColor ?? DEFAULT_BRAND);

  const pickLogo = async (f: File | undefined) => {
    if (!f) return;
    const raw = await fileToDataUrl(f);
    setLogo(await downscale(raw, 256, 0.7));
  };

  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setErr("");
    try {
      await updateSchool(school.id, { name: name.trim(), logoUrl: logo, brandColor: color });
      onSaved({ ...school, name: name.trim(), logoUrl: logo, brandColor: color });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch {
      // A silent failure just un-busied the button — say what happened.
      setErr("Couldn't save your changes. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl p-5" style={CARD}>
      <h3 className="mb-4 font-ui text-[15px] font-semibold text-spectral">
        Details &amp; branding
      </h3>
      <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
        {/* Logo */}
        <div className="flex flex-col items-center gap-2">
          <div
            className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl"
            style={{
              background: "color-mix(in oklab, var(--color-mist) 70%, transparent)",
              border: `2px solid color-mix(in oklab, ${color} 45%, transparent)`,
            }}
          >
            {logo ? (
              <img src={logo} alt="School logo" className="h-full w-full object-cover" />
            ) : (
              <SchoolIcon className="h-8 w-8 text-parchment/55" />
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => pickLogo(e.target.files?.[0])}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 text-[11px] text-parchment/70 transition hover:text-spectral"
          >
            <Upload className="h-3.5 w-3.5" /> {logo ? "Replace" : "Upload"} logo
          </button>
          {logo && (
            <button
              onClick={() => setLogo(null)}
              className="text-[11px] text-parchment/55 hover:text-crimson transition"
            >
              remove
            </button>
          )}
        </div>

        {/* Fields */}
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-parchment/55">
              School name
            </label>
            <input value={name} onChange={(e) => setName(e.target.value)} className={SINPUT} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-parchment/55">
              Brand color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-9 w-14 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                aria-label="Brand color"
              />
              <span className="font-mono text-xs text-parchment/70">{color}</span>
            </div>
            <p className="mt-1.5 text-[11px] text-parchment/55">
              Very light colours are automatically deepened on-screen so buttons and links stay
              readable.
            </p>
          </div>
          {err && (
            <p role="alert" className="text-xs text-crimson">
              {err}
            </p>
          )}
          <button
            onClick={save}
            disabled={busy || !dirty || !name.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
            style={{ background: ACCENT }}
          >
            {saved ? (
              <>
                <Check className="h-4 w-4" /> Saved
              </>
            ) : busy ? (
              "Saving…"
            ) : (
              "Save changes"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Read-only inventory of every record this school holds in the system. */
function SchoolRecordsCard({ school, data }: { school: School; data: SchoolData }) {
  const { teachers, students, classes } = data;
  const cfgByClass = useMemo(() => configByClass(classes), [classes]);

  const rec = useMemo(() => {
    const r = { quizzes: 0, missions: 0, bulletins: 0, items: 0, marks: 0 };
    for (const c of classes) {
      r.quizzes += c.quizzes?.length ?? 0;
      r.missions += c.missions?.length ?? 0;
      r.bulletins += c.announcements?.length ?? 0;
      const cfg = cfgByClass.get(c.id);
      if (!cfg) continue;
      r.items += gradingItemCount(cfg);
      for (const s of students) {
        if (s.classId !== c.id) continue;
        for (const qk of QUARTERS) {
          const scores = scoresFor(s, c.id, qk);
          for (const comp of COMPONENTS)
            for (const it of cfg.items[qk][comp.key])
              if (typeof scores[it.id] === "number") r.marks++;
        }
      }
    }
    return r;
  }, [classes, students, cfgByClass]);

  return (
    <div className="rounded-2xl p-5" style={CARD}>
      <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">System records</h3>
      <p className="mb-5 text-sm text-parchment/55">
        Everything this school stores in AlcheMix, counted live. Records live in Firebase;
        platform-level backups are run by the super admin. Your school's own exports and audit trail
        are in the Data access card below.
      </p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        <MiniStat
          label="Teacher profiles"
          value={teachers.length}
          hint={`${(school.teacherEmails ?? []).length} provisioned emails`}
        />
        <MiniStat
          label="Student profiles"
          value={students.length}
          hint={`${students.filter((s) => s.classId).length} enrolled`}
        />
        <MiniStat
          label="Class records"
          value={classes.length}
          hint={`${classes.filter((c) => !c.archived).length} active`}
        />
        <MiniStat label="School admins" value={(school.adminEmails ?? []).length} />
        <MiniStat label="Quizzes" value={rec.quizzes} hint="on class documents" />
        <MiniStat label="Missions" value={rec.missions} />
        <MiniStat label="Bulletin posts" value={rec.bulletins} />
        <MiniStat label="Score items" value={rec.items} hint="gradebook columns defined" />
        <MiniStat
          label="Raw marks entered"
          value={rec.marks.toLocaleString()}
          hint="teacher-recorded scores"
        />
        <MiniStat
          label="Join codes"
          value={classes.length + 1}
          hint="class codes + the school code"
        />
      </div>
    </div>
  );
}

/** Data access — the school's own records, exportable, plus its audit trail. */
function DataAccessCard({ school, data }: { school: School; data: SchoolData }) {
  const { teachers, students, classes } = data;
  const { entries, loading } = useSchoolAuditLog(school.id, 50);
  const [confirmJson, setConfirmJson] = useState(false);

  const slug = school.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const exportTeachers = () =>
    downloadCsv(`${slug}-teachers.csv`, [
      "Name,Email,Status,Last sign-in",
      ...teachers.map((t) =>
        [
          t.displayName ?? "",
          t.email ?? "",
          t.status ?? "pending",
          typeof t.lastLoginAt?.seconds === "number"
            ? new Date(t.lastLoginAt.seconds * 1000).toISOString().slice(0, 10)
            : "never",
        ]
          .map(csvCell)
          .join(","),
      ),
    ]);
  const exportStudents = () =>
    downloadCsv(`${slug}-student-roster.csv`, [
      "Name,Email,Class",
      ...students.map((s) =>
        [
          s.displayName ?? "",
          s.email ?? "",
          s.classId ? (classes.find((c) => c.id === s.classId)?.name ?? s.className ?? "") : "",
        ]
          .map(csvCell)
          .join(","),
      ),
    ]);
  const exportClasses = () =>
    downloadCsv(`${slug}-classes.csv`, [
      "Class,Teacher,Join code,Archived,Students",
      ...classes.map((c) => {
        const t = teachers.find((x) => x.uid === c.teacherId);
        return [
          c.name,
          t?.displayName ?? t?.email ?? c.teacherId,
          c.joinCode ?? c.id,
          c.archived ? "yes" : "no",
          students.filter((s) => s.classId === c.id).length,
        ]
          .map(csvCell)
          .join(",");
      }),
    ]);
  const exportJson = () =>
    downloadText(
      `${slug}-data.json`,
      JSON.stringify(
        { exportedAt: new Date().toISOString(), school, teachers, classes, students },
        null,
        2,
      ),
      "application/json",
    );

  const EXPORTS = [
    { icon: GraduationCap, label: "Teachers (CSV)", onClick: exportTeachers },
    { icon: Users, label: "Student roster (CSV)", onClick: exportStudents },
    { icon: BookOpen, label: "Classes (CSV)", onClick: exportClasses },
    // The full JSON holds every grade and email — one caution step before it leaves.
    { icon: FileJson, label: "Full data (JSON)", onClick: () => setConfirmJson(true) },
  ];

  return (
    <div className="rounded-2xl p-5" style={CARD}>
      {confirmJson && (
        <ConfirmDialog
          title="Export full data?"
          body="The JSON file contains every student's grades, emails and profile fields this school stores. Handle it as confidential records — store it securely and delete it when no longer needed."
          confirmLabel="Download JSON"
          tone="accent"
          accentColor={ACCENT}
          cardStyle={CARD}
          onConfirm={exportJson}
          onClose={() => setConfirmJson(false)}
        />
      )}
      <h3 className="mb-1 inline-flex items-center gap-2 font-ui text-[15px] font-semibold text-spectral">
        <Database className="h-4 w-4" style={{ color: ACCENT }} /> Data access
      </h3>
      <p className="mb-4 text-sm text-parchment/55">
        Your school's own records — download them any time. The full JSON export includes every
        grade, score and profile field this school stores.
      </p>
      <div className="mb-6 flex flex-wrap gap-2">
        {EXPORTS.map((e) => (
          <button
            key={e.label}
            onClick={e.onClick}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition hover:brightness-110"
            style={{
              color: ACCENT,
              border: `1px solid color-mix(in oklab, ${ACCENT} 35%, transparent)`,
              background: `color-mix(in oklab, ${ACCENT} 8%, transparent)`,
            }}
          >
            <e.icon className="h-3.5 w-3.5" /> {e.label}
          </button>
        ))}
      </div>

      <h4 className="mb-1 text-sm font-semibold text-spectral">Audit trail</h4>
      <p className="mb-3 text-xs text-parchment/55">
        Every privileged action taken in this school's console — who approved, revoked or changed
        what. Append-only; nobody can edit or delete entries.
      </p>
      {loading ? (
        <p className="py-4 text-sm text-parchment/55">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="py-4 text-sm text-parchment/55">
          No entries yet. Actions appear here as they happen (recorded from the day audit stamping
          was enabled).
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] text-parchment/55">
                <th scope="col" className="px-3 pb-2 font-medium">
                  When
                </th>
                <th scope="col" className="px-3 pb-2 font-medium">
                  By
                </th>
                <th scope="col" className="px-3 pb-2 font-medium">
                  Action
                </th>
                <th scope="col" className="px-3 pb-2 font-medium">
                  Target
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr
                  key={e.id}
                  className="border-t"
                  style={{
                    borderColor: "color-mix(in oklab, var(--color-spectral) 8%, transparent)",
                  }}
                >
                  <td className="px-3 py-2 text-xs text-parchment/55 whitespace-nowrap">
                    {timeAgo(e.at ? e.at.seconds * 1000 : null)}
                  </td>
                  <td className="px-3 py-2 text-xs text-parchment/75">
                    {e.actorEmail ?? e.actorUid}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-mono text-xs text-spectral">{e.action}</span>
                  </td>
                  <td className="px-3 py-2 text-xs text-parchment/70">
                    {e.targetLabel ?? e.targetId ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function statusBadge(s?: string) {
  const m: Record<string, { label: string; tone: keyof typeof PILL_TONES }> = {
    pending: { label: "Pending", tone: "warn" },
    approved: { label: "Approved", tone: "good" },
    rejected: { label: "Revoked", tone: "bad" },
  };
  const v = m[s ?? "pending"] ?? m.pending;
  return <SPill tone={v.tone}>{v.label}</SPill>;
}

function TeacherRow({
  t,
  code,
  classCount,
  studentCount,
  avg,
  gradebookSet,
}: {
  t: SchoolTeacher;
  code?: string;
  classCount: number;
  studentCount: number;
  avg: number | null;
  gradebookSet: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [verif, setVerif] = useState<Verification | null>(null);
  const [loadedVerif, setLoadedVerif] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<null | "reject" | "revoke">(null);
  const pending = (t.status ?? "pending") === "pending";

  const act = async (fn: (uid: string) => Promise<void>) => {
    setBusy(true);
    try {
      await fn(t.uid);
    } finally {
      setBusy(false);
    }
  };
  const review = async () => {
    setOpen((o) => !o);
    if (!loadedVerif) {
      setVerif(await getVerification(t.uid));
      setLoadedVerif(true);
    }
  };
  const copyCode = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const ROW_BORDER = {
    borderColor: "color-mix(in oklab, var(--color-spectral) 8%, transparent)",
  } as const;

  return (
    <>
      <tr
        className="border-t transition-colors hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
        style={ROW_BORDER}
      >
        <td className="px-3 py-2.5">
          <div className="text-sm font-medium text-spectral">
            {t.displayName ?? t.email ?? "Unnamed"}
          </div>
          {t.email && <div className="text-xs text-parchment/50">{t.email}</div>}
        </td>
        <td className="px-3 py-2.5 text-xs text-parchment/55 whitespace-nowrap">
          {timeAgo(
            typeof t.lastLoginAt?.seconds === "number" ? t.lastLoginAt.seconds * 1000 : null,
          )}
        </td>
        <td className="px-3 py-2.5">
          {code ? (
            <button
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] text-spectral transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
              style={{ border: "1px solid var(--color-border)" }}
              title="Class code — students enter this to join"
            >
              <KeyRound className="h-3 w-3 text-parchment/55" />{" "}
              <span className="font-ui font-semibold tracking-[0.15em]">{code}</span>
              {copied ? (
                <Check className="h-3 w-3" style={{ color: "var(--color-emerald-elixir)" }} />
              ) : (
                <Copy className="h-3 w-3 opacity-50" />
              )}
              <span aria-live="polite" className="sr-only">
                {copied ? "Code copied" : ""}
              </span>
            </button>
          ) : (
            <span className="text-parchment/55">—</span>
          )}
        </td>
        <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
          {classCount}
        </td>
        <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
          {studentCount}
        </td>
        <td
          className="px-3 py-2.5 text-center font-ui font-semibold tabular-nums"
          title={avg !== null && avg < PASS ? `Below pass mark (${PASS})` : undefined}
          style={{ color: sGradeColor(avg) }}
        >
          {avg ?? "—"}
        </td>
        <td className="px-3 py-2.5 text-center">
          <SPill tone={gradebookSet ? "good" : "warn"}>{gradebookSet ? "Set" : "Not set"}</SPill>
        </td>
        <td className="px-3 py-2.5 text-center">{statusBadge(t.status)}</td>
        <td className="px-3 py-2.5" style={STICKY_CELL}>
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <button
              onClick={review}
              aria-expanded={open}
              aria-controls={`verif-${t.uid}`}
              className="min-h-8 rounded-lg px-2.5 py-2 text-[11px] text-parchment/70 transition hover:text-spectral"
              style={{ border: "1px solid var(--color-border)" }}
            >
              {open ? "Hide ID" : "Review ID"}
            </button>
            {pending ? (
              <>
                <button
                  onClick={() => act(approveTeacher)}
                  disabled={busy}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
                  style={{ background: "var(--color-emerald-elixir)" }}
                >
                  <Check className="h-3.5 w-3.5" /> Approve
                </button>
                <button
                  onClick={() => setConfirming("reject")}
                  disabled={busy}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-2 text-[11px] transition disabled:opacity-50"
                  style={{ color: "var(--color-crimson)", border: "1px solid var(--color-border)" }}
                >
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
              </>
            ) : (t.status ?? "approved") === "approved" ? (
              <button
                onClick={() => setConfirming("revoke")}
                disabled={busy}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-2 text-[11px] transition disabled:opacity-50"
                style={{ color: "var(--color-crimson)", border: "1px solid var(--color-border)" }}
              >
                <UserX className="h-3.5 w-3.5" /> Revoke
              </button>
            ) : (
              <button
                onClick={() => void act(approveTeacher)}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50"
                style={{
                  color: "var(--color-emerald-elixir)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <Check className="h-3.5 w-3.5" /> Reinstate
              </button>
            )}
          </div>
        </td>
      </tr>
      {confirming && (
        <ConfirmDialog
          title={confirming === "reject" ? "Reject application?" : "Revoke access?"}
          body={
            confirming === "reject" ? (
              <>
                Reject{" "}
                <span className="font-semibold text-spectral">{t.displayName ?? t.email}</span>'s
                application? They won't be able to use the teacher console.
              </>
            ) : (
              <>
                Revoke{" "}
                <span className="font-semibold text-spectral">{t.displayName ?? t.email}</span>'s
                access? They won't be able to use the teacher console until reinstated.
              </>
            )
          }
          confirmLabel={confirming === "reject" ? "Reject" : "Revoke"}
          cardStyle={CARD}
          onConfirm={() =>
            act(
              confirming === "reject" ? rejectTeacher : (uid) => setTeacherStatus(uid, "rejected"),
            )
          }
          onClose={() => setConfirming(null)}
        />
      )}
      {open && (
        <tr className="border-t" style={ROW_BORDER}>
          <td colSpan={9} id={`verif-${t.uid}`} className="px-3 py-3">
            <div className="grid max-w-xl grid-cols-2 gap-3">
              {verif ? (
                <>
                  <figure>
                    <figcaption className="mb-1 flex items-center gap-1 text-[11px] font-medium text-parchment/55">
                      <IdCard className="h-3 w-3" /> ID
                    </figcaption>
                    {/* Token-mixed backdrop — bg-black/40 was a dark slab in light mode. */}
                    <img
                      src={verif.idImage}
                      alt="Teacher ID"
                      className="h-28 w-full rounded-lg object-contain"
                      style={{
                        border: "1px solid var(--color-border)",
                        background:
                          "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
                      }}
                    />
                  </figure>
                  <figure>
                    <figcaption className="mb-1 flex items-center gap-1 text-[11px] font-medium text-parchment/55">
                      <Camera className="h-3 w-3" /> Selfie
                    </figcaption>
                    <img
                      src={verif.selfie}
                      alt="Teacher selfie"
                      className="h-28 w-full rounded-lg object-cover"
                      style={{ border: "1px solid var(--color-border)" }}
                    />
                  </figure>
                </>
              ) : (
                <p className="col-span-2 text-xs text-parchment/50">
                  No ID/selfie submitted yet — this teacher hasn't completed verification.
                </p>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function TeachersCard({ school, data }: { school: School; data: SchoolData }) {
  const { teachers, teachersLoading: loading, classes, students } = data;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [created, setCreated] = useState<{ email: string; code: string; pw: string } | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [page, setPage] = useState(1);
  const reset =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  // teacherId → their (first, active) class join code, for sharing with students.
  const codeByTeacher = new Map<string, string>();
  for (const c of classes) {
    if (c.archived) continue;
    if (!codeByTeacher.has(c.teacherId)) codeByTeacher.set(c.teacherId, c.joinCode ?? c.id);
  }
  const classCountByTeacher = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of classes) m.set(c.teacherId, (m.get(c.teacherId) ?? 0) + 1);
    return m;
  }, [classes]);
  const cfgByClass = useMemo(() => configByClass(classes), [classes]);
  // Per-teacher: average computed final across their classes + gradebook set?
  const statsByTeacher = useMemo(() => {
    const m = new Map<string, { avg: number | null; gradebookSet: boolean }>();
    const byTeacher = new Map<string, SchoolClass[]>();
    for (const c of classes) {
      const arr = byTeacher.get(c.teacherId) ?? [];
      arr.push(c);
      byTeacher.set(c.teacherId, arr);
    }
    for (const [tid, tcls] of byTeacher) {
      const finals: number[] = [];
      let items = 0;
      for (const c of tcls) {
        const cfg = cfgByClass.get(c.id);
        items += gradingItemCount(cfg);
        if (!cfg) continue;
        for (const s of students) {
          if (s.classId !== c.id) continue;
          const f = computeAllQuarters(cfg, s, c.id).final;
          if (f !== null) finals.push(f);
        }
      }
      m.set(tid, {
        avg: finals.length ? Math.round(finals.reduce((a, b) => a + b, 0) / finals.length) : null,
        gradebookSet: items > 0,
      });
    }
    return m;
  }, [classes, students, cfgByClass]);
  const teacherByClass = useMemo(() => new Map(classes.map((c) => [c.id, c.teacherId])), [classes]);
  const studentCountByTeacher = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of students) {
      const tid = s.classId ? teacherByClass.get(s.classId) : undefined;
      if (tid) m.set(tid, (m.get(tid) ?? 0) + 1);
    }
    return m;
  }, [students, teacherByClass]);
  const pendingCount = teachers.filter((t) => (t.status ?? "pending") === "pending").length;
  const filtered = useMemo(
    () =>
      teachers
        .filter((t) => {
          if (status !== "all" && (t.status ?? "pending") !== status) return false;
          const needle = q.trim().toLowerCase();
          if (!needle) return true;
          return `${t.displayName ?? ""} ${t.email ?? ""}`.toLowerCase().includes(needle);
        })
        .sort((a, b) =>
          (a.displayName ?? a.email ?? "").localeCompare(b.displayName ?? b.email ?? ""),
        ),
    [teachers, q, status],
  );
  const shown = paginate(filtered, page, 15);

  // One input voice console-wide: the SINPUT treatment (4% fill, hairline,
  // accent focus border) — no more parallel INPUT look for forms.
  const INPUT_CLS = SINPUT;
  const inputStyle = undefined;

  const create = async () => {
    setErr("");
    setCreated(null);
    if (!name.trim() || !email.trim()) {
      setErr("Name and email are required.");
      return;
    }
    if (pw.length < 6) {
      setErr("Password must be at least 6 characters.");
      return;
    }
    if (pw !== pw2) {
      setErr("The two passwords don't match — retype the confirmation.");
      return;
    }
    setBusy(true);
    try {
      const res = await createTeacherAccount(
        school.id,
        { name: name.trim(), email: email.trim(), password: pw },
        school.code,
      );
      // Keep the password visible in the success panel — once this form clears
      // there is no other way to recover a mistyped credential.
      setCreated({ email: res.email, code: res.classCode, pw });
      setName("");
      setEmail("");
      setPw("");
      setPw2("");
      setShowPw(false);
    } catch (e) {
      const code = (e as { code?: string } | null)?.code ?? "";
      const msg = (e as { message?: string } | null)?.message;
      const map: Record<string, string> = {
        "auth/email-already-in-use": "An account with that email already exists.",
        "auth/invalid-email": "That doesn't look like a valid email.",
        "auth/weak-password": "Password is too weak (use at least 6 characters).",
      };
      setErr(map[code] ?? msg ?? "Couldn't create the teacher.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      {/* ── Main column: the roster ── */}
      <div className="space-y-4 lg:col-span-2">
        <AlertBanner
          items={
            pendingCount > 0
              ? [
                  {
                    icon: Clock,
                    strong: `${pendingCount} teacher${pendingCount === 1 ? "" : "s"} awaiting approval.`,
                    rest: "Review and approve below.",
                    tone: "warn",
                    onClick: () => setStatus("pending"),
                  },
                ]
              : []
          }
        />

        <div className="rounded-2xl p-5" style={CARD}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
            <MiniStat label="Teachers" value={teachers.length} />
            <MiniStat
              label="Approved"
              value={teachers.filter((t) => (t.status ?? "pending") === "approved").length}
            />
            <MiniStat
              label="Pending"
              value={pendingCount}
              color={pendingCount ? "var(--color-gold)" : "var(--color-spectral)"}
            />
            <MiniStat
              label="Revoked"
              value={teachers.filter((t) => t.status === "rejected").length}
            />
            <MiniStat
              label="Classes run"
              value={classes.length}
              hint={`${classes.filter((c) => !c.archived).length} active`}
            />
            <MiniStat
              label="Students covered"
              value={students.filter((s) => s.classId).length}
              hint="enrolled in a class"
            />
          </div>
        </div>

        <div className="rounded-2xl p-5" style={CARD}>
          {loading ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center justify-center gap-4 py-10 text-sm text-parchment/60"
            >
              <FlaskMark size={48} /> Loading teachers…
            </div>
          ) : teachers.length === 0 ? (
            <p className="py-6 text-center text-sm text-parchment/60">
              No teachers yet. Create the first account in the panel on the right.
            </p>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/55" />
                  <input
                    aria-label="Search teachers"
                    value={q}
                    onChange={(e) => reset(setQ)(e.target.value)}
                    placeholder="Search teachers…"
                    className={`${SINPUT} pl-9`}
                  />
                </div>
                <SFilterSelect
                  label="Filter teachers by status"
                  value={status}
                  onChange={(v) =>
                    reset(setStatus)(v as "all" | "pending" | "approved" | "rejected")
                  }
                >
                  <option value="all">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </SFilterSelect>
              </div>
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-parchment/50">No teachers match.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] border-collapse text-sm">
                    <thead>
                      <tr className="text-left text-[11px] text-parchment/55">
                        <th scope="col" className="px-3 pb-2 font-medium">
                          Teacher
                        </th>
                        <th scope="col" className="px-3 pb-2 font-medium">
                          Signed in
                        </th>
                        <th scope="col" className="px-3 pb-2 font-medium">
                          Class code
                        </th>
                        <th scope="col" className="px-3 pb-2 text-center font-medium">
                          Classes
                        </th>
                        <th scope="col" className="px-3 pb-2 text-center font-medium">
                          Students
                        </th>
                        <th scope="col" className="px-3 pb-2 text-center font-medium">
                          Avg
                        </th>
                        <th scope="col" className="px-3 pb-2 text-center font-medium">
                          Gradebook
                        </th>
                        <th scope="col" className="px-3 pb-2 text-center font-medium">
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-3 pb-2 text-right font-medium"
                          style={STICKY_CELL}
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((t) => {
                        const st = statsByTeacher.get(t.uid);
                        return (
                          <TeacherRow
                            key={t.uid}
                            t={t}
                            code={codeByTeacher.get(t.uid)}
                            classCount={classCountByTeacher.get(t.uid) ?? 0}
                            studentCount={studentCountByTeacher.get(t.uid) ?? 0}
                            avg={st?.avg ?? null}
                            gradebookSet={st?.gradebookSet ?? false}
                          />
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <SPager total={filtered.length} page={page} pageSize={15} onPage={setPage} />
            </>
          )}
        </div>
      </div>

      {/* ── Rail: provisioning — this tab's actions live beside the data ── */}
      <aside className="space-y-4">
        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">Add a teacher</h3>
          <p className="mb-4 text-xs text-parchment/55">
            Creates a real login bound to this school, with a class code to group their students.
          </p>
          <div className="space-y-3">
            <div>
              <label
                htmlFor="t-name"
                className="mb-1 block text-[11px] font-medium text-parchment/55"
              >
                Full name
              </label>
              <input
                id="t-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Maria Santos"
                className={INPUT_CLS}
                style={inputStyle}
              />
            </div>
            <div>
              <label
                htmlFor="t-email"
                className="mb-1 block text-[11px] font-medium text-parchment/55"
              >
                Email
              </label>
              <input
                id="t-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@school.edu"
                className={INPUT_CLS}
                style={inputStyle}
              />
            </div>
            <div>
              <label
                htmlFor="t-pw"
                className="mb-1 block text-[11px] font-medium text-parchment/55"
              >
                Temporary password
              </label>
              <div className="relative">
                <input
                  id="t-pw"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  placeholder="Min 6 characters"
                  className={`${INPUT_CLS} pr-10`}
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-parchment/55 transition hover:text-spectral"
                >
                  {showPw ? (
                    <EyeOff className="h-4 w-4" aria-hidden />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden />
                  )}
                </button>
              </div>
            </div>
            {/* Retype — a mistyped temporary password locks the teacher out
                (reviewer 2026-11-28: "repeat pass upon creating"). */}
            <div>
              <label
                htmlFor="t-pw2"
                className="mb-1 block text-[11px] font-medium text-parchment/55"
              >
                Confirm password
              </label>
              <input
                id="t-pw2"
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                value={pw2}
                onChange={(e) => setPw2(e.target.value)}
                placeholder="Retype the password"
                aria-invalid={!!pw2 && pw2 !== pw}
                className={INPUT_CLS}
                style={{
                  ...(inputStyle ?? {}),
                  ...(pw2 && pw2 !== pw
                    ? { borderColor: "color-mix(in oklab, var(--color-crimson) 60%, transparent)" }
                    : {}),
                }}
              />
              {pw2 && pw2 !== pw && (
                <p className="mt-1 text-[11px] text-crimson">Passwords don't match</p>
              )}
            </div>
          </div>
          {err && (
            <p role="alert" className="mt-2 text-xs text-crimson">
              {err}
            </p>
          )}
          {created && (
            <div
              className="mt-2 rounded-lg px-3 py-2 text-xs"
              style={{
                background: "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)",
                border:
                  "1px solid color-mix(in oklab, var(--color-emerald-elixir) 30%, transparent)",
              }}
            >
              <span className="font-semibold text-teal">{created.email} created.</span>{" "}
              <span className="text-parchment/80">
                They sign in at <span className="font-mono">/teacher/login</span> with password{" "}
                <span className="font-mono font-semibold text-spectral">{created.pw}</span> — note
                it down now; it isn't shown again. Share class code{" "}
                {/* Gold = official code, console-wide (§13 addendum 2). */}
                <span
                  className="font-ui font-bold tracking-[0.15em]"
                  style={{ color: "var(--color-gold)" }}
                >
                  {created.code}
                </span>{" "}
                with their students.
              </span>
            </div>
          )}
          <button
            onClick={create}
            disabled={busy}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
            style={{ background: ACCENT }}
          >
            {busy ? "Creating…" : "Create teacher account"}
          </button>
        </div>

        <div className="rounded-2xl p-5" style={CARD}>
          <h3 className="mb-1 font-ui text-[15px] font-semibold text-spectral">School code</h3>
          <p className="mb-3 text-xs text-parchment/55">
            Teachers can also self-register with this code (they'll wait in Pending until you
            approve their ID).
          </p>
          <CodeChip code={school.code} />
        </div>
      </aside>
    </div>
  );
}
