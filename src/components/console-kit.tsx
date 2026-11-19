/**
 * Console kit — small primitives shared by the admin consoles (/admin and
 * /school). Each console keeps its own CARD voice (flat Apple-minimal vs.
 * grimoire glass) by passing `cardStyle`/`accentColor` in; the behavior
 * (focus, Escape, busy state, copy announcements) is settled once here.
 */
import { useEffect, useRef, useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

/** First, last, and a window around the current page; "…" fills the gaps. */
// eslint-disable-next-line react-refresh/only-export-components -- deliberate shared helper next to the kit components
export function pageWindow(cur: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>(
    [1, total, cur - 1, cur, cur + 1].filter((p) => p >= 1 && p <= total),
  );
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push("…");
    out.push(sorted[i]);
  }
  return out;
}

/** Themed confirm dialog — replaces native confirm() (unstyled, not
 *  theme-aware, no focus management). Escape or backdrop cancels. */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  tone = "bad",
  accentColor,
  cardStyle,
  onConfirm,
  onClose,
}: {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  tone?: "bad" | "accent";
  /** CSS color for the confirm button — defaults to crimson for tone="bad";
   *  callers using tone="accent" supply their console's accent. */
  accentColor?: string;
  cardStyle?: React.CSSProperties;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const go = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };
  // tone="bad" defaults to crimson; tone="accent" callers supply their accent.
  const c = accentColor ?? (tone === "bad" ? "var(--color-crimson)" : "var(--color-spectral)");
  const card: React.CSSProperties = cardStyle ?? {
    background: "var(--color-card)",
    border: "1px solid var(--color-border)",
  };
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full max-w-sm rounded-2xl p-5"
        style={{ ...card, boxShadow: "0 24px 60px rgba(0,0,0,0.3)" }}
      >
        <h3 className="font-display text-lg text-spectral">{title}</h3>
        <div className="mt-2 text-sm leading-relaxed text-parchment/75">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={busy}
            className="min-h-9 rounded-lg px-4 py-2 text-xs text-parchment/70 transition hover:text-spectral"
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            onClick={go}
            disabled={busy}
            className="min-h-9 rounded-lg px-4 py-2 text-xs font-semibold text-mist transition hover:brightness-110 disabled:opacity-50"
            style={{ background: c }}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The school/class code chip — GOLD, because a code is official, not interactive. */
export function CodeChip({ code, size = "md" }: { code: string; size?: "md" | "lg" }) {
  const [copied, setCopied] = useState(false);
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
    <button
      onClick={copy}
      title="Copy code"
      className={`inline-flex items-center gap-2 rounded-xl transition hover:brightness-110 ${size === "lg" ? "px-4 py-2.5" : "px-3.5 py-2"}`}
      style={{
        color: "var(--color-gold)",
        border: "1px solid color-mix(in oklab, var(--color-gold) 40%, transparent)",
        background: "color-mix(in oklab, var(--color-gold) 10%, transparent)",
      }}
    >
      <KeyRound className={size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5"} />
      <span
        className={`font-ui font-semibold tracking-[0.18em] tabular-nums ${size === "lg" ? "text-xl" : "text-[13px]"}`}
      >
        {code}
      </span>
      {copied ? (
        <Check className="h-3.5 w-3.5" style={{ color: "var(--color-emerald-elixir)" }} />
      ) : (
        <Copy className="h-3.5 w-3.5 opacity-60" />
      )}
      <span aria-live="polite" className="sr-only">
        {copied ? "Code copied" : ""}
      </span>
    </button>
  );
}
