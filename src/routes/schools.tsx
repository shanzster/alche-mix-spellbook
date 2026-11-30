import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClosingPlate,
  InkDivider,
  PLATE,
  PageHero,
  PublicShell,
  Reveal,
  Seal,
  Section,
  SectionHead,
} from "../components/PublicPage";
import { useContent } from "../lib/content";
import { ForgeLegend } from "../components/ForgeLegend";
import { DeckCalculator } from "../components/DeckCalculator";

/**
 * For Schools — the adoption pitch page. Public, marketing-voiced: why a
 * school should bring AlcheMix into its chemistry classrooms. Every claim
 * here must stay true to the shipped surface in SCOPE.md — no invented
 * numbers, no testimonials. Plan tiers and prices come ONLY from the
 * `content/plans` doc (lib/content.ts; edited in /admin → Content) — an
 * empty price renders "Ask for a quote". The live demos (3D, forge) live on
 * How It Works only (reviewer 2026-11-28: they were duplicated here, unlabelled).
 *
 * Layout comes from the shared public-page kit (`components/PublicPage.tsx`).
 */
export const Route = createFileRoute("/schools")({
  component: SchoolsPage,
});

// ── The case for adoption — three arguments a coordinator actually weighs ──
const PILLARS = [
  {
    color: "var(--color-wraith)",
    img: "/ui/grimoire-book.png",
    title: "Students who want to open it",
    body: "Chemistry wrapped in an alchemy narrative — a Grimoire of physical AR trading cards, forging, trials, and a craft ladder from Novice to Archalchemist. The theme is the hook; underneath it, every value is textbook-accurate chemistry.",
    points: [
      "Physical AR card set anchors the digital work",
      "Real Ka values, bond angles, half-lives — never simplified into wrongness",
      "Wrong answers get warm teaching moments, not punishment",
    ],
  },
  {
    color: "var(--color-gold)",
    img: "/ui/medal-crystal-ball.png",
    title: "Teachers who can see everything",
    body: "A full educator console: classes with join codes, a five-topic gradebook, a quiz builder seeded from the curriculum, mission configurator, and a performance tab with per-student drill-downs and a struggling-concepts radar.",
    points: [
      "Practice counters are engagement signals — grades stay teacher-entered",
      "Live class results on every authored quiz",
      "Scavenger-hunt photo evidence lands in a review inbox",
    ],
  },
  {
    color: "var(--color-emerald-elixir)",
    img: "/ui/icon-cube.png",
    title: "IT that barely notices",
    body: "AlcheMix is a web app and installable PWA — nothing to deploy to device carts, no native app store approvals. Desktop browsers carry deep study; students' phones become AR capture companions.",
    points: [
      "Runs in the browser on existing school hardware",
      "Offline service worker keeps study surfaces available",
      "Admin console verifies teacher identities before console access",
    ],
  },
];

// ── What the school gets — the concrete surface ─────────────────────────────
const FEATURES = [
  {
    color: "var(--color-wraith)",
    img: "/ui/bunsen-burner.png",
    title: "25+ learning modules",
    desc: "From lab safety and atomic structure to titration, equilibrium, electrochemistry, and radioactive decay — each with trials and persisted progress.",
  },
  {
    color: "var(--color-gold)",
    img: "/ui/icon-periodic.png",
    title: "Full periodic table",
    desc: "All 118 elements with four analytical lenses: families, state vs temperature, trend heat-maps, and a discovery timeline.",
  },
  {
    color: "var(--color-emerald-elixir)",
    img: "/ui/test-tube-rack.png",
    title: "The Grimoire card set",
    desc: "20 physical base-element cards — hydrogen to calcium — AR-scannable. Combining them in the app runs a real compound engine — noble gases politely refuse.",
  },
  {
    color: "var(--color-amber-scry)",
    img: "/ui/icon-droplet.png",
    title: "AI scavenger hunts",
    desc: "Students photograph real-world chemistry; AI vision verifies the find and teachers review the evidence. Works with or without an AI key.",
  },
  {
    color: "var(--color-wraith)",
    img: "/ui/scroll-diploma.png",
    title: "Assignments & quizzes",
    desc: "Teachers author quizzes and missions from a curriculum-seeded builder; students receive them in their own assignments view.",
  },
  {
    color: "var(--color-gold)",
    img: "/ui/mortar-pestle.png",
    title: "Class analytics",
    desc: "A class performance matrix, per-student drill-downs, and a struggling-concepts radar — spot who needs help before the exam does.",
  },
];

// ── Rollout — the honest four steps ─────────────────────────────────────────
const ROLLOUT = [
  {
    n: "01",
    img: "/ui/check-button.png",
    color: "var(--color-wraith)",
    title: "Verify your educators",
    body: "Teachers are provisioned by the school admin, then sign in through the Educator's Door.",
  },
  {
    n: "02",
    img: "/ui/scepter-wand.png",
    color: "var(--color-gold)",
    title: "Create classes",
    body: "Each class has a short class code; students also need your school code. Codes expire and can be regenerated at any time.",
  },
  {
    n: "03",
    img: "/ui/arrow-button.png",
    color: "var(--color-amber-scry)",
    title: "Students request, you accept",
    body: "Students enter the school code, then the class code, at sign-up; you approve the request and they're on the roster. Card sets go out with the welcome.",
  },
  {
    n: "04",
    img: "/ui/frame-target.png",
    color: "var(--color-emerald-elixir)",
    title: "Teach with visibility",
    body: "Assign missions and quizzes, watch the performance tab, and let the Grimoire keep students coming back.",
  },
];

// ── Practicalities — the objections, answered plainly ───────────────────────
const PRACTICAL = [
  {
    img: "/ui/beaker-purple.png",
    title: "Works on what you have",
    body: "Website for desktop study, installable PWA for phones. No native apps, no MDM deployment, no minimum device spec beyond a modern browser.",
  },
  {
    img: "/ui/potion-orange.png",
    title: "Survives bad Wi-Fi",
    body: "A conservative offline service worker keeps core study surfaces usable when the connection drops mid-lesson.",
  },
  {
    img: "/ui/flask-teal.png",
    title: "No mandatory AI bill",
    body: "Every AI feature has a deterministic keyless fallback. AlcheMix teaches at full strength with zero API spend; an AI key enriches, never gates.",
  },
  {
    img: "/ui/badge-ingots.png",
    title: "Engagement is not grading",
    body: "Game elements live in a separate Arcade, away from the learning path. Practice counters never masquerade as marks — grading stays in teacher hands.",
  },
];

function SchoolsPage() {
  const { data: plans } = useContent("plans");
  return (
    <PublicShell>
      {/* ── HERO ── */}
      <PageHero
        art={
          <>
            <div
              className="absolute inset-0 z-0"
              style={{
                background:
                  "radial-gradient(ellipse 100% 70% at 50% 55%, color-mix(in oklab, var(--color-gold) 14%, transparent), color-mix(in oklab, var(--color-wraith) 12%, transparent) 45%, transparent 70%)",
              }}
            />
            {/* Faint alchemy ornaments drifting behind the hero. */}
            <img
              src="/ui/icon-smoke.png"
              alt=""
              aria-hidden
              className="pointer-events-none absolute left-[6%] top-[14%] z-0 h-56 object-contain opacity-[0.12]"
            />
            <img
              src="/ui/frame-parchment.png"
              alt=""
              aria-hidden
              className="pointer-events-none absolute right-[5%] top-[18%] z-0 h-40 object-contain opacity-[0.1]"
            />
            <img
              src="/ui/frame-purple-floral.png"
              alt=""
              aria-hidden
              className="pointer-events-none absolute left-[8%] bottom-[10%] z-0 h-36 object-contain opacity-[0.1]"
            />
            <img
              src="/ui/frame-ornate.png"
              alt=""
              aria-hidden
              className="pointer-events-none absolute right-[8%] bottom-[14%] z-0 h-32 object-contain opacity-[0.12]"
            />
          </>
        }
        eyebrow="For Schools"
        title={
          <>
            The chemistry class
            <br />
            <span className="aurora-gradient animate-aurora">students ask to open.</span>
          </>
        }
        lede="AlcheMix pairs a physical AR card set with a complete digital chemistry curriculum — real values, warm pedagogy, and a teacher console that shows you exactly where every student stands. Here is the case for bringing it to your school."
        actions={
          <>
            <Link to="/educator" className="btn-arcane btn-arcane-hover">
              Enter the Educator's Door
            </Link>
            <Link to="/elements" className="btn-ghost-arcane">
              Try It — No Account Needed
            </Link>
          </>
        }
      />

      {/* ── THE PHYSICAL SET — real card art, labelled; the live demos point to /learn ── */}
      <Section>
        <SectionHead
          eyebrow="The physical set"
          title="20 printed cards, one per base element."
          sub="What you're looking at: the real printed set — the box and two of its twenty cards. Each card wakes in AR under a phone camera; the digital platform works fully without them."
        />

        {/* Real grimoire cards (theme-paired art from the printed set) */}
        <Reveal className="mb-10 flex flex-wrap items-end justify-center gap-5">
          {[
            {
              light: "/chronicle/card-hydrogen.webp",
              dark: "/chronicle/card-hydrogen-dark.webp",
              alt: "The Hydrogen card",
              rot: "-6deg",
            },
            {
              light: "/chronicle/card-box-open.webp",
              dark: "/chronicle/card-box-open-dark.webp",
              alt: "The Grimoire card box, open",
              rot: "0deg",
              big: true,
            },
            {
              light: "/chronicle/card-oxygen.webp",
              dark: "/chronicle/card-oxygen-dark.webp",
              alt: "The Oxygen card",
              rot: "6deg",
            },
          ].map((c) => (
            <div
              key={c.alt}
              className="overflow-hidden rounded-2xl transition-transform duration-300 hover:-translate-y-1.5"
              style={{ ...PLATE, width: c.big ? 240 : 170, transform: `rotate(${c.rot})` }}
            >
              <img src={c.light} alt={c.alt} className="w-full dark:hidden" />
              <img src={c.dark} alt="" aria-hidden className="hidden w-full dark:block" />
            </div>
          ))}
        </Reveal>

        {/* Forging explained the same way as everywhere else — the legend,
            not a second copy of the live demo. */}
        <Reveal className="mb-8">
          <div className="ink-panel mx-auto max-w-4xl p-6 md:p-8">
            <ForgeLegend />
          </div>
        </Reveal>

        {/* The demos live in ONE place — a labelled pointer, not a second copy. */}
        <Reveal>
          <Link
            to="/learn"
            className="ink-panel group mx-auto flex max-w-2xl flex-col items-center gap-3 px-6 py-5 text-center transition-transform duration-300 hover:-translate-y-0.5 sm:flex-row sm:text-left"
          >
            <div className="flex-1">
              <p className="mb-1 text-[10px] uppercase tracking-[0.3em] text-teal">
                Want to try it?
              </p>
              <p className="text-sm leading-relaxed text-parchment">
                The live 3D molecule viewer and the real forge engine run on How It Works —
                labelled, with a try-it guide beside each.
              </p>
            </div>
            <span className="btn-ghost-arcane flex-shrink-0 text-sm">
              See the live simulations →
            </span>
          </Link>
        </Reveal>
      </Section>

      {/* ── WHAT THE TEACHER SEES (console preview) ── */}
      <Section width="default">
        <SectionHead
          eyebrow="From the front of the room"
          title="What the teacher sees."
          sub="A real educator console: classes with join codes, a five-topic gradebook, live quiz results, and a struggling-concepts view — exportable to CSV. (Illustrative preview.)"
        />

        <Reveal>
          <div
            className="overflow-hidden rounded-2xl"
            style={{
              ...PLATE,
              background: "color-mix(in oklab, var(--color-slate-sunken) 72%, transparent)",
            }}
          >
            {/* window chrome */}
            <div
              className="flex items-center gap-3 border-b px-5 py-3"
              style={{ borderColor: "var(--color-border)" }}
            >
              <span className="font-ui text-sm font-semibold tracking-[0.04em]">
                AlcheMix · Educator Console
              </span>
              <span className="ml-auto flex gap-1.5">
                {["Gradebook", "Performance", "Evidence"].map((t, i) => (
                  <span
                    key={t}
                    className="rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.12em]"
                    style={
                      i === 0
                        ? {
                            background:
                              "color-mix(in oklab, var(--color-emerald-elixir) 18%, transparent)",
                            color: "var(--color-emerald-elixir)",
                          }
                        : { color: "var(--color-parchment)", opacity: 0.6 }
                    }
                  >
                    {t}
                  </span>
                ))}
              </span>
            </div>

            {/* gradebook table */}
            <div className="overflow-x-auto p-5">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead>
                  <tr className="text-[10px] uppercase tracking-[0.15em] text-parchment/55">
                    <th className="pb-2 pr-4 font-medium">Student</th>
                    {["Atomic Structure", "Bonding", "Gas Laws"].map((t) => (
                      <th key={t} className="pb-2 px-3 font-medium">
                        {t}
                      </th>
                    ))}
                    <th className="pb-2 pl-3 font-medium">Mastery</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      n: "A. Reyes",
                      g: [92, 88, 80],
                      m: "Mastered",
                      c: "var(--color-emerald-elixir)",
                    },
                    { n: "J. Santos", g: [78, 71, 64], m: "Proficient", c: "var(--color-gold)" },
                    { n: "M. Cruz", g: [61, 52, 0], m: "Developing", c: "var(--color-amber-scry)" },
                    {
                      n: "L. Dizon",
                      g: [95, 90, 86],
                      m: "Mastered",
                      c: "var(--color-emerald-elixir)",
                    },
                  ].map((r) => (
                    <tr
                      key={r.n}
                      className="border-t"
                      style={{ borderColor: "var(--color-border)" }}
                    >
                      <td className="py-2.5 pr-4 font-ui font-medium text-spectral">{r.n}</td>
                      {r.g.map((v, i) => (
                        <td key={i} className="px-3 py-2.5 font-ui tabular-nums text-parchment">
                          {v > 0 ? (
                            <span className="text-teal">{v}%</span>
                          ) : (
                            <span className="text-parchment/35">—</span>
                          )}
                        </td>
                      ))}
                      <td className="py-2.5 pl-3">
                        <span
                          className="text-[11px] uppercase tracking-[0.1em]"
                          style={{ color: r.c }}
                        >
                          {r.m}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* struggling concepts mini-bars */}
              <div className="mt-6 border-t pt-4" style={{ borderColor: "var(--color-border)" }}>
                <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-parchment/55">
                  Class struggling-concepts radar
                </p>
                <div className="space-y-2">
                  {[
                    { label: "Mole calculations", pct: 72 },
                    { label: "Balancing redox", pct: 54 },
                    { label: "VSEPR geometry", pct: 38 },
                  ].map((b) => (
                    <div key={b.label} className="flex items-center gap-3">
                      <span className="w-40 flex-shrink-0 text-xs text-parchment/80">
                        {b.label}
                      </span>
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full"
                        style={{
                          background:
                            "color-mix(in oklab, var(--color-parchment) 14%, transparent)",
                        }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${b.pct}%`,
                            background:
                              b.pct > 60
                                ? "var(--color-crimson)"
                                : b.pct > 45
                                  ? "var(--color-amber-scry)"
                                  : "var(--color-emerald-elixir)",
                          }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs tabular-nums text-parchment/70">
                        {b.pct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </Section>

      <InkDivider label="The case, the inventory, the rollout" />

      {/* ── THE CASE — three pillars ── */}
      <Section>
        <SectionHead
          emblem={
            <img src="/ui/banner-purple.png" alt="" aria-hidden className="h-14 object-contain" />
          }
          eyebrow="The Case For AlcheMix"
          title="Three people say yes to an ed-tech pilot."
          sub="The student, the teacher, and the IT coordinator. AlcheMix was built to convince all three."
        />
        <div className="grid gap-6 md:grid-cols-3">
          {PILLARS.map(({ color, img, title, body, points }, i) => (
            <Reveal key={title} delay={i * 120} className="h-full">
              <div
                className="ink-panel group flex h-full flex-col p-7 transition-all duration-300 hover:-translate-y-1"
                style={{
                  borderColor: `color-mix(in oklab, ${color} 40%, transparent)`,
                  boxShadow: `0 0 40px -20px color-mix(in oklab, ${color} 35%, transparent)`,
                }}
              >
                <img
                  src={img}
                  alt=""
                  aria-hidden
                  className="animate-breathing mb-5 h-16 w-16 object-contain"
                  style={{
                    filter: `drop-shadow(0 4px 8px color-mix(in oklab, ${color} 30%, rgba(0,0,0,0.45)))`,
                  }}
                />
                <h3 className="mb-3 text-xl">{title}</h3>
                <p className="mb-5 flex-1 text-sm leading-relaxed text-parchment">{body}</p>
                <ul className="space-y-2.5">
                  {points.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-sm text-parchment/85">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full"
                        style={{ background: color }}
                      />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* ── WHAT YOUR SCHOOL GETS ── */}
      <Section>
        <SectionHead
          emblem={
            <img src="/ui/banner-green.png" alt="" aria-hidden className="h-14 object-contain" />
          }
          eyebrow="The Inventory"
          title="What your school gets on day one."
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ color, img, title, desc }, i) => (
            <Reveal key={title} delay={(i % 3) * 100} className="h-full">
              <div className="ink-panel flex h-full flex-col p-6 transition-all duration-300 hover:-translate-y-1">
                <img
                  src={img}
                  alt=""
                  aria-hidden
                  className="mb-3 h-12 w-12 object-contain"
                  style={{
                    filter: `drop-shadow(0 3px 5px color-mix(in oklab, ${color} 25%, rgba(0,0,0,0.4)))`,
                  }}
                />
                <h3 className="mb-2 text-lg">{title}</h3>
                <p className="text-sm leading-relaxed text-parchment">{desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* ── ROLLOUT — four steps ── */}
      <Section width="default">
        <SectionHead eyebrow="The Rollout" title="From sign-off to first lesson." />
        <div className="relative">
          <div
            className="absolute left-[10%] right-[10%] top-12 hidden h-px md:block"
            style={{
              background:
                "linear-gradient(90deg, var(--color-wraith), var(--color-gold), var(--color-amber-scry), var(--color-emerald-elixir))",
            }}
          />
          <div className="grid gap-6 md:grid-cols-4">
            {ROLLOUT.map(({ n, img, color, title, body }, i) => (
              <Reveal key={n} delay={i * 100}>
                <div className="relative pt-2 text-center">
                  <div className="mb-3 flex justify-center">
                    <img
                      src={img}
                      alt=""
                      aria-hidden
                      className="h-14 w-14 object-contain"
                      style={{
                        filter: `drop-shadow(0 3px 6px color-mix(in oklab, ${color} 30%, rgba(0,0,0,0.45)))`,
                      }}
                    />
                  </div>
                  <div
                    className="mb-3 font-serif text-sm font-semibold tracking-[0.2em]"
                    style={{ color }}
                  >
                    {n}
                  </div>
                  <h3 className="mb-2 text-base">{title}</h3>
                  <p className="text-xs leading-relaxed text-parchment">{body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      {/* ── PLANS — tiers from content/plans; prices only from the doc ── */}
      <Section id="plans">
        <SectionHead eyebrow={plans.eyebrow} title={plans.title} sub={plans.intro} />
        <div className="grid gap-5 md:grid-cols-3">
          {plans.tiers.map((t, i) => (
            <Reveal key={t.id} delay={i * 100} className="h-full">
              <div
                className="ink-panel relative flex h-full flex-col p-7"
                style={
                  t.highlight
                    ? {
                        background:
                          "color-mix(in oklab, var(--color-gold) 7%, color-mix(in oklab, var(--color-slate-sunken) 70%, transparent))",
                        borderColor: "color-mix(in oklab, var(--color-gold) 60%, transparent)",
                        boxShadow:
                          "0 0 48px -20px color-mix(in oklab, var(--color-gold) 40%, transparent)",
                      }
                    : undefined
                }
              >
                {t.highlight && (
                  <p className="mb-2 text-[10px] uppercase tracking-[0.3em] text-gold">
                    Most schools choose
                  </p>
                )}
                <h3 className="font-display text-2xl">{t.name}</h3>
                <p className="mt-3 font-display text-3xl text-spectral">
                  {t.price.trim() ? (
                    t.price
                  ) : (
                    <span className="text-2xl text-gold">Ask for a quote</span>
                  )}
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.15em] text-parchment/60">
                  {t.period}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-parchment">{t.blurb}</p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-parchment/85">
                      <span
                        aria-hidden
                        className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full"
                        style={{
                          background: t.highlight
                            ? "var(--color-gold)"
                            : "var(--color-emerald-elixir)",
                        }}
                      />
                      {f}
                    </li>
                  ))}
                </ul>
                <a
                  href={plans.contactHref}
                  className={`${t.highlight ? "btn-arcane btn-arcane-hover" : "btn-ghost-arcane"} mt-7 justify-center text-sm`}
                >
                  {t.cta}
                </a>
              </div>
            </Reveal>
          ))}
        </div>
        {/* The deck calculator — sections × decks, priced from the CMS (owner 2026-12-01). */}
        <Reveal className="mt-8">
          <DeckCalculator plans={plans} />
        </Reveal>
        <Reveal className="mx-auto mt-8 max-w-3xl text-center">
          <p className="font-serif text-sm text-parchment/85">{plans.cardSetNote}</p>
          <p className="mt-2 text-xs text-parchment/60">{plans.footnote}</p>
        </Reveal>
      </Section>

      {/* ── PRACTICALITIES ── */}
      <Section width="default">
        <SectionHead eyebrow="The Fine Print, Upfront" title="Built for real classrooms." />
        <div className="grid gap-5 sm:grid-cols-2">
          {PRACTICAL.map(({ img, title, body }, i) => (
            <Reveal key={title} delay={(i % 2) * 100} className="h-full">
              <div className="ink-panel flex h-full items-start gap-4 p-6">
                <img
                  src={img}
                  alt=""
                  aria-hidden
                  className="h-12 w-12 flex-shrink-0 object-contain"
                  style={{ filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.4))" }}
                />
                <div>
                  <h3 className="mb-1.5 text-base">{title}</h3>
                  <p className="text-sm leading-relaxed text-parchment">{body}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      <InkDivider label="In numbers" />

      {/* ── CREDIBILITY STRIP ── */}
      <Section width="default">
        <Reveal>
          <div className="ink-panel grid grid-cols-1 overflow-hidden sm:grid-cols-2 md:grid-cols-4">
            {[
              { stat: "25+", label: "Learning modules", sub: "Safety to electrochemistry" },
              { stat: "118", label: "Elements covered", sub: "Four analytical lenses" },
              { stat: "20", label: "Physical AR cards", sub: "Hydrogen to calcium" },
              { stat: "0", label: "Native apps to deploy", sub: "Browser + installable PWA" },
            ].map(({ stat, label, sub }) => (
              <div
                key={label}
                className="flex flex-col items-center gap-2 border-t px-6 py-10 text-center first:border-t-0 sm:[&:nth-child(2)]:border-t-0 md:border-l md:border-t-0 md:first:border-l-0"
                style={{ borderColor: "var(--color-border)" }}
              >
                <p className="font-display text-3xl text-wraith">{stat}</p>
                <p className="font-ui text-sm font-semibold text-spectral">{label}</p>
                <p className="text-xs text-parchment/60">{sub}</p>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Pull-quote on a parchment tooltip */}
        <Reveal className="mx-auto mt-10 max-w-lg">
          <div className="relative">
            <img src="/ui/tooltip-parchment.png" alt="" aria-hidden className="w-full" />
            <div className="absolute inset-0 flex items-center justify-center px-12 text-center">
              <p className="font-serif text-sm italic md:text-base" style={{ color: "#3a2a0e" }}>
                Built around what a teacher actually needs to see — not a sales deck.
              </p>
            </div>
          </div>
        </Reveal>
      </Section>

      <ClosingPlate
        seal={<Seal src="/dark-alchemy-vibe/seal-compass.webp" className="animate-float-slow" />}
        eyebrow="✦ The Summons ✦"
        title={
          <>
            Bring the Grimoire
            <br />
            <span className="aurora-gradient animate-aurora">to your school.</span>
          </>
        }
        body="Start where your teachers will: the Educator's Door. Create a class, share the code, and see the console for yourself — or wander the Element Explorer first, no account required."
        actions={
          <>
            <Link to="/educator" className="btn-arcane btn-arcane-hover">
              Educator's Door
            </Link>
            <Link to="/elements" className="btn-ghost-arcane">
              Explore the Elements
            </Link>
          </>
        }
        footnote="Free to explore · Teacher verification protects the console"
      />
    </PublicShell>
  );
}
