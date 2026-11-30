import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClosingPlate,
  PageHero,
  PublicShell,
  Reveal,
  Seal,
  Section,
  SectionHead,
} from "../components/PublicPage";
import { BASE_CARDS } from "../lib/cards";

/**
 * The Cards — the public page for the physical set. Built on the shared
 * public-page kit (`components/PublicPage.tsx`) so it shares its shell,
 * hero, section rhythm and plates with the landing and the other guest pages.
 */
export const Route = createFileRoute("/grimoire")({
  component: GrimoirePage,
});

// The printed roster IS the base deck — one source of truth (lib/cards.ts).
const SAMPLE_CARDS = BASE_CARDS.map((c) => ({
  element: c.symbol,
  name: c.name,
  atomic: c.number,
  category: c.category,
  color: c.color,
  rarity: "Base",
}));

const RARITY_COLORS: Record<string, string> = {
  Base: "var(--color-parchment)",
  Forged: "var(--color-wraith)",
  Legendary: "var(--color-gold)",
};

// A depiction of one printed card — keeps the card's own parchment face.
function ElementCard({ element, name, atomic, category, color, rarity }: (typeof SAMPLE_CARDS)[0]) {
  return (
    <div className="parchment-border rounded-xl overflow-hidden transition-all duration-300 hover:-translate-y-2 hover:glow-wraith-soft cursor-pointer group">
      {/* Card top band */}
      <div className="h-2" style={{ background: color }} />
      <div className="p-5">
        {/* Rarity */}
        <div className="flex items-center justify-between mb-4">
          <span
            className="text-[10px] tracking-[0.3em] uppercase"
            style={{ color: RARITY_COLORS[rarity] }}
          >
            {rarity}
          </span>
          <span className="text-xs leading-none" style={{ color: RARITY_COLORS[rarity] }}>
            ✦
          </span>
        </div>
        {/* Symbol */}
        <div className="text-center mb-4">
          {/* Symbol ink is mixed toward the page ink so pastel hexes stay legible on the light card face. */}
          <div
            className="font-display text-5xl mb-1"
            style={{
              color: `color-mix(in oklab, ${color} 70%, var(--color-spectral))`,
              textShadow: `0 0 20px color-mix(in oklab, ${color} 45%, transparent)`,
            }}
          >
            {element}
          </div>
          <div className="text-[10px] tracking-[0.3em] text-parchment/60 uppercase">
            Atomic No. {atomic}
          </div>
        </div>
        {/* Name + category */}
        <div className="text-center border-t border-parchment/15 pt-3">
          <div className="font-serif text-sm font-semibold text-spectral">{name}</div>
          <div className="text-[10px] tracking-[0.2em] text-parchment/60 uppercase mt-1">
            {category}
          </div>
        </div>
        {/* AR indicator */}
        <div className="mt-4 flex items-center justify-center gap-1.5 text-[9px] tracking-[0.25em] text-wraith uppercase opacity-0 group-hover:opacity-100 transition-opacity">
          <span aria-hidden>✦</span> AR Scannable
        </div>
      </div>
    </div>
  );
}

function GrimoirePage() {
  return (
    <PublicShell>
      <PageHero
        eyebrow="Physical Card Collection"
        title={
          <>
            The AlcheMix
            <br />
            <span className="aurora-gradient animate-aurora">Grimoire Cards.</span>
          </>
        }
        lede={
          <>
            The physical set: 20 printed base-element cards, hydrogen to calcium — each
            AR-scannable, waking a 3D model directly from the real world. The compounds aren't
            handed to you. They have to be{" "}
            <span className="text-wraith font-display italic">forged.</span>
          </>
        }
        contents={[
          "The card box",
          "The 20 base cards",
          "How it works",
          "Card tiers",
          "Get the Grimoire",
        ]}
      />

      {/* What's in the box */}
      <Section>
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <Reveal>
            <SectionHead
              align="left"
              className="mb-6"
              eyebrow="The Card Box"
              title="Everything in the collection."
            />
            <ul className="space-y-4">
              {[
                "20 physical base element cards — the first twenty elements, hydrogen to calcium",
                "Each card has a unique AR marker that triggers a 3D model when scanned",
                "Real compounds are forged in the platform by combining the base cards — the engine refuses impossible pairs",
                "Printed element data: atomic number, mass, group, period, and electron config",
                "Companion app access included — scan, experiment, and build your digital journal",
              ].map((text) => (
                <li key={text} className="flex items-start gap-3">
                  <span
                    aria-hidden
                    className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-gold"
                  />
                  <span className="text-parchment leading-relaxed">{text}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          {/* Card box visual */}
          <Reveal delay={120} className="relative flex items-center justify-center">
            <div className="relative w-72 h-72">
              <div
                className="absolute inset-0 rounded-2xl animate-breathing"
                style={{
                  background:
                    "radial-gradient(ellipse at 50% 50%, color-mix(in oklab, var(--color-wraith) 30%, transparent), transparent 70%)",
                }}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="parchment-border rounded-2xl w-56 h-64 flex flex-col items-center justify-center gap-4 glow-wraith-soft">
                  <img
                    src="/dark-alchemy-vibe/plate-grimoire-book.webp"
                    alt=""
                    aria-hidden
                    className="h-20 w-20 rounded-full object-cover animate-float-slow"
                    style={{
                      border: "1px solid color-mix(in oklab, var(--color-gold) 40%, transparent)",
                      boxShadow:
                        "0 0 24px -6px color-mix(in oklab, var(--color-wraith) 60%, transparent)",
                    }}
                  />
                  <div className="text-center">
                    <div className="font-display text-xl text-spectral">Grimoire</div>
                    <div className="text-[10px] tracking-[0.3em] text-gold uppercase mt-1">
                      20 Base Elements
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {["H", "O", "C", "N", "Na", "Cl"].map((e) => (
                      <span
                        key={e}
                        className="rounded border border-parchment/30 bg-slate-sunken/60 px-1.5 py-0.5 font-ui text-[10px] font-semibold text-parchment"
                      >
                        {e}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* Sample cards */}
      <Section>
        <SectionHead
          eyebrow="The Physical Cards"
          title="The 20 base cards."
          sub="These are the only physical cards in the box — the first twenty elements, hydrogen to calcium. The compounds are discovered and forged inside the platform by combining them."
        />
        <Reveal>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
            {SAMPLE_CARDS.map((card) => (
              <ElementCard key={card.element} {...card} />
            ))}
          </div>
        </Reveal>
      </Section>

      {/* How AR scanning works */}
      <Section>
        <SectionHead eyebrow="How It Works" title="Scan. Explore. Learn." />
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              numeral: "I",
              title: "Pick a card",
              body: "Choose any element card from the Grimoire box. Each one has a unique AR marker embedded in the design.",
            },
            {
              step: "02",
              numeral: "II",
              title: "Scan with the app",
              body: "Open AlcheMix AR on your device and point the camera at the card. The app recognises the marker instantly.",
            },
            {
              step: "03",
              numeral: "III",
              title: "Explore in 3D",
              body: "A 3D molecular model appears above the card. Rotate it, inspect electron shells, and tap for detailed element data.",
            },
          ].map(({ step, numeral, title, body }, i) => (
            <Reveal key={step} delay={i * 100} className="h-full">
              <div className="ink-panel relative h-full overflow-hidden p-6">
                <div className="absolute top-4 right-4 font-display text-4xl text-spectral/10">
                  {step}
                </div>
                <p className="mg-num">{numeral}</p>
                <h3 className="font-display text-lg mb-3">{title}</h3>
                <p className="text-parchment text-sm leading-relaxed">{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Card tiers — Base vs Forged */}
      <Section>
        <SectionHead eyebrow="Card Tiers" title="Start with 20. Forge the rest." />
        <div className="grid md:grid-cols-3 gap-4">
          {[
            {
              tier: "Base",
              count: "20 physical cards",
              desc: "The first twenty elements, hydrogen to calcium — H, He, Li, Be, B, C, N, O, F, Ne, Na, Mg, Al, Si, P, S, Cl, Ar, K, Ca. These are the cards that come in the box.",
              color: "var(--color-parchment)",
              badge: "Included in box",
            },
            {
              tier: "Forged",
              count: "Real compounds, made by you",
              desc: "Combine base cards in the forge. Every real compound you make — NaCl, H₂O, CO₂ — is recorded in your Codex; impossible pairs are refused and explained.",
              color: "var(--color-wraith)",
              badge: "Earned in platform",
            },
            {
              tier: "Legendary",
              count: "The rare and the radioactive",
              desc: "Uranium, thorium, plutonium and the superheavy elements — the hardest to reach. Unlocked through advanced reaction chains and evidence submissions.",
              color: "var(--color-gold)",
              badge: "Hardest to forge",
            },
          ].map(({ tier, count, desc, color, badge }, i) => (
            <Reveal key={tier} delay={i * 100} className="h-full">
              <div className="ink-panel h-full p-6 text-center">
                <div
                  className="w-8 h-8 rounded-full mx-auto mb-3 border-2 animate-breathing"
                  style={{
                    borderColor: color,
                    background: `color-mix(in oklab, ${color} 15%, transparent)`,
                  }}
                />
                <div className="font-display text-xl mb-1" style={{ color }}>
                  {tier}
                </div>
                <div className="text-xs mb-1" style={{ color }}>
                  {count}
                </div>
                {/* Plain typographic label — no pill badges (DESIGN_DIRECTION §11). */}
                <p className="mb-3 text-[10px] uppercase tracking-[0.25em] text-parchment/60">
                  {badge}
                </p>
                <p className="text-sm text-parchment leading-relaxed">{desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      <ClosingPlate
        seal={<Seal src="/dark-alchemy-vibe/seal-compass.webp" className="animate-float-slow" />}
        eyebrow="✦ The Card Set ✦"
        title="Get the Grimoire"
        body="The base card set is available now. Order yours and start forging the rest of the periodic table inside the platform."
        actions={
          <>
            <a
              href="https://shopee.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 rounded-xl px-8 py-4 font-display text-base tracking-[0.08em] transition-all duration-300 hover:-translate-y-1 hover:scale-105"
              style={{
                background:
                  "linear-gradient(135deg, color-mix(in oklab, var(--color-gold) 70%, var(--color-amber-scry)), color-mix(in oklab, var(--color-gold) 85%, black))",
                border: "1px solid color-mix(in oklab, var(--color-gold) 80%, white)",
                color: "#1D1D1B",
                boxShadow:
                  "0 0 32px -6px color-mix(in oklab, var(--color-gold) 65%, transparent), inset 0 1px 0 rgba(255,255,255,0.3)",
              }}
            >
              Buy on Shopee
            </a>
            <Link to="/elements" className="btn-ghost-arcane">
              Explore All Elements
            </Link>
            <Link to="/app" className="btn-ghost-arcane">
              Open Platform
            </Link>
          </>
        }
        footnote="Ships via Shopee · Secure checkout"
      />
    </PublicShell>
  );
}
