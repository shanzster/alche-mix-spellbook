import { useState } from "react";
import { BASE_CARDS, combine, type Card, type MixResult } from "../lib/cards";
import {
  BOND_PILL_STYLE,
  COUNSEL_LABEL,
  COUNSEL_STYLE,
  FORGED_STYLE,
  baseTileStyle,
} from "./ForgeLegend";

/**
 * A compact, REAL forge demo for the marketing pages — tap two base elements and
 * the actual `combine()` valence engine decides what forges (DESIGN_DIRECTION §7:
 * chemistry interactions stay real). Impossible mixes get the Alchemist's counsel.
 *
 * Every part wears a label (touch-base 2026-11-17: "add labels to all UI
 * elements") and the result states use the shared ForgeLegend styles, so what
 * a reader learned from the legend is exactly what they see here.
 */
export function MiniForge({ className = "" }: { className?: string }) {
  const [a, setA] = useState<Card | null>(null);
  const [b, setB] = useState<Card | null>(null);
  const [result, setResult] = useState<MixResult | null>(null);

  const pick = (c: Card) => {
    if (a && b) {
      setA(c);
      setB(null);
      setResult(null);
      return;
    }
    if (!a) {
      setA(c);
      return;
    }
    if (c.symbol === a.symbol) return;
    setB(c);
    setResult(combine(a, c));
  };
  const reset = () => {
    setA(null);
    setB(null);
    setResult(null);
  };

  const Slot = ({ card, label }: { card: Card | null; label: string }) => (
    <div className="flex flex-col items-center gap-1">
      <div
        className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg font-serif text-lg font-semibold"
        style={
          card
            ? baseTileStyle(card.color, true)
            : {
                color: "var(--color-parchment)",
                background: "color-mix(in oklab, var(--color-spectral) 5%, var(--color-card))",
                border: "1px dashed color-mix(in oklab, var(--color-parchment) 30%, transparent)",
              }
        }
        aria-label={card ? `${label}: ${card.name}` : `${label}: empty`}
      >
        {card?.symbol ?? "·"}
      </div>
      <span className="text-[9px] uppercase tracking-[0.15em] text-parchment/60">{label}</span>
    </div>
  );

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* The altar line */}
      <div className="flex items-start justify-center gap-2.5">
        <Slot card={a} label="First card" />
        <span className="mt-3 font-display text-xl text-gold">+</span>
        <Slot card={b} label="Second card" />
        <span className="mt-3 font-display text-xl text-gold">→</span>
        <div className="flex flex-1 flex-col items-center gap-1">
          <div
            className="flex min-h-[3rem] w-full min-w-[7rem] flex-col items-center justify-center rounded-lg px-3 py-2 text-center"
            style={
              result?.valid
                ? FORGED_STYLE
                : result
                  ? COUNSEL_STYLE
                  : {
                      background:
                        "color-mix(in oklab, var(--color-spectral) 5%, var(--color-card))",
                      border: "1px solid color-mix(in oklab, var(--color-gold) 25%, transparent)",
                    }
            }
          >
            {result?.valid ? (
              <>
                <div className="font-serif text-lg font-semibold text-gold">{result.formula}</div>
                <div className="text-[11px] text-parchment">{result.name}</div>
                <span
                  className="mt-1 rounded-full px-2 py-0.5 text-[8px] uppercase tracking-[0.2em]"
                  style={BOND_PILL_STYLE}
                >
                  {result.bond} bond
                </span>
              </>
            ) : result ? (
              <>
                <span className="text-[8px] uppercase tracking-[0.2em] text-amber-scry">
                  {COUNSEL_LABEL}
                </span>
                <div className="mt-0.5 text-[11px] italic leading-snug text-parchment">
                  {result.reason}
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-[11px] text-parchment/50">
                Tap two elements
              </div>
            )}
          </div>
          <span className="text-[9px] uppercase tracking-[0.15em] text-parchment/60">Result</span>
        </div>
      </div>

      {/* The deck */}
      <div>
        <p className="mb-1.5 text-center text-[9px] uppercase tracking-[0.2em] text-parchment/60">
          The 20 base-element cards — tap two
        </p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {BASE_CARDS.map((c) => {
            const chosen = a?.symbol === c.symbol || b?.symbol === c.symbol;
            return (
              <button
                key={c.symbol}
                onClick={() => pick(c)}
                className="h-8 w-8 rounded-md font-serif text-sm font-semibold transition hover:-translate-y-0.5"
                style={baseTileStyle(c.color, chosen)}
                aria-label={`Pick ${c.name}`}
                aria-pressed={chosen}
                title={c.name}
              >
                {c.symbol}
              </button>
            );
          })}
        </div>
      </div>

      {(a || b) && (
        <button
          onClick={reset}
          className="self-center text-[11px] uppercase tracking-[0.15em] text-parchment/55 transition hover:text-spectral"
        >
          Reset
        </button>
      )}
    </div>
  );
}
