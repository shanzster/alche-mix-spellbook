import { useMemo, useState } from "react";
import type { PlansContent } from "../lib/content";

/**
 * Deck calculator — For Schools (owner, 2026-12-01: "how many decks they take
 * × the classroom … so they know how much they will pay").
 *
 * The school types how many sections it has and how many decks each section
 * gets; the panel answers with the deck count, the card count and — when the
 * administrator has published prices in Admin → Content → Plans → Deck
 * calculator — the peso figure, broken into decks + platform plan. With no
 * prices published it still gives the exact counts and a "request this quote"
 * link that carries the numbers in the email. Prices live in the CMS
 * (`content/plans.calculator`), never in code.
 *
 * Marketing-page rules (DESIGN_DIRECTION): ink-panel plate, tokens only, no
 * icon library — the steppers are plain “−” / “+” glyphs.
 */

const DECK_SIZE = 20;

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});
const num = new Intl.NumberFormat("en-PH");

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, Math.round(n)));
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const btn =
    "flex h-10 w-10 flex-none items-center justify-center font-display text-xl leading-none text-gold transition hover:bg-gold/10 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] uppercase tracking-[0.2em] text-parchment/70">
        {label}
      </span>
      <span
        className="inline-flex items-stretch overflow-hidden"
        style={{
          border: "1px solid color-mix(in oklab, var(--color-gold) 35%, transparent)",
          background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
        }}
      >
        <button
          type="button"
          className={btn}
          aria-label={`Fewer ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - 1, min, max))}
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value) || min, min, max))}
          className="w-16 bg-transparent text-center font-display text-2xl text-spectral outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          className={btn}
          aria-label={`More ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + 1, min, max))}
        >
          +
        </button>
      </span>
      {hint && <span className="mt-1.5 block text-xs text-parchment/60">{hint}</span>}
    </label>
  );
}

function Line({
  label,
  value,
  sub,
  strong,
}: {
  label: string;
  value: string;
  sub?: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 py-2.5 ${strong ? "" : "border-b border-parchment/15"}`}
    >
      <div>
        <p className={strong ? "font-display text-lg text-spectral" : "text-sm text-parchment"}>
          {label}
        </p>
        {sub && <p className="text-xs text-parchment/60">{sub}</p>}
      </div>
      <p
        className={`whitespace-nowrap font-display tabular-nums ${strong ? "text-3xl text-gold" : "text-xl text-spectral"}`}
      >
        {value}
      </p>
    </div>
  );
}

export function DeckCalculator({ plans }: { plans: PlansContent }) {
  const calc = plans.calculator;
  const perDeck = calc.studentsPerDeck > 0 ? calc.studentsPerDeck : 4;

  const [sections, setSections] = useState(4);
  const [students, setStudents] = useState(40);
  const suggested = Math.max(1, Math.ceil(students / perDeck));
  const [decksPerSection, setDecksPerSection] = useState(suggested);
  const [plan, setPlan] = useState<"classroom" | "school">("school");

  const r = useMemo(() => {
    const decks = sections * decksPerSection;
    const cards = decks * DECK_SIZE;
    const deckCost = calc.deckPrice != null ? decks * calc.deckPrice : null;
    const platformCost =
      plan === "classroom"
        ? calc.classroomPrice != null
          ? sections * calc.classroomPrice
          : null
        : calc.schoolPrice;
    const total = deckCost != null && platformCost != null ? deckCost + platformCost : null;
    return { decks, cards, deckCost, platformCost, total };
  }, [sections, decksPerSection, plan, calc]);

  const priced = r.total != null;
  const summary = `${sections} section${sections === 1 ? "" : "s"} × ${decksPerSection} deck${decksPerSection === 1 ? "" : "s"} = ${r.decks} decks (${num.format(r.cards)} cards), ${plan === "classroom" ? "Classroom plan" : "School plan"}`;
  const quoteHref = plans.contactHref.startsWith("mailto:")
    ? `${plans.contactHref}${plans.contactHref.includes("?") ? "&" : "?"}subject=${encodeURIComponent("AlcheMix quote request")}&body=${encodeURIComponent(
        `Hello AlcheMix,\n\nWe would like a quote for:\n• ${summary}\n• about ${students} students per section\n${priced ? `\nThe calculator on your site estimated ${peso.format(r.total!)}.\n` : ""}\nSchool: \nContact person: \n`,
      )}`
    : plans.contactHref;

  return (
    <div className="ink-panel grid gap-8 p-7 md:grid-cols-[1fr_1.1fr] md:gap-10 md:p-9">
      {/* ── Inputs ── */}
      <div>
        <p className="text-[10px] uppercase tracking-[0.3em] text-gold">Deck calculator</p>
        <h3 className="mt-2 font-display text-2xl sm:text-3xl">
          How many decks does your school need?
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-parchment">
          One deck is the {DECK_SIZE} base-element cards. A group of {perDeck} students shares one
          deck comfortably — adjust the decks per section to taste.
        </p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Stepper label="Sections" value={sections} min={1} max={60} onChange={setSections} />
          <Stepper
            label="Students per section"
            value={students}
            min={5}
            max={80}
            onChange={(n) => {
              setStudents(n);
              setDecksPerSection(Math.max(1, Math.ceil(n / perDeck)));
            }}
          />
          <Stepper
            label="Decks per section"
            hint={
              decksPerSection === suggested
                ? `Suggested for ${students} students`
                : `Suggested: ${suggested} (one per ${perDeck} students)`
            }
            value={decksPerSection}
            min={1}
            max={40}
            onChange={setDecksPerSection}
          />
          <div>
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.2em] text-parchment/70">
              Platform plan
            </span>
            <div
              className="inline-flex overflow-hidden"
              style={{
                border: "1px solid color-mix(in oklab, var(--color-gold) 35%, transparent)",
              }}
            >
              {(
                [
                  ["classroom", "Classroom"],
                  ["school", "School"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={plan === key}
                  onClick={() => setPlan(key)}
                  className="h-10 px-4 font-ui text-sm font-semibold transition"
                  style={
                    plan === key
                      ? {
                          // Same active style as the Lexicon tabs — holds in both themes.
                          background: "var(--color-emerald-elixir)",
                          color: "var(--primary-foreground)",
                        }
                      : { color: "var(--color-parchment)" }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="mt-1.5 block text-xs text-parchment/60">
              {plan === "classroom"
                ? "Priced per section, per school year."
                : "One fee for the whole school, per school year."}
            </span>
          </div>
        </div>
      </div>

      {/* ── Result ── */}
      <div
        className="self-start px-6 py-5"
        style={{
          background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
          border: "1px solid color-mix(in oklab, var(--color-gold) 30%, transparent)",
        }}
      >
        <p className="mb-1 text-[10px] uppercase tracking-[0.3em] text-parchment/70">Your order</p>
        <Line
          label="Decks"
          sub={`${sections} section${sections === 1 ? "" : "s"} × ${decksPerSection} per section`}
          value={num.format(r.decks)}
        />
        <Line label="Cards" sub={`${DECK_SIZE} per deck`} value={num.format(r.cards)} />
        <Line
          label="Card decks"
          sub={
            calc.deckPrice != null ? `${peso.format(calc.deckPrice)} per deck` : "price on request"
          }
          value={r.deckCost != null ? peso.format(r.deckCost) : "₱ —"}
        />
        <Line
          label={plan === "classroom" ? "Classroom plan" : "School plan"}
          sub={
            plan === "classroom"
              ? calc.classroomPrice != null
                ? `${peso.format(calc.classroomPrice)} × ${sections} per school year`
                : "price on request"
              : calc.schoolPrice != null
                ? "per school year"
                : "price on request"
          }
          value={r.platformCost != null ? peso.format(r.platformCost) : "₱ —"}
        />
        <Line
          label="Estimated total"
          sub={
            priced && r.total! > 0
              ? `≈ ${peso.format(Math.round(r.total! / sections))} per section`
              : undefined
          }
          value={priced ? peso.format(r.total!) : "Quote"}
          strong
        />
        <p className="mt-3 text-xs leading-relaxed text-parchment/70">{calc.note}</p>
        <a
          href={quoteHref}
          className="btn-arcane btn-arcane-hover mt-5 w-full justify-center text-sm"
        >
          Request this quote
        </a>
      </div>
    </div>
  );
}
