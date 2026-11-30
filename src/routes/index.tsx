import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { onAuthChange } from "../lib/auth";
import { AlcheLoader } from "../components/AlcheLoader";
import {
  EYEBROW,
  InkDivider,
  PublicShell,
  Reveal,
  Section,
  SectionHead,
  TITLE,
} from "../components/PublicPage";
import { BASE_CARDS, combine, type Card, type MixResult } from "../lib/cards";
import { useContent, type LandingContent } from "../lib/content";
import {
  BOND_PILL_STYLE,
  COUNSEL_LABEL,
  COUNSEL_STYLE,
  FORGED_STYLE,
  ForgeLegend,
} from "../components/ForgeLegend";

/**
 * The landing page — rebuilt as ONE start-to-end read (reviewer 2026-11-28:
 * "gulo-gulo pa lahat ng infos, kalat-kalat, walang start to end, too much
 * info"). Chapter order: the hero → I · what AlcheMix is → II · the journey in
 * five numbered steps → III · the live forge, LABELLED so it never "suddenly
 * appears" → the two doors → the summons. All copy comes from
 * `content/landing` (lib/content.ts) so the admin can edit it; the defaults
 * there are the approved text.
 */
export const Route = createFileRoute("/")({
  component: Landing,
});

// ── Title accent — the last word of a CMS title wears the accent class ──────
function accentLast(text: string, className: string) {
  const words = text.trim().split(/\s+/);
  const last = words.pop() ?? "";
  return (
    <>
      {words.join(" ")}
      {words.length > 0 ? " " : ""}
      <span className={className}>{last}</span>
    </>
  );
}

// ── HERO — the Alchemist's ceremony, centred (the static page's layout,
// rebuilt with the real-app-hero-page art). Layered parallax: backdrop,
// grain, figure and headline each drift on scroll AND lean with the cursor,
// eased every frame. The living Bohr atom floats above the Alchemist's
// hands — drag it to spin.
function HeroScene({ c }: { c: LandingContent }) {
  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const target = { x: 0, y: 0 };
    const eased = { x: 0, y: 0 };
    let raf = 0;
    let running = false;

    const onMove = (e: MouseEvent) => {
      const r = sectionRef.current?.getBoundingClientRect();
      if (!r) return;
      target.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      target.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
    };
    const onLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        target.x = 0;
        target.y = 0;
      }
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseout", onLeave, { passive: true });

    // Every layer declares its own depth: data-par="mouseX,mouseY,scroll".
    // Transform goes on the SAME element as any blend mode (an ancestor's
    // transform would isolate the blend — learned the hard way).
    const layers = Array.from(
      sectionRef.current?.querySelectorAll<HTMLElement>("[data-par]") ?? [],
    );
    let lastSy = -1;
    const frame = () => {
      if (!running) return;
      // Hold still while the theme ripple captures and plays.
      if (document.documentElement.hasAttribute("data-theme-ripple")) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const dx = target.x - eased.x;
      const dy = target.y - eased.y;
      eased.x += dx * 0.12;
      eased.y += dy * 0.12;
      const sy = window.scrollY;
      // Idle guard: no pointer drift and no scroll → skip all style writes.
      if (Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002 && sy === lastSy) {
        raf = requestAnimationFrame(frame);
        return;
      }
      lastSy = sy;
      for (const el of layers) {
        const [fx, fy, fs] = (el.dataset.par ?? "0,0,0").split(",").map(Number);
        el.style.transform = `translate(${(eased.x * fx).toFixed(2)}px, ${(sy * fs + eased.y * fy).toFixed(2)}px)`;
      }
      if (headRef.current) {
        headRef.current.style.transform = `translate(${(eased.x * 7).toFixed(2)}px, ${(sy * -0.22 + eased.y * 5).toFixed(2)}px)`;
        headRef.current.style.opacity = String(Math.max(0, 1 - sy / 620));
      }
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !running) {
          running = true;
          raf = requestAnimationFrame(frame);
        } else if (!e.isIntersecting && running) {
          running = false;
          cancelAnimationFrame(raf);
        }
      },
      { threshold: 0.02 },
    );
    if (sectionRef.current) io.observe(sectionRef.current);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseout", onLeave);
    };
  }, []);

  return (
    <section ref={sectionRef} className="relative min-h-screen overflow-hidden">
      {/* The hall — glyphed nebula arch by night, sunlit atelier by day.
          Bled past the edges so the parallax never shows a seam. */}
      <div className="absolute -inset-[5%]">
        <img
          src="/real-app-hero-page/hero-backdrop-dark.webp"
          alt=""
          aria-hidden
          className="absolute inset-0 hidden h-full w-full object-cover dark:block"
        />
        <img
          src="/real-app-hero-page/hero-backdrop-light.webp"
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover dark:hidden"
        />
      </div>
      {/* Grain, crystal frame and side wings are STATIC — they use mix-blend-mode,
          and parallaxing a blended layer forces the whole stack to re-composite
          every scroll frame (landing jank). Keeping them still composites once;
          the backdrop, figure and headline still parallax for depth. */}
      {/* Grain — gold dust by night, old ink stains by day */}
      <div
        className="pointer-events-none absolute -inset-[7%] hidden dark:block"
        style={{
          background: "url('/real-app-hero-page/grain-overlay-dark.webp') center / cover",
          mixBlendMode: "screen",
          opacity: 0.55,
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -inset-[7%] dark:hidden"
        style={{
          background: "url('/real-app-hero-page/grain-overlay-light.webp') center / cover",
          mixBlendMode: "multiply",
          opacity: 0.3,
        }}
        aria-hidden
      />
      {/* Crystal frame — shards ringing the hero's edges, centre left clear */}
      <div
        className="pointer-events-none absolute -inset-[6%] hidden dark:block"
        style={{
          background: "url('/real-app-hero-page/crystal-frame-dark.webp') center / cover",
          mixBlendMode: "lighten",
          opacity: 0.6,
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -inset-[6%] dark:hidden"
        style={{
          background: "url('/real-app-hero-page/crystal-frame-light.webp') center / cover",
          mixBlendMode: "multiply",
          opacity: 0.4,
        }}
        aria-hidden
      />
      {/* LEFT wing — ruined arch and thorn vines by night, the ivy column by day */}
      <img
        src="/real-app-hero-page/side-ruins-dark.webp"
        alt=""
        aria-hidden
        className="pointer-events-none absolute left-[-3%] top-1/2 hidden h-[115%] -translate-y-1/2 md:dark:block"
        style={{ mixBlendMode: "lighten" }}
      />
      <img
        src="/real-app-hero-page/side-column-light.webp"
        alt=""
        aria-hidden
        className="pointer-events-none absolute left-[-3%] top-1/2 hidden h-[115%] -translate-y-1/2 md:block dark:hidden"
        style={{ mixBlendMode: "multiply" }}
      />
      {/* RIGHT wing — the chained monolith by night, the rope cliff by day */}
      <img
        src="/real-app-hero-page/side-monolith-dark.webp"
        alt=""
        aria-hidden
        className="pointer-events-none absolute right-[-3%] top-1/2 hidden h-[115%] -translate-y-1/2 md:dark:block"
        style={{ mixBlendMode: "lighten" }}
      />
      <img
        src="/real-app-hero-page/side-cliff-light.webp"
        alt=""
        aria-hidden
        className="pointer-events-none absolute right-[-3%] top-1/2 hidden h-[115%] -translate-y-1/2 md:block dark:hidden"
        style={{ mixBlendMode: "multiply" }}
      />
      {/* Centre veil + fade into the page below */}
      <div
        className="pointer-events-none absolute inset-0 hidden dark:block"
        style={{
          background:
            "radial-gradient(ellipse 58% 62% at 50% 56%, rgb(11 18 32 / 0.52), transparent 78%), linear-gradient(180deg, transparent 62%, var(--color-mist) 97%)",
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 dark:hidden"
        style={{
          background:
            "radial-gradient(ellipse 58% 62% at 50% 56%, rgb(246 243 236 / 0.6), transparent 78%), linear-gradient(180deg, transparent 62%, var(--color-mist) 97%)",
        }}
        aria-hidden
      />

      {/* The Alchemist — the middle hero, a bit big. Conjurer by night,
          apprentice by day (backgrounds cut, so parallax transforms are safe). */}
      <div
        className="pointer-events-none absolute bottom-[-4vh] left-1/2 z-[5] -translate-x-1/2"
        style={{ height: "min(86vh, 820px)", aspectRatio: "1792 / 2432" }}
      >
        <div data-par="20,12,0.06" className="will-change-transform relative h-full w-full">
          {/* Bottom fade grounds the figures into the page fade (and hides
              the painted floor shadows the cutout keeps). */}
          <img
            src="/real-app-hero-page/cut-figure-conjurer-dark.webp"
            alt="The Alchemist"
            className="absolute inset-0 hidden h-full w-full object-contain dark:block"
            style={{
              maskImage: "linear-gradient(180deg, black 80%, transparent 98%)",
              WebkitMaskImage: "linear-gradient(180deg, black 80%, transparent 98%)",
            }}
          />
          <img
            src="/real-app-hero-page/cut-figure-apprentice-light.webp"
            alt="The Alchemist's apprentice"
            className="absolute inset-0 h-full w-full object-contain dark:hidden"
            style={{
              maskImage: "linear-gradient(180deg, black 76%, transparent 96%)",
              WebkitMaskImage: "linear-gradient(180deg, black 76%, transparent 96%)",
            }}
          />
        </div>
      </div>

      {/* The proclamation — centred over the ceremony */}
      <div className="pointer-events-none relative z-10 flex min-h-screen flex-col items-center px-5 pb-[5vh] pt-24 text-center sm:px-6 sm:pt-28">
        <div ref={headRef} className="will-change-transform relative">
          <p
            className="mb-4 text-[10px] uppercase tracking-[0.32em] text-gold sm:text-[11px] sm:tracking-[0.45em]"
            style={{
              textShadow:
                "0 1px 10px color-mix(in oklab, var(--color-mist) 90%, transparent), 0 0 4px color-mix(in oklab, var(--color-mist) 70%, transparent)",
            }}
          >
            {c.heroEyebrow}
          </p>
          <h1 className="font-display text-[2.6rem] leading-[1.07] sm:text-5xl md:text-6xl lg:text-7xl">
            {accentLast(c.heroTitleA, "aurora-gradient animate-aurora")}
            <br /> {accentLast(c.heroTitleB, "text-wraith text-glow-violet")}
          </h1>
        </div>

        <div className="relative mt-auto">
          {/* Frosted band so the tagline reads over the robes */}
          <div
            className="absolute -inset-x-10 -inset-y-5 sm:-inset-x-24 -z-10"
            style={{
              background: "color-mix(in oklab, var(--color-mist) 82%, transparent)",
              maskImage: "radial-gradient(ellipse 58% 80% at 50% 50%, black 52%, transparent 84%)",
              WebkitMaskImage:
                "radial-gradient(ellipse 58% 80% at 50% 50%, black 52%, transparent 84%)",
            }}
            aria-hidden
          />
          <p className="mx-auto max-w-xl font-serif text-base italic leading-relaxed text-parchment sm:text-lg">
            {c.heroTagline}
          </p>
          <div className="pointer-events-auto mt-6 flex flex-wrap items-center justify-center gap-4">
            <Link to="/app" className="btn-arcane btn-arcane-hover">
              {c.primaryCta}
            </Link>
            <a href="#journey" className="btn-ghost-arcane">
              {c.secondaryCta}
            </a>
          </div>
          <p className="mt-5 text-[10px] uppercase tracking-[0.25em] text-parchment/70">
            {c.heroFootnote}
          </p>
        </div>
      </div>
    </section>
  );
}

// ── CHAPTER I — What is AlcheMix (typography + the deck box) ───────────────
// Two columns: the chronicle's words, and the physical card box — hover or
// tap and the box opens, dips a little, and two cards rise out of it into a
// line. All real generated art, no SVG.
function DeckBox() {
  const [open, setOpen] = useState(false);
  const cards = [
    {
      light: "/chronicle/card-hydrogen.webp",
      dark: "/chronicle/card-hydrogen-dark.webp",
      alt: "The Hydrogen card",
      x: "-56%",
      r: -11,
      d: 0,
    },
    {
      light: "/chronicle/card-oxygen.webp",
      dark: "/chronicle/card-oxygen-dark.webp",
      alt: "The Oxygen card",
      x: "56%",
      r: 11,
      d: 120,
    },
  ];
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <div
        className="relative h-[440px] w-full cursor-pointer select-none sm:h-[500px]"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        role="button"
        aria-pressed={open}
        aria-label="Open the AlcheMix card box"
      >
        {/* The two cards — tucked inside, rising into a line when opened.
            Day and night editions swap with the theme. */}
        {cards.map((c) => {
          const cardStyle = {
            zIndex: open ? 3 : 1,
            transform: open
              ? `translate(calc(-50% + ${c.x}), -62%) rotate(0deg)`
              : `translate(-50%, 4%) rotate(${c.r}deg) scale(0.5)`,
            opacity: open ? 1 : 0,
            transition: "transform .7s cubic-bezier(.34,1.56,.64,1), opacity .4s ease",
            transitionDelay: open ? `${c.d}ms` : "0ms",
            filter: "drop-shadow(0 12px 26px rgb(0 0 0 / 0.35))",
          } as const;
          return (
            <span key={c.alt}>
              <img
                src={c.light}
                alt={c.alt}
                className="absolute left-1/2 top-[34%] w-36 sm:w-40 dark:hidden"
                style={cardStyle}
              />
              <img
                src={c.dark}
                alt={c.alt}
                className="absolute left-1/2 top-[34%] hidden w-36 sm:w-40 dark:block"
                style={cardStyle}
              />
            </span>
          );
        })}
        {/* The box — swaps open and dips subtly to let the cards out.
            Parchment edition by day, midnight edition by night. */}
        <div
          className="absolute inset-x-0 bottom-0 z-[2] flex justify-center"
          style={{
            transform: open ? "translateY(18px) scale(0.95)" : "none",
            transition: "transform .6s cubic-bezier(.22,1,.36,1)",
          }}
        >
          <div
            className="relative w-[80%]"
            style={{ filter: "drop-shadow(0 18px 30px rgb(0 0 0 / 0.3))" }}
          >
            {/* sizing img (keeps the wrapper's height) */}
            <img
              src="/chronicle/card-box-closed.webp"
              alt="The AlcheMix card box"
              className="w-full dark:hidden"
              style={{ opacity: open ? 0 : 1, transition: "opacity .35s ease" }}
            />
            <img
              src="/chronicle/card-box-closed-dark.webp"
              alt="The AlcheMix card box"
              className="hidden w-full dark:block"
              style={{ opacity: open ? 0 : 1, transition: "opacity .35s ease" }}
            />
            <img
              src="/chronicle/card-box-open.webp"
              alt=""
              aria-hidden
              className="absolute inset-0 w-full dark:hidden"
              style={{ opacity: open ? 1 : 0, transition: "opacity .35s ease" }}
            />
            <img
              src="/chronicle/card-box-open-dark.webp"
              alt=""
              aria-hidden
              className="absolute inset-0 hidden w-full dark:block"
              style={{ opacity: open ? 1 : 0, transition: "opacity .35s ease" }}
            />
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[10px] uppercase tracking-[0.25em] text-parchment/60">
        {open
          ? "The 20 base-element cards, ready to forge"
          : "Hover — or tap — to open the deck of 20"}
      </p>
    </div>
  );
}

function ChronicleScroll({ c }: { c: LandingContent }) {
  return (
    <Section
      id="chronicle"
      className="overflow-hidden"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 760px" }}
    >
      <div className="grid items-center gap-10 md:gap-12 lg:grid-cols-2">
        {/* The words */}
        <Reveal>
          <SectionHead
            align="left"
            className="mb-6"
            eyebrow="Chapter I — What it is"
            title={accentLast(c.whatTitle, "text-gold")}
          />
          <div className="space-y-4 font-serif text-lg leading-relaxed text-parchment">
            {c.whatParagraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          {/* The tallies — the only "facts list" on the page */}
          <div
            className="mt-7 flex flex-wrap gap-x-8 gap-y-2 border-t pt-5"
            style={{ borderColor: "color-mix(in oklab, var(--color-gold) 30%, transparent)" }}
          >
            {c.stats.slice(0, 3).map(({ n, label }) => (
              <div key={label} className="flex items-baseline gap-2">
                <span className="font-display text-3xl text-gold">{n}</span>
                <span className="text-xs uppercase tracking-[0.15em] text-parchment/70">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </Reveal>

        {/* The deck */}
        <Reveal delay={140}>
          <DeckBox />
        </Reveal>
      </div>
    </Section>
  );
}

// ── The trust strip — where the chemistry comes from ─────────────────────────
// Touch-base 2026-11-17: the credibility content (IUPAC and the other
// standards) moved here from the verbose About page so a first-time reader
// sees the sources before the story. Copy lives in content/landing.trust.
function TrustStrip({ c }: { c: LandingContent }) {
  if (c.trust.length === 0) return null;
  return (
    <Section id="sources" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 420px" }}>
      <div>
        <SectionHead className="mb-6 md:mb-8" eyebrow={c.trustEyebrow} title={c.trustTitle} />
        <Reveal delay={80}>
          <ul className="ink-panel grid gap-5 p-6 sm:grid-cols-2 md:p-8 lg:grid-cols-4">
            {c.trust.map((t) => (
              <li key={t.label} className="min-w-0">
                <p className="mb-1 text-[10px] uppercase tracking-[0.25em] text-parchment/55">
                  Source
                </p>
                <p className="font-display text-xl text-gold">{t.label}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-parchment">{t.body}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </Section>
  );
}

// ── CHAPTER II — The journey: five numbered steps, start to end ─────────────
// The reviewer's "walang start to end" fix: one ordered path a class actually
// walks (cards → join → scan/study → forge/prove → teacher sees it), drawn as
// stations on a single gold rail. Copy lives in content/landing.steps.
const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

function Journey({ c }: { c: LandingContent }) {
  return (
    <Section id="journey" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 900px" }}>
      <div>
        <SectionHead
          eyebrow="Chapter II — How it works"
          title={c.journeyTitle}
          sub={c.journeyIntro}
        />

        <div className="relative">
          {/* The rail — one hairline the stations sit on (desktop) */}
          <div
            aria-hidden
            className="absolute left-[8%] right-[8%] top-9 hidden h-px lg:block"
            style={{
              background:
                "linear-gradient(90deg, transparent, color-mix(in oklab, var(--color-gold) 55%, transparent) 15%, color-mix(in oklab, var(--color-gold) 55%, transparent) 85%, transparent)",
            }}
          />
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            {c.steps.map((s, i) => (
              <li key={s.title} className="relative">
                <Reveal delay={i * 90} className="h-full">
                  <div className="ink-panel ink-halftone flex h-full flex-col p-6 text-center lg:pt-8">
                    {/* Station seal — the numeral on a gold ring, seated on the rail */}
                    <span
                      className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full font-display text-base text-gold"
                      style={{
                        background: "var(--color-mist)",
                        border:
                          "1.5px solid color-mix(in oklab, var(--color-gold) 60%, transparent)",
                        boxShadow:
                          "0 0 18px -6px color-mix(in oklab, var(--color-gold) 55%, transparent)",
                      }}
                    >
                      {NUMERALS[i] ?? i + 1}
                    </span>
                    <p className="mb-1 text-[10px] uppercase tracking-[0.25em] text-parchment/55">
                      Step {i + 1}
                    </p>
                    <h3 className="mb-2 text-lg font-semibold text-spectral">{s.title}</h3>
                    <p className="text-sm leading-relaxed text-parchment">{s.body}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Section>
  );
}

// ── CHAPTER III — The live forging rite (labelled) ──────────────────────────
// A real taste of the system: two Grimoire cards go into the altar and the
// app's actual combine() engine decides what — if anything — is forged.
function MiniCard({ card, onClick, dimmed }: { card: Card; onClick: () => void; dimmed: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={dimmed}
      className="hex-stone group w-[76px] p-[2px] transition-all duration-200 hover:-translate-y-1 disabled:opacity-30 disabled:hover:translate-y-0"
      style={{
        aspectRatio: "0.9",
        background: `linear-gradient(170deg, color-mix(in oklab, ${card.color} 55%, var(--color-gold)), color-mix(in oklab, var(--color-gold) 40%, transparent))`,
      }}
      aria-label={`Pick ${card.name}`}
    >
      <span
        className="hex-stone flex h-full w-full flex-col items-center justify-center"
        style={{
          background: `radial-gradient(circle at 36% 24%, color-mix(in oklab, ${card.color} 26%, var(--color-slate-sunken)), var(--color-mist) 74%)`,
        }}
      >
        {/* Symbols keep chemical casing (Na, Cl) — serif like the engraved stones. */}
        <span
          className="font-serif text-2xl font-semibold"
          style={{ color: `color-mix(in oklab, ${card.color} 70%, var(--color-spectral))` }}
        >
          {card.symbol}
        </span>
        <span className="text-[8px] uppercase tracking-widest text-parchment">{card.name}</span>
      </span>
    </button>
  );
}

function AltarSlot({
  card,
  onClear,
  label,
}: {
  card: Card | null;
  onClear: () => void;
  label: string;
}) {
  if (!card) {
    return (
      <div
        className="hex-stone w-[108px] p-[2px]"
        style={{
          aspectRatio: "0.9",
          background: "color-mix(in oklab, var(--color-gold) 35%, transparent)",
        }}
      >
        <div
          className="hex-stone flex h-full w-full flex-col items-center justify-center text-center"
          style={{ background: "color-mix(in oklab, var(--color-mist) 80%, transparent)" }}
        >
          <span className="mb-1 text-wraith/80">✦</span>
          <span className="px-3 text-[10px] uppercase tracking-[0.15em] text-parchment">
            {label}
          </span>
        </div>
      </div>
    );
  }
  return (
    <button
      onClick={onClear}
      className="hex-stone group w-[108px] p-[2px] transition-transform hover:scale-[1.04]"
      style={{
        aspectRatio: "0.9",
        background: `linear-gradient(170deg, color-mix(in oklab, ${card.color} 60%, var(--color-gold)), color-mix(in oklab, var(--color-gold) 45%, transparent))`,
      }}
      aria-label={`Remove ${card.name}`}
      title={`Remove ${card.name}`}
    >
      <span
        className="hex-stone flex h-full w-full flex-col items-center justify-center"
        style={{
          background: `radial-gradient(circle at 36% 24%, color-mix(in oklab, ${card.color} 28%, var(--color-slate-sunken)), var(--color-mist) 74%)`,
        }}
      >
        <span
          className="font-serif text-4xl font-semibold"
          style={{ color: `color-mix(in oklab, ${card.color} 70%, var(--color-spectral))` }}
        >
          {card.symbol}
        </span>
        <span className="mt-0.5 text-[9px] uppercase tracking-widest text-parchment">
          {card.name}
        </span>
        <span className="text-[9px] text-parchment/0 transition-colors group-hover:text-parchment/80">
          × remove
        </span>
      </span>
    </button>
  );
}

function ForgeRite({ c }: { c: LandingContent }) {
  const [slotA, setSlotA] = useState<Card | null>(null);
  const [slotB, setSlotB] = useState<Card | null>(null);
  const [result, setResult] = useState<MixResult | null>(null);
  const [forging, setForging] = useState(false);

  const pick = (card: Card) => {
    setResult(null);
    if (!slotA) setSlotA(card);
    else if (!slotB) setSlotB(card);
  };
  const clear = (which: "a" | "b") => {
    setResult(null);
    if (which === "a") setSlotA(null);
    else setSlotB(null);
  };
  const forge = () => {
    if (!slotA || !slotB || forging) return;
    setForging(true);
    setResult(null);
    window.setTimeout(() => {
      setResult(combine(slotA, slotB));
      setForging(false);
    }, 900);
  };

  return (
    <Section
      width="default"
      className="overflow-hidden"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 1300px" }}
    >
      {/* Bench backdrop — a warm pool of candlelight grounds the altar so the
          rite reads as a lit workbench, not a floating card. Pure decoration. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0">
        <div
          className="absolute left-1/2 top-[58%] h-[560px] w-[900px] max-w-[120vw] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
          style={{
            background:
              "radial-gradient(ellipse, color-mix(in oklab, var(--color-gold) 13%, transparent), transparent 70%)",
          }}
        />
      </div>
      <div className="relative z-10">
        <SectionHead eyebrow="Chapter III — The Forge · live demo" title={c.forgeTitle} />

        {/* The label block — the reviewer's "biglang litaw, no labels" fix:
            say what this is BEFORE the demo appears. */}
        <Reveal className="mb-8">
          <div className="ink-panel mx-auto max-w-3xl p-6 md:p-7">
            <p className="mb-2 text-[10px] uppercase tracking-[0.3em] text-teal">
              What you're looking at
            </p>
            <p className="font-serif text-base leading-relaxed text-parchment md:text-lg">
              {c.forgeExplainer}
            </p>
            <p className="mt-3 text-xs uppercase tracking-[0.15em] text-gold">
              Try it: pick two cards below → lay them on the altar → press “Forge the Mix”.
            </p>
            {/* The same legend every page uses for forging — learn it once. */}
            <ForgeLegend className="mt-5 border-t border-parchment/15 pt-5" />
          </div>
        </Reveal>

        {/* The altar bench — the workbench surface is layered under the rite so
            the cards visibly rest on it; a gold-ruled slab holds the mix. */}
        <Reveal>
          <div className="ink-panel relative overflow-hidden">
            <img
              src="/dark-alchemy-vibe/band-workbench.webp"
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] w-full object-cover opacity-20"
              style={{
                maskImage: "linear-gradient(180deg, transparent, black 70%)",
                WebkitMaskImage: "linear-gradient(180deg, transparent, black 70%)",
              }}
            />
            <div className="relative p-6 md:p-10">
              {/* The deck — the 20 base cards to draw from */}
              <p className="mb-3 text-center text-[10px] uppercase tracking-[0.3em] text-parchment/70">
                1 · The 20 base-element cards — draw two
              </p>
              <div className="mb-8 flex flex-wrap justify-center gap-2.5">
                {BASE_CARDS.map((card) => (
                  <MiniCard
                    key={card.symbol}
                    card={card}
                    dimmed={!!slotA && !!slotB}
                    onClick={() => pick(card)}
                  />
                ))}
              </div>

              {/* The altar slab — a distinct inset surface the mix is laid on */}
              <div
                className="rounded-xl border border-[color-mix(in_oklab,var(--color-gold)_30%,transparent)] px-4 py-6 md:px-8"
                style={{
                  background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
                }}
              >
                <p className="mb-5 text-center text-[10px] uppercase tracking-[0.3em] text-parchment/70">
                  2 · The altar — your two cards, and what they forge
                </p>
                {/* Slots + forge: stacked on mobile, a single row on desktop */}
                <div className="flex flex-col items-center justify-center gap-4 md:flex-row md:gap-6">
                  <AltarSlot card={slotA} onClear={() => clear("a")} label="First card" />
                  <span className="font-display text-3xl text-gold">+</span>
                  <AltarSlot card={slotB} onClear={() => clear("b")} label="Second card" />
                  <span className="font-display text-3xl text-gold md:-rotate-0 rotate-90">→</span>

                  {/* Crucible / result */}
                  <div className="relative flex h-40 w-56 items-center justify-center">
                    {forging && (
                      <img
                        src="/Hero-Section/rings.png"
                        alt=""
                        aria-hidden
                        className="absolute h-36 w-36"
                        style={{
                          animation: "spin-slow 2.5s linear infinite",
                          mixBlendMode: "screen",
                          opacity: 0.9,
                        }}
                      />
                    )}
                    {!forging && result?.valid && (
                      <div
                        className={`animate-card-pop flex h-full w-full flex-col items-center justify-center rounded-xl px-3 text-center ${result.unstable ? "animate-hazard-shake" : ""}`}
                        style={FORGED_STYLE}
                      >
                        <span className="font-serif text-4xl font-semibold text-gold">
                          {result.formula}
                        </span>
                        <span className="mt-1 font-ui text-sm font-semibold">{result.name}</span>
                        {result.commonName && (
                          <span className="font-serif text-xs italic text-parchment">
                            "{result.commonName}"
                          </span>
                        )}
                        <span
                          className="mt-1.5 rounded-full px-2.5 py-0.5 text-[9px] uppercase tracking-[0.2em]"
                          style={BOND_PILL_STYLE}
                        >
                          {result.bond} bond
                        </span>
                      </div>
                    )}
                    {!forging && result && !result.valid && (
                      <div
                        className="animate-card-pop flex h-full w-full flex-col items-center justify-center rounded-xl px-4 text-center"
                        style={COUNSEL_STYLE}
                      >
                        <span className="mb-1 text-[10px] uppercase tracking-[0.25em] text-amber-scry">
                          {COUNSEL_LABEL}
                        </span>
                        <span className="font-serif text-sm italic leading-snug text-parchment">
                          {result.reason}
                        </span>
                      </div>
                    )}
                    {!forging && !result && (
                      <div className="rune-dashed flex h-full w-full items-center justify-center rounded-xl">
                        <span className="px-4 text-center text-[10px] uppercase tracking-[0.2em] text-parchment/70">
                          3 · The forged card appears here
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-col items-center gap-3">
                <button
                  onClick={forge}
                  disabled={!slotA || !slotB || forging}
                  className="btn-arcane btn-arcane-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {forging ? "Forging…" : "Forge the Mix"}
                </button>
                <p className="max-w-md text-center text-xs text-parchment/60">
                  {result?.valid && result.uses ? (
                    <span className="font-serif italic text-parchment">
                      Found in the world: {result.uses}
                    </span>
                  ) : (
                    <>
                      Not sure where to start? Try <span className="text-gold">Na + Cl</span>,{" "}
                      <span className="text-gold">H + O</span>, or{" "}
                      <span className="text-gold">He + O</span> — and see what the forge says.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

// ── The two doors — apprentice & educator ───────────────────────────────────
function TwoDoors({ c }: { c: LandingContent }) {
  return (
    <Section style={{ contentVisibility: "auto", containIntrinsicSize: "auto 520px" }}>
      <div>
        <SectionHead eyebrow="Chapter IV — Two doors" title="Who is it for?" />
        <Reveal>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="ink-panel p-8">
              <p className="mb-1 text-[11px] uppercase tracking-[0.3em] text-wraith">Students</p>
              <h3 className="font-display mb-3 text-2xl">{c.studentsTitle}</h3>
              <p className="mb-5 text-sm leading-relaxed text-parchment">{c.studentsBlurb}</p>
              <Link to="/elements" className="btn-arcane btn-arcane-hover text-sm">
                Browse the Elements
              </Link>
            </div>
            <div className="ink-panel p-8">
              <p className="mb-1 text-[11px] uppercase tracking-[0.3em] text-gold">
                Teachers &amp; Schools
              </p>
              <h3 className="font-display mb-3 text-2xl">{c.educatorsTitle}</h3>
              <p className="mb-5 text-sm leading-relaxed text-parchment">{c.educatorsBlurb}</p>
              <Link to="/schools" className="btn-ghost-arcane text-sm">
                Plans &amp; the case for schools
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

// ── Final summons ────────────────────────────────────────────────────────────
function FinalSummons({ c }: { c: LandingContent }) {
  return (
    <Section
      width="narrow"
      className="overflow-hidden"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 700px" }}
    >
      <Reveal className="relative">
        {/* The summons plate — double gold rule, a revolving transmutation
            seal turning slowly behind the words (dark mode only). */}
        <div className="ink-panel relative overflow-hidden px-6 py-14 text-center md:px-14 md:py-16">
          <div className="pointer-events-none absolute left-1/2 top-1/2 hidden aspect-square w-[560px] -translate-x-1/2 -translate-y-1/2 dark:block">
            <div
              className="animate-spin-slower h-full w-full"
              style={{
                background:
                  "url('/dark-alchemy-vibe/hf_20261011_153423_0ee5b51a-ca2f-478b-b917-254fd5752b5c.png') center / contain no-repeat",
                mixBlendMode: "screen",
                opacity: 0.32,
                maskImage: "radial-gradient(circle closest-side, black 70%, transparent 96%)",
                WebkitMaskImage: "radial-gradient(circle closest-side, black 70%, transparent 96%)",
              }}
            />
          </div>

          <p className={`relative mb-4 ${EYEBROW}`}>✦ The Summons ✦</p>
          <h2 className={`relative mb-5 ${TITLE}`}>
            {c.summonsTitle}
            <br />
            <span
              className="text-gold"
              style={{
                textShadow: "0 0 26px color-mix(in oklab, var(--color-gold) 45%, transparent)",
              }}
            >
              Open it.
            </span>
          </h2>
          <p className="relative mx-auto mb-9 max-w-xl font-serif text-lg italic leading-relaxed text-parchment">
            {c.summonsBody}
          </p>
          <div className="relative flex flex-wrap items-center justify-center gap-4">
            <Link to="/app" className="btn-arcane btn-arcane-hover">
              Enter the Grimoire
            </Link>
            <Link to="/elements" className="btn-ghost-arcane">
              Start with Elements
            </Link>
          </div>
          <p className="relative mt-7 text-[10px] uppercase tracking-[0.25em] text-parchment/60">
            {c.heroFootnote}
          </p>
        </div>
      </Reveal>
    </Section>
  );
}

// Both themes' artwork, so a theme flip never stalls on network + decode.
// CSS backgrounds on display:none elements are NOT fetched until shown —
// without this, the ripple froze while the other edition downloaded.
const THEME_ART = [
  "/real-app-hero-page/hero-backdrop-dark.webp",
  "/real-app-hero-page/hero-backdrop-light.webp",
  "/real-app-hero-page/grain-overlay-dark.webp",
  "/real-app-hero-page/grain-overlay-light.webp",
  "/real-app-hero-page/crystal-frame-dark.webp",
  "/real-app-hero-page/crystal-frame-light.webp",
  "/real-app-hero-page/side-ruins-dark.webp",
  "/real-app-hero-page/side-column-light.webp",
  "/real-app-hero-page/side-monolith-dark.webp",
  "/real-app-hero-page/side-cliff-light.webp",
  "/real-app-hero-page/cut-figure-conjurer-dark.webp",
  "/real-app-hero-page/cut-figure-apprentice-light.webp",
  "/chronicle/card-box-closed.webp",
  "/chronicle/card-box-closed-dark.webp",
  "/chronicle/card-box-open.webp",
  "/chronicle/card-box-open-dark.webp",
  "/chronicle/card-hydrogen.webp",
  "/chronicle/card-hydrogen-dark.webp",
  "/chronicle/card-oxygen.webp",
  "/chronicle/card-oxygen-dark.webp",
];

function usePrefetchThemeArt() {
  useEffect(() => {
    const idle: (cb: () => void) => void =
      window.requestIdleCallback?.bind(window) ??
      ((cb: () => void) => {
        window.setTimeout(cb, 1200);
      });
    idle(() => {
      for (const src of THEME_ART) {
        const img = new Image();
        img.src = src;
        img.decode?.().catch(() => {});
      }
    });
  }, []);
}

function Landing() {
  usePrefetchThemeArt();
  const { data: c } = useContent("landing");

  // Signed-in students skip the marketing page and go straight to the dashboard.
  const navigate = useNavigate();
  const [authReady, setAuthReady] = useState(false);
  useEffect(
    () =>
      onAuthChange((u) => {
        if (u) navigate({ to: "/app" });
        else setAuthReady(true);
      }),
    [navigate],
  );

  // Hold the page until we know whether to redirect — avoids flashing the
  // landing to a logged-in student before the bounce to /app.
  if (!authReady) {
    return <AlcheLoader label={null} />;
  }

  return (
    <PublicShell>
      <HeroScene c={c} />

      {/* Torn parchment seam between the sky and the chronicle (dark only —
          in light the parchment page needs no seam). */}
      <div
        className="relative z-10 hidden h-24 md:h-32 dark:block"
        style={{
          background:
            "url('/dark-alchemy-vibe/hf_20261011_153424_ee3e2950-5aa7-4b5e-9619-bf958dfc863d.png') center / cover no-repeat",
        }}
        aria-hidden
      />

      {/* One read, start to end: what → where the chemistry comes from → how (five steps) → try it → for whom → begin */}
      <ChronicleScroll c={c} />
      <TrustStrip c={c} />
      <InkDivider label="Here is how it works, step by step" />
      <Journey c={c} />
      <InkDivider label="Some pairs bond — some refuse" />
      <ForgeRite c={c} />
      <InkDivider label="Every element tells a story" />
      <TwoDoors c={c} />
      <FinalSummons c={c} />
    </PublicShell>
  );
}
