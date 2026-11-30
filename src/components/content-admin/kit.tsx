/* eslint-disable react-refresh/only-export-components -- shared kit: the editors' constants, hooks and components live together on purpose (same pattern as console-kit.tsx) */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, RotateCcw, Save, Trash2 } from "lucide-react";
import { ConfirmDialog } from "../console-kit";
import {
  resetContent,
  saveContent,
  useContent,
  type ContentKey,
  type ContentMap,
} from "../../lib/content";

/**
 * Shared bits for the Content (CMS) editors — the same Apple-minimal console
 * voice as /admin (flat card on the --mist canvas, hairline border, no tint):
 * field + list primitives, and the draft/save lifecycle every editor shares.
 */

export const CARD = {
  background: "var(--color-card)",
  border: "1px solid var(--color-border)",
} as const;
export const ROW_BORDER = {
  borderColor: "color-mix(in oklab, var(--color-spectral) 8%, transparent)",
} as const;
export const TH = "px-3 pb-2 font-medium";
export const THEAD_ROW = "text-left text-[11px] uppercase tracking-[0.12em] text-parchment/55";

export const INPUT =
  "w-full rounded-lg px-3 py-2.5 text-sm text-spectral placeholder:text-parchment/35 outline-none transition " +
  "bg-[color-mix(in_oklab,var(--color-spectral)_4%,transparent)] " +
  "border border-[var(--color-border)] " +
  "focus:border-[color-mix(in_oklab,var(--color-wraith)_55%,transparent)]";
export const TEXTAREA = `${INPUT} min-h-[84px] resize-y leading-relaxed`;

export const PRIMARY_BTN =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed";
export const GHOST_BTN =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-parchment/70 transition hover:text-spectral disabled:opacity-50 disabled:cursor-not-allowed";
export const ACCENT = "var(--color-wraith)";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-parchment/55">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-parchment/45">{hint}</span>}
    </label>
  );
}

/** A titled flat card grouping a few fields. */
export function Group({
  title,
  sub,
  children,
  right,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section className="rounded-2xl p-5" style={CARD}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-ui text-[15px] font-semibold text-spectral">{title}</h3>
          {sub && <p className="mt-0.5 text-xs leading-relaxed text-parchment/55">{sub}</p>}
        </div>
        {right}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/** Up / down / delete controls for one row of a list editor. */
export function RowControls({
  index,
  total,
  onMove,
  onDelete,
  deleteLabel = "Remove",
}: {
  index: number;
  total: number;
  onMove: (from: number, to: number) => void;
  onDelete: () => void;
  deleteLabel?: string;
}) {
  const btn =
    "flex h-8 w-8 items-center justify-center rounded-lg text-parchment/55 transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_6%,transparent)] hover:text-spectral disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="flex flex-shrink-0 items-center gap-0.5">
      <button
        type="button"
        onClick={() => onMove(index, index - 1)}
        disabled={index === 0}
        aria-label="Move up"
        className={btn}
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onMove(index, index + 1)}
        disabled={index >= total - 1}
        aria-label="Move down"
        className={btn}
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={deleteLabel}
        title={deleteLabel}
        className={`${btn} hover:text-crimson`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/** Immutable reorder. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Textarea ↔ string[] (one entry per line; blank lines dropped on read). */
export const linesToArray = (s: string): string[] =>
  s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
export const arrayToLines = (a: string[] | undefined): string => (a ?? []).join("\n");

/** Textarea bound to a string[] field, one item per line. */
export function LinesField({
  label,
  hint,
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: string[] | undefined;
  onChange: (next: string[]) => void;
  rows?: number;
  placeholder?: string;
}) {
  // Keep the raw text while typing so a trailing newline doesn't vanish.
  const [text, setText] = useState(arrayToLines(value));
  const lastValue = useRef(arrayToLines(value));
  useEffect(() => {
    const incoming = arrayToLines(value);
    if (incoming !== lastValue.current) {
      lastValue.current = incoming;
      setText(incoming);
    }
  }, [value]);
  return (
    <Field label={label} hint={hint ?? "One per line."}>
      <textarea
        value={text}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          const arr = linesToArray(e.target.value);
          lastValue.current = arrayToLines(arr);
          onChange(arr);
        }}
        className={TEXTAREA}
      />
    </Field>
  );
}

// ── Draft lifecycle ─────────────────────────────────────────────────────────
function friendlyWriteError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? "";
  if (code.includes("permission-denied")) return "Only the super admin can edit content.";
  if (code.includes("unavailable") || code.includes("network"))
    return "Network error — check your connection and try again.";
  return (err as { message?: string } | null)?.message ?? "Couldn't save. Please try again.";
}

export interface Draft<K extends ContentKey> {
  live: ContentMap[K];
  draft: ContentMap[K];
  setDraft: (next: ContentMap[K] | ((d: ContentMap[K]) => ContentMap[K])) => void;
  patch: (p: Partial<ContentMap[K]>) => void;
  loading: boolean;
  fromDb: boolean;
  dirty: boolean;
  busy: boolean;
  error: string | null;
  saved: boolean;
  save: (
    clean: (d: ContentMap[K]) => ContentMap[K],
    validate?: (d: ContentMap[K]) => string | null,
  ) => Promise<void>;
  discard: () => void;
  reset: () => Promise<void>;
}

/** Live doc → local draft, with dirty tracking and the save/discard/reset flows. */
export function useDraft<K extends ContentKey>(key: K): Draft<K> {
  const { data: live, loading, fromDb } = useContent(key);
  const [draft, setDraftState] = useState<ContentMap[K]>(live);
  const syncedTo = useRef<string>(JSON.stringify(live));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Adopt new live data when the draft has no unsaved edits (another tab saved,
  // or the first snapshot arrived); keep the draft when the admin is mid-edit.
  useEffect(() => {
    const liveJson = JSON.stringify(live);
    setDraftState((d) => {
      const clean = JSON.stringify(d) === syncedTo.current;
      syncedTo.current = liveJson;
      return clean ? live : d;
    });
  }, [live]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(live);

  const setDraft = useCallback((next: ContentMap[K] | ((d: ContentMap[K]) => ContentMap[K])) => {
    setSaved(false);
    setError(null);
    setDraftState((d) =>
      typeof next === "function" ? (next as (x: ContentMap[K]) => ContentMap[K])(d) : next,
    );
  }, []);
  const patch = useCallback(
    (p: Partial<ContentMap[K]>) => setDraft((d) => ({ ...d, ...p })),
    [setDraft],
  );

  const save = useCallback(
    async (
      clean: (d: ContentMap[K]) => ContentMap[K],
      validate?: (d: ContentMap[K]) => string | null,
    ) => {
      setError(null);
      setSaved(false);
      const cleaned = clean(draft);
      const problem = validate?.(cleaned);
      if (problem) {
        setError(problem);
        return;
      }
      setBusy(true);
      try {
        await saveContent(key, cleaned);
        syncedTo.current = JSON.stringify(cleaned);
        setDraftState(cleaned);
        setSaved(true);
        window.setTimeout(() => setSaved(false), 2500);
      } catch (err) {
        setError(friendlyWriteError(err));
      } finally {
        setBusy(false);
      }
    },
    [draft, key],
  );

  const discard = useCallback(() => {
    setError(null);
    setSaved(false);
    syncedTo.current = JSON.stringify(live);
    setDraftState(live);
  }, [live]);

  const reset = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      await resetContent(key);
    } catch (err) {
      setError(friendlyWriteError(err));
    } finally {
      setBusy(false);
    }
  }, [key]);

  return {
    live,
    draft,
    setDraft,
    patch,
    loading,
    fromDb,
    dirty,
    busy,
    error,
    saved,
    save,
    discard,
    reset,
  };
}

/** Status line + Save / Discard / Reset-to-defaults controls (sticky at the bottom). */
export function SaveBar<K extends ContentKey>({
  d,
  onSave,
  resetBody,
}: {
  d: Draft<K>;
  onSave: () => void | Promise<void>;
  resetBody: string;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <>
      <div
        className="sticky bottom-3 z-20 mt-6 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3"
        style={{
          ...CARD,
          boxShadow: "0 18px 40px -22px rgb(0 0 0 / 0.45)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 text-xs">
          <span
            className="h-2 w-2 flex-shrink-0 rounded-full"
            style={{
              background: d.fromDb ? "var(--color-emerald-elixir)" : "var(--color-gold)",
            }}
            aria-hidden
          />
          <span className="text-parchment/70">
            {d.loading
              ? "Loading…"
              : d.fromDb
                ? "Edited — the page reads from your saved copy."
                : "Using defaults — nothing saved yet; the page shows the built-in copy."}
          </span>
          {d.dirty && !d.busy && <span className="font-semibold text-gold">· Unsaved changes</span>}
          {d.saved && (
            <span
              role="status"
              className="inline-flex items-center gap-1 font-semibold text-emerald-elixir"
            >
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            disabled={d.busy || !d.fromDb}
            className={GHOST_BTN}
            title="Delete the saved copy so the page falls back to the built-in defaults"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset to defaults
          </button>
          <button
            type="button"
            onClick={d.discard}
            disabled={d.busy || !d.dirty}
            className={GHOST_BTN}
          >
            Discard
          </button>
          <button
            type="button"
            onClick={() => void onSave()}
            disabled={d.busy || !d.dirty}
            className={PRIMARY_BTN}
            style={{ background: ACCENT }}
          >
            <Save className="h-3.5 w-3.5" /> {d.busy ? "Saving…" : "Save"}
          </button>
        </div>
        {d.error && (
          <p
            role="alert"
            className="basis-full rounded-lg px-3 py-2 text-xs text-crimson"
            style={{
              background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
              border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
            }}
          >
            {d.error}
          </p>
        )}
      </div>
      {confirmReset && (
        <ConfirmDialog
          title="Reset to defaults?"
          body={resetBody}
          confirmLabel="Reset"
          onConfirm={d.reset}
          onClose={() => setConfirmReset(false)}
        />
      )}
    </>
  );
}

/** Trim every string in a plain object/array tree (used by each editor's `clean`). */
export function deepTrim<T>(value: T): T {
  if (typeof value === "string") return value.trim() as T;
  if (Array.isArray(value)) return value.map((v) => deepTrim(v)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue; // Firestore rejects undefined
      out[k] = deepTrim(v);
    }
    return out as T;
  }
  return value;
}
