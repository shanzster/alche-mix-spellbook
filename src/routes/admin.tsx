import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  ShieldCheck,
  Check,
  X,
  LogOut,
  IdCard,
  Camera,
  Inbox,
  ScanFace,
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Search,
  UserCog,
  School,
  Plus,
  ArrowUpRight,
  Pencil,
  Trash2,
  UserPlus,
  ScrollText,
  Database,
  Download,
  Upload,
  Save,
  RotateCcw,
  AlertTriangle,
  Archive,
  FileJson,
  TrendingUp,
  MoreHorizontal,
  ChevronDown,
  Building2,
  PenLine,
} from "lucide-react";
import { RequireRole } from "../components/RequireRole";
import { ContentAdmin } from "../components/content-admin/ContentAdmin";
import { ThemeToggle } from "../components/ThemeToggle";
import { FlaskMark } from "../components/AlcheLoader";
import { CodeChip, ConfirmDialog, pageWindow } from "../components/console-kit";
import { signOut, auth } from "../lib/auth";
import type { Role, StudentProfile } from "../lib/profile";
import {
  usePendingVerifications,
  useAllUsers,
  useAllClasses,
  approveTeacher,
  rejectTeacher,
  setTeacherStatus,
  updateUserAdmin,
  deleteUserProfile,
  createUserAdmin,
  updateClassAdmin,
  deleteClassAdmin,
  type AdminClass,
  type Verification,
} from "../lib/admin";
import {
  BACKUP_COLLECTIONS,
  DEFAULT_BACKUP,
  exportDatabase,
  serializeBackup,
  parseBackup,
  downloadJson,
  countDocs,
  createSnapshot,
  useSnapshots,
  getSnapshotPayload,
  deleteSnapshot,
  restoreBackup,
  type BackupPayload,
  type SnapshotMeta,
  type RestoreReport,
} from "../lib/backup";
import {
  useSchools,
  createSchoolWithAdmin,
  createSchoolAdminAccount,
  regenerateSchoolCode,
  backfillIntoDefaultSchool,
  updateSchool,
  deleteSchool,
  type School as SchoolRec,
} from "../lib/schools";
import { useAuditLog, type AuditEntry } from "../lib/audit";

const TAB_KEYS = [
  "overview",
  "schools",
  "verifications",
  "teachers",
  "users",
  "classes",
  "data",
  "audit",
  "content",
] as const;
type TabKey = (typeof TAB_KEYS)[number];

export const Route = createFileRoute("/admin")({
  // The active tab lives in the URL so refresh keeps your place and Back
  // returns to the previous section instead of exiting the console.
  validateSearch: (search: Record<string, unknown>): { tab?: TabKey } =>
    TAB_KEYS.includes(search.tab as TabKey) ? { tab: search.tab as TabKey } : {},
  component: () => (
    <RequireRole role="admin">
      <AdminConsole />
    </RequireRole>
  ),
});

const ACCENT = "var(--color-wraith)";

// Apple-minimal console surfaces (see reference_ui/APPLE_DESIGN_NOTES.md):
// flat card on a neutral canvas, hairline border, no tint, no glass.
const CARD = {
  background: "var(--color-card)",
  border: "1px solid var(--color-border)",
} as const;
// Table conventions (REQUIREMENTS.md R1 — record lists render as tables).
const ROW_BORDER = {
  borderColor: "color-mix(in oklab, var(--color-spectral) 8%, transparent)",
} as const;
const TH = "px-3 pb-2 font-medium";
const THEAD_ROW = "text-left text-[11px] uppercase tracking-[0.12em] text-parchment/55";

// ── Small building blocks ───────────────────────────────────────────────────

function SectionHead({
  eyebrow,
  title,
  sub,
  right,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-parchment/55">
            {eyebrow}
          </p>
        )}
        <h2 className="font-ui text-[22px] font-bold leading-tight tracking-tight text-spectral">
          {title}
        </h2>
        {sub && <p className="mt-1 max-w-xl text-sm leading-relaxed text-parchment/55">{sub}</p>}
      </div>
      {right && <div className="flex-shrink-0">{right}</div>}
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, { label: string; color: string }> = {
    pending: { label: "Pending", color: "var(--color-gold)" },
    approved: { label: "Approved", color: "var(--color-emerald-elixir)" },
    rejected: { label: "Rejected", color: "var(--color-crimson)" },
  };
  const m = map[status ?? "pending"] ?? map.pending;
  return (
    <span
      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
      style={{ color: m.color, background: `color-mix(in oklab, ${m.color} 10%, transparent)` }}
    >
      {m.label}
    </span>
  );
}

function RoleBadge({ role }: { role?: string }) {
  return (
    <span
      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-parchment/70"
      style={{ border: "1px solid var(--color-border)" }}
    >
      {(role ?? "student").replace("_", " ")}
    </span>
  );
}

function EmptyState({
  icon: Icon,
  title,
  sub,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  sub: string;
}) {
  return (
    <div className="rounded-2xl px-5 py-14 text-center" style={CARD}>
      <span
        className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
        style={{
          background: "color-mix(in oklab, var(--color-spectral) 6%, transparent)",
          color: "color-mix(in oklab, var(--color-parchment) 60%, transparent)",
        }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mb-1 font-ui text-[15px] font-semibold">{title}</h3>
      <p className="mx-auto max-w-sm text-sm text-parchment/55">{sub}</p>
    </div>
  );
}

/** Flask loading pane — the console never shows a bare "Loading…" line. */
function LoadingPane({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-4 py-16 text-sm text-parchment/60"
    >
      <FlaskMark size={48} /> {label}
    </div>
  );
}

/** One visible error surface per tab/component — announced to screen readers. */
function ErrorBanner({ text }: { text: string }) {
  return (
    <div
      role="alert"
      className="mb-4 rounded-xl px-4 py-2.5 text-sm text-crimson"
      style={{
        background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
        border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
      }}
    >
      {text}
    </div>
  );
}

const INPUT =
  "w-full rounded-lg px-3 py-2.5 text-sm text-spectral placeholder:text-parchment/35 outline-none transition " +
  "bg-[color-mix(in_oklab,var(--color-spectral)_4%,transparent)] " +
  "border border-[var(--color-border)] " +
  "focus:border-[color-mix(in_oklab,var(--color-wraith)_55%,transparent)]";

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1.5 block text-xs font-medium text-parchment/55">{label}</span>
      {children}
    </label>
  );
}

/** Minimal flat modal. Escape, backdrop or ✕ dismisses; focus starts on the
 *  close button and Tab wraps inside the dialog. */
function Modal({
  title,
  onClose,
  hideClose,
  children,
}: {
  title: string;
  onClose: () => void;
  hideClose?: boolean;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      // Simple focus trap: wrap Tab / Shift+Tab at the dialog's edges.
      const els = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (els.length === 0) return;
      const first = els[0];
      const last = els[els.length - 1];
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
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full max-w-md rounded-2xl p-5 max-h-[88vh] overflow-y-auto scroll-slim"
        style={{ ...CARD, boxShadow: "0 24px 60px rgba(0,0,0,0.3)" }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-ui text-[17px] font-semibold">{title}</h3>
          {!hideClose && (
            <button
              ref={closeRef}
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full text-parchment/60 transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_6%,transparent)] hover:text-spectral"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

const PRIMARY_BTN =
  "rounded-lg px-4 py-2 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50";

/** A select styled to match INPUT, with a chevron affordance. */
function FilterSelect({
  value,
  onChange,
  ariaLabel,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className={`${INPUT} appearance-none py-2.5 pr-8`}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
    </div>
  );
}

/** Shared result-count + page controls. Hidden when there's nothing to page. */
function Pager({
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
          {/* Windowed page numbers — a long list must not render every button. */}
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
                        background: "color-mix(in oklab, var(--color-wraith) 16%, transparent)",
                        color: "var(--color-wraith)",
                        border:
                          "1px solid color-mix(in oklab, var(--color-wraith) 35%, transparent)",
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

/** Slice a filtered list by page, clamping the page into range. */
function paginate<T>(list: T[], page: number, pageSize: number): T[] {
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const cur = Math.min(page, totalPages);
  return list.slice((cur - 1) * pageSize, (cur - 1) * pageSize + pageSize);
}

/** One shared delete-user confirm — Overview's Manage-users table and the
 *  Users tab go through the same copy and the same handler. */
function DeleteUserDialog({
  user,
  onClose,
  onError,
  onDeleted,
}: {
  user: StudentProfile;
  onClose: () => void;
  onError: (msg: string) => void;
  onDeleted?: () => void;
}) {
  return (
    <ConfirmDialog
      title="Delete user profile?"
      body={
        <>
          Delete{" "}
          <span className="font-semibold text-spectral">{user.displayName ?? user.email}</span>'s
          profile? Their login credential remains (it can't be removed from the client), but they'll
          have no profile. This cannot be undone.
        </>
      }
      confirmLabel="Delete profile"
      cardStyle={CARD}
      onConfirm={async () => {
        try {
          await deleteUserProfile(user.uid, user.displayName ?? user.email ?? undefined);
          onDeleted?.();
        } catch (e) {
          onError(e instanceof Error ? e.message : "Couldn't delete the user.");
        }
      }}
      onClose={onClose}
    />
  );
}

// ── Verification review row (table form — REQUIREMENTS.md R1) ───────────────
function VerificationRow({ v }: { v: Verification }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const act = async (fn: (uid: string) => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn(v.uid);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Action failed — try again.");
    } finally {
      setBusy(false);
    }
  };
  const matched = v.faceMatched;
  const mColor = matched ? "var(--color-emerald-elixir)" : "var(--color-gold)";
  // submittedAt is on the doc (see DATA_INVENTORY D7) but not the Verification type.
  const sub = (v as unknown as { submittedAt?: { seconds?: number } }).submittedAt?.seconds;
  return (
    <>
      <tr className="border-t" style={ROW_BORDER}>
        <td className="px-3 py-2.5 text-sm font-medium text-spectral" title={v.name ?? undefined}>
          {v.name ?? "Unnamed"}
        </td>
        <td
          className="max-w-[220px] truncate px-3 py-2.5 text-parchment/60"
          title={v.email ?? undefined}
        >
          {v.email}
        </td>
        <td className="px-3 py-2.5 text-[11px] whitespace-nowrap" style={{ color: mColor }}>
          <span className="inline-flex items-center gap-1.5">
            <ScanFace className="h-3.5 w-3.5" />
            {matched
              ? `Match${typeof v.faceMatch === "number" ? ` (${v.faceMatch}%)` : ""}`
              : "Needs manual review"}
          </span>
        </td>
        <td className="px-3 py-2.5 text-xs text-parchment/55 whitespace-nowrap">
          {typeof sub === "number" ? new Date(sub * 1000).toLocaleString() : "—"}
        </td>
        <td className="px-3 py-2.5">
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <button
              onClick={() => setOpen((o) => !o)}
              className="min-h-9 rounded-lg px-2.5 py-1.5 text-[11px] text-parchment/70 transition hover:text-spectral"
              style={{ border: "1px solid var(--color-border)" }}
            >
              {open ? "Hide ID" : "Review ID"}
            </button>
            <button
              onClick={() => act(approveTeacher)}
              disabled={busy}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
              style={{ background: "var(--color-emerald-elixir)" }}
            >
              <Check className="h-3.5 w-3.5" /> Approve
            </button>
            <button
              onClick={() => act(rejectTeacher)}
              disabled={busy}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition disabled:opacity-50"
              style={{ color: "var(--color-crimson)", border: "1px solid var(--color-border)" }}
            >
              <X className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        </td>
      </tr>
      {err && (
        <tr className="border-t" style={ROW_BORDER}>
          <td colSpan={5} className="px-3 py-2">
            <p role="alert" className="text-xs text-crimson">
              {err}
            </p>
          </td>
        </tr>
      )}
      {open && (
        <tr className="border-t" style={ROW_BORDER}>
          <td colSpan={5} className="px-3 py-3">
            <div className="grid max-w-2xl grid-cols-2 gap-3">
              <figure>
                <figcaption className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-parchment/55">
                  <IdCard className="h-3 w-3" /> ID
                </figcaption>
                <img
                  src={v.idImage}
                  alt="ID document"
                  className="h-40 w-full rounded-xl object-contain"
                  style={{
                    background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
                    border: "1px solid var(--color-border)",
                  }}
                />
              </figure>
              <figure>
                <figcaption className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-parchment/55">
                  <Camera className="h-3 w-3" /> Selfie
                </figcaption>
                <img
                  src={v.selfie}
                  alt="Selfie"
                  className="h-40 w-full rounded-xl object-cover"
                  style={{ border: "1px solid var(--color-border)" }}
                />
              </figure>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ── Dashboard (Overview) ─────────────────────────────────────────────────────

/** 12.3K-style compact number for the quick-stat tiles. */
function fmtCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 ? 1 : 0)}K`;
  return String(n);
}

/** A quick-stat tile: icon chip on top, big number, label — the reference look.
 *  Clickable to jump to its tab; `highlight` gives it the filled accent card. */
function QuickStat({
  label,
  value,
  icon: Icon,
  highlight,
  attention,
  onClick,
}: {
  label: string;
  value: number;
  icon: ComponentType<{ className?: string }>;
  highlight?: boolean;
  attention?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className="group relative flex flex-col rounded-2xl p-4 text-left transition enabled:cursor-pointer"
      style={highlight ? { background: ACCENT, border: `1px solid ${ACCENT}` } : CARD}
    >
      {attention && (
        <span
          className="absolute right-3 top-3 h-2 w-2 rounded-full"
          style={{
            background: highlight
              ? "var(--color-mist)"
              : "color-mix(in oklab, var(--color-crimson) 90%, var(--color-spectral))",
          }}
        />
      )}
      <div
        className="mb-2.5 flex items-center gap-1.5"
        style={{
          color: highlight
            ? "color-mix(in oklab, var(--color-mist) 75%, transparent)"
            : "color-mix(in oklab, var(--color-parchment) 55%, transparent)",
        }}
      >
        <Icon className="h-3.5 w-3.5" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <div
        className="font-ui text-3xl font-semibold leading-none tracking-tight tabular-nums"
        style={{ color: highlight ? "var(--color-mist)" : "var(--color-spectral)" }}
      >
        {fmtCompact(value)}
      </div>
      {onClick && (
        <ArrowUpRight
          className="absolute bottom-3 right-3 h-3.5 w-3.5 opacity-0 transition group-enabled:group-hover:opacity-50"
          style={{ color: highlight ? "var(--color-mist)" : "var(--color-parchment)" }}
        />
      )}
    </button>
  );
}

/** Grouped bar chart — students vs. educators per school. Real counts only.
 *  Series colours come from the console's --chart-* scale (set on the root). */
function MembersBySchool({ users, schools }: { users: StudentProfile[]; schools: SchoolRec[] }) {
  const groups = useMemo(() => {
    const rows = schools.slice(0, 8).map((s) => ({
      name: s.name,
      students: users.filter((u) => u.schoolId === s.id && (u.role ?? "student") === "student")
        .length,
      teachers: users.filter((u) => u.schoolId === s.id && u.role === "teacher").length,
    }));
    const unStudents = users.filter(
      (u) => !u.schoolId && (u.role ?? "student") === "student",
    ).length;
    const unTeachers = users.filter((u) => !u.schoolId && u.role === "teacher").length;
    if (unStudents + unTeachers > 0)
      rows.push({ name: "Unassigned", students: unStudents, teachers: unTeachers });
    return rows;
  }, [users, schools]);
  const dropped = Math.max(0, schools.length - 8);

  const max = Math.max(1, ...groups.flatMap((g) => [g.students, g.teachers]));
  const ticks = 4;

  return (
    <div className="rounded-2xl p-5" style={CARD}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="inline-flex items-center gap-2 font-ui text-[15px] font-semibold">
            <TrendingUp className="h-4 w-4 text-wraith" /> Statistics
          </h3>
          <p className="mt-0.5 text-xs text-parchment/55">Members per school, by role.</p>
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--chart-1)" }} />{" "}
            Students
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--chart-2)" }} />{" "}
            Educators
          </span>
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="py-10 text-center text-sm text-parchment/55">No members yet.</p>
      ) : (
        <>
          <div className="relative pl-8" style={{ height: 220 }}>
            {/* Y gridlines + labels */}
            {Array.from({ length: ticks + 1 }).map((_, i) => {
              const val = Math.round((max / ticks) * (ticks - i));
              return (
                <div
                  key={i}
                  className="absolute left-0 right-0 flex items-center gap-2"
                  style={{ top: `${(i / ticks) * 100}%` }}
                >
                  <span
                    aria-hidden
                    className="w-6 text-right text-[11px] tabular-nums text-parchment/55"
                  >
                    {val}
                  </span>
                  <span
                    className="h-px flex-1"
                    style={{
                      background: "color-mix(in oklab, var(--color-spectral) 9%, transparent)",
                    }}
                  />
                </div>
              );
            })}
            {/* Bars */}
            <div className="absolute inset-0 left-8 flex items-end justify-around gap-2 pb-6">
              {groups.map((g) => (
                <div key={g.name} className="flex h-full flex-1 flex-col items-center justify-end">
                  {/* Hover tooltips are mouse-only — the sr-only line carries the numbers. */}
                  <span className="sr-only">{`${g.name}: ${g.students} students, ${g.teachers} educators`}</span>
                  <div aria-hidden className="flex h-full w-full items-end justify-center gap-1">
                    <div
                      title={`${g.students} students`}
                      className="w-[22%] max-w-5 rounded-t transition-colors hover:brightness-110"
                      style={{
                        height: `${(g.students / max) * 100}%`,
                        minHeight: g.students ? 3 : 0,
                        background: "var(--chart-1)",
                      }}
                    />
                    <div
                      title={`${g.teachers} educators`}
                      className="w-[22%] max-w-5 rounded-t transition-colors hover:brightness-110"
                      style={{
                        height: `${(g.teachers / max) * 100}%`,
                        minHeight: g.teachers ? 3 : 0,
                        background: "var(--chart-2)",
                      }}
                    />
                  </div>
                  <span
                    className="mt-2 max-w-full truncate text-[11px] text-parchment/55"
                    title={g.name}
                  >
                    {g.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
          {dropped > 0 && (
            <p className="mt-2 text-[11px] text-parchment/55">
              and {dropped} more school{dropped === 1 ? "" : "s"} not shown
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Pending educator verifications — approve/reject inline, or jump to review. */
function PendingApprovals({
  items,
  loading,
  onReview,
}: {
  items: Verification[];
  loading: boolean;
  onReview: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const act = async (uid: string, fn: (uid: string) => Promise<void>) => {
    setBusy(uid);
    setErr("");
    try {
      await fn(uid);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Action failed — try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex h-full flex-col rounded-2xl p-5" style={CARD}>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-ui text-[15px] font-semibold">Pending approvals</h3>
        {items.length > 0 && (
          <button
            onClick={onReview}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-wraith transition hover:brightness-110"
          >
            Review all <ArrowUpRight className="h-3 w-3" />
          </button>
        )}
      </div>
      {err && (
        <p role="alert" className="mb-3 text-xs text-crimson">
          {err}
        </p>
      )}
      {loading ? (
        <LoadingPane label="Loading approvals…" />
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <span
            className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl"
            style={{
              color: "var(--color-emerald-elixir)",
              background: "color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent)",
            }}
          >
            <Check className="h-5 w-5" />
          </span>
          <p className="text-sm text-parchment/60">All caught up — no educators waiting.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.slice(0, 5).map((v) => (
            <div key={v.uid} className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
                style={{
                  color: "var(--color-gold)",
                  background: "color-mix(in oklab, var(--color-gold) 12%, transparent)",
                }}
              >
                <IdCard className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div
                  className="truncate text-sm font-semibold leading-tight"
                  title={v.name ?? undefined}
                >
                  {v.name ?? "Unnamed educator"}
                </div>
                <div
                  className="truncate text-[11px] text-parchment/55"
                  title={v.email ?? undefined}
                >
                  {v.email}
                </div>
              </div>
              <button
                onClick={() => act(v.uid, approveTeacher)}
                disabled={busy === v.uid}
                aria-label="Approve"
                className="flex h-9 w-9 items-center justify-center rounded-lg transition hover:brightness-110 disabled:opacity-50"
                style={{
                  color: "var(--color-emerald-elixir)",
                  border:
                    "1px solid color-mix(in oklab, var(--color-emerald-elixir) 35%, transparent)",
                }}
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => act(v.uid, rejectTeacher)}
                disabled={busy === v.uid}
                aria-label="Reject"
                className="flex h-9 w-9 items-center justify-center rounded-lg transition hover:brightness-110 disabled:opacity-50"
                style={{
                  color: "var(--color-crimson)",
                  border: "1px solid color-mix(in oklab, var(--color-crimson) 35%, transparent)",
                }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {items.length > 5 && (
            <p className="pt-1 text-center text-[11px] text-parchment/55">
              +{items.length - 5} more —{" "}
              <button onClick={onReview} className="text-wraith hover:underline">
                review all
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function csvCell(s: unknown): string {
  const v = s == null ? "" : String(s);
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const MANAGE_PAGE = 15;

/** Manage-users table: role filter + search + CSV export + bulk select + row actions. */
function ManageUsers({
  users,
  schools,
  onEdit,
}: {
  users: StudentProfile[];
  schools: SchoolRec[];
  onEdit: (u: StudentProfile) => void;
}) {
  const [role, setRole] = useState<"all" | Role>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<StudentProfile | null>(null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
  const allRef = useRef<HTMLInputElement>(null);
  const schoolName = (id?: string) => (id ? schools.find((s) => s.id === id)?.name : undefined);

  const rows = useMemo(
    () =>
      users.filter((u) => {
        if (role !== "all" && (u.role ?? "student") !== role) return false;
        const hay = `${u.displayName ?? ""} ${u.email ?? ""} ${u.role ?? "student"}`.toLowerCase();
        return hay.includes(q.trim().toLowerCase());
      }),
    [users, role, q],
  );
  const shown = paginate(rows, page, MANAGE_PAGE);

  const toggle = (uid: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(uid)) n.delete(uid);
      else n.add(uid);
      return n;
    });
  const allOn = rows.length > 0 && rows.every((r) => sel.has(r.uid));
  const someOn = rows.some((r) => sel.has(r.uid));
  const toggleAll = () => setSel(allOn ? new Set() : new Set(rows.map((r) => r.uid)));
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = !allOn && someOn;
  }, [allOn, someOn]);

  // Escape closes the row-action dropdown.
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  const exportCsv = (which: StudentProfile[]) => {
    const header = ["Name", "Email", "Role", "Status", "School"];
    const lines = [header.join(",")].concat(
      which.map((u) =>
        [
          u.displayName ?? "",
          u.email ?? "",
          u.role ?? "student",
          u.role === "teacher" ? (u.status ?? "pending") : "",
          schoolName(u.schoolId) ?? "",
        ]
          .map(csvCell)
          .join(","),
      ),
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alchemix-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runBulkDelete = async () => {
    const chosen = rows.filter((r) => sel.has(r.uid));
    setBulkBusy(true);
    setNotice(null);
    let ok = 0;
    let fail = 0;
    // Chunked so a long selection doesn't fire hundreds of writes at once.
    for (let i = 0; i < chosen.length; i += 10) {
      const res = await Promise.allSettled(
        chosen
          .slice(i, i + 10)
          .map((u) => deleteUserProfile(u.uid, u.displayName ?? u.email ?? undefined)),
      );
      for (const r of res) {
        if (r.status === "fulfilled") ok++;
        else fail++;
      }
    }
    setBulkBusy(false);
    setSel(new Set());
    setNotice({
      text: `${ok} deleted${fail ? `, ${fail} failed` : ""}.`,
      kind: fail ? "error" : "ok",
    });
  };

  const selCount = rows.filter((r) => sel.has(r.uid)).length;

  return (
    <div className="rounded-2xl p-5" style={CARD}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-ui text-[15px] font-semibold">Manage users</h3>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search…"
              aria-label="Search users"
              className={`${INPUT} w-44 pl-9 py-2`}
            />
          </div>
          <div className="relative">
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value as "all" | Role);
                setPage(1);
              }}
              aria-label="Filter by role"
              className={`${INPUT} appearance-none py-2 pr-8`}
            >
              <option value="all">All roles</option>
              <option value="student">Students</option>
              <option value="teacher">Teachers</option>
              <option value="school_admin">School admins</option>
              <option value="admin">Admins</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
          </div>
          <button
            onClick={() => exportCsv(selCount ? rows.filter((r) => sel.has(r.uid)) : rows)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-mist transition hover:brightness-110"
            style={{ background: "var(--color-wraith)" }}
          >
            <Download className="h-3.5 w-3.5" /> Export{selCount ? ` (${selCount})` : ""}
          </button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className="mb-3 rounded-lg px-3 py-2 text-xs"
          style={
            notice.kind === "error"
              ? {
                  color: "var(--color-crimson)",
                  background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
                  border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
                }
              : {
                  color: "var(--color-emerald-elixir)",
                  background: "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)",
                  border:
                    "1px solid color-mix(in oklab, var(--color-emerald-elixir) 30%, transparent)",
                }
          }
        >
          {notice.text}
        </div>
      )}

      {selCount > 0 && (
        <div
          className="mb-3 flex items-center justify-between rounded-lg px-3 py-2 text-xs"
          style={{
            background: "color-mix(in oklab, var(--color-wraith) 10%, transparent)",
            border: "1px solid color-mix(in oklab, var(--color-wraith) 28%, transparent)",
          }}
        >
          <span className="text-parchment/80">{selCount} selected</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportCsv(rows.filter((r) => sel.has(r.uid)))}
              className="font-semibold text-wraith hover:brightness-110"
            >
              Export selected
            </button>
            <button
              onClick={() => setConfirmBulk(true)}
              disabled={bulkBusy}
              className="font-semibold text-crimson hover:brightness-110 disabled:opacity-50"
            >
              {bulkBusy ? "Deleting…" : "Delete selected"}
            </button>
            <button
              onClick={() => setSel(new Set())}
              className="text-parchment/60 hover:text-spectral"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-parchment/55">
              <th className="w-8 pb-2 pl-1">
                <input
                  ref={allRef}
                  type="checkbox"
                  checked={allOn}
                  onChange={toggleAll}
                  aria-label="Select all"
                  style={{ accentColor: "var(--color-wraith)" }}
                />
              </th>
              <th className="pb-2 font-medium">User</th>
              <th className="pb-2 font-medium">Email</th>
              <th className="pb-2 font-medium">Role</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">School</th>
              <th className="w-10 pb-2" />
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.uid} className="border-t" style={ROW_BORDER}>
                <td className="py-2.5 pl-1">
                  <input
                    type="checkbox"
                    checked={sel.has(u.uid)}
                    onChange={() => toggle(u.uid)}
                    aria-label={`Select ${u.displayName ?? u.email}`}
                    style={{ accentColor: "var(--color-wraith)" }}
                  />
                </td>
                <td
                  className="py-2.5 pr-3 font-medium text-spectral"
                  title={u.displayName ?? undefined}
                >
                  {u.displayName ?? "—"}
                </td>
                <td
                  className="max-w-[200px] truncate py-2.5 pr-3 text-parchment/70"
                  title={u.email ?? undefined}
                >
                  {u.email}
                </td>
                <td className="py-2.5 pr-3">
                  <RoleBadge role={u.role} />
                </td>
                <td className="py-2.5 pr-3">
                  {u.role === "teacher" ? (
                    <StatusBadge status={u.status} />
                  ) : (
                    <span className="text-parchment/30">—</span>
                  )}
                </td>
                <td
                  className="max-w-[160px] truncate py-2.5 pr-3 text-parchment/70"
                  title={schoolName(u.schoolId)}
                >
                  {schoolName(u.schoolId) ?? <span className="text-parchment/30">—</span>}
                </td>
                <td className="relative py-2.5">
                  <button
                    onClick={() => setMenu(menu === u.uid ? null : u.uid)}
                    aria-label="Row actions"
                    aria-haspopup="menu"
                    aria-expanded={menu === u.uid}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/55 transition hover:bg-wraith/10 hover:text-spectral"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {menu === u.uid && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setMenu(null)}
                        aria-hidden
                      />
                      <div
                        role="menu"
                        className="absolute right-0 z-20 mt-1 w-32 overflow-hidden rounded-lg py-1 text-xs"
                        style={{ ...CARD, boxShadow: "0 8px 24px rgba(0,0,0,0.22)" }}
                      >
                        <button
                          role="menuitem"
                          onClick={() => {
                            setMenu(null);
                            onEdit(u);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left transition hover:bg-wraith/10"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          role="menuitem"
                          onClick={() => {
                            setMenu(null);
                            setDeleting(u);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-crimson transition hover:bg-crimson/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="py-8 text-center text-sm text-parchment/55">No users match.</p>
        )}
      </div>
      <Pager total={rows.length} page={page} pageSize={MANAGE_PAGE} onPage={setPage} />

      {deleting && (
        <DeleteUserDialog
          user={deleting}
          onClose={() => setDeleting(null)}
          onError={(msg) => setNotice({ text: msg, kind: "error" })}
          onDeleted={() =>
            setSel((s) => {
              const n = new Set(s);
              n.delete(deleting.uid);
              return n;
            })
          }
        />
      )}
      {confirmBulk && (
        <ConfirmDialog
          title="Delete selected profiles?"
          body={
            <>
              Delete <span className="font-semibold text-spectral">{selCount}</span> user profile
              {selCount === 1 ? "" : "s"}? This cannot be undone.
            </>
          }
          confirmLabel={`Delete ${selCount}`}
          cardStyle={CARD}
          onConfirm={runBulkDelete}
          onClose={() => setConfirmBulk(false)}
        />
      )}
    </div>
  );
}

function DashboardTab({
  users,
  classesCount,
  pendingVerifs,
  vLoading,
  onGo,
}: {
  users: StudentProfile[];
  classesCount: number;
  pendingVerifs: Verification[];
  vLoading: boolean;
  onGo: (t: TabKey) => void;
}) {
  const { schools } = useSchools();
  const [editing, setEditing] = useState<StudentProfile | null>(null);
  const students = users.filter((u) => (u.role ?? "student") === "student").length;
  const teachers = users.filter((u) => u.role === "teacher").length;

  return (
    <div>
      <SectionHead
        eyebrow="Administration"
        title="Dashboard"
        sub="Your platform at a glance — members, schools, classes and educator approvals."
      />

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <QuickStat
          label="Total users"
          value={users.length}
          icon={Users}
          onClick={() => onGo("users")}
        />
        <QuickStat
          label="Students"
          value={students}
          icon={GraduationCap}
          onClick={() => onGo("users")}
        />
        <QuickStat
          label="Teachers"
          value={teachers}
          icon={UserCog}
          onClick={() => onGo("teachers")}
        />
        <QuickStat
          label="Schools"
          value={schools.length}
          icon={Building2}
          onClick={() => onGo("schools")}
        />
        <QuickStat
          label="Classes"
          value={classesCount}
          icon={BookOpen}
          onClick={() => onGo("classes")}
        />
        <QuickStat
          label="To verify"
          value={pendingVerifs.length}
          icon={ShieldCheck}
          highlight={pendingVerifs.length > 0}
          attention={pendingVerifs.length > 0}
          onClick={() => onGo("verifications")}
        />
      </div>

      {/* Chart + Pending approvals */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <MembersBySchool users={users} schools={schools} />
        <PendingApprovals
          items={pendingVerifs}
          loading={vLoading}
          onReview={() => onGo("verifications")}
        />
      </div>

      {/* Manage table */}
      <div className="mt-5">
        <ManageUsers users={users} schools={schools} onEdit={setEditing} />
      </div>

      {editing && (
        <UserEditModal user={editing} schools={schools} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

const TEACHERS_PAGE = 15;

function TeachersTab({
  users,
  loading,
  error,
}: {
  users: StudentProfile[];
  loading: boolean;
  error: string | null;
}) {
  const allTeachers = useMemo(() => users.filter((u) => u.role === "teacher"), [users]);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [page, setPage] = useState(1);
  const set = async (uid: string, status: "approved" | "rejected") => {
    setBusy(uid);
    setActionError("");
    try {
      await setTeacherStatus(uid, status);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Couldn't update the teacher's status.");
    } finally {
      setBusy(null);
    }
  };

  const pendingCount = allTeachers.filter((t) => (t.status ?? "pending") === "pending").length;
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return allTeachers.filter((t) => {
      if (status !== "all" && (t.status ?? "pending") !== status) return false;
      if (!needle) return true;
      return `${t.displayName ?? ""} ${t.email ?? ""} ${t.className ?? ""}`
        .toLowerCase()
        .includes(needle);
    });
  }, [allTeachers, q, status]);
  const shown = paginate(filtered, page, TEACHERS_PAGE);
  const reset =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  return (
    <div>
      <SectionHead
        eyebrow="Educators"
        title="Teachers"
        sub="Approve or revoke educator access across all schools."
        right={
          <span
            className="rounded-full px-3 py-1 text-[11px] font-semibold"
            style={{
              color: "var(--color-gold)",
              background: "color-mix(in oklab, var(--color-gold) 12%, transparent)",
              border: "1px solid color-mix(in oklab, var(--color-gold) 30%, transparent)",
            }}
          >
            {pendingCount} pending
          </span>
        }
      />

      {error && <ErrorBanner text={error} />}
      {actionError && <ErrorBanner text={actionError} />}

      {loading ? (
        <LoadingPane label="Loading teachers…" />
      ) : allTeachers.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No teachers yet"
          sub="Teachers appear here after a school admin provisions them and they sign in."
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                value={q}
                onChange={(e) => reset(setQ)(e.target.value)}
                placeholder="Search name, email or class…"
                aria-label="Search teachers"
                className={`${INPUT} pl-9`}
              />
            </div>
            <FilterSelect
              value={status}
              onChange={(v) => reset(setStatus)(v as typeof status)}
              ariaLabel="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </FilterSelect>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No teachers match"
              sub="Try a different search term or status filter."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className={THEAD_ROW}>
                    <th className={TH}>Teacher</th>
                    <th className={TH}>Email</th>
                    <th className={TH}>Class</th>
                    <th className={`${TH} text-center`}>Status</th>
                    <th className={`${TH} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((t) => (
                    <tr key={t.uid} className="border-t" style={ROW_BORDER}>
                      <td
                        className="px-3 py-2.5 text-sm font-medium text-spectral"
                        title={t.displayName ?? t.email ?? undefined}
                      >
                        {t.displayName ?? t.email}
                      </td>
                      <td
                        className="max-w-[220px] truncate px-3 py-2.5 text-parchment/60"
                        title={t.email ?? undefined}
                      >
                        {t.email}
                      </td>
                      <td className="px-3 py-2.5 text-parchment/60">
                        {t.className ?? <span className="text-parchment/30">—</span>}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {t.status !== "approved" ? (
                          <button
                            onClick={() => set(t.uid, "approved")}
                            disabled={busy === t.uid}
                            className="min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
                            style={{ background: "var(--color-emerald-elixir)" }}
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            onClick={() => set(t.uid, "rejected")}
                            disabled={busy === t.uid}
                            className="min-h-9 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition disabled:opacity-50"
                            style={{
                              color: "var(--color-crimson)",
                              border: "1px solid var(--color-border)",
                            }}
                          >
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager total={filtered.length} page={page} pageSize={TEACHERS_PAGE} onPage={setPage} />
        </>
      )}
    </div>
  );
}

function UserEditModal({
  user,
  schools,
  onClose,
}: {
  user: StudentProfile;
  schools: SchoolRec[];
  onClose: () => void;
}) {
  const [displayName, setDisplayName] = useState(user.displayName ?? "");
  const [role, setRole] = useState<Role>(user.role ?? "student");
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">(
    (user.status as "pending" | "approved" | "rejected" | undefined) ?? "pending",
  );
  const [schoolId, setSchoolId] = useState(user.schoolId ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const save = async () => {
    setErr("");
    setBusy(true);
    try {
      await updateUserAdmin(user.uid, {
        displayName: displayName.trim() || undefined,
        role,
        status: role === "teacher" ? status : undefined,
        schoolId: schoolId || null,
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Edit user" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Email">
          <input value={user.email ?? ""} disabled className={`${INPUT} opacity-60`} />
        </Field>
        <Field label="Display name">
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Role">
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={INPUT}>
            <option value="student">student</option>
            <option value="teacher">teacher</option>
            <option value="school_admin">school admin</option>
            <option value="admin">admin</option>
          </select>
        </Field>
        {role === "teacher" && (
          <Field label="Teacher status">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className={INPUT}
            >
              <option value="pending">pending</option>
              <option value="approved">approved</option>
              <option value="rejected">rejected</option>
            </select>
          </Field>
        )}
        <Field label="School">
          <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)} className={INPUT}>
            <option value="">— none —</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        {role === "admin" && (
          <p className="text-[11px] text-gold/80">
            Note: platform-admin powers come from the email allowlist in code, not this field.
          </p>
        )}
        {err && (
          <p role="alert" className="text-xs text-crimson">
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs text-parchment/70 hover:text-spectral transition"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={busy}
            className={PRIMARY_BTN}
            style={{ background: "var(--color-wraith)" }}
          >
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function UserCreateModal({ schools, onClose }: { schools: SchoolRec[]; onClose: () => void }) {
  const [role, setRole] = useState<"student" | "teacher" | "school_admin">("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const needsSchool = role !== "student";

  const submit = async () => {
    setErr("");
    if (!email.trim()) {
      setErr("Email is required.");
      return;
    }
    if (pw.length < 6) {
      setErr("Password must be at least 6 characters.");
      return;
    }
    if (needsSchool && !schoolId) {
      setErr("Pick a school for this role.");
      return;
    }
    setBusy(true);
    try {
      await createUserAdmin({
        role,
        name: name.trim(),
        email: email.trim(),
        password: pw,
        schoolId: schoolId || null,
      });
      onClose();
    } catch (e) {
      const err = e as { code?: string; message?: string };
      setErr(friendlyAuthError(err?.code) ?? err?.message ?? "Couldn't create the user.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="New user" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Role">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
            className={INPUT}
          >
            <option value="student">student</option>
            <option value="teacher">teacher</option>
            <option value="school_admin">school admin</option>
          </select>
        </Field>
        <Field label="Name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className={INPUT}
          />
        </Field>
        <Field label="Email">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@example.com"
            className={INPUT}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Min. 6 characters"
            className={INPUT}
          />
        </Field>
        {needsSchool && (
          <Field label="School">
            <select
              value={schoolId}
              onChange={(e) => setSchoolId(e.target.value)}
              className={INPUT}
            >
              <option value="">— pick a school —</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <p className="text-[11px] text-parchment/55">
          Creates a real login account. The person signs in at{" "}
          {role === "student" ? "/login" : role === "teacher" ? "/teacher/login" : "/school/signin"}
          .
        </p>
        {err && (
          <p role="alert" className="text-xs text-crimson">
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs text-parchment/70 hover:text-spectral transition"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={busy}
            className={PRIMARY_BTN}
            style={{ background: "var(--color-emerald-elixir)" }}
          >
            {busy ? "Creating…" : "Create user"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

const USERS_PAGE = 15;

function UsersTab({
  users,
  loading,
  error,
}: {
  users: StudentProfile[];
  loading: boolean;
  error: string | null;
}) {
  const { schools } = useSchools();
  const schoolName = (id?: string) => (id ? schools.find((s) => s.id === id)?.name : undefined);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<"all" | Role>("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<StudentProfile | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<StudentProfile | null>(null);
  const [actionError, setActionError] = useState("");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return users.filter((u) => {
      if (role !== "all" && (u.role ?? "student") !== role) return false;
      if (!needle) return true;
      return `${u.displayName ?? ""} ${u.email ?? ""} ${u.role ?? "student"}`
        .toLowerCase()
        .includes(needle);
    });
  }, [users, q, role]);
  const shown = paginate(filtered, page, USERS_PAGE);
  const reset =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  return (
    <div>
      <SectionHead
        eyebrow="Directory"
        title="Users"
        sub="Everyone on the platform — students, teachers, and admins."
        right={
          <button
            onClick={() => setCreating(true)}
            className={`${PRIMARY_BTN} inline-flex items-center gap-1.5 whitespace-nowrap`}
            style={{ background: ACCENT }}
          >
            <UserPlus className="h-4 w-4" /> New user
          </button>
        }
      />

      {error && <ErrorBanner text={error} />}
      {actionError && <ErrorBanner text={actionError} />}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
          <input
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
            placeholder="Search name, email or role…"
            aria-label="Search users"
            className={`${INPUT} pl-9`}
          />
        </div>
        <FilterSelect
          value={role}
          onChange={(v) => reset(setRole)(v as "all" | Role)}
          ariaLabel="Filter by role"
        >
          <option value="all">All roles</option>
          <option value="student">Students</option>
          <option value="teacher">Teachers</option>
          <option value="school_admin">School admins</option>
          <option value="admin">Admins</option>
        </FilterSelect>
      </div>

      {loading ? (
        <LoadingPane label="Loading users…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No users match"
          sub="Try a different search term or role filter."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className={THEAD_ROW}>
                <th className={TH}>User</th>
                <th className={TH}>Email</th>
                <th className={TH}>Role</th>
                <th className={`${TH} text-center`}>Status</th>
                <th className={TH}>School</th>
                <th className={TH}>Class</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => (
                <tr key={u.uid} className="border-t" style={ROW_BORDER}>
                  <td
                    className="px-3 py-2.5 text-sm font-medium text-spectral"
                    title={u.displayName ?? undefined}
                  >
                    {u.displayName ?? <span className="text-parchment/30">—</span>}
                  </td>
                  <td
                    className="max-w-[220px] truncate px-3 py-2.5 text-parchment/60"
                    title={u.email ?? undefined}
                  >
                    {u.email}
                  </td>
                  <td className="px-3 py-2.5">
                    <RoleBadge role={u.role} />
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {u.role === "teacher" ? (
                      <StatusBadge status={u.status} />
                    ) : (
                      <span className="text-parchment/30">—</span>
                    )}
                  </td>
                  <td
                    className="max-w-[160px] truncate px-3 py-2.5 text-parchment/60"
                    title={schoolName(u.schoolId)}
                  >
                    {schoolName(u.schoolId) ?? <span className="text-parchment/30">—</span>}
                  </td>
                  <td
                    className="max-w-[140px] truncate px-3 py-2.5 text-parchment/60"
                    title={u.className ?? undefined}
                  >
                    {u.className ?? <span className="text-parchment/30">—</span>}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setEditing(u)}
                        aria-label="Edit"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-wraith/10 hover:text-wraith"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleting(u)}
                        aria-label="Delete"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-crimson/10 hover:text-crimson"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && (
        <Pager total={filtered.length} page={page} pageSize={USERS_PAGE} onPage={setPage} />
      )}

      {editing && (
        <UserEditModal user={editing} schools={schools} onClose={() => setEditing(null)} />
      )}
      {creating && <UserCreateModal schools={schools} onClose={() => setCreating(false)} />}
      {deleting && (
        <DeleteUserDialog
          user={deleting}
          onClose={() => setDeleting(null)}
          onError={setActionError}
        />
      )}
    </div>
  );
}

function ClassEditModal({ cls, onClose }: { cls: AdminClass; onClose: () => void }) {
  const [name, setName] = useState(cls.name);
  const [archived, setArchived] = useState(!!cls.archived);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setErr("");
    try {
      await updateClassAdmin(cls.id, { name: name.trim(), archived });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save the class.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Edit class" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Class name">
          <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-parchment/80">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
            style={{ accentColor: "var(--color-wraith)" }}
          />
          Archived (hidden from the teacher's working tabs, refuses new joins)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <CodeChip code={cls.id} />
          <span className="text-[11px] text-parchment/55">
            Join code · teacher {cls.teacherName ?? cls.teacherId}
          </span>
        </div>
        {err && (
          <p role="alert" className="text-xs text-crimson">
            {err}
          </p>
        )}
        <button
          onClick={save}
          disabled={busy || !name.trim()}
          className={PRIMARY_BTN}
          style={{ background: "var(--color-emerald-elixir)" }}
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </Modal>
  );
}

const CLASSES_PAGE = 12;

function ClassesTab({
  classes,
  loading,
  error,
}: {
  classes: AdminClass[];
  loading: boolean;
  error: string | null;
}) {
  const [q, setQ] = useState("");
  const [state, setState] = useState<"all" | "active" | "archived">("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminClass | null>(null);
  const [deleting, setDeleting] = useState<AdminClass | null>(null);
  const [actionError, setActionError] = useState("");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return classes.filter((c) => {
      if (state === "active" && c.archived) return false;
      if (state === "archived" && !c.archived) return false;
      if (!needle) return true;
      return (
        c.name.toLowerCase().includes(needle) ||
        c.id.toLowerCase().includes(needle) ||
        (c.teacherName ?? "").toLowerCase().includes(needle)
      );
    });
  }, [classes, q, state]);
  const shown = paginate(filtered, page, CLASSES_PAGE);
  const reset =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  return (
    <div>
      <SectionHead
        eyebrow="Rosters"
        title="Classes"
        sub="Every class created by a teacher. Rename, archive, or delete — the owning teacher keeps managing rosters, grades and assignments."
      />
      {error && <ErrorBanner text={error} />}
      {actionError && <ErrorBanner text={actionError} />}
      {loading ? (
        <LoadingPane label="Loading classes…" />
      ) : classes.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No classes"
          sub="Classes teachers create will be listed here."
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                value={q}
                onChange={(e) => reset(setQ)(e.target.value)}
                placeholder="Search name, code or teacher…"
                aria-label="Search classes"
                className={INPUT + " pl-9"}
              />
            </div>
            <FilterSelect
              value={state}
              onChange={(v) => reset(setState)(v as typeof state)}
              ariaLabel="Filter by class state"
            >
              <option value="all">All classes</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </FilterSelect>
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No classes match"
              sub="Try a different search term or filter."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className={THEAD_ROW}>
                    <th className={TH}>Class</th>
                    <th className={TH}>Teacher</th>
                    <th className={TH}>Join code</th>
                    <th className={`${TH} text-center`}>Status</th>
                    <th className={`${TH} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id} className="border-t" style={ROW_BORDER}>
                      <td className="px-3 py-2.5 text-sm font-medium text-spectral" title={c.name}>
                        {c.name}
                      </td>
                      <td
                        className="max-w-[200px] truncate px-3 py-2.5 text-parchment/60"
                        title={c.teacherName ?? undefined}
                      >
                        {c.teacherName ?? <span className="text-parchment/30">—</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <CodeChip code={c.id} />
                      </td>
                      <td className="px-3 py-2.5 text-center text-[11px]">
                        {c.archived ? (
                          <span className="text-parchment/55">Archived</span>
                        ) : (
                          <span style={{ color: "var(--color-emerald-elixir)" }}>Active</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setEditing(c)}
                            aria-label="Edit class"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-wraith/10 hover:text-wraith"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleting(c)}
                            aria-label="Delete class"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-crimson/10 hover:text-crimson"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager total={filtered.length} page={page} pageSize={CLASSES_PAGE} onPage={setPage} />
        </>
      )}
      {editing && <ClassEditModal cls={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete class?"
          body={
            <>
              Delete <span className="font-semibold text-spectral">“{deleting.name}”</span>? The
              class document is removed (its roster/requests subdocs are not cascaded from here).
              This cannot be undone.
            </>
          }
          confirmLabel="Delete class"
          cardStyle={CARD}
          onConfirm={async () => {
            try {
              await deleteClassAdmin(deleting.id, deleting.name);
            } catch (e) {
              setActionError(e instanceof Error ? e.message : "Couldn't delete the class.");
            }
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

// ── Data & Backups (export · version machine · import/rollback) ─────────────
function prettyBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtSnapTime(at?: SnapshotMeta["createdAt"]): string {
  if (!at?.seconds) return "just now";
  try {
    return new Date(at.seconds * 1000).toLocaleString();
  } catch {
    return "";
  }
}

function RestoreConfirm({
  payload,
  label,
  busy,
  progress,
  onCancel,
  onConfirm,
}: {
  payload: BackupPayload;
  label: string;
  busy: boolean;
  progress?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  return (
    <Modal title="Confirm rollback" onClose={busy ? () => {} : onCancel} hideClose={busy}>
      <div className="space-y-4">
        <div
          className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs"
          style={{
            background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
            border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
          }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-crimson" />
          <span className="text-parchment/85">
            This writes <span className="font-semibold">{label}</span> back over the live database
            (merge). Existing documents are overwritten. Deleted{" "}
            <span className="font-mono">users</span>/<span className="font-mono">classes</span>{" "}
            can't be recreated from here — those are skipped and counted.
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(payload.collections).map(([k, arr]) => (
            <span
              key={k}
              className="rounded-full px-2.5 py-1 text-[11px] text-parchment/75"
              style={{ border: "1px solid var(--color-border)" }}
            >
              {k} <span className="font-ui font-bold text-spectral">{arr.length}</span>
            </span>
          ))}
        </div>
        <Field label="Type RESTORE to confirm">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="RESTORE"
            className={INPUT}
            autoFocus
          />
        </Field>
        <div className="flex items-center justify-end gap-2">
          {!busy && (
            <button
              onClick={onCancel}
              className="rounded-lg px-4 py-2 text-xs text-parchment/70 transition hover:text-spectral"
              style={{ border: "1px solid var(--color-border)" }}
            >
              Cancel
            </button>
          )}
          <button
            onClick={onConfirm}
            disabled={busy || typed !== "RESTORE"}
            className={PRIMARY_BTN}
            style={{ background: "var(--color-crimson)" }}
          >
            {busy ? (progress ? `Restoring ${progress}…` : "Restoring…") : "Roll back now"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function DataTab() {
  const { snapshots, loading } = useSnapshots();
  const [sel, setSel] = useState<string[]>(DEFAULT_BACKUP);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
  const [pending, setPending] = useState<{ payload: BackupPayload; label: string } | null>(null);
  const [restoreProg, setRestoreProg] = useState<string | null>(null);
  const [report, setReport] = useState<RestoreReport | null>(null);
  const [deletingSnap, setDeletingSnap] = useState<SnapshotMeta | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggle = (name: string) =>
    setSel((s) => (s.includes(name) ? s.filter((x) => x !== name) : [...s, name]));

  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

  const doExport = async (alsoSnapshot: boolean) => {
    if (sel.length === 0) {
      setMsg({ text: "Pick at least one collection to back up.", kind: "error" });
      return;
    }
    setBusy(alsoSnapshot ? "snapshot" : "export");
    setMsg(null);
    setReport(null);
    try {
      const payload = await exportDatabase(sel, (name) =>
        setMsg({ text: `Reading ${name}…`, kind: "ok" }),
      );
      downloadJson(`alchemix-backup-${stamp()}.json`, serializeBackup(payload));
      if (alsoSnapshot) await createSnapshot(note || `Backup ${stamp()}`, payload);
      setMsg({
        text: `Backed up ${countDocs(payload)} documents${alsoSnapshot ? " and saved a snapshot" : ""}.`,
        kind: "ok",
      });
      setNote("");
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Export failed.", kind: "error" });
    } finally {
      setBusy(null);
    }
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    setBusy("import");
    setMsg(null);
    setReport(null);
    try {
      setPending({ payload: parseBackup(await f.text()), label: f.name });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Couldn't read that file.", kind: "error" });
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const loadSnapshot = async (s: SnapshotMeta) => {
    setBusy(s.id);
    setMsg(null);
    setReport(null);
    try {
      setPending({ payload: await getSnapshotPayload(s.id), label: s.note || "snapshot" });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Couldn't load snapshot.", kind: "error" });
    } finally {
      setBusy(null);
    }
  };

  const runRestore = async () => {
    if (!pending) return;
    setBusy("restore");
    setRestoreProg(null);
    try {
      const rep = await restoreBackup(pending.payload, true, setRestoreProg);
      setReport(rep);
      setMsg({
        text: `Rollback complete — ${rep.restored} restored, ${rep.skipped} skipped.`,
        kind: "ok",
      });
      setPending(null);
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Restore failed.", kind: "error" });
    } finally {
      setBusy(null);
      setRestoreProg(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHead
        eyebrow="Operations"
        title="Data & Backups"
        sub="Export the database, keep restorable snapshots (the Version Machine), and roll back from a snapshot or file. Every action is written to the audit log."
      />

      {msg && (
        <div
          role={msg.kind === "error" ? "alert" : "status"}
          className="rounded-xl px-4 py-2.5 text-sm"
          style={
            msg.kind === "error"
              ? {
                  color: "var(--color-crimson)",
                  background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
                  border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
                }
              : {
                  background: "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)",
                  border:
                    "1px solid color-mix(in oklab, var(--color-emerald-elixir) 30%, transparent)",
                }
          }
        >
          {msg.text}
        </div>
      )}
      {report && (report.skipped > 0 || report.restored > 0) && (
        <div
          className="rounded-xl px-4 py-3 text-xs"
          style={{
            background: "color-mix(in oklab, var(--color-slate-sunken) 60%, transparent)",
            border: "1px solid var(--color-border)",
          }}
        >
          <p className="mb-1 font-semibold text-spectral">Restore report</p>
          {Object.entries(report.byCollection).map(([k, v]) => (
            <p key={k} className="text-parchment/70">
              {k}: <span className="text-teal">{v.restored} restored</span>
              {v.skipped > 0 && <span className="text-amber-scry"> · {v.skipped} skipped</span>}
            </p>
          ))}
          {report.firstError && (
            <p className="mt-1 text-parchment/55">First skip reason: {report.firstError}</p>
          )}
        </div>
      )}

      {/* Export / Backup */}
      <div className="rounded-2xl p-5" style={CARD}>
        <h3 className="mb-1 inline-flex items-center gap-2 font-ui text-[15px] font-semibold">
          <Download className="h-4 w-4 text-wraith" /> Export a backup
        </h3>
        <p className="mb-4 text-xs text-parchment/55">
          Reads the selected collections into a Timestamp-safe JSON file. Download it, and
          optionally keep a snapshot in the Version Machine.
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          {BACKUP_COLLECTIONS.map((c) => {
            const on = sel.includes(c.name);
            return (
              <button
                key={c.name}
                onClick={() => toggle(c.name)}
                title={c.note}
                className="rounded-full px-3 py-1.5 text-xs transition"
                style={
                  on
                    ? {
                        background: "color-mix(in oklab, var(--color-wraith) 16%, transparent)",
                        color: "var(--color-wraith)",
                        border:
                          "1px solid color-mix(in oklab, var(--color-wraith) 35%, transparent)",
                      }
                    : { color: "var(--color-parchment)", border: "1px solid var(--color-border)" }
                }
              >
                {on ? (
                  <Check className="mr-1 inline h-3 w-3 -mt-px" />
                ) : (
                  <Plus className="mr-1 inline h-3 w-3 -mt-px" />
                )}
                {c.label}
              </button>
            );
          })}
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Snapshot note (optional) — e.g. “before term reset”"
          aria-label="Snapshot note"
          className={INPUT + " mb-3"}
        />
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => doExport(false)}
            disabled={!!busy}
            className={PRIMARY_BTN}
            style={{ background: "var(--color-wraith)" }}
          >
            <Download className="mr-1 inline h-3.5 w-3.5 -mt-px" />{" "}
            {busy === "export" ? "Exporting…" : "Download backup"}
          </button>
          <button
            onClick={() => doExport(true)}
            disabled={!!busy}
            className="rounded-lg px-4 py-2 text-xs font-semibold text-teal transition hover:brightness-110 disabled:opacity-50"
            style={{
              border: "1px solid color-mix(in oklab, var(--color-emerald-elixir) 40%, transparent)",
            }}
          >
            <Save className="mr-1 inline h-3.5 w-3.5 -mt-px" />{" "}
            {busy === "snapshot" ? "Saving…" : "Download + save snapshot"}
          </button>
        </div>
      </div>

      {/* Version Machine */}
      <div className="rounded-2xl p-5" style={CARD}>
        <h3 className="mb-1 inline-flex items-center gap-2 font-ui text-[15px] font-semibold">
          <Database className="h-4 w-4 text-wraith" /> Version Machine
        </h3>
        <p className="mb-4 text-xs text-parchment/55">
          Saved snapshots, newest first. Small snapshots keep a restorable copy inline; larger ones
          are metadata-only — restore those from a downloaded file.
        </p>
        {loading ? (
          <LoadingPane label="Loading snapshots…" />
        ) : snapshots.length === 0 ? (
          <EmptyState
            icon={Archive}
            title="No snapshots yet"
            sub="Use “Download + save snapshot” above to capture a restorable version."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className={THEAD_ROW}>
                  <th className={TH}>Snapshot</th>
                  <th className={TH}>Created</th>
                  <th className={`${TH} text-center`}>Docs</th>
                  <th className={`${TH} text-center`}>Size</th>
                  <th className={TH}>Collections</th>
                  <th className={`${TH} text-center`}>Restorable</th>
                  <th className={`${TH} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((s) => (
                  <tr key={s.id} className="border-t" style={ROW_BORDER}>
                    <td
                      className="max-w-[220px] truncate px-3 py-2.5 text-sm font-medium text-spectral"
                      title={s.note || "Untitled snapshot"}
                    >
                      {s.note || "Untitled snapshot"}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-parchment/55 whitespace-nowrap">
                      {fmtSnapTime(s.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
                      {s.totalDocs}
                    </td>
                    <td className="px-3 py-2.5 text-center text-xs text-parchment/70 whitespace-nowrap">
                      {prettyBytes(s.sizeBytes)}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-parchment/60">
                      {Object.entries(s.counts)
                        .map(([k, n]) => `${k} ${n}`)
                        .join(" · ")}
                    </td>
                    <td className="px-3 py-2.5 text-center text-[11px]">
                      {s.hasPayload ? (
                        <span style={{ color: "var(--color-emerald-elixir)" }}>Inline</span>
                      ) : (
                        <span style={{ color: "var(--color-amber-scry)" }}>File only</span>
                      )}
                      {/* Why "Roll back" is disabled — visible, not title-only. */}
                      {!s.hasPayload && (
                        <span className="mt-0.5 block text-[11px] text-parchment/55">
                          restore from the downloaded file
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                        {s.hasPayload && (
                          <button
                            onClick={() =>
                              void (async () => {
                                try {
                                  const p = await getSnapshotPayload(s.id);
                                  downloadJson(
                                    `alchemix-snapshot-${s.id}.json`,
                                    serializeBackup(p),
                                  );
                                } catch (e) {
                                  setMsg({
                                    text: e instanceof Error ? e.message : "Download failed.",
                                    kind: "error",
                                  });
                                }
                              })()
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-wraith/10 hover:text-spectral"
                            aria-label="Download snapshot"
                          >
                            <FileJson className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => loadSnapshot(s)}
                          disabled={!s.hasPayload || !!busy}
                          title={
                            s.hasPayload
                              ? "Roll back to this snapshot"
                              : "No inline payload — restore from a file"
                          }
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-40"
                          style={{
                            color: "var(--color-wraith)",
                            border: "1px solid var(--color-border)",
                          }}
                        >
                          <RotateCcw className="h-3 w-3" /> {busy === s.id ? "…" : "Roll back"}
                        </button>
                        <button
                          onClick={() => setDeletingSnap(s)}
                          aria-label="Delete snapshot"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-crimson/10 hover:text-crimson"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Import / Rollback */}
      <div className="rounded-2xl p-5" style={CARD}>
        <h3 className="mb-1 inline-flex items-center gap-2 font-ui text-[15px] font-semibold">
          <Upload className="h-4 w-4 text-wraith" /> Import / rollback from a file
        </h3>
        <p className="mb-4 text-xs text-parchment/55">
          Upload a backup <span className="font-mono">.json</span> exported here. You'll see what it
          contains and confirm before anything is written.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={!!busy}
          className={PRIMARY_BTN}
          style={{ background: "var(--color-wraith)" }}
        >
          <Upload className="mr-1 inline h-3.5 w-3.5 -mt-px" />{" "}
          {busy === "import" ? "Reading…" : "Choose backup file"}
        </button>
      </div>

      {pending && (
        <RestoreConfirm
          payload={pending.payload}
          label={pending.label}
          busy={busy === "restore"}
          progress={restoreProg}
          onCancel={() => setPending(null)}
          onConfirm={runRestore}
        />
      )}
      {deletingSnap && (
        <ConfirmDialog
          title="Delete snapshot?"
          body="Delete this snapshot from the Version Machine? The downloaded file (if any) is unaffected."
          confirmLabel="Delete snapshot"
          cardStyle={CARD}
          onConfirm={async () => {
            try {
              await deleteSnapshot(deletingSnap.id);
            } catch (e) {
              setMsg({
                text: e instanceof Error ? e.message : "Couldn't delete the snapshot.",
                kind: "error",
              });
            }
          }}
          onClose={() => setDeletingSnap(null)}
        />
      )}
    </div>
  );
}

// ── Schools (super-admin multi-tenant management) ───────────────────────────
function friendlyAuthError(code?: string): string | null {
  const map: Record<string, string> = {
    "auth/email-already-in-use": "An account with that email already exists.",
    "auth/invalid-email": "That doesn't look like a valid email.",
    "auth/weak-password": "Password is too weak (use at least 6 characters).",
  };
  return code ? (map[code] ?? null) : null;
}

/** Inline form that CREATES a school-admin account (name + email + password). */
function AddAdminForm({ schoolId, onDone }: { schoolId: string; onDone?: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async () => {
    setErr("");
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
      await createSchoolAdminAccount(schoolId, {
        name: name.trim(),
        email: email.trim(),
        password: pw,
      });
      setName("");
      setEmail("");
      setPw("");
      setPw2("");
      onDone?.();
    } catch (e) {
      const err = e as { code?: string; message?: string };
      setErr(friendlyAuthError(err?.code) ?? err?.message ?? "Couldn't create the account.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Admin name" htmlFor={`admin-name-${schoolId}`}>
          <input
            id={`admin-name-${schoolId}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Admin name"
            className={INPUT}
          />
        </Field>
        <Field label="Admin email" htmlFor={`admin-email-${schoolId}`}>
          <input
            id={`admin-email-${schoolId}`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@school.edu"
            className={INPUT}
          />
        </Field>
        <Field label="Password" htmlFor={`admin-pw-${schoolId}`}>
          <input
            id={`admin-pw-${schoolId}`}
            type="password"
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Password (min 6)"
            className={INPUT}
          />
        </Field>
        <Field label="Confirm password" htmlFor={`admin-pw2-${schoolId}`}>
          <input
            id={`admin-pw2-${schoolId}`}
            type="password"
            autoComplete="new-password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
            placeholder="Retype the password"
            aria-invalid={!!pw2 && pw2 !== pw}
            className={INPUT}
            style={pw2 && pw2 !== pw ? { borderColor: "color-mix(in oklab, var(--color-crimson) 60%, transparent)" } : undefined}
          />
        </Field>
      </div>
      {err && (
        <p role="alert" className="text-[11px] text-crimson">
          {err}
        </p>
      )}
      <button
        onClick={submit}
        disabled={busy}
        className="rounded-lg px-4 py-2 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
        style={{ background: "var(--color-emerald-elixir)" }}
      >
        {busy ? "Creating account…" : "Create admin account"}
      </button>
    </div>
  );
}

function SchoolEditModal({ school, onClose }: { school: SchoolRec; onClose: () => void }) {
  const [name, setName] = useState(school.name);
  const [active, setActive] = useState(school.active !== false);
  const [brandColor, setBrandColor] = useState(school.brandColor ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    setErr("");
    if (!name.trim()) {
      setErr("Name is required.");
      return;
    }
    setBusy(true);
    try {
      await updateSchool(school.id, {
        name: name.trim(),
        active,
        brandColor: brandColor.trim() || null,
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Edit school" onClose={onClose}>
      <div className="space-y-3">
        <Field label="School name">
          <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
        </Field>
        <Field label="Brand colour (hex, optional)">
          <input
            value={brandColor}
            onChange={(e) => setBrandColor(e.target.value)}
            placeholder="#0d9488"
            className={INPUT}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm text-parchment/80">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />{" "}
          Active
        </label>
        {err && (
          <p role="alert" className="text-xs text-crimson">
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs text-parchment/70 hover:text-spectral transition"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={busy}
            className={PRIMARY_BTN}
            style={{ background: "var(--color-wraith)" }}
          >
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Typed confirmation for school deletion — the name must be typed back
 *  (same pattern as the Data tab's "type RESTORE" rollback gate). */
function DeleteSchoolDialog({
  school,
  onClose,
  onError,
}: {
  school: SchoolRec;
  onClose: () => void;
  onError: (msg: string) => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await deleteSchool(school.id, school.name);
      onClose();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Couldn't delete the school.");
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Delete school" onClose={busy ? () => {} : onClose} hideClose={busy}>
      <div className="space-y-4">
        <div
          className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs"
          style={{
            background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
            border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
          }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-crimson" />
          <span className="text-parchment/85">
            Deleting <span className="font-semibold text-spectral">“{school.name}”</span> removes
            the school only — its teachers and classes keep a dangling schoolId. This cannot be
            undone.
          </span>
        </div>
        <Field label="Type the school's name to confirm">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={school.name}
            className={INPUT}
            autoFocus
          />
        </Field>
        <div className="flex items-center justify-end gap-2">
          {!busy && (
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs text-parchment/70 transition hover:text-spectral"
              style={{ border: "1px solid var(--color-border)" }}
            >
              Cancel
            </button>
          )}
          <button
            onClick={go}
            disabled={busy || typed.trim() !== school.name}
            className={PRIMARY_BTN}
            style={{ background: "var(--color-crimson)" }}
          >
            {busy ? "Deleting…" : "Delete school"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

type SchoolCounts = { teachers: number; students: number; classes: number };

function SchoolRow({
  school,
  counts,
  onError,
}: {
  school: SchoolRec;
  counts: SchoolCounts;
  onError: (msg: string) => void;
}) {
  const [code, setCode] = useState(school.code);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const inactive = school.active === false;
  const adminCount = school.adminEmails?.length ?? 0;

  return (
    <>
      <tr className="border-t" style={ROW_BORDER}>
        <td className="px-3 py-2.5 text-sm font-medium text-spectral" title={school.name}>
          {school.name}
        </td>
        <td className="px-3 py-2.5">
          <CodeChip code={code} />
        </td>
        <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
          {counts.teachers}
        </td>
        <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
          {counts.students}
        </td>
        <td className="px-3 py-2.5 text-center font-ui tabular-nums text-parchment/70">
          {counts.classes}
        </td>
        <td className="px-3 py-2.5 text-center">
          {adminCount ? (
            <span className="font-ui tabular-nums text-parchment/70">{adminCount}</span>
          ) : (
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
              style={{
                color: "var(--color-gold)",
                background: "color-mix(in oklab, var(--color-gold) 12%, transparent)",
                border: "1px solid color-mix(in oklab, var(--color-gold) 28%, transparent)",
              }}
            >
              No admin
            </span>
          )}
        </td>
        <td className="px-3 py-2.5 text-center text-[11px]">
          {inactive ? (
            <span style={{ color: "var(--color-crimson)" }}>Inactive</span>
          ) : (
            <span style={{ color: "var(--color-emerald-elixir)" }}>Active</span>
          )}
        </td>
        <td className="px-3 py-2.5">
          <div className="flex items-center justify-end gap-1 whitespace-nowrap">
            <button
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] text-parchment/70 transition hover:text-spectral"
              style={{ border: "1px solid var(--color-border)" }}
            >
              Admins{" "}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
              />
            </button>
            <button
              onClick={() => setEditing(true)}
              aria-label="Edit school"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-wraith/10 hover:text-wraith"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setConfirmDel(true)}
              aria-label="Delete school"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-parchment/60 transition hover:bg-crimson/10 hover:text-crimson"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </td>
      </tr>
      {open && (
        <tr className="border-t" style={ROW_BORDER}>
          <td colSpan={8} className="px-3 py-3">
            <div className="max-w-2xl">
              {adminCount ? (
                <ul className="space-y-1">
                  {school.adminEmails!.map((e) => (
                    <li
                      key={e}
                      className="flex items-center gap-1.5 truncate text-[12px] text-parchment/75"
                      title={e}
                    >
                      <ShieldCheck className="h-3 w-3 flex-shrink-0 text-parchment/40" /> {e}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-parchment/55">No admins yet.</p>
              )}
              {adding ? (
                <div className="mt-3">
                  <AddAdminForm schoolId={school.id} onDone={() => setAdding(false)} />
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-4">
                  <button
                    onClick={() => setAdding(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold transition hover:brightness-110"
                    style={{ color: ACCENT }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add admin
                  </button>
                  <button
                    onClick={() => setConfirmRegen(true)}
                    className="text-[11px] text-parchment/55 transition hover:text-spectral"
                  >
                    ↻ Regenerate school code
                  </button>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
      {editing && (
        <tr>
          <td colSpan={8} className="p-0">
            <SchoolEditModal school={school} onClose={() => setEditing(false)} />
          </td>
        </tr>
      )}
      {confirmRegen && (
        <tr>
          <td colSpan={8} className="p-0">
            <ConfirmDialog
              title="Regenerate join code?"
              body={
                <>
                  Regenerate the join code for{" "}
                  <span className="font-semibold text-spectral">“{school.name}”</span>? The old code{" "}
                  <span className="font-ui font-semibold tracking-[0.15em]">{code}</span> stops
                  working immediately.
                </>
              }
              confirmLabel="Regenerate code"
              tone="accent"
              accentColor={ACCENT}
              cardStyle={CARD}
              onConfirm={async () => {
                try {
                  setCode(await regenerateSchoolCode(school.id));
                } catch (e) {
                  onError(e instanceof Error ? e.message : "Couldn't regenerate the code.");
                }
              }}
              onClose={() => setConfirmRegen(false)}
            />
          </td>
        </tr>
      )}
      {confirmDel && (
        <tr>
          <td colSpan={8} className="p-0">
            <DeleteSchoolDialog
              school={school}
              onClose={() => setConfirmDel(false)}
              onError={onError}
            />
          </td>
        </tr>
      )}
    </>
  );
}

function SchoolCreateModal({ onClose }: { onClose: () => void }) {
  const [schoolName, setSchoolName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPw, setAdminPw] = useState("");
  const [adminPw2, setAdminPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState<{ school: string; code: string; email: string } | null>(null);

  const create = async () => {
    setErr("");
    setOk(null);
    if (!schoolName.trim()) {
      setErr("Enter a school name.");
      return;
    }
    if (!adminName.trim() || !adminEmail.trim()) {
      setErr("Enter the admin's name and email.");
      return;
    }
    if (adminPw.length < 6) {
      setErr("Admin password must be at least 6 characters.");
      return;
    }
    if (adminPw !== adminPw2) {
      setErr("The two passwords don't match — retype the confirmation.");
      return;
    }
    setBusy(true);
    try {
      const { school } = await createSchoolWithAdmin({
        schoolName: schoolName.trim(),
        adminName: adminName.trim(),
        adminEmail: adminEmail.trim(),
        adminPassword: adminPw,
        createdBy: auth.currentUser?.uid ?? "",
      });
      setOk({ school: school.name, code: school.code, email: adminEmail.trim().toLowerCase() });
      setSchoolName("");
      setAdminName("");
      setAdminEmail("");
      setAdminPw("");
      setAdminPw2("");
    } catch (e) {
      const err = e as { code?: string; message?: string };
      setErr(friendlyAuthError(err?.code) ?? err?.message ?? "Couldn't create the school.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="New school" onClose={onClose}>
      <div className="space-y-3">
        <Field label="School name">
          <input
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            placeholder="e.g. Olongapo City National High School"
            className={INPUT}
          />
        </Field>
        <p className="pt-1 text-xs font-semibold text-spectral">School admin account</p>
        <Field label="Admin name">
          <input
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
            placeholder="Full name"
            className={INPUT}
          />
        </Field>
        <Field label="Admin email">
          <input
            type="email"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="admin@school.edu"
            className={INPUT}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            autoComplete="new-password"
            value={adminPw}
            onChange={(e) => setAdminPw(e.target.value)}
            placeholder="Min. 6 characters"
            className={INPUT}
          />
        </Field>
        <Field label="Confirm password">
          <input
            type="password"
            autoComplete="new-password"
            value={adminPw2}
            onChange={(e) => setAdminPw2(e.target.value)}
            placeholder="Retype the password"
            aria-invalid={!!adminPw2 && adminPw2 !== adminPw}
            className={INPUT}
            style={adminPw2 && adminPw2 !== adminPw ? { borderColor: "color-mix(in oklab, var(--color-crimson) 60%, transparent)" } : undefined}
          />
        </Field>

        {err && (
          <p
            role="alert"
            className="rounded-lg border border-crimson/30 bg-crimson/10 px-3 py-2 text-xs text-crimson"
          >
            {err}
          </p>
        )}
        {ok && (
          <div
            role="status"
            className="rounded-lg px-3 py-2.5 text-xs"
            style={{
              background: "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)",
              border: "1px solid color-mix(in oklab, var(--color-emerald-elixir) 30%, transparent)",
            }}
          >
            <p className="font-semibold text-emerald-elixir">Created “{ok.school}.”</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <CodeChip code={ok.code} />
              <span className="text-parchment/80">
                admin <span className="text-spectral">{ok.email}</span> signs in at{" "}
                <span className="font-mono">/school/signin</span>.
              </span>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs text-parchment/70 transition hover:text-spectral"
          >
            {ok ? "Done" : "Cancel"}
          </button>
          <button
            onClick={create}
            disabled={busy}
            className={PRIMARY_BTN}
            style={{ background: "var(--color-gold)", color: "var(--color-mist)" }}
          >
            {busy ? "Creating…" : ok ? "Create another" : "Create school & admin"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function SummaryChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5" style={CARD}>
      <span className="h-8 w-1 rounded-full" style={{ background: color }} />
      <div>
        <div className="font-ui text-lg font-semibold leading-none tracking-tight tabular-nums">
          {value}
        </div>
        <div className="mt-1 text-[11px] font-medium text-parchment/55">{label}</div>
      </div>
    </div>
  );
}

const SCHOOLS_PAGE = 12;

function SchoolsTab({ users, classes }: { users: StudentProfile[]; classes: AdminClass[] }) {
  const { schools, loading } = useSchools();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [sort, setSort] = useState<"name" | "members" | "admins">("name");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState("");

  // Live per-school counts (teachers/students via schoolId; classes via teacher→school).
  const counts = useMemo(() => {
    const uidSchool = new Map<string, string>();
    for (const u of users) if (u.schoolId) uidSchool.set(u.uid, u.schoolId);
    const m = new Map<string, SchoolCounts>();
    const bump = (id: string) =>
      m.get(id) ?? (m.set(id, { teachers: 0, students: 0, classes: 0 }), m.get(id)!);
    for (const u of users) {
      if (!u.schoolId) continue;
      const c = bump(u.schoolId);
      if (u.role === "teacher") c.teachers++;
      else if ((u.role ?? "student") === "student") c.students++;
    }
    for (const cls of classes) {
      const sid = uidSchool.get(cls.teacherId);
      if (sid) bump(sid).classes++;
    }
    return m;
  }, [users, classes]);
  const getCounts = (id: string): SchoolCounts =>
    counts.get(id) ?? { teachers: 0, students: 0, classes: 0 };

  const active = schools.filter((s) => s.active !== false).length;
  const noAdmin = schools.filter((s) => !s.adminEmails?.length).length;

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = schools.filter((s) => {
      if (status === "active" && s.active === false) return false;
      if (status === "inactive" && s.active !== false) return false;
      if (!needle) return true;
      return `${s.name} ${s.code} ${(s.adminEmails ?? []).join(" ")}`
        .toLowerCase()
        .includes(needle);
    });
    const members = (s: SchoolRec) => {
      const c = getCounts(s.id);
      return c.teachers + c.students;
    };
    return [...list].sort((a, b) =>
      sort === "members"
        ? members(b) - members(a)
        : sort === "admins"
          ? (b.adminEmails?.length ?? 0) - (a.adminEmails?.length ?? 0)
          : a.name.localeCompare(b.name),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schools, q, status, sort, counts]);

  const slice = paginate(filtered, page, SCHOOLS_PAGE);
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  return (
    <div>
      <SectionHead
        eyebrow="Multi-tenant"
        title="Schools"
        sub="Every tenant on the platform. Create schools, manage their admins, and track adoption."
        right={
          <button
            onClick={() => setCreating(true)}
            className={`${PRIMARY_BTN} inline-flex items-center gap-1.5 whitespace-nowrap`}
            style={{ background: ACCENT }}
          >
            <Plus className="h-4 w-4" /> New school
          </button>
        }
      />

      {actionError && <ErrorBanner text={actionError} />}

      {/* Summary */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryChip label="Total schools" value={schools.length} color="var(--color-gold)" />
        <SummaryChip label="Active" value={active} color="var(--color-emerald-elixir)" />
        <SummaryChip
          label="Inactive"
          value={schools.length - active}
          color="var(--color-crimson)"
        />
        <SummaryChip label="No admin yet" value={noAdmin} color="var(--color-amber-scry)" />
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
          <input
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
            placeholder="Search name, code or admin email…"
            aria-label="Search schools"
            className={`${INPUT} pl-9`}
          />
        </div>
        <FilterSelect
          value={status}
          onChange={(v) => reset(setStatus)(v as typeof status)}
          ariaLabel="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </FilterSelect>
        <FilterSelect
          value={sort}
          onChange={(v) => reset(setSort)(v as typeof sort)}
          ariaLabel="Sort schools"
        >
          <option value="name">Sort: Name A–Z</option>
          <option value="members">Sort: Most members</option>
          <option value="admins">Sort: Most admins</option>
        </FilterSelect>
      </div>

      {loading ? (
        <LoadingPane label="Loading schools…" />
      ) : schools.length === 0 ? (
        <EmptyState
          icon={School}
          title="No schools yet"
          sub="Create a school — it gets a code that onboards teachers, and its admin account signs in at /school/signin."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No schools match"
          sub="Try a different search term or clear the filters."
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className={THEAD_ROW}>
                  <th className={TH}>School</th>
                  <th className={TH}>Code</th>
                  <th className={`${TH} text-center`}>Teachers</th>
                  <th className={`${TH} text-center`}>Students</th>
                  <th className={`${TH} text-center`}>Classes</th>
                  <th className={`${TH} text-center`}>Admins</th>
                  <th className={`${TH} text-center`}>Status</th>
                  <th className={`${TH} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((s) => (
                  <SchoolRow
                    key={s.id}
                    school={s}
                    counts={getCounts(s.id)}
                    onError={setActionError}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pager total={filtered.length} page={page} pageSize={SCHOOLS_PAGE} onPage={setPage} />
        </>
      )}

      <details className="mt-8 group">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-parchment/55 transition hover:text-spectral">
          <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />{" "}
          Advanced · migration tools
        </summary>
        <div className="mt-3">
          <MigrationCard />
        </div>
      </details>

      {creating && <SchoolCreateModal onClose={() => setCreating(false)} />}
    </div>
  );
}

function MigrationCard() {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);

  const run = async () => {
    setBusy(true);
    try {
      const r = await backfillIntoDefaultSchool(auth.currentUser?.uid ?? "");
      setResult({
        text: `Done — "${r.school.name}" (code ${r.school.code}): stamped ${r.teachers} teacher(s) and ${r.classes} class(es).`,
        ok: true,
      });
    } catch (e) {
      setResult({
        text: `Failed — ${(e as Error)?.message ?? "unknown error"}. (Deploy firestore.rules first.)`,
        ok: false,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl p-5" style={CARD}>
      <h3 className="mb-1 font-ui text-[15px] font-semibold">Migration</h3>
      <p className="mb-3 text-sm text-parchment/60">
        Move pre-multi-tenant teachers and classes into a single{" "}
        <span className="font-semibold text-spectral">Default School</span> so nothing is orphaned.
      </p>
      <button
        onClick={() => setConfirming(true)}
        disabled={busy}
        className="rounded-lg px-4 py-2 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
        style={{ background: "var(--color-wraith)" }}
      >
        {busy ? "Backfilling…" : "Backfill existing teachers & classes"}
      </button>
      {result &&
        (result.ok ? (
          <p role="status" className="mt-3 text-xs text-parchment/80">
            {result.text}
          </p>
        ) : (
          <p role="alert" className="mt-3 text-xs text-crimson">
            {result.text}
          </p>
        ))}
      {confirming && (
        <ConfirmDialog
          title="Run migration backfill?"
          body="Create/reuse a 'Default School' and stamp every school-less teacher and class into it? Safe to run more than once."
          confirmLabel="Run backfill"
          tone="accent"
          accentColor={ACCENT}
          cardStyle={CARD}
          onConfirm={run}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

// ── Audit log (read-only) ───────────────────────────────────────────────────
function fmtAuditTime(at?: AuditEntry["at"]): string {
  if (!at?.seconds) return "just now";
  try {
    return new Date(at.seconds * 1000).toLocaleString();
  } catch {
    return "";
  }
}

const AUDIT_PAGE = 150;

function AuditTab() {
  // Growing the limit keeps the query database-side (orderBy + limit — R2).
  const [max, setMax] = useState(AUDIT_PAGE);
  const { entries, loading } = useAuditLog(max);
  const [filter, setFilter] = useState("");

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return entries;
    // Client-side filter over the loaded slice only.
    return entries.filter((e) =>
      `${e.action} ${e.actorEmail ?? e.actorUid} ${e.targetLabel ?? e.targetId ?? ""}`
        .toLowerCase()
        .includes(needle),
    );
  }, [entries, filter]);

  return (
    <div>
      <SectionHead
        eyebrow="Accountability"
        title="Audit log"
        sub="Every privileged change, newest first. Read-only and append-only — written automatically by school, user and verification actions."
      />
      {loading && entries.length === 0 ? (
        <LoadingPane label="Loading audit log…" />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No activity yet"
          sub="School, user and verification actions will be recorded here as they happen."
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by actor, action or target…"
                aria-label="Filter audit entries"
                className={`${INPUT} pl-9`}
              />
            </div>
            {filter.trim() && (
              <p className="text-xs text-parchment/55">
                {rows.length} of {entries.length} loaded entries
              </p>
            )}
          </div>
          <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className={THEAD_ROW}>
                  <th className={TH}>Action</th>
                  <th className={TH}>Target</th>
                  <th className={TH}>Actor</th>
                  <th className={`${TH} text-right`}>When</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id} className="border-t" style={ROW_BORDER}>
                    <td className="px-3 py-2.5 font-mono text-[13px] text-wraith whitespace-nowrap">
                      {e.action}
                    </td>
                    <td
                      className="max-w-[240px] truncate px-3 py-2.5 text-parchment/70"
                      title={e.targetLabel ?? e.targetId}
                    >
                      {e.targetLabel ??
                        (e.targetId ? (
                          `${e.targetId.slice(0, 12)}…`
                        ) : (
                          <span className="text-parchment/30">—</span>
                        ))}
                    </td>
                    <td
                      className="max-w-[220px] truncate px-3 py-2.5 text-parchment/60"
                      title={e.actorEmail ?? e.actorUid}
                    >
                      {e.actorEmail ?? e.actorUid}
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs text-parchment/55 whitespace-nowrap">
                      {fmtAuditTime(e.at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {entries.length >= max && (
            <div className="mt-4 flex justify-center">
              <button
                onClick={() => setMax((m) => m + AUDIT_PAGE)}
                disabled={loading}
                className="min-h-9 rounded-lg px-4 py-2 text-xs font-semibold text-parchment/70 transition hover:text-spectral disabled:opacity-50"
                style={{ border: "1px solid var(--color-border)" }}
              >
                {loading ? "Loading…" : `Load ${AUDIT_PAGE} more`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Console shell ───────────────────────────────────────────────────────────
function AdminConsole() {
  const navigate = useNavigate();
  // Tab lives in the URL (?tab=…): refresh keeps your place, Back works.
  const { tab: tabParam } = Route.useSearch();
  const tab: TabKey = tabParam ?? "overview";
  const setTab = (t: TabKey) => {
    void navigate({ to: "/admin", search: t === "overview" ? {} : { tab: t } });
  };
  const { items: pendingVerifs, loading: vLoading, error: vError } = usePendingVerifications();
  const { users, loading: usersLoading, error: usersError } = useAllUsers();
  const { classes, loading: classesLoading, error: classesError } = useAllClasses();
  const adminEmail = auth.currentUser?.email ?? "";

  const NAV = [
    { key: "overview" as TabKey, label: "Overview", icon: LayoutDashboard },
    { key: "schools" as TabKey, label: "Schools", icon: School },
    {
      key: "verifications" as TabKey,
      label: "Verifications",
      icon: ShieldCheck,
      badge: pendingVerifs.length,
    },
    { key: "teachers" as TabKey, label: "Teachers", icon: UserCog },
    { key: "users" as TabKey, label: "Users", icon: Users },
    { key: "classes" as TabKey, label: "Classes", icon: BookOpen },
    { key: "data" as TabKey, label: "Data & Backups", icon: Database },
    { key: "audit" as TabKey, label: "Audit log", icon: ScrollText },
    { key: "content" as TabKey, label: "Content", icon: PenLine },
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/" });
  };

  return (
    <div
      className="min-h-screen font-ui text-spectral"
      style={{
        background: "var(--color-mist)",
        // Chart scale for this console — series colours come only from these.
        ["--chart-1" as string]: "var(--color-teal)",
        ["--chart-2" as string]: "var(--color-gold)",
        ["--chart-3" as string]: "var(--color-amber-scry)",
        ["--chart-4" as string]: "var(--color-wraith)",
        ["--chart-5" as string]: "color-mix(in oklab, var(--color-parchment) 45%, transparent)",
      }}
    >
      {/* ── Desktop sidebar — flat, hairline-separated, text rows (Apple-minimal,
             see reference_ui/APPLE_DESIGN_NOTES.md) ── */}
      <aside
        className="hidden md:flex fixed left-0 top-0 bottom-0 z-40 w-60 flex-col px-3 py-4"
        style={{
          background: "color-mix(in oklab, var(--color-slate-sunken) 45%, var(--color-mist))",
          borderRight: "1px solid var(--color-border)",
        }}
      >
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
        >
          <img src="/images/logo-outline.png" alt="" className="h-6 w-6 object-contain" />
          <span className="text-[15px] font-semibold tracking-tight">
            AlcheMix <span className="font-normal text-parchment/55">Admin</span>
          </span>
        </Link>

        <p className="mb-1 mt-6 px-2 text-[11px] font-semibold text-parchment/55">Menu</p>
        <nav className="flex-1 space-y-0.5 overflow-y-auto scroll-slim">
          {NAV.map((n) => {
            const active = tab === n.key;
            const badge = "badge" in n ? n.badge : 0;
            return (
              <button
                key={n.key}
                onClick={() => setTab(n.key)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
                style={
                  active
                    ? {
                        background: "color-mix(in oklab, var(--color-wraith) 14%, transparent)",
                        color: "var(--color-spectral)",
                      }
                    : { color: "color-mix(in oklab, var(--color-parchment) 85%, transparent)" }
                }
              >
                <n.icon
                  className="h-4 w-4 flex-shrink-0"
                  style={{
                    color: active
                      ? "var(--color-wraith)"
                      : "color-mix(in oklab, var(--color-parchment) 55%, transparent)",
                  }}
                />
                <span className="flex-1 text-[13px] font-medium">{n.label}</span>
                {!!badge && badge > 0 && (
                  <span
                    className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-bold text-mist"
                    style={{ background: "var(--color-crimson)" }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-2 border-t pt-3" style={{ borderColor: "var(--color-border)" }}>
          <div className="flex items-center gap-2.5 px-2">
            <span
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold text-mist"
              style={{ background: ACCENT }}
            >
              {(adminEmail[0] ?? "A").toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className="truncate text-xs font-medium text-spectral"
                title={adminEmail || undefined}
              >
                {adminEmail || "Signed in"}
              </p>
              <p className="text-[11px] text-parchment/55">Super admin</p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between px-2">
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg py-1.5 text-xs text-parchment/60 transition hover:text-crimson"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
            <ThemeToggle className="!h-8 !w-8" />
          </div>
        </div>
      </aside>

      {/* ── Mobile top bar + section strip ── */}
      <header
        className="md:hidden fixed top-0 inset-x-0 z-40 flex h-14 items-center justify-between px-4"
        style={{
          background: "color-mix(in oklab, var(--color-mist) 92%, transparent)",
          borderBottom: "1px solid var(--color-border)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
      >
        <Link to="/" className="flex items-center gap-2">
          <img src="/images/logo-outline.png" alt="" className="h-6 w-6 object-contain" />
          <span className="text-sm font-semibold tracking-tight">
            AlcheMix <span className="font-normal text-parchment/55">Admin</span>
          </span>
        </Link>
        <div className="flex items-center gap-1.5">
          <ThemeToggle className="!h-10 !w-10" />
          <button
            onClick={handleSignOut}
            aria-label="Sign out"
            className="flex h-10 w-10 items-center justify-center rounded-full text-parchment/55 transition-colors hover:text-crimson"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>
      <div
        className="md:hidden fixed top-14 inset-x-0 z-40 flex gap-1 overflow-x-auto scroll-slim px-3 py-2"
        style={{
          background: "color-mix(in oklab, var(--color-mist) 92%, transparent)",
          borderBottom: "1px solid var(--color-border)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
      >
        {NAV.map((n) => {
          const active = tab === n.key;
          return (
            <button
              key={n.key}
              onClick={() => setTab(n.key)}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition"
              style={
                active
                  ? {
                      background: "color-mix(in oklab, var(--color-wraith) 14%, transparent)",
                      color: "var(--color-wraith)",
                    }
                  : { color: "color-mix(in oklab, var(--color-parchment) 75%, transparent)" }
              }
            >
              <n.icon className="h-3.5 w-3.5" /> {n.label}
              {"badge" in n && !!n.badge && n.badge > 0 && (
                <span
                  className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[11px] font-bold text-mist"
                  style={{ background: "var(--color-crimson)" }}
                >
                  {n.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Content ── */}
      <main className="relative z-10 px-5 pt-32 pb-16 md:pl-[16.5rem] md:pr-8 md:pt-10 md:pb-16">
        <div className="mx-auto w-full max-w-6xl">
          {tab === "overview" && (
            <>
              {usersError && <ErrorBanner text={usersError} />}
              <DashboardTab
                users={users}
                classesCount={classes.length}
                pendingVerifs={pendingVerifs}
                vLoading={vLoading}
                onGo={setTab}
              />
            </>
          )}
          {tab === "schools" && <SchoolsTab users={users} classes={classes} />}
          {tab === "verifications" && (
            <div>
              <SectionHead
                eyebrow="Trust & safety"
                title="Verifications"
                sub="Educator identity submissions — compare the ID to the selfie, then approve or reject."
              />
              {vError && <ErrorBanner text={vError} />}
              {vLoading ? (
                <LoadingPane label="Loading verifications…" />
              ) : pendingVerifs.length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title="No pending verifications"
                  sub="Educator ID + selfie submissions will appear here for review."
                />
              ) : (
                <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
                  <table className="w-full min-w-[760px] border-collapse text-sm">
                    <thead>
                      <tr className={THEAD_ROW}>
                        <th className={TH}>Educator</th>
                        <th className={TH}>Email</th>
                        <th className={TH}>AI face check</th>
                        <th className={TH}>Submitted</th>
                        <th className={`${TH} text-right`}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingVerifs.map((v) => (
                        <VerificationRow key={v.uid} v={v} />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {tab === "teachers" && (
            <TeachersTab users={users} loading={usersLoading} error={usersError} />
          )}
          {tab === "users" && <UsersTab users={users} loading={usersLoading} error={usersError} />}
          {tab === "classes" && (
            <ClassesTab classes={classes} loading={classesLoading} error={classesError} />
          )}
          {tab === "data" && <DataTab />}
          {tab === "audit" && <AuditTab />}
          {tab === "content" && <ContentAdmin />}
        </div>
      </main>
    </div>
  );
}
