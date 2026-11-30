import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClosingPlate,
  PLATE,
  PageHero,
  PublicShell,
  Reveal,
  Seal,
  Section,
  SectionHead,
} from "../components/PublicPage";
import { LazyMolecule3D } from "../components/LazyMolecule3D";
import { MiniForge } from "../components/MiniForge";
import { ForgeLegend } from "../components/ForgeLegend";
import { moleculeById } from "../lib/molecules";

const WATER = moleculeById("h2o");

/**
 * How It Works — the methodology page, and the ONE home of the live demos
 * (reviewer 2026-11-28: the 3D and the forge "biglang litaw, no labels" and
 * were duplicated on For Schools). Every demo now sits under an explicit
 * "What you're looking at" label with a try-it instruction; the principles
 * that used to crowd the About page ("how the chemistry stays honest", "what
 * AlcheMix doesn't do") live here as Our Principles.
 *
 * Layout comes from the shared public-page kit (`components/PublicPage.tsx`).
 */
export const Route = createFileRoute("/learn")({
  component: LearnPage,
});

/** The label that precedes every live demo — never let a simulation appear unannounced. */
function DemoLabel({ what, tryIt }: { what: string; tryIt: string }) {
  return (
    <div className="px-5 pt-5">
      <p className="mb-1 text-[10px] uppercase tracking-[0.3em] text-teal">
        What you're looking at
      </p>
      <p className="text-sm leading-relaxed text-parchment">{what}</p>
      <p className="mt-1.5 text-[11px] uppercase tracking-[0.15em] text-gold">Try it: {tryIt}</p>
    </div>
  );
}

const FRAME: React.CSSProperties = {
  ...PLATE,
  background: "color-mix(in oklab, var(--color-slate-sunken) 60%, transparent)",
};

const PRINCIPLES = [
  [
    "Element data from IUPAC",
    "Atomic numbers, masses, symbols and properties follow the recognised international standard — not values chosen to fit the game.",
  ],
  [
    "Hazard symbols from the UN GHS",
    "Safety pictograms use the Globally Harmonised System — the same signage students meet in a real lab.",
  ],
  [
    "Content within DepEd competencies",
    "Topics and sequencing map to the Department of Education's chemistry competencies, reinforcing the curriculum.",
  ],
  [
    "The engine refuses impossible mixes",
    "Combine two elements that don't form a real compound and the forge declines and explains why — it won't invent a product.",
  ],
];

const LIMITS = [
  [
    "Not a replacement for lab work",
    "Where real equipment exists, students should still use it. AlcheMix builds intuition, and serves classrooms where the lab isn't an option — it is not a substitute for the bench.",
  ],
  [
    "It does not award grades",
    "Practice counters and trial scores are for motivation. Grades and mastery are entered by the teacher; the app never decides them.",
  ],
  [
    "It does not replace the teacher",
    "AlcheMix gives a teacher better visibility and new material to teach with. The teaching — and the judgement — stays with them.",
  ],
];

/** The numeral medallion that heads each pillar. */
function PillarMark({ numeral, color }: { numeral: string; color: string }) {
  return (
    <div
      className="flex h-10 w-10 items-center justify-center rounded-full"
      style={{
        border: `1px solid color-mix(in oklab, ${color} 40%, transparent)`,
        background: `color-mix(in oklab, ${color} 15%, transparent)`,
      }}
    >
      <span className="font-serif text-lg font-semibold" style={{ color }} aria-hidden>
        {numeral}
      </span>
    </div>
  );
}

function LearnPage() {
  return (
    <PublicShell>
      <PageHero
        eyebrow="How It Works · Learning Methodology"
        title={
          <>
            The Science of
            <br />
            <span className="aurora-gradient animate-aurora">Learning Chemistry.</span>
          </>
        }
        lede="AlcheMix is built on evidence-based pedagogy — spatial learning, active experimentation, and real-world connection — so chemistry sticks. This page shows each pillar with the real thing running beside it."
        contents={["The problem", "Three pillars", "Our principles", "The educator", "Outcomes"]}
      >
        {/* The six base stones — a tipped-in plate under the hero */}
        <Reveal delay={260}>
          <div className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-2xl" style={PLATE}>
            <img
              src="/dark-alchemy-vibe/band-element-row.webp"
              alt="Six of the twenty base element stones — H, C, N, O, Na, Cl"
              className="h-28 w-full object-cover md:h-36"
            />
            <p
              className="px-4 py-2 text-center text-[10px] uppercase tracking-[0.3em] text-parchment/70"
              style={{
                background: "color-mix(in oklab, var(--color-slate-sunken) 80%, transparent)",
              }}
            >
              Six of the 20 base-element cards in the physical set
            </p>
          </div>
        </Reveal>
      </PageHero>

      {/* The problem */}
      <Section width="default">
        <Reveal>
          <div className="ink-panel p-7 md:p-10">
            <SectionHead
              align="left"
              className="mb-6"
              eyebrow="01 · The Problem"
              title="Why students struggle with chemistry."
            />
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  title: "Abstract concepts",
                  body: "Atoms, bonds, and reactions are invisible. Students must imagine what they cannot observe, which makes genuine understanding hard to build.",
                },
                {
                  title: "Passive learning",
                  body: "Reading and watching demonstrations gives no chance to experiment and make mistakes — the most effective way to learn.",
                },
                {
                  title: "No feedback loop",
                  body: "Traditional assessments arrive days or weeks after learning, not in the moment when reinforcement matters most.",
                },
              ].map(({ title, body }) => (
                <div key={title}>
                  <span className="text-gold text-lg mb-3 block" aria-hidden>
                    ✦
                  </span>
                  <h3 className="font-display text-base mb-2 text-gold">{title}</h3>
                  <p className="text-parchment text-sm leading-relaxed">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </Section>

      {/* Our approach */}
      <Section width="default">
        <SectionHead
          eyebrow="02 · Our Approach"
          title="Three pedagogical pillars."
          sub="Each pillar is shown with a live piece of the real platform — labelled, so you know what you are seeing before you touch it."
        />

        {/* Pillar 1 */}
        <Reveal className="grid md:grid-cols-2 gap-12 items-center mb-16">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <PillarMark numeral="I" color="var(--color-wraith)" />
              <span className="text-xs tracking-[0.3em] text-gold uppercase">
                Pillar 1 — Spatial Learning
              </span>
            </div>
            <h3 className="font-display text-2xl mb-4">See it in 3D.</h3>
            <p className="text-parchment leading-relaxed mb-4">
              Spatial understanding accelerates learning for abstract subjects. When students can
              rotate a water molecule and see its bond angle, the concept moves from memorisation to
              comprehension.
            </p>
            <p className="text-parchment leading-relaxed">
              AlcheMix renders every molecular structure in true 3D — on the website, and anchored
              in the student's physical space when a card is scanned in AR.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl" style={FRAME}>
            <DemoLabel
              what="A live 3D model of a water molecule (H₂O) — the same viewer students open in the Molecule Shapes module. The bent shape and 104.5° angle are the real geometry."
              tryIt="drag inside the frame to rotate the molecule."
            />
            <div
              className="relative mt-4 h-[320px]"
              style={{
                background: "color-mix(in oklab, var(--color-slate-sunken) 55%, transparent)",
              }}
            >
              {WATER && <LazyMolecule3D molecule={WATER} showLonePairs={false} />}
            </div>
            <div
              className="p-5 text-center"
              style={{
                background: "color-mix(in oklab, var(--color-slate-sunken) 72%, transparent)",
              }}
            >
              <div className="font-display text-lg mb-1">Spatial Cognition</div>
              <p className="text-parchment text-sm">
                3D mental models form faster and last longer than 2D diagrams
              </p>
            </div>
          </div>
        </Reveal>

        {/* Pillar 2 */}
        <Reveal className="grid md:grid-cols-2 gap-12 items-center mb-16">
          <div className="md:order-2">
            <div className="flex items-center gap-3 mb-4">
              <PillarMark numeral="II" color="var(--color-gold)" />
              <span className="text-xs tracking-[0.3em] text-gold uppercase">
                Pillar 2 — Active Experimentation
              </span>
            </div>
            <h3 className="font-display text-2xl mb-4">Do it, don't just read it.</h3>
            <p className="text-parchment leading-relaxed mb-4">
              The forge puts students in control. They pick two elements, combine them, and see the
              result — including when a pair refuses to bond, and why.
            </p>
            <p className="text-parchment leading-relaxed">
              Failure in a safe simulation is one of the most effective learning tools there is.
              AlcheMix makes trial and error cost-free and immediate.
            </p>
          </div>
          <div className="md:order-1 overflow-hidden rounded-2xl" style={FRAME}>
            <DemoLabel
              what="The real compound engine — the same one behind the student forge and the AR scanner. It weighs valence, charge and electronegativity; a true bond names the compound, an impossible pair gets the Alchemist's counsel."
              tryIt="tap any two element symbols — try Na + Cl, then He + O."
            />
            <div className="p-5 pt-4">
              <MiniForge />
            </div>
            <div className="border-t border-parchment/15 px-5 py-4">
              <ForgeLegend compact />
            </div>
            <p className="border-t border-parchment/15 px-5 py-4 text-center text-parchment text-sm">
              Students who experiment retain far more than those who only observe
            </p>
          </div>
        </Reveal>

        {/* Pillar 3 */}
        <Reveal className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <PillarMark numeral="III" color="var(--color-emerald-elixir)" />
              <span className="text-xs tracking-[0.3em] text-gold uppercase">
                Pillar 3 — Real-World Connection
              </span>
            </div>
            <h3 className="font-display text-2xl mb-4">Find chemistry everywhere.</h3>
            <p className="text-parchment leading-relaxed mb-4">
              The Scavenger Hunt and the Element Identifier bridge the classroom and the world.
              Students photograph everyday materials — rust, salt, cleaning products, food — and the
              app reads the chemistry in them; the teacher reviews the evidence.
            </p>
            <p className="text-parchment leading-relaxed">
              When students discover chemistry in their own surroundings, the subject turns from
              abstract curriculum into something personally relevant.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl" style={FRAME}>
            <div className="px-5 pt-5">
              <p className="mb-1 text-[10px] uppercase tracking-[0.3em] text-teal">
                What you're looking at
              </p>
              <p className="text-sm leading-relaxed text-parchment">
                The Assayer's Lens — an illustration of the phone camera mode that identifies the
                elements in everyday objects. The live version runs on a phone, from the app's Field
                Work chapter.
              </p>
            </div>
            <img
              src="/dark-alchemy-vibe/plate-assayer-lens.webp"
              alt="The assayer's lens examining a crystal"
              className="mt-4 h-56 w-full object-cover"
            />
            <div
              className="p-5 text-center"
              style={{
                background: "color-mix(in oklab, var(--color-slate-sunken) 72%, transparent)",
              }}
            >
              <div className="font-display text-lg mb-1">Contextual Learning</div>
              <p className="text-parchment text-sm">
                Real-world application deepens long-term retention of scientific concepts
              </p>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* Our principles — moved here from About (reviewer: About was too broad) */}
      <Section width="default">
        <SectionHead
          eyebrow="03 · Our Principles"
          title="How the chemistry stays honest."
          sub="A themed shell is only acceptable if what it teaches is correct. AlcheMix is built so the fantasy never bends the facts — and it is equally clear about what it does not do."
        />
        <Reveal>
          <div className="grid gap-4 sm:grid-cols-2">
            {PRINCIPLES.map(([head, body]) => (
              <div key={head} className="ink-panel p-5">
                <h3 className="mb-1.5 font-serif text-base font-semibold text-spectral">{head}</h3>
                <p className="text-sm leading-relaxed text-parchment">{body}</p>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-6 max-w-2xl border-l-2 border-gold/40 pl-4 font-serif italic text-parchment/90">
            The simulations are illustrative, not research-grade. They teach the shape of an idea —
            collision theory, equilibrium shifts, titration curves — not exact lab outcomes. We say
            so plainly, because an honest limit is worth more than an overstated claim.
          </p>
        </Reveal>

        <Reveal className="mt-12">
          <p className="mb-3 text-center text-xs tracking-[0.4em] text-gold uppercase">
            What AlcheMix doesn't do
          </p>
          <div className="grid gap-5 md:grid-cols-3">
            {LIMITS.map(([head, body]) => (
              <div key={head} className="ink-panel p-6">
                <h3 className="mb-2 font-serif text-lg font-semibold text-spectral">{head}</h3>
                <p className="text-sm leading-relaxed text-parchment">{body}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </Section>

      {/* Educator role */}
      <Section width="default">
        <Reveal>
          <div className="ink-panel p-7 md:p-10">
            <div className="flex items-start gap-5">
              <Seal
                src="/dark-alchemy-vibe/seal-astrolabe.webp"
                className="mt-1 hidden flex-shrink-0 sm:block"
              />
              <SectionHead
                align="left"
                className="mb-6"
                eyebrow="04 · The Educator"
                title="The Educator's Role"
              />
            </div>
            <p className="text-parchment leading-relaxed mb-6">
              AlcheMix supports — never replaces — the classroom teacher. Students join a class with
              a school code and a class code; the teacher approves them, then posts lessons,
              notices, quizzes and missions to that class and watches the console for who needs
              help.
            </p>
            <div className="grid md:grid-cols-2 gap-6">
              {[
                {
                  label: "Lessons and notices",
                  desc: "Post the day's lesson and reminders to My Class — the students' own page for everything their teacher shares.",
                },
                {
                  label: "Real-time analytics",
                  desc: "See which concepts students struggle with, by individual and by class, as it happens.",
                },
                {
                  label: "Assessment alignment",
                  desc: "A DepEd weighted gradebook (written works, performance tasks, quarterly assessment) with CSV export.",
                },
                {
                  label: "Early intervention",
                  desc: "Practice counts and trial results surface struggling students in the first session — as signals, never as grades.",
                },
              ].map(({ label, desc }) => (
                <div key={label} className="flex items-start gap-3">
                  <span
                    className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-gold"
                    aria-hidden
                  />
                  <div>
                    <div className="font-serif text-sm font-semibold text-spectral mb-1">
                      {label}
                    </div>
                    <p className="text-parchment text-sm leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </Section>

      {/* Learning outcomes */}
      <Section width="default">
        <SectionHead eyebrow="05 · Learning Outcomes" title="What students gain." />
        <Reveal>
          <div className="grid md:grid-cols-2 gap-4">
            {[
              "Understand atomic structure and the periodic table through interactive exploration",
              "Visualise molecular geometry and bond types in 3D and in AR",
              "Predict the products of common chemical reactions through simulation",
              "Connect classroom chemistry to observable phenomena in the real world",
              "Build a personal record of forged compounds and scientific observations over time",
              "Develop scientific thinking and hypothesis-testing habits",
            ].map((outcome) => (
              <div key={outcome} className="ink-panel flex items-start gap-3 p-4">
                <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-gold" aria-hidden />
                <span className="text-parchment text-sm leading-relaxed">{outcome}</span>
              </div>
            ))}
          </div>
        </Reveal>
      </Section>

      <ClosingPlate
        seal={
          <Seal
            src="/dark-alchemy-vibe/seal-compass.webp"
            size="h-20 w-20"
            className="animate-breathing"
          />
        }
        eyebrow="✦ Begin ✦"
        title="Start the experiment."
        body="Explore the elements with no account, or open the full platform. Schools: the plans are on For Schools."
        actions={
          <>
            <Link to="/elements" className="btn-arcane btn-arcane-hover">
              Explore Elements
            </Link>
            <Link to="/app" className="btn-ghost-arcane">
              Open Platform
            </Link>
            <Link to="/schools" className="btn-ghost-arcane">
              For Schools
            </Link>
          </>
        }
      />
    </PublicShell>
  );
}
