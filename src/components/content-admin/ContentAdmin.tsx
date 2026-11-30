import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { CONTENT_KEYS, CONTENT_LABELS, type ContentKey } from "../../lib/content";
import { AboutEditor } from "./AboutEditor";
import { LandingEditor } from "./LandingEditor";
import { LexiconEditor } from "./LexiconEditor";
import { PlansEditor } from "./PlansEditor";
import { ACCENT, CARD } from "./kit";

/**
 * /admin → Content — the CMS. One editor per `content/{key}` doc; each keeps
 * a local draft, saves the whole doc, and can fall back to the built-in
 * defaults. Public pages read these docs live (lib/content.ts).
 */
export function ContentAdmin() {
  const [key, setKey] = useState<ContentKey>("landing");
  const meta = CONTENT_LABELS[key];

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-parchment/55">
            Site content
          </p>
          <h2 className="font-ui text-[22px] font-bold leading-tight tracking-tight text-spectral">
            Content
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-parchment/55">
            Edit the public pages without touching code. Every page ships with built-in copy; what
            you save here overrides it live.
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        {/* Sub-navigation — flat list on desktop, horizontal strip on phones. */}
        <nav aria-label="Content sections" className="lg:sticky lg:top-6 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto scroll-slim lg:flex-col lg:overflow-visible">
            {CONTENT_KEYS.map((k) => {
              const active = k === key;
              const m = CONTENT_LABELS[k];
              return (
                <li key={k} className="flex-none lg:flex-auto">
                  <button
                    type="button"
                    onClick={() => setKey(k)}
                    aria-current={active ? "page" : undefined}
                    className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left transition-colors hover:bg-[color-mix(in_oklab,var(--color-spectral)_5%,transparent)]"
                    style={
                      active
                        ? {
                            background: `color-mix(in oklab, ${ACCENT} 14%, transparent)`,
                            color: "var(--color-spectral)",
                          }
                        : { color: "color-mix(in oklab, var(--color-parchment) 85%, transparent)" }
                    }
                  >
                    <span className="text-[13px] font-medium whitespace-nowrap">{m.label}</span>
                    <span className="hidden text-[11px] leading-snug text-parchment/50 lg:block">
                      {m.hint}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          <div
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3"
            style={CARD}
          >
            <div>
              <p className="font-ui text-[15px] font-semibold text-spectral">{meta.label}</p>
              <p className="text-xs text-parchment/55">{meta.hint}</p>
            </div>
            <Link
              to={meta.route as "/"}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-parchment/70 transition hover:text-spectral"
              style={{ border: "1px solid var(--color-border)" }}
            >
              View page <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {key === "landing" && <LandingEditor />}
          {key === "about" && <AboutEditor />}
          {key === "plans" && <PlansEditor />}
          {key === "lexicon" && <LexiconEditor />}
        </div>
      </div>
    </div>
  );
}
