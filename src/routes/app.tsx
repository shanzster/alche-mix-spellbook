import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Atom,
  Binoculars,
  BookMarked,
  BookOpen,
  ChevronDown,
  Hammer,
  Landmark,
  Scale,
  Gauge,
  ClipboardList,
  Grid3x3,
  GraduationCap,
  Users,
  ScanSearch,
  Brain,
  Award,
  Shapes,
  ShieldAlert,
  Beaker,
  Radiation,
  ScanLine,
  Flame,
  FlaskConical,
  Thermometer,
  Crosshair,
  Swords,
  Store,
  ListChecks,
  Trophy,
  Activity,
  RefreshCw,
  Zap,
  Magnet,
  Droplets,
  Coffee,
  Compass,
  Fingerprint,
} from "lucide-react";
import { ARCADE_HIDDEN, StudentShell } from "../components/StudentShell";
import { PageHeader } from "../components/PageHeader";
import { RequireRole } from "../components/RequireRole";
import { HubTabs } from "../components/HubTabs";
import { ClassJoinCard } from "../components/ClassJoinCard";
import { useUserProfile, type StudentProfile } from "../lib/profile";
import { missionDone, useClassAssignments } from "../lib/teacher";
import { CRAFTS, TIERS, computeCraft, syncCraft } from "../lib/craft";
import { useHiddenModules } from "../lib/moduleVisibility";
import { nextGuideStep } from "../lib/guide";
import { usePlatform } from "../lib/platform";

export const Route = createFileRoute("/app")({
  component: () => (
    <RequireRole role="student">
      <StudentHub />
    </RequireRole>
  ),
});

type ModuleStatus = "live" | "soon" | "ai";
interface ModuleRow {
  icon: typeof Atom;
  title: string;
  desc: string;
  /** Legacy accent colour — kept in the data, no longer used for icons (the grid is monochrome). */
  color: string;
  to: string;
  status: ModuleStatus;
  /** Chapter label the card is grouped under in the hub grid. */
  group: string;
  arOnly?: boolean;
}

/** Chapter labels for the learning grid, in reading order. */
const MODULE_GROUPS = [
  "The Bench",
  "Foundations",
  "The Study",
  "Molecules & Reactions",
  "Advanced Labs",
  "Prove Your Craft",
  "Field Work",
];

/**
 * One pillar per chapter on the home grid (owner, 2026-11-29: "full pillars —
 * The Bench as a card — then when hovered or tapped it shows the cards
 * inside"). The emblem and the one-line promise are the pillar's closed face;
 * the modules are revealed inside it.
 */
const CHAPTER_META: Record<string, { icon: typeof Atom; blurb: string }> = {
  "The Bench": { icon: Hammer, blurb: "Your cards, your path, today's rite and your assignments." },
  Foundations: { icon: Landmark, blurb: "Safety, atoms, the periodic table and states of matter." },
  "The Study": { icon: BookOpen, blurb: "Guided lessons with spaced review." },
  "Molecules & Reactions": {
    icon: Atom,
    blurb: "Shapes, bonds, reactions, equations and the Codex.",
  },
  "Advanced Labs": {
    icon: FlaskConical,
    blurb: "Gases, solutions, heat, rates, equilibrium, electrochemistry, titration, decay.",
  },
  "Prove Your Craft": { icon: Trophy, blurb: "Trials that earn stars and fill the ladder." },
  "Field Work": { icon: Binoculars, blurb: "Scan the cards and hunt elements in the real world." },
  "The Arcade": { icon: Swords, blurb: "Games and rewards, apart from the learning path." },
};

// Every module, grouped by chapter in the Grimoire Guide's recommended order
// (bench first, then foundations → theory → reactions → labs → proving it).
const MODULES: ModuleRow[] = [
  // ── The Bench ──
  {
    icon: BookMarked,
    title: "Grimoire",
    desc: "Your card collection — every card you've scanned and forged.",
    color: "var(--color-gold)",
    to: "/cards",
    status: "live",
    group: "The Bench",
  },
  {
    icon: Compass,
    title: "The Guide",
    desc: "The learning path — what to study first, and where you are.",
    color: "var(--color-emerald-elixir)",
    to: "/guide",
    status: "live",
    group: "The Bench",
  },
  {
    icon: Flame,
    title: "Daily Starters",
    desc: "The daily ritual — three AI-written questions, keep your streak alight.",
    color: "var(--color-gold)",
    to: "/starters",
    status: "live",
    group: "The Bench",
  },
  {
    icon: ListChecks,
    title: "Assignments",
    desc: "Quizzes and missions set by your teacher.",
    color: "var(--color-wraith)",
    to: "/assignments",
    status: "live",
    group: "The Bench",
  },
  // ── Foundations ──
  {
    icon: ShieldAlert,
    title: "Lab Safety",
    desc: "Hazard symbols & apparatus — know before you touch.",
    color: "var(--color-crimson)",
    to: "/lab-safety",
    status: "live",
    group: "Foundations",
  },
  {
    icon: Atom,
    title: "Atomic Builder",
    desc: "Forge atoms from protons, neutrons & electrons.",
    color: "var(--color-emerald-elixir)",
    to: "/atomic-builder",
    status: "live",
    group: "Foundations",
  },
  {
    icon: Grid3x3,
    title: "Periodic Table",
    desc: "Study each element — uses, examples & 3D.",
    color: "var(--color-wraith)",
    to: "/periodic-table",
    status: "live",
    group: "Foundations",
  },
  {
    icon: Thermometer,
    title: "States of Matter",
    desc: "Heat, cool and melt real substances — watch the particles change.",
    color: "var(--color-wraith)",
    to: "/states",
    status: "live",
    group: "Foundations",
  },
  // ── The Study ──
  {
    icon: Brain,
    title: "The Study",
    desc: "Guided learn → practise → assess paths, with spaced review.",
    color: "var(--color-wraith)",
    to: "/study",
    status: "live",
    group: "The Study",
  },
  // ── Molecules & Reactions ──
  {
    icon: Shapes,
    title: "Molecule Shapes",
    desc: "Real 3D VSEPR geometry — bent, tetrahedral & more.",
    color: "var(--color-emerald-elixir)",
    to: "/molecules",
    status: "live",
    group: "Molecules & Reactions",
  },
  {
    icon: Magnet,
    title: "Invisible Bonds",
    desc: "Intermolecular forces — watch stronger attractions boil later.",
    color: "var(--color-emerald-elixir)",
    to: "/forces",
    status: "live",
    group: "Molecules & Reactions",
  },
  {
    icon: Atom,
    title: "Reaction Theatre",
    desc: "Watch bonds break and reform in a balanced equation.",
    color: "var(--color-gold)",
    to: "/reactions",
    status: "live",
    group: "Molecules & Reactions",
  },
  {
    icon: Scale,
    title: "Equation Balancer",
    desc: "Balance equations & learn conservation of mass.",
    color: "var(--color-emerald-elixir)",
    to: "/equation-balancer",
    status: "live",
    group: "Molecules & Reactions",
  },
  {
    icon: FlaskConical,
    title: "Compound Codex",
    desc: "Forge real compounds from your elements — fill the encyclopedia.",
    color: "var(--color-gold)",
    to: "/codex",
    status: "live",
    group: "Molecules & Reactions",
  },
  // ── Advanced Labs ──
  {
    icon: Gauge,
    title: "Gas Laws Simulator",
    desc: "Explore PV = nRT with live particles.",
    color: "var(--color-wraith)",
    to: "/gas-laws",
    status: "live",
    group: "Advanced Labs",
  },
  {
    icon: Droplets,
    title: "The Elixir Bench",
    desc: "Solutions & molarity — mix, dilute, saturate real solutes.",
    color: "var(--color-emerald-elixir)",
    to: "/solutions",
    status: "live",
    group: "Advanced Labs",
  },
  {
    icon: Coffee,
    title: "Cauldron of Heat",
    desc: "Calorimetry — measure the heat reactions give and take.",
    color: "var(--color-crimson)",
    to: "/thermo",
    status: "live",
    group: "Advanced Labs",
  },
  {
    icon: Activity,
    title: "Reaction Rates",
    desc: "Collision theory live — heat, crowd, crush and catalyse.",
    color: "var(--color-gold)",
    to: "/rates",
    status: "live",
    group: "Advanced Labs",
  },
  {
    icon: RefreshCw,
    title: "Equilibrium",
    desc: "Le Chatelier you can poke — stress the balance, watch it shift.",
    color: "var(--color-wraith)",
    to: "/equilibrium",
    status: "live",
    group: "Advanced Labs",
  },
  {
    icon: Zap,
    title: "The Voltaic Forge",
    desc: "Build galvanic cells from real metals and read the voltage.",
    color: "var(--color-gold)",
    to: "/electro",
    status: "live",
    group: "Advanced Labs",
  },
  {
    icon: Beaker,
    title: "Titration Lab",
    desc: "Titrate acid with base and read the pH curve.",
    color: "var(--color-wraith)",
    to: "/titration",
    status: "live",
    group: "Advanced Labs",
  },
  {
    icon: Radiation,
    title: "Radioactive Decay",
    desc: "Isotopes, half-life & decay, one nucleus at a time.",
    color: "var(--color-emerald-elixir)",
    to: "/decay",
    status: "live",
    group: "Advanced Labs",
  },
  // ── Prove Your Craft ──
  {
    icon: ClipboardList,
    title: "3D Visual Quiz",
    desc: "Identify elements from rotating atoms.",
    color: "var(--color-emerald-elixir)",
    to: "/quiz",
    status: "live",
    group: "Prove Your Craft",
  },
  // ── Field Work ──
  {
    icon: ScanLine,
    title: "AR Scanner",
    desc: "Scan the element card and summon its 3D crystal in AR.",
    color: "var(--color-emerald-elixir)",
    to: "/scanner",
    status: "live",
    group: "Field Work",
    arOnly: true,
  },
  {
    icon: ScanSearch,
    title: "AI Scavenger Hunt",
    desc: "Live camera scan — green trackers lock onto your element.",
    color: "var(--color-gold)",
    to: "/scavenger",
    status: "live",
    group: "Field Work",
  },
  {
    icon: Fingerprint,
    title: "Element Identifier",
    desc: "Point the lens at anything — every item is read for its elements. Plus the clue-deduction trial.",
    color: "var(--color-gold)",
    to: "/identifier",
    status: "live",
    group: "Field Work",
    arOnly: true,
  },
];

// The Arcade — games & rewards, deliberately separated from the learning
// modules so the science reads as the main experience and play stays optional.
const ARCADE: ModuleRow[] = [
  {
    icon: Swords,
    title: "Duel the Alchemist",
    desc: "Card battles where the stats are real chemistry. Three rivals await.",
    color: "var(--color-crimson)",
    to: "/duel",
    status: "live",
    group: "The Arcade",
  },
  {
    icon: Users,
    title: "Class Duels",
    desc: "Challenge a classmate — duels resolve whenever each of you visits.",
    color: "var(--color-wraith)",
    to: "/duels",
    status: "live",
    group: "The Arcade",
  },
  {
    icon: Crosshair,
    title: "Placement Trials",
    desc: "Know the table by heart — place each element in its true cell.",
    color: "var(--color-emerald-elixir)",
    to: "/table-game",
    status: "live",
    group: "The Arcade",
  },
  {
    icon: Trophy,
    title: "Hall of Records",
    desc: "Your class leaderboards — stars, duels, compounds, streaks.",
    color: "var(--color-gold)",
    to: "/leaderboard",
    status: "live",
    group: "The Arcade",
  },
  {
    icon: Store,
    title: "The Emporium",
    desc: "Spend your aurum — frames, titles and charms.",
    color: "var(--color-gold)",
    to: "/shop",
    status: "live",
    group: "The Arcade",
  },
];

const STATUS_LABEL: Record<ModuleStatus, string> = { live: "Open", soon: "Soon", ai: "AI setup" };

/** Badges the app can award, keyed by badge id (see awardBadge in lib/profile). */
const BADGE_META: Record<string, { label: string; desc: string }> = {
  "ar-alchemist": {
    label: "AR Alchemist",
    desc: "Summoned the crystal in AR and aced the quick check",
  },
};

/** The one label recipe used on this page. */
const LABEL = "text-[11px] uppercase tracking-[0.14em] text-parchment/50";

/** Centred chapter rule — hairlines meeting a small gilded diamond, the
 *  fantasy-artifact divider that frames each section like a card heading. */
function SectionRule({ children }: { children: ReactNode }) {
  return (
    <div className="mt-10 mb-4 flex items-center gap-3">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/30" />
      <span className="text-[8px] leading-none text-gold/60">◆</span>
      <h2 className={LABEL}>{children}</h2>
      <span className="text-[8px] leading-none text-gold/60">◆</span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/30" />
    </div>
  );
}

/**
 * The Craft — tiered mastery ladder. Fills only on real proof (trial ≥2★,
 * Study topics done, compounds forged); gold diamonds mark each rank.
 */
// Rank emblems (public/ui) — one medal per craft tier, ascending in prestige.
const TIER_MEDALS = [
  "/ui/medal-ore.png", // Novice
  "/ui/badge-silver.png", // Initiate
  "/ui/medal-crystals.png", // Apprentice
  "/ui/medal-crystal-ball.png", // Adept
  "/ui/medal-potion.png", // Magister
  "/ui/emblem-atom.png", // Archalchemist
];

function CraftBar({ profile }: { profile: StudentProfile }) {
  const { mastered, count, tier } = computeCraft(profile);
  const total = CRAFTS.length;
  const cur = TIERS[tier];
  const next = tier + 1 < TIERS.length ? TIERS[tier + 1] : null;
  const masteredLabels = CRAFTS.filter((c) => mastered.includes(c.id)).map((c) => c.label);

  return (
    <div className="glass mb-6 rounded-2xl p-5" data-tour="craft">
      <div className="flex flex-wrap items-center gap-3.5">
        <img
          src={TIER_MEDALS[tier] ?? TIER_MEDALS[0]}
          alt={cur.name}
          className="h-14 w-14 flex-shrink-0 object-contain"
          style={{ filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.4))" }}
        />
        <div className="min-w-0 flex-1">
          <p className={LABEL}>Your craft · rank</p>
          <p className="mt-0.5 font-ui text-base font-semibold text-gold">{cur.name}</p>
        </div>
        <span
          className="flex-shrink-0 font-ui text-sm font-medium text-parchment/70"
          title={
            masteredLabels.length > 0
              ? `Mastered: ${masteredLabels.join(", ")}`
              : "Pass a module's trial with 2★ or more to master it"
          }
        >
          <span className="text-spectral">{count}</span>/{total} crafts mastered
        </span>
      </div>

      {/* The ladder — teal fill, a gold diamond at every rank threshold. */}
      <div className="relative mt-4 mb-1 h-2">
        <div
          className="absolute inset-0 overflow-hidden rounded-full"
          style={{ background: "color-mix(in oklab, var(--color-parchment) 22%, transparent)" }}
        >
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${(count / total) * 100}%`,
              background: "var(--color-emerald-elixir)",
            }}
          />
        </div>
        {TIERS.slice(1).map((t) => {
          const reached = count >= t.at;
          return (
            <span
              key={t.name}
              title={`${t.name} — ${t.at} craft${t.at === 1 ? "" : "s"}`}
              className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] transition-colors duration-500"
              style={{
                left: `${(t.at / total) * 100}%`,
                background: reached
                  ? "var(--color-gold)"
                  : "color-mix(in oklab, var(--color-parchment) 35%, var(--color-mist))",
                boxShadow: reached
                  ? "0 0 8px color-mix(in oklab, var(--color-gold) 55%, transparent)"
                  : "none",
              }}
            />
          );
        })}
      </div>

      <p className="mt-2.5 font-serif text-sm text-parchment/70">
        {next
          ? `Master ${next.at - count} more ${next.at - count === 1 ? "craft" : "crafts"} to become ${next.name}. Crafts are earned by passing a module's trial with 2★ or better.`
          : "The highest rank — every craft in the book, mastered."}
      </p>
    </div>
  );
}

function StudentHub() {
  const { uid, profile } = useUserProfile();
  const platform = usePlatform();
  // Curated module visibility — hides the same modules the nav hides.
  const { hidden: hiddenModules } = useHiddenModules();

  // Backend: persist the derived craft ladder onto users/{uid}.craft whenever
  // the underlying proof (trials, study, compounds) changes. Idempotent.
  useEffect(() => {
    syncCraft(uid, profile);
  }, [uid, profile]);
  const nextStep = nextGuideStep(profile);
  const name = profile?.displayName?.split(" ")[0] ?? profile?.email?.split("@")[0] ?? "Apprentice";
  const badges = (profile?.badges ?? []).filter((b) => BADGE_META[b]);

  // The class's assignments (quizzes + missions) — the count sits at the top
  // of the dashboard for an enrolled student (owner 2026-11-30). "To do" is
  // live: a quiz with no result, a mission with an unpractised target.
  const classId = profile?.classId ?? null;
  const { quizzes, missions } = useClassAssignments(classId);
  const practice = profile?.practice ?? {};
  const assigned = quizzes.length + missions.length;
  const todo =
    quizzes.filter((q) => !profile?.assignmentResults?.[q.id]).length +
    missions.filter((m) => !missionDone(m, practice)).length;

  // Quiet inline stats for the header — anything at zero stays hidden.
  const streak = profile?.starterStreak?.count ?? 0;
  const aurum = profile?.aurum ?? 0;
  const cardsCollected = profile?.grimoire?.length ?? 0;
  const stats: { key: string; node: React.ReactNode }[] = [];
  if (streak > 0)
    stats.push({
      key: "streak",
      node: (
        <span className="inline-flex items-center gap-1" title="Consecutive days of Daily Starters">
          <Flame className="h-3.5 w-3.5" />
          {streak}-day streak
        </span>
      ),
    });
  if (aurum > 0)
    stats.push({
      key: "aurum",
      node: <span title="Aurum — earned from Trials and the daily Starters">⚜ {aurum}</span>,
    });
  if (cardsCollected > 0)
    stats.push({
      key: "cards",
      node: (
        <span title="Cards claimed into your Grimoire">
          {cardsCollected} {cardsCollected === 1 ? "card" : "cards"} collected
        </span>
      ),
    });
  // Badges earned in the app (e.g. from the AR Scanner's quick check).
  if (badges.length > 0)
    stats.push({
      key: "badges",
      node: (
        <span
          className="inline-flex items-center gap-1 text-gold"
          title={badges.map((b) => BADGE_META[b].label).join(" · ")}
        >
          <Award className="h-3.5 w-3.5" />
          {badges.length} {badges.length === 1 ? "badge" : "badges"}
        </span>
      ),
    });

  // ── Chapter pillars ──────────────────────────────────────────────────────
  // One tall pillar per chapter. Mouse: hovering opens it; clicking pins it.
  // Touch (no hover): tapping toggles. Keyboard: focusing a pillar opens it,
  // Escape closes a pinned one. Only one pillar is open at a time.
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const shown = pinned ?? hovered;

  const renderModule = (m: ModuleRow) => {
    const live = m.status === "live";
    const recommended = nextStep?.to === m.to;
    const mobileOnly = m.arOnly && platform.ready && !platform.arCapable;
    const row = (
      <div className="relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors group-hover:bg-gold/8 group-focus-visible:bg-gold/8">
        <span className="emblem-arcane h-11 w-11 flex-shrink-0">
          <m.icon
            className={`relative h-5 w-5 ${recommended ? "text-emerald-elixir" : "text-gold"}`}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-serif text-sm font-semibold leading-tight text-spectral">
              {m.title}
            </span>
            {recommended && (
              <span
                className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-emerald-elixir"
                title="Up next on your Guide path"
              />
            )}
          </span>
          <span className="block truncate font-serif text-[11px] italic leading-snug text-parchment/70">
            {m.desc}
          </span>
          {!live && <span className={`block ${LABEL}`}>{STATUS_LABEL[m.status]}</span>}
          {mobileOnly && <span className="block text-[10px] text-parchment/50">On mobile</span>}
        </span>
      </div>
    );
    return live ? (
      <Link key={m.title} to={m.to as any} className="group block rounded-xl outline-none">
        {row}
      </Link>
    ) : (
      <div key={m.title} className="group cursor-not-allowed opacity-55" title="Needs AI setup">
        {row}
      </div>
    );
  };

  const renderPillar = (group: string, rows: ModuleRow[]) => {
    const meta = CHAPTER_META[group] ?? { icon: Atom, blurb: "" };
    const Icon = meta.icon;
    const open = shown === group;
    const id = `pillar-${group.replace(/\W+/g, "-").toLowerCase()}`;
    const hasNext = rows.some((m) => nextStep?.to === m.to);
    return (
      <div
        key={group}
        className={`glass relative flex min-h-[18rem] flex-col rounded-2xl transition-all duration-300 sm:min-h-[21rem] ${
          open ? "-translate-y-0.5 ring-1 ring-gold/40" : ""
        }`}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setHovered(group);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setHovered(null);
        }}
        // Keyboard focus opens the pillar; pointer focus must not, or a tap's
        // pointerdown re-lays the face out before pointerup and the click is
        // lost (phones needed three taps — 2026-11-30 end-to-end run).
        onFocus={(e) => {
          if (e.target.matches(":focus-visible")) setHovered(group);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHovered(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setPinned(null);
        }}
      >
        {/* The pillar's face — always a button, so a tap/click toggles it. */}
        <button
          type="button"
          onClick={() => {
            // A tap also focuses the face, which `onFocus` treats as hover —
            // so closing must clear BOTH, or a second tap on a phone does
            // nothing (found in the 2026-11-30 end-to-end run).
            const closing = pinned === group;
            setPinned(closing ? null : group);
            if (closing) setHovered(null);
          }}
          aria-expanded={open}
          aria-controls={id}
          className={`flex w-full flex-col items-center rounded-2xl px-3 text-center outline-none transition-all duration-300 focus-visible:ring-1 focus-visible:ring-gold/50 ${
            open ? "flex-row gap-3 pb-2 pt-3 text-left sm:px-4" : "flex-1 justify-center pb-5 pt-6"
          }`}
        >
          <span
            className={`emblem-arcane flex-shrink-0 transition-all duration-300 ${open ? "h-11 w-11" : "h-20 w-20 sm:h-24 sm:w-24"}`}
          >
            <Icon
              className={`relative transition-all duration-300 ${open ? "h-5 w-5" : "h-9 w-9 sm:h-11 sm:w-11"} ${hasNext ? "text-emerald-elixir" : "text-gold"}`}
            />
          </span>
          <span className={`min-w-0 ${open ? "flex-1" : "mt-4"}`}>
            <span
              className={`block font-serif font-semibold leading-tight tracking-wide text-spectral ${open ? "truncate text-sm" : "text-base sm:text-lg"}`}
            >
              {group}
            </span>
            <span className={`mt-1 block ${LABEL}`}>
              {rows.length} {rows.length === 1 ? "module" : "modules"}
            </span>
            {!open && meta.blurb && (
              <span className="mx-auto mt-3 block max-w-[18rem] font-serif text-xs italic leading-snug text-parchment/70 sm:text-sm">
                {meta.blurb}
              </span>
            )}
          </span>
          {open ? (
            <ChevronDown className="h-4 w-4 flex-shrink-0 rotate-180 text-gold/70 transition-transform" />
          ) : (
            <span className="mt-4 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] text-gold/70">
              <span className="[@media(hover:none)]:hidden">Hover to open</span>
              <span className="hidden [@media(hover:none)]:inline">Tap to open</span>
              <ChevronDown className="h-3 w-3" />
            </span>
          )}
        </button>

        {/* The cards inside — revealed when the pillar is open. */}
        {open && (
          <div
            id={id}
            className="animate-card-pop flex flex-col gap-0.5 border-t border-gold/15 px-1.5 pb-2 pt-1.5"
          >
            {rows.map(renderModule)}
          </div>
        )}
      </div>
    );
  };

  return (
    <StudentShell title="Home">
      <PageHeader
        eyebrow="Apprentice's Bench"
        title={`Welcome back, ${name}.`}
        subtitle="AlcheMix's own modules and trials. Your teacher's lessons, notices and assignments live in My Class."
        icon={GraduationCap}
        hideNav
        right={
          stats.length > 0 ? (
            <div className="flex items-center gap-2 text-xs text-parchment/70">
              {stats.map((s, i) => (
                <Fragment key={s.key}>
                  {i > 0 && <span className="text-parchment/30">·</span>}
                  {s.node}
                </Fragment>
              ))}
            </div>
          ) : undefined
        }
      />

      {/* The two halves of the student's world — My Class (the teacher's
          postings) vs AlcheMix (the platform's modules). */}
      <HubTabs active="alchemix" className={profile?.className ?? null} />

      {/* Top band — the continue card (the page's one strong accent) beside
          the class card, one balanced row on wide screens. */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-stretch">
        {nextStep ? (
          <Link
            to={nextStep.to as any}
            data-tour="continue"
            className="group glass relative flex flex-1 items-center gap-4 overflow-hidden rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5"
          >
            {/* Teal wash bleeding in from the left edge + the spine marker,
              matching the rail's current-chapter signature. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 w-48"
              style={{
                background:
                  "linear-gradient(90deg, color-mix(in oklab, var(--color-emerald-elixir) 12%, transparent), transparent)",
              }}
            />
            <span
              aria-hidden
              className="absolute left-0 top-1/2 h-12 w-0.5 -translate-y-1/2 rounded-full"
              style={{
                background:
                  "linear-gradient(180deg, var(--color-emerald-elixir), var(--color-wraith))",
              }}
            />
            <span className="orb-rune orb-rune-active h-12 w-12 text-emerald-elixir">
              <nextStep.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className={LABEL}>Continue your path</p>
              <h2 className="mt-0.5 font-ui text-base font-semibold text-spectral">
                {nextStep.title}
              </h2>
              <p className="mt-0.5 font-serif text-sm text-parchment/70">{nextStep.why}</p>
            </div>
            <span className="flex flex-shrink-0 items-center gap-1.5 text-sm font-semibold text-emerald-elixir">
              Open
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </span>
          </Link>
        ) : (
          <div className="glass flex-1 rounded-2xl p-5">
            <p className={LABEL}>Path complete</p>
            <h2 className="mt-0.5 font-ui text-base font-semibold text-spectral">
              You've walked the whole Guide, {name}.
            </h2>
            <p className="mt-0.5 font-serif text-sm text-parchment/70">
              Every step is done — keep your streak alight, or revisit any module below.
            </p>
          </div>
        )}

        {/* Class enrolment card — the row's quieter right half (opens My Class). */}
        {classId && (
          <Link
            to="/assignments"
            className="glass group relative flex items-center gap-3.5 overflow-hidden rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5 lg:w-72 lg:flex-shrink-0"
          >
            <span
              className={`orb-rune h-11 w-11 ${todo > 0 ? "orb-rune-active text-emerald-elixir" : "text-gold"}`}
            >
              <ClipboardList className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className={LABEL}>Assignments</p>
              <p className="mt-0.5 font-ui text-2xl font-semibold leading-none text-spectral">
                {assigned}
                <span className="ml-1.5 font-serif text-sm font-normal text-parchment/70">
                  assigned
                </span>
              </p>
              <p className="mt-1 font-serif text-sm text-parchment/70">
                {assigned === 0
                  ? "Nothing posted yet."
                  : todo > 0
                    ? `${todo} still to do`
                    : "All done — nice work."}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 flex-shrink-0 text-emerald-elixir transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        )}
        <ClassJoinCard uid={uid} profile={profile} />
      </div>

      {/* The Craft — tiered mastery ladder over the learning modules. */}
      {profile && <CraftBar profile={profile} />}

      {/* Mobile companion notice — capture tools live here; deep study is on the website. */}
      {platform.ready && platform.arCapable && (
        <p className="mb-2 flex items-center gap-2 text-sm text-parchment/70">
          <ScanLine className="h-4 w-4 flex-shrink-0 text-gold" />
          <span>
            You're on the{" "}
            <span className="font-ui font-medium text-spectral">mobile companion</span> — AR Scanner
            and Scavenger Hunt live here; open AlcheMix on a computer for deep study.
          </span>
        </p>
      )}

      {/* Learning chapters — one pillar each; the modules live inside. The
          Arcade stays last, and only while it isn't benched. */}
      <section className="mt-8">
        <SectionRule>The chapters — hover or tap a pillar to open it</SectionRule>
        {/* Three big pillars per row from lg (owner 2026-11-30); two-up on
            phones per the 2026-11-29 instruction. */}
        <div className="grid grid-cols-2 items-start gap-3 sm:gap-4 lg:grid-cols-3">
          {MODULE_GROUPS.map((group) => {
            const rows = MODULES.filter((m) => m.group === group && !hiddenModules.has(m.to));
            if (rows.length === 0) return null;
            return renderPillar(group, rows);
          })}
          {(() => {
            if (ARCADE_HIDDEN) return null;
            const rows = ARCADE.filter((m) => !hiddenModules.has(m.to));
            if (rows.length === 0) return null;
            return renderPillar("The Arcade", rows);
          })()}
        </div>
      </section>
    </StudentShell>
  );
}
