import type { CSSProperties } from "react";

/**
 * The ONE visual language for forging, shared by every page that shows or
 * mentions it (touch-base 2026-11-17: "the forging concept has inconsistent
 * visuals and no legend across About, How It Works and For Schools").
 *
 *   base card  →  forged compound (gold, bond pill)   when a real bond forms
 *   base card  →  the Alchemist counsels (amber, dashed) when no compound exists
 *
 * `ForgeLegend` is the legend itself; the exported styles are what the live
 * forges (landing `ForgeRite`, `MiniForge`) and the student forge should use
 * for their result states, so a reader who learned the legend on one page
 * recognises the same thing on the next.
 */

// ── Shared result styles ────────────────────────────────────────────────────
/** A forged compound — gold-ruled card with a soft glow. */
export const FORGED_STYLE: CSSProperties = {
  background:
    "linear-gradient(170deg, color-mix(in oklab, var(--color-gold) 18%, var(--color-slate-sunken)), var(--color-slate-sunken))",
  border: "1.5px solid color-mix(in oklab, var(--color-gold) 60%, transparent)",
  boxShadow: "0 0 30px -8px color-mix(in oklab, var(--color-gold) 55%, transparent)",
};

/** The Alchemist's counsel — amber, dashed: the forge declined and explains why. */
export const COUNSEL_STYLE: CSSProperties = {
  background: "color-mix(in oklab, var(--color-amber-scry) 10%, var(--color-slate-sunken))",
  border: "1.5px dashed color-mix(in oklab, var(--color-amber-scry) 55%, transparent)",
};

/** The bond-type pill under a forged compound (ionic / covalent / metallic). */
export const BOND_PILL_STYLE: CSSProperties = {
  color: "var(--color-emerald-elixir)",
  border: "1px solid color-mix(in oklab, var(--color-emerald-elixir) 45%, transparent)",
  background: "color-mix(in oklab, var(--color-emerald-elixir) 10%, transparent)",
};

/** A base-element card tile tinted with that element's colour. */
export function baseTileStyle(color: string, strong = false): CSSProperties {
  return {
    color: `color-mix(in oklab, ${color} 70%, var(--color-spectral))`,
    background: `color-mix(in oklab, ${color} ${strong ? 22 : 12}%, var(--color-card))`,
    border: `1px solid color-mix(in oklab, ${color} ${strong ? 60 : 35}%, transparent)`,
  };
}

/** The label that heads a counsel block — the same words everywhere. */
export const COUNSEL_LABEL = "The Alchemist counsels";

// ── The legend ──────────────────────────────────────────────────────────────
const SODIUM = "#f87171";
const CHLORINE = "#34d399";

function Sample({
  children,
  style,
  className = "",
}: {
  children: React.ReactNode;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <div
      className={`flex h-12 w-14 flex-none flex-col items-center justify-center rounded-lg text-center ${className}`}
      style={style}
      aria-hidden
    >
      {children}
    </div>
  );
}

export function ForgeLegend({
  compact = false,
  heading = true,
  className = "",
}: {
  /** Tighter spacing and smaller type for sidebars and About. */
  compact?: boolean;
  /** Show the "Legend — how forging works" eyebrow. */
  heading?: boolean;
  className?: string;
}) {
  const rows: { sample: React.ReactNode; title: string; body: string }[] = [
    {
      sample: (
        <div className="flex items-center gap-1">
          <Sample style={baseTileStyle(SODIUM)}>
            <span className="font-serif text-base font-semibold leading-none">Na</span>
          </Sample>
          <span className="font-display text-sm text-gold">+</span>
          <Sample style={baseTileStyle(CHLORINE)}>
            <span className="font-serif text-base font-semibold leading-none">Cl</span>
          </Sample>
        </div>
      ),
      title: "Base-element cards",
      body: "One of the 20 printed cards, each a real element. Scan one with a phone, or pick two to mix.",
    },
    {
      sample: (
        <Sample style={FORGED_STYLE} className="w-[7.5rem]">
          <span className="font-serif text-base font-semibold leading-none text-gold">NaCl</span>
          <span
            className="mt-1 rounded-full px-1.5 text-[7px] uppercase tracking-[0.15em]"
            style={BOND_PILL_STYLE}
          >
            ionic bond
          </span>
        </Sample>
      ),
      title: "Forged compound",
      body: "A true bond: the engine names the real compound, its formula and its bond type. Gold frame, every time.",
    },
    {
      sample: (
        <Sample style={COUNSEL_STYLE} className="w-[7.5rem]">
          <span className="text-[7px] uppercase tracking-[0.15em] text-amber-scry">
            {COUNSEL_LABEL}
          </span>
          <span className="mt-0.5 font-serif text-[9px] italic leading-none text-parchment">
            no compound forms
          </span>
        </Sample>
      ),
      title: "The Alchemist counsels",
      body: "No real compound exists for this pair, so the forge refuses and explains why. Amber, dashed — never a fake product.",
    },
  ];

  return (
    <div className={className} role="group" aria-label="Legend: how forging works">
      {heading && (
        <p
          className={`mb-3 text-[10px] uppercase tracking-[0.3em] text-teal ${compact ? "" : "sm:text-xs"}`}
        >
          Legend — how forging works
        </p>
      )}
      <ul className={`grid gap-3 ${compact ? "" : "sm:grid-cols-3 sm:gap-5"}`}>
        {rows.map((r) => (
          <li key={r.title} className="flex items-start gap-3">
            {r.sample}
            <div className="min-w-0">
              <p className={`font-semibold text-spectral ${compact ? "text-xs" : "text-sm"}`}>
                {r.title}
              </p>
              <p className={`leading-snug text-parchment ${compact ? "text-[11px]" : "text-xs"}`}>
                {r.body}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className={`mt-3 text-parchment/70 ${compact ? "text-[10px]" : "text-[11px]"}`}>
        Card <span className="text-gold">+</span> card <span className="text-gold">→</span> Forge{" "}
        <span className="text-gold">→</span> a compound, or counsel. Real chemistry decides which.
      </p>
    </div>
  );
}
