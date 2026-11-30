import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ClosingPlate, PageHero, PublicShell, Seal, Section } from "../components/PublicPage";
import type { GlossaryWord, LexiconEntry } from "../lib/lexicon";
import { useLexicon } from "../lib/content";
import { sourceSegments } from "../lib/lexicon-sources";

/**
 * The Lexicon — in-house reference pages for the chemistry terms used across
 * the platform (adviser item 15: students stay INSIDE the platform for
 * in-depth reading, every page names a reliable source — not Wikipedia),
 * plus the glossary of AlcheMix's own invented vocabulary (item 16).
 *
 * The index is a browsable dictionary — two tabs (chemistry terms vs the
 * invented words), live search, and an A–Z filter — so it never reads as one
 * long scroll. Entries come from `useLexicon()` (lib/content.ts): the built-in
 * list merged with the admin's additions/overrides from `content/lexicon`
 * (reviewer 2026-11-28: "Lexicon — CMS where? to add new words").
 *
 * Layout comes from the shared public-page kit (`components/PublicPage.tsx`).
 */

interface LexiconSearch {
  term?: string;
}

export const Route = createFileRoute("/lexicon")({
  validateSearch: (search: Record<string, unknown>): LexiconSearch =>
    typeof search.term === "string" && search.term.length > 0 ? { term: search.term } : {},
  component: LexiconPage,
});

type Tab = "terms" | "grimoire";

const CHIP: React.CSSProperties = {
  background: "color-mix(in oklab, var(--color-slate-sunken) 70%, transparent)",
  border: "1px solid var(--color-border)",
};

function LexiconIndex({
  LEXICON,
  GLOSSARY,
}: {
  LEXICON: LexiconEntry[];
  GLOSSARY: GlossaryWord[];
}) {
  const [tab, setTab] = useState<Tab>("terms");
  const [query, setQuery] = useState("");
  const [letter, setLetter] = useState<string | null>(null);

  const q = query.trim().toLowerCase();

  // Letters available in the active tab (so dead letters are disabled).
  const letters = useMemo(() => {
    const src = tab === "terms" ? LEXICON.map((e) => e.term) : GLOSSARY.map((g) => g.word);
    return new Set(src.map((s) => s[0].toUpperCase()));
  }, [tab, LEXICON, GLOSSARY]);

  const terms = useMemo(
    () =>
      LEXICON.filter(
        (e) =>
          (!q || e.term.toLowerCase().includes(q) || e.preview.toLowerCase().includes(q)) &&
          (!letter || e.term[0].toUpperCase() === letter),
      ),
    [q, letter, LEXICON],
  );

  const words = useMemo(
    () =>
      GLOSSARY.filter(
        (g) =>
          (!q || g.word.toLowerCase().includes(q) || g.meaning.toLowerCase().includes(q)) &&
          (!letter || g.word[0].toUpperCase() === letter),
      ),
    [q, letter, GLOSSARY],
  );

  const count = tab === "terms" ? terms.length : words.length;
  const total = tab === "terms" ? LEXICON.length : GLOSSARY.length;

  const switchTab = (t: Tab) => {
    setTab(t);
    setLetter(null);
  };

  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  return (
    <>
      {/* Tabs (functional pills — the ban is on decorative labels only) */}
      <div className="mb-6 flex justify-center">
        <div className="inline-flex rounded-full p-1" style={CHIP}>
          {(
            [
              ["terms", "Chemistry Terms", LEXICON.length],
              ["grimoire", "Words of the Grimoire", GLOSSARY.length],
            ] as const
          ).map(([key, label, n]) => (
            <button
              key={key}
              onClick={() => switchTab(key)}
              aria-pressed={tab === key}
              className="rounded-full px-3 py-1.5 text-sm font-semibold transition sm:px-4"
              style={
                tab === key
                  ? {
                      background: "var(--color-emerald-elixir)",
                      color: "var(--primary-foreground)",
                    }
                  : { color: "var(--color-parchment)" }
              }
            >
              {label}
              <span className="hidden sm:inline"> · {n}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="mx-auto mb-5 max-w-xl">
        <div className="flex items-center gap-2 rounded-2xl py-1.5 pl-4 pr-3" style={CHIP}>
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-5 w-5 flex-shrink-0 text-parchment/40"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.6-3.6" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === "terms" ? "Search terms…" : "Search the grimoire's words…"}
            className="flex-1 bg-transparent py-1.5 text-base text-spectral placeholder:text-parchment/40 outline-none"
            aria-label="Search the lexicon"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="px-1 text-lg leading-none text-parchment/40 transition hover:text-spectral"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* A–Z filter */}
      <div className="mx-auto mb-8 flex max-w-3xl flex-wrap justify-center gap-1">
        <button
          onClick={() => setLetter(null)}
          aria-pressed={letter === null}
          className="rounded-md px-2.5 py-1 text-xs font-semibold transition"
          style={
            letter === null
              ? {
                  color: "var(--color-emerald-elixir)",
                  background: "color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent)",
                }
              : { color: "var(--color-parchment)" }
          }
        >
          All
        </button>
        {ALPHABET.map((L) => {
          const has = letters.has(L);
          const active = letter === L;
          return (
            <button
              key={L}
              disabled={!has}
              onClick={() => setLetter(active ? null : L)}
              aria-pressed={active}
              className="rounded-md px-2 py-1 text-xs font-semibold transition disabled:opacity-25"
              style={
                active
                  ? {
                      color: "var(--color-emerald-elixir)",
                      background:
                        "color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent)",
                    }
                  : { color: "var(--color-parchment)" }
              }
            >
              {L}
            </button>
          );
        })}
      </div>

      <p className="mb-5 text-center text-xs tracking-[0.1em] text-parchment/55 tabular-nums">
        {count === total ? `${total} entries` : `${count} of ${total}`}
      </p>

      {/* Content */}
      {count === 0 ? (
        <p className="py-12 text-center text-parchment/60">
          No entries match — try another letter or clear the search.
        </p>
      ) : tab === "terms" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {terms.map((e) => (
            <Link
              key={e.id}
              to="/lexicon"
              search={{ term: e.id }}
              className="ink-panel ink-halftone group block p-5 transition-transform duration-200 hover:-translate-y-1"
            >
              <h2 className="mb-1.5 text-lg font-semibold text-spectral">{e.term}</h2>
              <p className="text-sm leading-relaxed text-parchment line-clamp-3">{e.preview}</p>
              <span
                className="mt-3 inline-block text-[10px] uppercase tracking-[0.15em]"
                style={{ color: "var(--color-emerald-elixir)" }}
              >
                Read more →
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {words.map((g) => (
            <div key={g.word} className="ink-panel p-5">
              <h3 className="mb-1.5 font-semibold text-gold">{g.word}</h3>
              <p className="text-sm leading-relaxed text-parchment">{g.meaning}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function LexiconPage() {
  const { term } = Route.useSearch();
  const navigate = useNavigate();
  const { terms: LEXICON, glossary: GLOSSARY } = useLexicon();
  const entry = term ? LEXICON.find((e) => e.id === term) : undefined;

  const close = () => navigate({ to: "/lexicon", search: {}, replace: true });

  return (
    <PublicShell>
      {entry ? (
        <>
          <PageHero
            align="left"
            emblem={
              <button
                onClick={close}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-parchment transition hover:-translate-y-px hover:text-spectral"
                style={CHIP}
              >
                ← All terms
              </button>
            }
            eyebrow="The Lexicon"
            title={entry.term}
          />
          <Section width="prose">
            <article>
              <div className="max-w-2xl space-y-4">
                {entry.body.map((p, i) => (
                  <p key={i} className="text-lg leading-relaxed text-parchment">
                    {p}
                  </p>
                ))}
              </div>
              {/* The citation — every page names its source (adviser rule). */}
              <div
                className="mt-8 max-w-2xl rounded-xl p-4"
                style={{
                  background: "color-mix(in oklab, var(--color-gold) 7%, transparent)",
                  border: "1px solid color-mix(in oklab, var(--color-gold) 30%, transparent)",
                }}
              >
                <div className="mb-1 text-[10px] uppercase tracking-[0.3em] text-gold">Source</div>
                {/* Known references and raw URLs become links (lib/lexicon-sources.ts). */}
                <p className="text-sm leading-relaxed text-parchment">
                  {sourceSegments(entry.source).map((seg, i) =>
                    seg.href ? (
                      <a
                        key={i}
                        href={seg.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-spectral underline decoration-gold/50 underline-offset-2 transition hover:decoration-gold"
                      >
                        {seg.text}
                      </a>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    ),
                  )}
                </p>
              </div>

              {/* Keep reading */}
              <div className="mt-10">
                <p className="mb-3 text-xs uppercase tracking-[0.25em] text-parchment/55">
                  Keep reading
                </p>
                <div className="flex flex-wrap gap-2">
                  {LEXICON.filter((e) => e.id !== entry.id)
                    .slice(0, 8)
                    .map((e) => (
                      <Link
                        key={e.id}
                        to="/lexicon"
                        search={{ term: e.id }}
                        className="rounded-full px-3.5 py-1.5 text-sm text-parchment transition hover:-translate-y-px hover:text-spectral"
                        style={CHIP}
                      >
                        {e.term}
                      </Link>
                    ))}
                </div>
              </div>
            </article>
          </Section>
        </>
      ) : (
        <>
          <PageHero
            // Astrolabe seal — the reference/knowledge emblem (DESIGN_DIRECTION §4).
            emblem={<Seal src="/dark-alchemy-vibe/seal-astrolabe.webp" size="h-20 w-20" />}
            eyebrow="Stay in the Grimoire"
            title="The Lexicon"
            lede="Every chemistry term the platform uses, explained in full on its own page — written in-house and cited to reliable references. Browse, search, or jump by letter."
          />
          <Section width="default">
            <LexiconIndex LEXICON={LEXICON} GLOSSARY={GLOSSARY} />
          </Section>
          {/* Where new words come from — the Lexicon is maintained, not static. */}
          <ClosingPlate
            eyebrow="✦ Missing a term? ✦"
            title="The Lexicon grows."
            body="Teachers can ask the administrator to add a word — the Lexicon is maintained from the admin console, so every term a lesson needs can have its page."
            actions={
              <>
                <Link to="/elements" className="btn-arcane btn-arcane-hover">
                  Browse the elements
                </Link>
                <Link to="/learn" className="btn-ghost-arcane">
                  How it works
                </Link>
              </>
            }
          />
        </>
      )}
    </PublicShell>
  );
}
