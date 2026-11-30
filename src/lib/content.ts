import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { db } from "./firebase";
import { GLOSSARY, LEXICON, type GlossaryWord, type LexiconEntry } from "./lexicon";

/**
 * Site content — the CMS layer (reviewer, 2026-11-28: "CMS required (CRUD) —
 * halos lahat"). Public marketing copy, the About page, the For-Schools plan
 * tiers and the Lexicon's editable entries live in Firestore `content/{key}`
 * (store D17) and are edited from the super-admin console (/admin → Content).
 *
 * Every page renders from `CONTENT_DEFAULTS` when the doc is missing, so the
 * site is complete with an empty database and the admin only overrides what
 * they change. Reads are public (the marketing pages are signed-out), writes
 * are super-admin only (firestore.rules).
 *
 * Shape rule: each key is ONE doc holding plain JSON (strings + arrays of
 * small objects). Arrays are replaced wholesale on save — there is no partial
 * array merge, so the admin UI always saves the full edited list.
 */

// ── Landing (/) ─────────────────────────────────────────────────────────────
export interface LandingStat {
  n: string;
  label: string;
}
export interface LandingStep {
  title: string;
  body: string;
}
/** One standard or source the chemistry rests on (the landing's trust strip). */
export interface LandingTrustItem {
  /** Short name — "IUPAC", "UN GHS", "DepEd K to 12". */
  label: string;
  body: string;
}
export interface LandingContent {
  heroEyebrow: string;
  /** First line of the headline (plain). */
  heroTitleA: string;
  /** Second line of the headline (plain). */
  heroTitleB: string;
  heroTagline: string;
  primaryCta: string;
  secondaryCta: string;
  heroFootnote: string;
  /** Chapter I — the plain explanation. */
  whatTitle: string;
  whatParagraphs: string[];
  stats: LandingStat[];
  /**
   * Trust strip — the standards and sources behind the chemistry (touch-base
   * 2026-11-17: move the IUPAC-and-sources credibility content from the
   * verbose About page onto the landing).
   */
  trustEyebrow: string;
  trustTitle: string;
  trust: LandingTrustItem[];
  /** Chapter II — the start-to-end journey, in order. */
  journeyTitle: string;
  journeyIntro: string;
  steps: LandingStep[];
  /** The live forge demo's explanation (what the visitor is looking at). */
  forgeTitle: string;
  forgeExplainer: string;
  /** Two doors. */
  studentsTitle: string;
  studentsBlurb: string;
  educatorsTitle: string;
  educatorsBlurb: string;
  /** Closing summons. */
  summonsTitle: string;
  summonsBody: string;
}

// ── About (/about) ──────────────────────────────────────────────────────────
export interface AboutSection {
  id: string;
  /** Short label used as the section's eyebrow, e.g. "What it is". */
  label: string;
  title: string;
  paragraphs: string[];
  /** Optional bullet list rendered after the paragraphs. */
  bullets?: string[];
}
export interface AboutContent {
  heroTitle: string;
  heroTagline: string;
  sections: AboutSection[];
  colophon: {
    proponent: string;
    institution: string;
    adviser: string;
    pilot: string;
  };
  privacyCollected: string[];
  privacyNot: string[];
  privacyNote: string;
}

// ── Plans (/schools) ────────────────────────────────────────────────────────
export interface PlanTier {
  id: string;
  name: string;
  /** Display price, e.g. "₱1,500". Empty = "Ask for a quote". */
  price: string;
  /** e.g. "per class / year", "one-time". */
  period: string;
  blurb: string;
  features: string[];
  highlight?: boolean;
  cta: string;
}
export interface PlansContent {
  eyebrow: string;
  title: string;
  intro: string;
  tiers: PlanTier[];
  /** The physical card-set line under the tiers. */
  cardSetNote: string;
  footnote: string;
  /** Where "Enquire" buttons point (mailto: or a URL). */
  contactHref: string;
  /**
   * The For Schools deck calculator (sections × decks per section). Prices
   * are PHP numbers; `null` = not published yet (the calculator still counts
   * decks and cards, and the quote link carries the numbers).
   */
  calculator: PlansCalculator;
}
export interface PlansCalculator {
  /** Price of one 20-card deck. */
  deckPrice: number | null;
  /** Classroom plan: per section, per school year. */
  classroomPrice: number | null;
  /** School plan: one fee per school, per school year. */
  schoolPrice: number | null;
  /** How many students share one deck — drives the suggested decks per section. */
  studentsPerDeck: number;
  /** Small print under the total. */
  note: string;
}

// ── Lexicon (/lexicon) — editable additions over the built-in entries ───────
export interface LexiconContent {
  /** Admin-authored terms. Same `id` as a built-in entry OVERRIDES it. */
  terms: LexiconEntry[];
  /** Admin-authored grimoire words. Same `word` as a built-in overrides it. */
  glossary: GlossaryWord[];
  /** Built-in term ids the admin has hidden. */
  hiddenTermIds: string[];
  /** Built-in grimoire words the admin has hidden. */
  hiddenWords: string[];
}

export interface ContentMap {
  landing: LandingContent;
  about: AboutContent;
  plans: PlansContent;
  lexicon: LexiconContent;
}
export type ContentKey = keyof ContentMap;
export const CONTENT_KEYS: ContentKey[] = ["landing", "about", "plans", "lexicon"];

export const CONTENT_LABELS: Record<ContentKey, { label: string; hint: string; route: string }> = {
  landing: {
    label: "Landing page",
    hint: "Hero, the five-step journey, the two doors",
    route: "/",
  },
  about: { label: "About page", hint: "Sections, colophon, privacy", route: "/about" },
  plans: { label: "Plans & pricing", hint: "Tiers shown on For Schools", route: "/schools" },
  lexicon: {
    label: "Lexicon",
    hint: "Add or override chemistry terms and grimoire words",
    route: "/lexicon",
  },
};

// ── Defaults — the site as shipped (every page must render from these alone) ─
export const CONTENT_DEFAULTS: ContentMap = {
  landing: {
    heroEyebrow: "✦ The Alchemist's Grimoire ✦",
    heroTitleA: "Where Elements",
    heroTitleB: "Whisper Their Secrets.",
    heroTagline:
      "Real chemistry, bound in a grimoire. Scan the cards, mix the elements, and forge what the old masters only dreamed of.",
    primaryCta: "Begin the Apprenticeship",
    secondaryCta: "See how it works",
    heroFootnote: "Free to explore · No account needed for the elements",
    whatTitle: "What is AlcheMix?",
    whatParagraphs: [
      "AlcheMix is a chemistry learning platform for Grade 8–10 students, wearing the cloak of alchemy. Beneath the robes every number is textbook-true — real bond types, real reactions, real elements.",
      "It starts with a deck of 20 physical trading cards, one per base element — hydrogen to calcium. A phone wakes a card in augmented reality; the website opens the full Grimoire — 20+ simulations, guided lessons and the Compound Codex of everything you have forged.",
      "Teachers hold the other half of the book: a class, the lessons they post, assignments, and a live view of every apprentice's progress.",
    ],
    stats: [
      { n: "20", label: "physical cards" },
      { n: "118", label: "elements chronicled" },
      { n: "20+", label: "learning modules" },
    ],
    trustEyebrow: "Where the chemistry comes from",
    trustTitle: "Real standards, not game numbers.",
    trust: [
      {
        label: "IUPAC",
        body: "Element names, symbols, atomic numbers and masses follow the International Union of Pure and Applied Chemistry — the same standard as every textbook.",
      },
      {
        label: "UN GHS",
        body: "Hazard pictograms use the Globally Harmonised System, the signage students meet in a real laboratory.",
      },
      {
        label: "DepEd K to 12",
        body: "Topics and their order map to the Department of Education's Grade 8–10 science competencies.",
      },
      {
        label: "OECD PISA 2022",
        body: "Why the project exists: only about a quarter of Filipino students reached the baseline for scientific literacy.",
      },
    ],
    journeyTitle: "From the first card to the last trial.",
    journeyIntro:
      "The whole system, start to finish — five steps, in the order a class actually meets them.",
    steps: [
      {
        title: "Get the deck",
        body: "Your school receives the 20-card AlcheMix set — one printed card for each base element, hydrogen to calcium, AR-ready.",
      },
      {
        title: "Join your class",
        body: "Your teacher gives you a school code and a class code. Sign up with both, and the teacher approves you into the class.",
      },
      {
        title: "Scan and study",
        body: "Point a phone at a card and it wakes in 3D. On a computer, open the modules: the periodic table, molecule shapes, gas laws, titration and more.",
      },
      {
        title: "Forge and prove",
        body: "Mix two cards at the forge — real chemistry decides what bonds. Pass each module's trial to earn stars and fill your Codex.",
      },
      {
        title: "Your teacher sees it all",
        body: "Lessons, notices, quizzes and missions arrive in My Class; your teacher's console shows exactly where everyone stands.",
      },
    ],
    forgeTitle: "Try the forge — this is the real engine",
    forgeExplainer:
      "What you're looking at: the same compound engine students use. Pick two base-element cards and press Forge. It weighs valence, charge and electronegativity — a true bond forges a compound card; an impossible pair earns the Alchemist's counsel instead.",
    studentsTitle: "For Apprentices",
    studentsBlurb:
      "Collect the cards, pass the trials, fill your Codex. The element browser is open to everyone — no account needed.",
    educatorsTitle: "For Educators",
    educatorsBlurb:
      "Open a class, post lessons and notices, set quizzes and missions, and watch the whole room learn from one console.",
    summonsTitle: "The Grimoire is waiting.",
    summonsBody:
      "Start with the elements — free, no account. When you're ready, step into the Grimoire and begin forging.",
  },

  about: {
    heroTitle: "About AlcheMix",
    heroTagline: "A printed deck, a phone camera, and real chemistry underneath the fantasy.",
    sections: [
      {
        id: "what",
        label: "What it is",
        title: "What AlcheMix is",
        paragraphs: [
          "AlcheMix is a chemistry learning platform built around printed cards you scan with your phone.",
          "Each card stands for a chemical element. Scanning one opens a companion app where students build atoms, combine elements into real compounds, run guided simulations, and practise with short exercises. Teachers get their own console to set up classes, post lessons and follow how students are doing. It runs in a normal web browser, works on an ordinary phone, and needs no special lab equipment to start.",
          "The alchemy theme — a Grimoire of cards, forging, trials — is deliberately a hook for Grade 8 students, and only a surface. A forged compound is a real compound; the element data is the element data. The theme carries the motivation and never edits the science.",
        ],
      },
      {
        id: "why",
        label: "Why it exists",
        title: "Why it exists",
        paragraphs: [
          "Filipino students are falling behind in science. In the PISA 2022 assessment, only about a quarter reached the baseline the OECD treats as functional scientific literacy — far below the OECD average.",
          "Part of the gap is practical: many schools teach chemistry with no working laboratory equipment, so reactions meant to be seen and handled are only described. AlcheMix exists to let those classrooms see and manipulate chemistry using the phones students already carry.",
        ],
      },
    ],
    colophon: {
      proponent: "Jerlyn C. Dela Cruz · sole proponent",
      institution: "Lyceum of Subic Bay — College of Computer Studies",
      adviser: "Ms. Lucille Macusi-Republo",
      pilot: "Olongapo City National High School",
    },
    privacyCollected: [
      "A name and email to create the account.",
      "Which school and class the student belongs to.",
      "Practice activity and progress within the app.",
      "Photos a student chooses to submit for an activity.",
    ],
    privacyNot: [
      "No selling of student data.",
      "No third-party advertising or ad tracking.",
      "No sharing outside the student's own class and school.",
    ],
    privacyNote:
      "Submitted images live inside the student's own record, visible to that student and their teacher — not in a public bucket anyone can browse. All data handling follows the Philippines' Data Privacy Act of 2012 (Republic Act No. 10173).",
  },

  plans: {
    eyebrow: "Plans",
    title: "Pick the size of your rollout.",
    intro:
      "Every plan includes the full digital platform — all modules, the teacher console and the school admin console. Plans differ in how many teachers and students join, and how many physical card sets ship with it.",
    tiers: [
      {
        id: "classroom",
        name: "Classroom",
        price: "",
        period: "per class · per school year",
        blurb:
          "One teacher, one section. Try AlcheMix with a single class before the whole school commits.",
        features: [
          "1 teacher console · up to 60 students",
          "All 20+ learning modules and trials",
          "Lessons, notices, quizzes and missions",
          "1 physical card set (20 cards)",
        ],
        cta: "Enquire",
      },
      {
        id: "school",
        name: "School",
        price: "",
        period: "per school · per school year",
        blurb: "Every chemistry section in the school, with a school admin console on top.",
        features: [
          "Unlimited teachers and classes",
          "School admin console: teachers, students, analytics, branding",
          "DepEd weighted gradebook with CSV export",
          "1 physical card set per section",
        ],
        highlight: true,
        cta: "Enquire",
      },
      {
        id: "cards",
        name: "Card sets only",
        price: "",
        period: "per 20-card set",
        blurb: "Extra printed decks for a school already on a plan, or a set for the home.",
        features: [
          "20 AR-ready base-element cards",
          "Bulk pricing for whole-school orders",
          "Replacement cards available",
        ],
        cta: "Enquire",
      },
    ],
    cardSetNote:
      "Each physical set holds the 20 base-element cards — the first twenty elements, hydrogen to calcium. The digital platform works fully without them; the cards add the scan-to-reveal layer.",
    footnote:
      "Prices are set per rollout — ask for a quote and we will come back with a figure for your school's size.",
    contactHref: "mailto:hello@alchemix.ph",
    calculator: {
      deckPrice: null,
      classroomPrice: null,
      schoolPrice: null,
      studentsPerDeck: 4,
      note: "The deck and card counts are exact. The peso figure is an estimate from our published prices — your quote confirms it, and bulk orders are discounted.",
    },
  },

  lexicon: {
    terms: [],
    glossary: [],
    hiddenTermIds: [],
    hiddenWords: [],
  },
};

// ── Firestore plumbing ──────────────────────────────────────────────────────
const ref = (key: ContentKey) => doc(db, "content", key);

/** Shallow-merge a stored doc over the defaults — unknown/legacy fields are dropped. */
function mergeContent<K extends ContentKey>(
  key: K,
  stored: Record<string, unknown> | undefined,
): ContentMap[K] {
  const base = CONTENT_DEFAULTS[key] as unknown as Record<string, unknown>;
  if (!stored) return CONTENT_DEFAULTS[key];
  const out: Record<string, unknown> = { ...base };
  for (const k of Object.keys(base)) {
    if (stored[k] !== undefined && stored[k] !== null) out[k] = stored[k];
  }
  return out as unknown as ContentMap[K];
}

/**
 * Live content for one key. `fromDb` tells the admin UI whether the page is
 * running on defaults (nothing saved yet) or on an edited doc.
 */
export function useContent<K extends ContentKey>(
  key: K,
): {
  data: ContentMap[K];
  loading: boolean;
  fromDb: boolean;
} {
  const [data, setData] = useState<ContentMap[K]>(CONTENT_DEFAULTS[key]);
  const [loading, setLoading] = useState(true);
  const [fromDb, setFromDb] = useState(false);

  useEffect(() => {
    setLoading(true);
    return onSnapshot(
      ref(key),
      (snap) => {
        setFromDb(snap.exists());
        setData(
          mergeContent(key, snap.exists() ? (snap.data() as Record<string, unknown>) : undefined),
        );
        setLoading(false);
      },
      (err) => {
        // Fail open on defaults — a read error must never blank a public page.
        console.warn(`content/${key} read failed:`, err);
        setData(CONTENT_DEFAULTS[key]);
        setLoading(false);
      },
    );
  }, [key]);

  return { data, loading, fromDb };
}

/** Save the whole doc for a key (super admin only — see firestore.rules). */
export async function saveContent<K extends ContentKey>(
  key: K,
  data: ContentMap[K],
): Promise<void> {
  await setDoc(ref(key), { ...(data as object), updatedAt: serverTimestamp() });
}

/** Drop the stored doc so the page falls back to CONTENT_DEFAULTS. */
export async function resetContent(key: ContentKey): Promise<void> {
  await deleteDoc(ref(key));
}

// ── Lexicon merge — built-in entries + admin additions/overrides ────────────
export interface MergedLexicon {
  terms: LexiconEntry[];
  glossary: GlossaryWord[];
  /** Ids/words that came from the admin doc (for the admin table's "custom" column). */
  customTermIds: Set<string>;
  customWords: Set<string>;
  loading: boolean;
}

export function mergeLexicon(custom: LexiconContent): Omit<MergedLexicon, "loading"> {
  const hiddenIds = new Set(custom.hiddenTermIds ?? []);
  const hiddenWords = new Set(custom.hiddenWords ?? []);
  const customTermIds = new Set((custom.terms ?? []).map((t) => t.id));
  const customWords = new Set((custom.glossary ?? []).map((g) => g.word));

  const termMap = new Map<string, LexiconEntry>();
  for (const t of LEXICON) if (!hiddenIds.has(t.id)) termMap.set(t.id, t);
  for (const t of custom.terms ?? []) termMap.set(t.id, t);
  const terms = [...termMap.values()].sort((a, b) => a.term.localeCompare(b.term));

  const wordMap = new Map<string, GlossaryWord>();
  for (const g of GLOSSARY) if (!hiddenWords.has(g.word)) wordMap.set(g.word, g);
  for (const g of custom.glossary ?? []) wordMap.set(g.word, g);
  const glossary = [...wordMap.values()].sort((a, b) => a.word.localeCompare(b.word));

  return { terms, glossary, customTermIds, customWords };
}

/** The Lexicon as the public page should render it: built-ins + admin edits. */
export function useLexicon(): MergedLexicon {
  const { data, loading } = useContent("lexicon");
  const merged = useMemo(() => mergeLexicon(data), [data]);
  return { ...merged, loading };
}

/** Slug for a new admin-authored term, derived from its name. */
export function termIdFromName(term: string): string {
  return (
    term
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || `term-${Date.now().toString(36)}`
  );
}
