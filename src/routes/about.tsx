import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClosingPlate,
  PLATE,
  PageHero,
  PublicShell,
  Reveal,
  Section,
  SectionHead,
} from "../components/PublicPage";
import { useContent, type AboutSection } from "../lib/content";
import { ForgeLegend } from "../components/ForgeLegend";

/**
 * About — trimmed to what belongs on an About page (reviewer 2026-11-28:
 * "super dami info … tama ba na lahat ng 'un nasa About Us?"). What it is ·
 * why it exists · who built it · privacy. The methodology/principles moved to
 * How It Works; pricing and the card set live on For Schools. Every section
 * carries a plain label, and the copy comes from `content/about`
 * (lib/content.ts) so the admin can edit it without a deploy.
 *
 * Layout comes from the shared public-page kit (`components/PublicPage.tsx`);
 * the alchemy-hall art is this page's own and lives in the hero only.
 */
export const Route = createFileRoute("/about")({
  component: AboutPage,
});

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

// A framed engraving plate.
function Plate({
  src,
  alt,
  caption,
  className = "",
}: {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden rounded-xl ${className}`} style={PLATE}>
      <img src={src} alt={alt} className="h-full w-full object-cover" />
      {caption && (
        <div
          className="px-4 py-2.5 text-center text-[10px] uppercase tracking-[0.3em] text-parchment/70"
          style={{ background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)" }}
        >
          {caption}
        </div>
      )}
    </div>
  );
}

/** Paragraphs + optional bullets, the body of every chapter. */
function Body({ s }: { s: Pick<AboutSection, "paragraphs" | "bullets"> }) {
  return (
    <div className="space-y-4 text-parchment leading-relaxed">
      {s.paragraphs.map((p, i) => (
        <p key={i} className={i === 0 ? "text-lg text-spectral" : undefined}>
          {p}
        </p>
      ))}
      {s.bullets && s.bullets.length > 0 && (
        <ul className="space-y-1.5 text-sm">
          {s.bullets.map((b) => (
            <li key={b} className="flex items-start gap-2.5">
              <span aria-hidden className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-gold" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// A numbered chapter on an ink plate.
function Chapter({
  num,
  label,
  title,
  children,
  width = "narrow",
}: {
  num: string;
  label: string;
  title: string;
  children: React.ReactNode;
  width?: "narrow" | "prose" | "default";
}) {
  return (
    <Section width={width} spacing="tight">
      <Reveal>
        <div className="ink-panel p-7 md:p-10">
          <SectionHead align="left" className="mb-5" eyebrow={label} numeral={num} title={title} />
          {children}
        </div>
      </Reveal>
    </Section>
  );
}

// A two-column chapter: text + a framed plate, together on one plate.
function Split({
  num,
  label,
  title,
  img,
  alt,
  caption,
  reverse = false,
  children,
}: {
  num: string;
  label: string;
  title: string;
  img: string;
  alt: string;
  caption?: string;
  reverse?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Section width="default" spacing="tight">
      <Reveal>
        <div className="ink-panel grid items-center gap-7 p-6 md:grid-cols-2 md:gap-10 md:p-9">
          <div className={reverse ? "md:order-2" : ""}>
            <SectionHead
              align="left"
              className="mb-4"
              eyebrow={label}
              numeral={num}
              title={title}
            />
            {children}
          </div>
          <div className={reverse ? "md:order-1" : ""}>
            <Plate src={img} alt={alt} caption={caption} />
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

/** PISA 2022 Level-2 science proficiency — the one chart on the page. */
function PisaBars() {
  return (
    <div
      className="rounded-xl p-6"
      style={{
        background: "color-mix(in oklab, var(--color-spectral) 5%, var(--color-card))",
        border: "1px solid color-mix(in oklab, var(--color-spectral) 12%, transparent)",
      }}
    >
      <p className="mb-5 text-center text-[10px] uppercase tracking-[0.3em] text-parchment/60">
        PISA 2022 · Level 2 science proficiency
      </p>
      {[
        { label: "Filipino students", pct: 23, color: "var(--color-amber-scry)" },
        { label: "OECD average", pct: 76, color: "var(--color-emerald-elixir)" },
      ].map(({ label, pct, color }) => (
        <div key={label} className="mb-5 last:mb-0">
          <div className="mb-1.5 flex items-end justify-between">
            <span className="text-sm text-parchment">{label}</span>
            <span className="font-display text-3xl" style={{ color }}>
              {pct}%
            </span>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full"
            style={{ background: "color-mix(in oklab, var(--color-spectral) 14%, transparent)" }}
          >
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
          </div>
        </div>
      ))}
      <p className="mt-5 border-t border-parchment/15 pt-3 text-center text-xs italic text-parchment/60">
        Reaching at least Level 2 — the floor for functional scientific literacy.
      </p>
    </div>
  );
}

function AboutPage() {
  const { data: c } = useContent("about");
  const sections = c.sections;
  // Chapter numerals run across the editable sections, then the fixed ones.
  const colophonNum = NUMERALS[sections.length] ?? String(sections.length + 1);
  const privacyNum = NUMERALS[sections.length + 1] ?? String(sections.length + 2);

  return (
    <PublicShell>
      {/* ── HERO — the alchemy hall (theme-aware art, this page's own) ── */}
      <PageHero
        art={
          <>
            {/* The art fades OUT (mask) so the page's own backdrop shows through —
              an opaque fade would leave a flat band against the tinted page. */}
            <div
              aria-hidden
              className="about-hero-art absolute inset-0 z-0"
              style={{
                maskImage: "linear-gradient(180deg, black 55%, transparent)",
                WebkitMaskImage: "linear-gradient(180deg, black 55%, transparent)",
              }}
            />
            {/* legibility veils: a floor over the whole art, stronger toward the centre */}
            <div
              aria-hidden
              className="absolute inset-0 z-0"
              style={{ background: "color-mix(in oklab, var(--color-mist) 35%, transparent)" }}
            />
            <div
              aria-hidden
              className="absolute inset-0 z-0"
              style={{
                background:
                  "radial-gradient(ellipse 70% 60% at 50% 48%, color-mix(in oklab, var(--color-mist) 55%, transparent), color-mix(in oklab, var(--color-mist) 20%, transparent) 70%, transparent)",
              }}
            />
          </>
        }
        eyebrow="About"
        title={
          <span
            style={{
              textShadow: "0 2px 20px color-mix(in oklab, var(--color-mist) 80%, transparent)",
            }}
          >
            {c.heroTitle}
          </span>
        }
        lede={c.heroTagline}
        contents={[...sections.map((s) => s.label), "Who built it", "Privacy"]}
      />

      {/* ── The editable chapters, in order ── */}
      {sections.map((s, i) => {
        const num = NUMERALS[i] ?? String(i + 1);
        if (i === 0) {
          return (
            <Split
              key={s.id}
              num={num}
              label={s.label}
              title={s.title}
              img="/dark-alchemy-vibe/plate-grimoire-book.webp"
              alt="An open grimoire glowing with teal light"
              caption="The companion app, opened from a scanned card"
            >
              <Body s={s} />
              {/* The same forging legend as the landing, How It Works and For
                  Schools — one visual, learned once. */}
              <ForgeLegend compact className="mt-6 border-t border-parchment/15 pt-5" />
            </Split>
          );
        }
        if (s.id === "why") {
          return (
            <Chapter key={s.id} num={num} label={s.label} title={s.title} width="prose">
              <div className="grid gap-8 md:grid-cols-2 md:items-center">
                <Body s={s} />
                <PisaBars />
              </div>
            </Chapter>
          );
        }
        return (
          <Chapter key={s.id} num={num} label={s.label} title={s.title}>
            <Body s={s} />
          </Chapter>
        );
      })}

      {/* ── Who built it (colophon) ── */}
      <Section width="narrow" spacing="tight">
        <Reveal>
          <div className="ink-panel flex flex-col items-center gap-6 p-7 md:flex-row md:p-10">
            <img
              src="/dark-alchemy-vibe/seal-astrolabe.webp"
              alt=""
              aria-hidden
              className="h-24 w-24 flex-shrink-0 object-contain opacity-90 md:h-28 md:w-28"
            />
            <div>
              <SectionHead
                align="left"
                className="mb-3"
                eyebrow="Colophon"
                numeral={colophonNum}
                title="Who built it"
              />
              <p className="mb-4 text-parchment leading-relaxed">
                AlcheMix is the work of a single proponent — designed, built, and written by one
                person, not a studio.
              </p>
              <dl className="grid gap-x-6 gap-y-2 font-serif text-sm sm:grid-cols-[auto_1fr]">
                <dt className="uppercase tracking-[0.15em] text-gold/80">Proponent</dt>
                <dd className="text-spectral">{c.colophon.proponent}</dd>
                <dt className="uppercase tracking-[0.15em] text-gold/80">Institution</dt>
                <dd className="text-spectral">{c.colophon.institution}</dd>
                <dt className="uppercase tracking-[0.15em] text-gold/80">Adviser</dt>
                <dd className="text-spectral">{c.colophon.adviser}</dd>
                <dt className="uppercase tracking-[0.15em] text-gold/80">Piloted at</dt>
                <dd className="text-spectral">{c.colophon.pilot}</dd>
              </dl>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* ── Privacy ── */}
      <Chapter num={privacyNum} label="Privacy" title="Privacy">
        <div className="space-y-4 text-parchment leading-relaxed">
          <p>
            AlcheMix is used by minors, so this section is written for the parents and teachers who
            will read it before anything else.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-gold/80">
                What is collected
              </p>
              <ul className="space-y-1.5 text-sm text-parchment">
                {c.privacyCollected.map((l) => (
                  <li key={l}>— {l}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs uppercase tracking-[0.2em] text-gold/80">What is not</p>
              <ul className="space-y-1.5 text-sm text-parchment">
                {c.privacyNot.map((l) => (
                  <li key={l}>— {l}</li>
                ))}
              </ul>
            </div>
          </div>
          <p>{c.privacyNote}</p>
        </div>
      </Chapter>

      {/* ── Where the rest lives — the page points on instead of carrying it ── */}
      <ClosingPlate
        eyebrow="✦ Where the rest lives ✦"
        title="The method, the modules, the price."
        body="The About page stops here on purpose. The methodology has its own page, and so do the plans and the elements."
        actions={
          <>
            <Link to="/learn" className="btn-arcane btn-arcane-hover">
              How it works
            </Link>
            <Link to="/schools" className="btn-ghost-arcane">
              Plans &amp; for schools
            </Link>
            <Link to="/elements" className="btn-ghost-arcane">
              Browse the elements
            </Link>
          </>
        }
      />
    </PublicShell>
  );
}
