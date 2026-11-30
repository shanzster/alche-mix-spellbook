import { Link } from "@tanstack/react-router";
import { BookMarked, Users } from "lucide-react";

/**
 * The two halves of a student's world, as a separator at the top of the hub
 * (reviewer, 2026-11-28: "Add separator for SCHOOL CLASS TAB (the class the
 * code put you in) and ALCHEMIX TAB (general info ng AlcheMix)").
 *
 *   My Class  → /class  — what the TEACHER posts: lessons, notices, quizzes.
 *   AlcheMix  → /app    — the platform's own modules and trials.
 *
 * Rendered identically on both pages so switching feels like one surface.
 */
export function HubTabs({ active, className }: { active: "class" | "alchemix"; className?: string | null }) {
  const tabs = [
    { key: "class" as const, to: "/class", label: "My Class", sub: className ?? "Your teacher's lessons & notices", icon: Users },
    { key: "alchemix" as const, to: "/app", label: "AlcheMix", sub: "Modules, trials & your Grimoire", icon: BookMarked },
  ];
  return (
    <nav aria-label="Hub sections" className="glass mb-6 grid grid-cols-2 gap-1 rounded-2xl p-1" data-tour="hub-tabs">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            to={t.to as "/class" | "/app"}
            aria-current={on ? "page" : undefined}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors"
            style={
              on
                ? {
                    background: "color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent)",
                    color: "var(--color-emerald-elixir)",
                  }
                : { color: "var(--color-parchment)" }
            }
          >
            <span className={`orb-rune h-9 w-9 flex-shrink-0 ${on ? "orb-rune-active" : ""}`}>
              <t.icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-ui text-sm font-semibold" style={{ color: on ? "var(--color-emerald-elixir)" : "var(--color-spectral)" }}>
                {t.label}
              </span>
              <span className="hidden truncate font-serif text-[11px] italic text-parchment/65 sm:block">{t.sub}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
