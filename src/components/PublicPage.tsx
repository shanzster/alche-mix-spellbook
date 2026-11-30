import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FloatingNav } from "./FloatingNav";

/**
 * The public-page kit — ONE layout and styling system for every guest page
 * (owner 2026-11-30: "landing page and about page and every other page …
 * should at least be consistent in layout and page styling"). The landing,
 * /about, /learn, /grimoire, /lexicon and /schools all build from these
 * pieces; /elements keeps its own layout by the owner's instruction.
 *
 *   <PublicShell>            backdrop · FloatingNav · … · workbench band · footer
 *     <PageHero …/>          eyebrow · display title · lede · contents · actions
 *     <Section>              vertical rhythm + a centred container
 *       <SectionHead …/>     eyebrow · display title · optional sub
 *       …                    content on `ink-panel` plates
 *
 * Everything here is token-driven so both themes hold (CLAUDE.md). The
 * voice follows DESIGN_DIRECTION.md: plain typographic eyebrows (no pill
 * badges), Cinzel display at large sizes only, serif body, gold ornament.
 */

// ── Scroll-reveal (one copy; was duplicated in three routes) ───────────────
export function useReveal(threshold = 0.12) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // No observer, or the reader prefers reduced motion: show at once.
    if (
      typeof IntersectionObserver === "undefined" ||
      (typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    ) {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const { ref, visible } = useReveal();
  return (
    <div
      ref={ref}
      data-reveal
      className={className}
      style={{
        transition: `opacity 0.7s ease ${delay}ms, transform 0.7s ease ${delay}ms`,
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(28px)",
      }}
    >
      {children}
    </div>
  );
}

// ── Shared measurements ─────────────────────────────────────────────────────
/** Container widths. `wide` is the page default; the others are reading columns. */
export const WIDTH = {
  narrow: "max-w-3xl",
  prose: "max-w-4xl",
  default: "max-w-5xl",
  wide: "max-w-6xl",
} as const;
export type Width = keyof typeof WIDTH;

/** The one eyebrow: plain, uppercase, tracked, gold (DESIGN_DIRECTION §11). */
export const EYEBROW =
  "text-[10px] sm:text-xs uppercase tracking-[0.3em] sm:tracking-[0.4em] text-gold";
/** The one section-title scale (the landing's, which the owner approved). */
export const TITLE = "font-display text-3xl sm:text-4xl md:text-5xl";
/** The one page-title scale (the landing hero's). */
export const HERO_TITLE =
  "font-display text-[2.6rem] leading-[1.07] [overflow-wrap:anywhere] sm:text-5xl md:text-6xl lg:text-7xl";

const BAND_MASK: CSSProperties = {
  maskImage: "linear-gradient(180deg, transparent, black 38%)",
  WebkitMaskImage: "linear-gradient(180deg, transparent, black 38%)",
};

// ── The shell: backdrop, nav, page, closing band, footer ────────────────────
export function PublicShell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`grimoire-skin bg-arcane min-h-screen overflow-x-hidden text-spectral ${className}`}
    >
      <div
        aria-hidden
        className="bg-arcane-stars pointer-events-none fixed inset-0 z-0 opacity-60"
      />
      <FloatingNav />

      <main>{children}</main>

      {/* The alchemist's workbench closes every guest page (DESIGN_DIRECTION §4). */}
      <div className="relative z-10" aria-hidden>
        <img
          src="/dark-alchemy-vibe/band-workbench.webp"
          alt=""
          className="h-44 w-full object-cover md:h-56"
          style={BAND_MASK}
        />
      </div>
      <footer className="relative z-10 border-t border-parchment/20 py-8 text-center text-xs uppercase tracking-[0.25em] text-parchment/80">
        ✦ AlcheMix — Augmented Chemistry Education ✦
      </footer>
    </div>
  );
}

// ── The page hero ───────────────────────────────────────────────────────────
export function PageHero({
  eyebrow,
  title,
  lede,
  contents,
  actions,
  footnote,
  emblem,
  art,
  align = "center",
  children,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  /** One plain paragraph — honest first, poetry second (DESIGN_DIRECTION §11). */
  lede?: ReactNode;
  /** The page's contents, shown as a ✦-separated line under the lede. */
  contents?: string[];
  /** CTA buttons (already styled `btn-arcane` / `btn-ghost-arcane`). */
  actions?: ReactNode;
  footnote?: ReactNode;
  /** A round seal or small emblem shown above the eyebrow. */
  emblem?: ReactNode;
  /** Page-specific art layers behind the words (absolutely positioned by the caller). */
  art?: ReactNode;
  align?: "center" | "left";
  children?: ReactNode;
}) {
  const centred = align === "center";
  return (
    <section className="relative overflow-hidden pt-28 pb-12 md:pt-36 md:pb-16">
      {art}
      <div
        className={`relative z-10 mx-auto ${WIDTH.prose} px-5 sm:px-6 ${centred ? "text-center" : ""}`}
      >
        <Reveal>
          {emblem && <div className={`mb-5 ${centred ? "flex justify-center" : ""}`}>{emblem}</div>}
          <p className={`${EYEBROW} mb-4`}>{eyebrow}</p>
          <h1 className={`${HERO_TITLE} mb-6`}>{title}</h1>
        </Reveal>
        {lede && (
          <Reveal delay={100}>
            <p
              className={`${centred ? "mx-auto" : ""} max-w-2xl font-serif text-lg leading-relaxed text-parchment md:text-xl`}
            >
              {lede}
            </p>
          </Reveal>
        )}
        {contents && contents.length > 0 && (
          <Reveal delay={180}>
            <p
              className={`mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-[10px] uppercase tracking-[0.25em] text-parchment/80 ${centred ? "justify-center" : ""}`}
            >
              {contents.map((l, i) => (
                <span key={l} className="inline-flex items-center gap-3">
                  {i > 0 && (
                    <span aria-hidden className="text-gold/60">
                      ✦
                    </span>
                  )}
                  {l}
                </span>
              ))}
            </p>
          </Reveal>
        )}
        {actions && (
          <Reveal delay={240}>
            <div
              className={`mt-8 flex flex-wrap items-center gap-4 ${centred ? "justify-center" : ""}`}
            >
              {actions}
            </div>
          </Reveal>
        )}
        {footnote && (
          <p className="mt-5 text-[10px] uppercase tracking-[0.25em] text-parchment/80">
            {footnote}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

// ── A section: rhythm + container ───────────────────────────────────────────
export function Section({
  id,
  width = "wide",
  spacing = "default",
  className = "",
  style,
  children,
}: {
  id?: string;
  width?: Width;
  /** `tight` for a run of adjacent panels (e.g. the About chapters). */
  spacing?: "default" | "tight";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const pad = spacing === "tight" ? "py-5 md:py-7" : "py-12 md:py-16";
  return (
    <section id={id} className={`relative z-10 scroll-mt-24 ${pad} ${className}`} style={style}>
      <div className={`mx-auto ${WIDTH[width]} px-5 sm:px-6`}>{children}</div>
    </section>
  );
}

// ── A section head: eyebrow + display title (+ sub) ─────────────────────────
export function SectionHead({
  eyebrow,
  title,
  sub,
  numeral,
  emblem,
  align = "center",
  className = "mb-10 md:mb-14",
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  /** A Roman numeral rendered in the `mg-num` style under the eyebrow. */
  numeral?: string;
  /** An ornament (banner, seal) shown above the eyebrow. */
  emblem?: ReactNode;
  align?: "center" | "left";
  className?: string;
}) {
  const centred = align === "center";
  return (
    <Reveal className={`${centred ? "text-center" : ""} ${className}`}>
      {emblem && <div className={`mb-4 ${centred ? "flex justify-center" : ""}`}>{emblem}</div>}
      <p className={`${EYEBROW} mb-3`}>{eyebrow}</p>
      {numeral && <p className={`mg-num ${centred ? "mx-auto w-fit" : ""}`}>{numeral}</p>}
      <h2 className={TITLE}>{title}</h2>
      {sub && (
        <p
          className={`${centred ? "mx-auto" : ""} mt-4 max-w-2xl font-serif text-base italic text-parchment sm:text-lg`}
        >
          {sub}
        </p>
      )}
    </Reveal>
  );
}

// ── Ornamental ink divider between chapters ─────────────────────────────────
export function InkDivider({ label }: { label?: string }) {
  return (
    <div className="relative z-10 mx-auto flex max-w-4xl items-center justify-center gap-5 px-6 py-6">
      <div
        className="hidden h-px flex-1 sm:block"
        style={{
          background:
            "linear-gradient(90deg, transparent, color-mix(in oklab, var(--color-gold) 55%, transparent))",
        }}
      />
      <span className="text-sm text-gold">✦</span>
      {label && <p className="text-center font-serif text-sm italic text-parchment">{label}</p>}
      <span className="text-sm text-gold">✦</span>
      <div
        className="hidden h-px flex-1 sm:block"
        style={{
          background:
            "linear-gradient(90deg, color-mix(in oklab, var(--color-gold) 55%, transparent), transparent)",
        }}
      />
    </div>
  );
}

// ── The closing plate: every guest page ends on one of these ────────────────
export function ClosingPlate({
  seal,
  eyebrow,
  title,
  body,
  actions,
  footnote,
}: {
  seal?: ReactNode;
  eyebrow?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  actions: ReactNode;
  footnote?: ReactNode;
}) {
  return (
    <Section width="narrow">
      <Reveal>
        <div className="ink-panel relative overflow-hidden px-6 py-12 text-center md:px-14 md:py-16">
          {seal && <div className="mb-6 flex justify-center">{seal}</div>}
          {eyebrow && <p className={`${EYEBROW} mb-4`}>{eyebrow}</p>}
          <h2 className={`${TITLE} mb-5`}>{title}</h2>
          {body && (
            <p className="mx-auto mb-9 max-w-xl font-serif text-lg italic leading-relaxed text-parchment">
              {body}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-4">{actions}</div>
          {footnote && (
            <p className="mt-7 text-[10px] uppercase tracking-[0.25em] text-parchment/80">
              {footnote}
            </p>
          )}
        </div>
      </Reveal>
    </Section>
  );
}

/** The one art-plate recipe: tipped-in plate with a gold hairline + deep shadow (DESIGN_DIRECTION §4). */
export const PLATE: CSSProperties = {
  border: "1px solid color-mix(in oklab, var(--color-gold) 38%, transparent)",
  boxShadow: "0 18px 40px -22px rgb(0 0 0 / 0.55)",
};

/** A round seal (astrolabe, compass …) with the gold ring + glow. */
export function Seal({
  src,
  size = "h-16 w-16",
  className = "",
}: {
  src: string;
  size?: string;
  className?: string;
}) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      className={`${size} rounded-full object-cover ${className}`}
      style={{
        border: "1px solid color-mix(in oklab, var(--color-gold) 45%, transparent)",
        boxShadow: "0 0 24px -6px color-mix(in oklab, var(--color-gold) 55%, transparent)",
      }}
    />
  );
}
