/**
 * AlcheMix — Firestore + Auth seeder.
 *
 *   npx tsx scripts/seed.ts                # default: 5 schools × 3 teachers × 2 classes,
 *                                          # ~20 students per class (~650 students)
 *   npx tsx scripts/seed.ts --scale small  # 1 school, 2 classes, ~25 students
 *   npx tsx scripts/seed.ts --scale large  # 5 schools × 6 teachers × 3 classes (~3 000)
 *   npx tsx scripts/seed.ts --schools 5 --teachers 1 --classes 1 --students 20
 *                                          # any mix: five classes of 20 = 100 students
 *   npx tsx scripts/seed.ts --wipe         # remove everything this script created
 *   npx tsx scripts/seed.ts --dry-run      # print the plan, write nothing
 *
 * Credentials — a Firebase SERVICE ACCOUNT key (Firebase console → Project
 * settings → Service accounts → "Generate new private key"), found in this
 * order: `--key <path>`, `$GOOGLE_APPLICATION_CREDENTIALS`, then
 * `scripts/serviceAccount.json` / `serviceAccountKey.json` in the project root.
 * The key is git-ignored. Never commit it.
 *
 * What it writes (every doc carries `seed: true` — duels, whose `seed` field is
 * the engine seed, are found by their `seed-duel-…` ids instead; every uid
 * starts with `seed-`, every email ends in `@alchemix-seed.test`, so `--wipe`
 * can find it all again and nothing real is ever touched):
 *   schools, schoolCodes, schoolAdminInvites, teacherInvites, users (school
 *   admins, teachers — approved / pending / rejected — and students with full
 *   progress), verifications, classes (+ roster + requests subcollections, with
 *   quizzes, missions, lessons, notices and a DepEd grading config), duels,
 *   users/{uid}/evidence, auditLog.
 *
 * The data is chemically real: compounds come from the app's own `combine()`
 * engine, duels are simulated with the real duel engine, quizzes are built
 * from the curriculum's concept questions. The generator is seeded, so every
 * run produces the same people and the same codes.
 *
 * All seeded accounts share the password `Seed12345!`. The script prints the
 * logins and writes the full roster to `docs/SEED_DATA.md`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cert, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getAuth, type UserRecord } from "firebase-admin/auth";
import {
  FieldPath,
  Timestamp,
  getFirestore,
  type BulkWriter,
  type DocumentReference,
  type Firestore,
} from "firebase-admin/firestore";
import { BASE_CARDS, combine, type Card } from "../src/lib/cards";
import { forgedFromMix } from "../src/lib/forged";
import { CURRICULUM } from "../src/lib/curriculum";
import {
  applyMove,
  chooseAiMove,
  createDuel,
  seededRng,
  type Difficulty,
  type DuelState,
} from "../src/lib/duel";

// ─────────────────────────────────────────────────────────────────────────────
// CLI
// ─────────────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const opt = (name: string): string | undefined => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};

type Scale = "small" | "medium" | "large";
const SCALE = (opt("scale") ?? "medium") as Scale;
const WIPE = flag("wipe");
const DRY = flag("dry-run");
const KEY_PATH = opt("key");
const SEED = Number(opt("seed") ?? 20261201);

const SCALES: Record<
  Scale,
  {
    schools: number;
    teachersPerSchool: number;
    classesPerTeacher: number;
    studentsPerClass: [number, number];
    unenrolledPerSchool: number;
    freeStudents: number;
  }
> = {
  small: {
    schools: 1,
    teachersPerSchool: 2,
    classesPerTeacher: 1,
    studentsPerClass: [10, 14],
    unenrolledPerSchool: 4,
    freeStudents: 3,
  },
  // Owner, 2026-12-01: "5 schools and 20 students each, 3000 is too much".
  medium: {
    schools: 5,
    teachersPerSchool: 3,
    classesPerTeacher: 2,
    studentsPerClass: [18, 22],
    unenrolledPerSchool: 5,
    freeStudents: 8,
  },
  large: {
    schools: 5,
    teachersPerSchool: 6,
    classesPerTeacher: 3,
    studentsPerClass: [30, 40],
    unenrolledPerSchool: 15,
    freeStudents: 25,
  },
};
if (!SCALES[SCALE]) {
  console.error(`Unknown --scale "${SCALE}". Use small | medium | large.`);
  process.exit(1);
}
// Fine-tuning on top of the scale: --schools 5 --teachers 3 --classes 2 --students 20
{
  const S = SCALES[SCALE];
  const num = (name: string) => (opt(name) !== undefined ? Number(opt(name)) : undefined);
  if (num("schools")) S.schools = num("schools")!;
  if (num("teachers")) S.teachersPerSchool = num("teachers")!;
  if (num("classes")) S.classesPerTeacher = num("classes")!;
  if (num("students")) S.studentsPerClass = [num("students")!, num("students")!];
}

const PASSWORD = "Seed12345!";
const EMAIL_DOMAIN = "alchemix-seed.test";
const UID_PREFIX = "seed-";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ─────────────────────────────────────────────────────────────────────────────
// Deterministic randomness
// ─────────────────────────────────────────────────────────────────────────────
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const rint = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const sample = <T>(arr: readonly T[], n: number): T[] => shuffle(arr).slice(0, Math.max(0, n));
const pad = (n: number, w: number) => String(n).padStart(w, "0");

// Unambiguous join/school-code charset — the same one the app uses.
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const usedCodes = new Set<string>();
function code6(): string {
  for (;;) {
    let out = "";
    for (let i = 0; i < 6; i++) out += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)];
    if (!usedCodes.has(out)) {
      usedCodes.add(out);
      return out;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Time helpers
// ─────────────────────────────────────────────────────────────────────────────
const DAY = 86_400_000;
const NOW = Date.now();
const daysAgo = (d: number) => NOW - d * DAY;
const jitterHours = (ms: number) => ms - rint(0, 14) * 3_600_000;
const ts = (ms: number) => Timestamp.fromMillis(ms);
function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Reference data (copied from the app where the app's module pulls Firebase in)
// ─────────────────────────────────────────────────────────────────────────────
const MODULE_CATALOG = [
  { id: "lab-safety", label: "Lab Safety", practiceKey: "lab-safety" },
  { id: "atomic-builder", label: "Atomic Builder", practiceKey: "atomic-builder" },
  { id: "periodic-table", label: "Periodic Table", practiceKey: "periodic-table" },
  { id: "table-game", label: "Placement Trials", practiceKey: "table-game" },
  { id: "states", label: "States of Matter", practiceKey: "states" },
  { id: "study", label: "The Study", practiceKey: "conceptsReviewed" },
  { id: "molecules", label: "Molecule Shapes", practiceKey: "molecules" },
  { id: "reactions", label: "Reaction Theatre", practiceKey: "reactions" },
  { id: "equation-balancer", label: "Equation Balancer", practiceKey: "equation-balancer" },
  { id: "codex", label: "Compound Codex", practiceKey: "codex" },
  { id: "gas-laws", label: "Gas Laws", practiceKey: "gas-laws" },
  { id: "titration", label: "Titration Lab", practiceKey: "titration" },
  { id: "decay", label: "Radioactive Decay", practiceKey: "decay" },
  { id: "quiz", label: "3D Visual Quiz", practiceKey: "quiz" },
  { id: "starters", label: "Starters for Ten", practiceKey: "starters" },
  { id: "solutions", label: "The Elixir Bench", practiceKey: "solutions" },
  { id: "thermo", label: "Cauldron of Heat", practiceKey: "thermo" },
  { id: "rates", label: "Reaction Rates", practiceKey: "rates" },
  { id: "equilibrium", label: "Equilibrium", practiceKey: "equilibrium" },
  { id: "electro", label: "The Voltaic Forge", practiceKey: "electro" },
  { id: "forces", label: "Invisible Bonds", practiceKey: "forces" },
  { id: "grimoire", label: "The Grimoire (cards)", practiceKey: "grimoire" },
  { id: "identifier", label: "Element Identifier (mobile)", practiceKey: "identifier" },
  { id: "scanner", label: "AR Scanner (mobile)", practiceKey: "scanner" },
] as const;

const TRIAL_IDS = [
  "atomic-builder",
  "electro",
  "equation-balancer",
  "equilibrium",
  "forces",
  "gas-laws",
  "identifier",
  "lab-safety",
  "quiz",
  "rates",
  "solutions",
  "states",
  "thermo",
  "titration",
] as const;

const GRADE_TOPICS = [
  "Atomic Structure",
  "Equation Balancing",
  "Bonding & Cards",
  "Gas Laws",
  "Visual Quiz",
] as const;
type Mastery = "not-started" | "developing" | "proficient" | "mastered";

const SHOP = {
  frame: ["frame-gilded", "frame-emerald", "frame-wraithbound", "frame-crimson", "frame-celestial"],
  title: [
    "title-apprentice-of-ash",
    "title-saltbinder",
    "title-keeper-of-the-codex",
    "title-master-of-trials",
    "title-the-unrusted",
    "title-grand-alchemist",
  ],
  charm: ["charm-alembic", "charm-moonstone", "charm-dragons-ember"],
};

// Household scavenger targets (symbol, name, examples) — mirrors lib/scavenger.ts.
const SCAVENGER = [
  ["Fe", "Iron", ["cutlery", "nails or screws", "a cast-iron pan", "a rusty gate"]],
  ["Al", "Aluminium", ["kitchen foil", "a drink can", "a window frame"]],
  ["Cu", "Copper", ["electrical wire", "a coin", "water pipes"]],
  ["C", "Carbon", ["a pencil tip", "charcoal", "a plastic bottle"]],
  ["Na", "Sodium", ["table salt", "a salty snack label"]],
  ["Cl", "Chlorine", ["table salt", "a bleach bottle", "pool cleaner"]],
  ["Ca", "Calcium", ["a glass of milk", "cheese", "an eggshell", "chalk"]],
  ["O", "Oxygen", ["a glass of water", "a rusty object", "a plant"]],
  ["H", "Hydrogen", ["a glass of water", "soap", "cooking oil"]],
  ["K", "Potassium", ["a banana", "a potato"]],
  ["Mg", "Magnesium", ["spinach", "Epsom salt"]],
  ["S", "Sulfur", ["an egg", "an onion", "a matchbox"]],
  ["Si", "Silicon", ["a glass", "sand", "a phone chip"]],
  ["P", "Phosphorus", ["a matchbox striking strip", "a fertiliser label"]],
] as const;

// Filipino names.
const FIRST_F = [
  "Maria",
  "Angela",
  "Andrea",
  "Nicole",
  "Jasmine",
  "Althea",
  "Samantha",
  "Patricia",
  "Bea",
  "Kyla",
  "Danica",
  "Francine",
  "Ella",
  "Sofia",
  "Isabella",
  "Trisha",
  "Mikaela",
  "Rhea",
  "Lorraine",
  "Janine",
  "Chloe",
  "Alyssa",
  "Jessa",
  "Hannah",
  "Shaina",
  "Princess",
  "Joyce",
  "Aira",
  "Mae",
  "Camille",
  "Ashley",
  "Kristine",
  "Jenny",
  "Lea",
  "Ynez",
  "Dianne",
  "Rica",
];
const FIRST_M = [
  "Juan",
  "Jose",
  "Miguel",
  "Carlo",
  "Paolo",
  "Rafael",
  "Gabriel",
  "Joshua",
  "Kenneth",
  "Mark",
  "John",
  "Adrian",
  "Lance",
  "Renz",
  "Nathaniel",
  "Jericho",
  "Emmanuel",
  "Christian",
  "Jerome",
  "Dominic",
  "Ivan",
  "Luis",
  "Francis",
  "Angelo",
  "Vince",
  "Aldrin",
  "Reynaldo",
  "Elijah",
  "Marco",
  "Kyle",
  "Justin",
  "Daniel",
  "Jomar",
  "Ryan",
  "Rommel",
  "Benedict",
  "Enzo",
];
const LAST = [
  "Santos",
  "Reyes",
  "Cruz",
  "Bautista",
  "Garcia",
  "Mendoza",
  "Torres",
  "Ramos",
  "Gonzales",
  "Flores",
  "Villanueva",
  "Castillo",
  "Fernandez",
  "Dela Cruz",
  "Aquino",
  "Navarro",
  "Domingo",
  "Salazar",
  "Rivera",
  "Pascual",
  "Mercado",
  "Santiago",
  "De Leon",
  "Aguilar",
  "Manalo",
  "Ocampo",
  "Tolentino",
  "Dizon",
  "Lim",
  "Tan",
  "Chua",
  "Sy",
  "Magbanua",
  "Lopez",
  "Soriano",
  "Padilla",
  "Marquez",
  "Abad",
  "Cabrera",
  "Evangelista",
  "Ignacio",
  "Lacson",
  "Macaraeg",
  "Nocon",
];
const SCHOOL_NAMES = [
  { name: "Bagong Silang National High School", brand: "#1d7a5f" },
  { name: "Kalayaan Science High School", brand: "#7c3aed" },
  { name: "St. Agnes Academy of Zambales", brand: "#b91c1c" },
  { name: "Mabini Integrated School", brand: "#b45309" },
  { name: "Sta. Rita Heights National High School", brand: "#0e7490" },
];
const SECTIONS = [
  "Hope",
  "Faith",
  "Charity",
  "Rizal",
  "Mabini",
  "Bonifacio",
  "Sampaguita",
  "Narra",
  "Molave",
  "Jade",
  "Ruby",
  "Emerald",
  "Einstein",
  "Curie",
  "Newton",
  "Dalton",
];

// ─────────────────────────────────────────────────────────────────────────────
// Little content generators
// ─────────────────────────────────────────────────────────────────────────────
function initialsSvg(text: string, bg: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">` +
    `<rect width="320" height="200" fill="${bg}"/>` +
    `<text x="160" y="118" text-anchor="middle" font-family="Georgia,serif" font-size="72" fill="#f8f1dc">${text}</text>` +
    `<text x="160" y="170" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" fill="#f8f1dc" opacity=".7">seed placeholder</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

type Archetype = "star" | "steady" | "struggling" | "dormant" | "new";
function pickArchetype(): Archetype {
  const r = rand();
  if (r < 0.15) return "star";
  if (r < 0.55) return "steady";
  if (r < 0.8) return "struggling";
  if (r < 0.92) return "dormant";
  return "new";
}
// Ability 0..1 — drives scores, stars, mastery.
const ABILITY: Record<Archetype, [number, number]> = {
  star: [0.82, 0.98],
  steady: [0.6, 0.85],
  struggling: [0.3, 0.6],
  dormant: [0.35, 0.7],
  new: [0.4, 0.8],
};
const between = (lo: number, hi: number) => lo + rand() * (hi - lo);

function personName(): { first: string; middle: string; last: string; female: boolean } {
  const female = chance(0.52);
  return {
    first: pick(female ? FIRST_F : FIRST_M),
    middle: pick(LAST),
    last: pick(LAST),
    female,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Plan builders (pure — produce plain objects; Firestore writes come after)
// ─────────────────────────────────────────────────────────────────────────────
interface SchoolPlan {
  id: string;
  name: string;
  code: string;
  brandColor: string;
  adminEmails: string[];
  teacherEmails: string[];
}
interface AccountPlan {
  uid: string;
  email: string;
  displayName: string;
  profile: Record<string, unknown>;
}
interface TeacherPlan extends AccountPlan {
  schoolId: string;
  status: "approved" | "pending" | "rejected";
  name: ReturnType<typeof personName>;
}
interface ClassPlan {
  id: string;
  name: string;
  teacher: TeacherPlan;
  schoolId: string;
  doc: Record<string, unknown>;
  quizzes: { id: string; questions: unknown[]; title: string }[];
  gradeItems: Record<string, { id: string; total: number }[]>; // quarter → items
}
interface StudentPlan extends AccountPlan {
  archetype: Archetype;
  cls: ClassPlan | null;
  roster: Record<string, unknown> | null;
  evidence: Record<string, unknown>[];
  request: ClassPlan | null;
}

const audit: Record<string, unknown>[] = [];
function auditEntry(
  action: string,
  actor: { uid: string; email: string | null; schoolId: string | null },
  target: { type: string; id: string; label?: string },
  details: Record<string, unknown> | undefined,
  at: number,
) {
  audit.push({
    at: ts(at),
    actorUid: actor.uid,
    actorEmail: actor.email,
    schoolId: actor.schoolId,
    action,
    targetType: target.type,
    targetId: target.id,
    targetLabel: target.label ?? null,
    ...(details ? { details } : {}),
    seed: true,
  });
}

function buildQuizzes(classCreatedAt: number, lessons: { id: string }[]): ClassPlan["quizzes"] {
  const topics = sample(CURRICULUM, rint(3, Math.min(5, CURRICULUM.length)));
  return topics.map((t, i) => ({
    id: `qz-seed-${t.id}-${i}`,
    title: `${t.title} — check-up`,
    // About half the quizzes are "built from" one of the class's lessons.
    ...(lessons.length && chance(0.55) ? { lessonId: pick(lessons).id } : {}),
    questions: t.concepts.map((c) => ({
      prompt: c.question.prompt,
      choices: c.question.choices,
      answer: c.question.answer,
      hint: c.question.hint,
    })),
    createdAt: jitterHours(classCreatedAt + (i + 1) * rint(3, 9) * DAY),
  }));
}

function buildMissions(classCreatedAt: number, lessons: { id: string }[]) {
  const n = rint(2, 3);
  const out = [];
  for (let i = 0; i < n; i++) {
    const lessonId = lessons.length && chance(0.6) ? pick(lessons).id : undefined;
    const mods = sample(
      MODULE_CATALOG.filter((m) => !["scanner", "identifier", "grimoire"].includes(m.id)),
      rint(2, 4),
    );
    out.push({
      id: `ms-seed-${i}`,
      title: pick([
        "Week of the Atom",
        "Bonding sprint",
        "Balance three equations",
        "Gas laws tour",
        "Forge five compounds",
        "Lab safety first",
        "Titration practice",
        "Shapes and forces",
      ]),
      note: pick([
        "Finish before Friday's recitation.",
        "Open each module at least once and try the trial.",
        "We'll discuss your results in class on Monday.",
        "Pairs allowed — but each of you must practise on your own account.",
      ]),
      targets: mods.map((m) => ({ moduleId: m.id, label: m.label, practiceKey: m.practiceKey })),
      createdAt: jitterHours(classCreatedAt + (i + 2) * rint(4, 10) * DAY),
      ...(lessonId ? { lessonId } : {}),
    });
  }
  return out;
}

function buildAnnouncements(classCreatedAt: number) {
  const bodies = [
    "Bring your periodic table print-out tomorrow — we'll use it for the placement trials.",
    "Quiz on atomic structure moved to Thursday. Review The Study, topic I.",
    "Card scanning session on Friday: borrow a phone from the ICT lab if you don't have one.",
    "Great forging this week! Six of you reached Apprentice rank. Keep going.",
    "Reminder: your Codex entries count toward Performance Task 2.",
    "No class on Monday (holiday). Starters still count toward your streak!",
    "Submit your scavenger-hunt photos by Sunday night.",
    "The join code was regenerated — ask me for the new one if a classmate still needs it.",
  ];
  const n = rint(3, 6);
  return sample(bodies, n).map((body, i) => ({
    id: `an-seed-${i}`,
    body,
    ...(i === 0 ? { pinned: true } : {}),
    createdAt: jitterHours(classCreatedAt + rint(2, 60) * DAY),
  }));
}

function buildLessons(classCreatedAt: number) {
  const lessons = [
    {
      title: "Lesson 1 — Inside the atom",
      body: "Protons set the identity of an element; neutrons add mass; electrons fill shells from the inside out.\n\nRead pages 12–18 of the module, then build three atoms in the Atomic Builder and note each electron configuration.",
      links: [
        { label: "DepEd Science 8 — Module 3 (PDF)", url: "https://lrmds.deped.gov.ph/" },
        {
          label: "PhET — Build an Atom",
          url: "https://phet.colorado.edu/en/simulations/build-an-atom",
        },
      ],
      moduleIds: ["atomic-builder", "periodic-table"],
    },
    {
      title: "Lesson 2 — Why the table has that shape",
      body: "Groups share valence electrons; periods add a shell. We'll use the placement trials to feel the pattern before we name it.\n\nHomework: place ten elements from memory and screenshot your best time.",
      links: [{ label: "Periodic trends (video)", url: "https://www.youtube.com/" }],
      moduleIds: ["periodic-table", "table-game"],
    },
    {
      title: "Lesson 3 — Ionic vs covalent",
      body: "Metals give, non-metals take; two non-metals share. Scan two cards and watch what the forge says — the refusal is as important as the compound.\n\nForge at least five real compounds and write the bond type of each in your notebook.",
      links: [{ label: "Bonding summary sheet", url: "https://lrmds.deped.gov.ph/" }],
      moduleIds: ["codex", "molecules", "forces"],
    },
    {
      title: "Lesson 4 — Balancing equations",
      body: "Atoms are never created or destroyed in a reaction, so both sides must agree. Start with coefficients on the compound with the most atoms.\n\nDo the six balancer exercises; the trial counts as Written Work 3.",
      links: [
        {
          label: "Balancing worked examples",
          url: "https://phet.colorado.edu/en/simulations/balancing-chemical-equations",
        },
      ],
      moduleIds: ["equation-balancer", "reactions"],
    },
    {
      title: "Lesson 5 — Gases under pressure",
      body: "Boyle, Charles, and the ideal gas law — three views of the same thing. Use the gas-laws bench to change one variable at a time and sketch the curve.",
      links: [{ label: "Gas laws reviewer (PDF)", url: "https://lrmds.deped.gov.ph/" }],
      moduleIds: ["gas-laws", "states"],
    },
  ];
  const n = rint(2, 4);
  return lessons.slice(0, n).map((l, i) => ({
    id: `ls-seed-${i}`,
    ...l,
    ...(i === 0 ? { pinned: true } : {}),
    createdAt: jitterHours(classCreatedAt + (i + 1) * rint(5, 9) * DAY),
    updatedAt: jitterHours(classCreatedAt + (i + 1) * rint(5, 9) * DAY + DAY),
  }));
}

function buildGrading(): { config: Record<string, unknown>; items: ClassPlan["gradeItems"] } {
  const mk = (prefix: string, label: string, total: number, topic?: string, i = 0) => ({
    id: `${prefix}-seed${i}${label.replace(/\W+/g, "").slice(0, 6).toLowerCase()}`,
    label,
    total,
    ...(topic ? { topic } : {}),
  });
  const Q1 = {
    ww: [
      mk("ww", "Quiz 1: Atomic structure", 20, "Atomic Structure", 1),
      mk("ww", "Quiz 2: Periodic trends", 15, "Atomic Structure", 2),
      mk("ww", "Seatwork: Balancing", 10, "Equation Balancing", 3),
    ],
    pt: [
      mk("pt", "Lab: States of matter", 25, "Gas Laws", 1),
      mk("pt", "Model build: Molecules", 30, "Bonding & Cards", 2),
    ],
    qa: [mk("qa", "First Quarter Exam", 50, undefined, 1)],
  };
  const Q2 = {
    ww: [
      mk("ww", "Quiz 3: Bonding", 20, "Bonding & Cards", 4),
      mk("ww", "Quiz 4: Gas laws", 20, "Gas Laws", 5),
    ],
    pt: [mk("pt", "Forge journal", 40, "Bonding & Cards", 3)],
    qa: [mk("qa", "Second Quarter Exam", 50, undefined, 2)],
  };
  const config = {
    weights: { ww: 40, pt: 40, qa: 20 },
    items: { Q1, Q2, Q3: { ww: [], pt: [], qa: [] }, Q4: { ww: [], pt: [], qa: [] } },
  };
  return {
    config,
    items: { Q1: [...Q1.ww, ...Q1.pt, ...Q1.qa], Q2: [...Q2.ww, ...Q2.pt, ...Q2.qa] },
  };
}

// ── Students ─────────────────────────────────────────────────────────────────
let studentCounter = 0;
function buildStudent(
  cls: ClassPlan | null,
  school: SchoolPlan | null,
  request: ClassPlan | null,
): StudentPlan {
  studentCounter += 1;
  const n = personName();
  const archetype: Archetype = cls ? pickArchetype() : chance(0.5) ? "new" : "steady";
  const ability = between(...ABILITY[archetype]);
  const uid = `${UID_PREFIX}s-${pad(studentCounter, 4)}`;
  const email = `student${pad(studentCounter, 4)}@${EMAIL_DOMAIN}`;
  const displayName = `${n.first} ${n.last}`;

  // Timeline
  const joinedAgo = archetype === "new" ? rint(0, 2) : rint(10, 90);
  const createdAt = jitterHours(daysAgo(joinedAgo));
  const lastActiveAgo =
    archetype === "dormant"
      ? rint(10, 40)
      : archetype === "star"
        ? rint(0, 1)
        : archetype === "new"
          ? rint(0, 1)
          : rint(0, 6);
  const lastActive = Math.max(createdAt, jitterHours(daysAgo(lastActiveAgo)));
  const activeDays = Math.max(1, joinedAgo - lastActiveAgo);
  const intensity =
    archetype === "star"
      ? 1
      : archetype === "steady"
        ? 0.6
        : archetype === "struggling"
          ? 0.4
          : archetype === "dormant"
            ? 0.25
            : 0.15;

  // Practice counters
  const practice: Record<string, unknown> = {};
  const touched = sample(
    MODULE_CATALOG,
    Math.round(MODULE_CATALOG.length * intensity * between(0.5, 1)),
  );
  for (const m of touched)
    practice[m.practiceKey] = rint(1, Math.max(1, Math.round(activeDays * intensity * 0.6)));
  practice.lastActiveAt = ts(lastActive);

  // Cards + compounds — from the real engine
  const nCards = Math.round(20 * intensity * between(0.4, 1));
  const cards = sample(BASE_CARDS, nCards);
  const grimoire = cards.map((c) => c.symbol);
  const grimoireScans: Record<string, Timestamp> = {};
  for (const s of grimoire) grimoireScans[s] = ts(between(createdAt, lastActive));
  const compounds: string[] = [];
  const forged: string[] = [];
  const forgedAt: Record<string, Timestamp> = {};
  if (cards.length >= 2) {
    const tries = Math.round(nCards * intensity * 2.5);
    for (let i = 0; i < tries; i++) {
      const [a, b] = sample(cards, 2) as [Card, Card];
      const mix = combine(a, b);
      if (!mix.valid || !mix.formula || compounds.includes(mix.formula)) continue;
      compounds.push(mix.formula);
      const f = forgedFromMix(mix);
      if (f) {
        forged.push(f.id);
        forgedAt[f.id] = ts(between(grimoireScans[a.symbol].toMillis(), lastActive));
      }
    }
  }
  if (compounds.length) practice.codex = (practice.codex as number | undefined) ?? rint(1, 6);

  // Trials
  const trials: Record<string, unknown> = {};
  for (const id of sample(TRIAL_IDS, Math.round(TRIAL_IDS.length * intensity * between(0.5, 1)))) {
    const outOf = 10;
    const best = Math.min(
      outOf,
      Math.round(outOf * between(Math.max(0.1, ability - 0.3), Math.min(1, ability + 0.1))),
    );
    const stars = best >= 9 ? 3 : best >= 7 ? 2 : best >= 4 ? 1 : 0;
    trials[id] = { best, outOf, stars, timeSec: rint(40, 240), plays: rint(1, 8) };
    practice[`${id}-trial`] = (trials[id] as { plays: number }).plays;
  }
  const trialStars = Object.values(trials).reduce<number>(
    (acc, t) => acc + (t as { stars: number }).stars,
    0,
  );

  // Starters
  const streakCount = archetype === "dormant" ? 0 : Math.round(rint(0, 14) * intensity);
  const starterHistory = [];
  const runs = Math.min(60, Math.round(activeDays * intensity * 0.5));
  for (let i = 0; i < runs; i++) {
    const day = dayKey(lastActive - i * DAY);
    const qs = sample(
      CURRICULUM.flatMap((t) => t.concepts),
      5,
    ).map((c) => {
      const wasCorrect = chance(ability);
      const correct = c.question.choices[c.question.answer];
      const wrong = c.question.choices.filter((x) => x !== correct);
      return {
        prompt: c.question.prompt,
        correct,
        picked: wasCorrect ? correct : pick(wrong),
        wasCorrect,
      };
    });
    starterHistory.push({
      day,
      score: qs.filter((q) => q.wasCorrect).length,
      outOf: 5,
      source: chance(0.7) ? "gemini" : "fallback",
      questions: qs,
    });
  }
  if (runs) practice.starters = runs;

  // Learning path + spaced reviews
  const pathProgress: Record<string, unknown> = {};
  const reviews: Record<string, unknown> = {};
  const topicsReached = Math.min(
    CURRICULUM.length,
    Math.round(CURRICULUM.length * intensity * between(0.5, 1.2)),
  );
  for (let i = 0; i < topicsReached; i++) {
    const t = CURRICULUM[i];
    const last = i === topicsReached - 1;
    const stage = !last ? "done" : pick(["learn", "practise", "assess"] as const);
    pathProgress[t.id] =
      stage === "done" || stage === "assess"
        ? { stage, best: Math.round(t.concepts.length * between(Math.max(0.3, ability - 0.2), 1)) }
        : { stage };
    for (const c of t.concepts) {
      const reps = rint(0, 6);
      const lapses = archetype === "struggling" ? rint(0, 4) : rint(0, 1);
      const intervalDays = reps === 0 ? 0 : reps === 1 ? 1 : reps === 2 ? 3 : rint(4, 21);
      reviews[c.id] = {
        ease: Number(between(1.7, 2.8).toFixed(2)),
        intervalDays,
        dueAt: lastActive + (chance(0.35) ? -rint(1, 5) : rint(1, intervalDays || 1)) * DAY,
        reps,
        lapses,
      };
    }
  }
  if (Object.keys(reviews).length) practice.conceptsReviewed = rint(3, 40);

  // Aurum, shop, duels vs the AI
  const duelRecord: Record<string, { wins: number; losses: number }> = {};
  let duelPlays = 0;
  for (const d of ["easy", "medium", "hard"] as const) {
    if (!chance(intensity + 0.2)) continue;
    const wins = Math.round(rint(0, 8) * ability);
    const losses = rint(0, 6);
    if (wins + losses === 0) continue;
    duelRecord[d] = { wins, losses };
    duelPlays += wins + losses;
  }
  if (duelPlays) practice.duel = duelPlays;
  const earned =
    trialStars * 5 +
    runs * 4 +
    (duelRecord.easy?.wins ?? 0) * 10 +
    (duelRecord.medium?.wins ?? 0) * 20 +
    (duelRecord.hard?.wins ?? 0) * 40;
  const inventory: string[] = [];
  const equipped: Record<string, string> = {};
  let spent = 0;
  if (earned > 120 && chance(0.7)) {
    const it = pick(SHOP.frame);
    inventory.push(it);
    equipped.frame = it;
    spent += 60;
  }
  if (earned > 250 && chance(0.6)) {
    const it = pick(SHOP.title);
    inventory.push(it);
    equipped.title = it;
    spent += 90;
  }
  if (earned > 400 && chance(0.5)) {
    const it = pick(SHOP.charm);
    inventory.push(it);
    equipped.charm = it;
    spent += 120;
  }
  const aurum = Math.max(0, earned - spent);

  // Daily drops
  const dropVessels: Record<string, unknown> = {};
  if (practice["atomic-builder"])
    dropVessels.atomic = { drops: rint(1, 20), lastDay: dayKey(lastActive) };
  if (practice.molecules)
    dropVessels.molecules = { drops: rint(1, 20), lastDay: dayKey(lastActive - rint(0, 3) * DAY) };

  // Craft ladder (mirror of lib/craft.ts)
  const mastered: string[] = [];
  for (const id of [
    "lab-safety",
    "atomic-builder",
    "states",
    "forces",
    "equation-balancer",
    "gas-laws",
    "solutions",
    "thermo",
    "rates",
    "equilibrium",
    "electro",
    "titration",
    "quiz",
    "identifier",
  ])
    if (((trials[id] as { stars?: number } | undefined)?.stars ?? 0) >= 2) mastered.push(id);
  if (
    Object.values(pathProgress).filter((p) => (p as { stage: string }).stage === "done").length >= 3
  )
    mastered.push("study");
  if (compounds.length >= 5) mastered.push("codex");
  const tierAt = [0, 1, 3, 6, 10, 16];
  let tier = 0;
  for (let i = 0; i < tierAt.length; i++) if (mastered.length >= tierAt[i]) tier = i;

  // Class-linked: assignments, teacher grades, weighted scores
  const assignmentResults: Record<string, { score: number; outOf: number }> = {};
  const grades: Record<string, unknown> = {};
  const mastery: Record<string, Mastery> = {};
  const weightedScores: Record<string, Record<string, Record<string, number>>> = {};
  if (cls && archetype !== "new") {
    for (const q of cls.quizzes) {
      if (!chance(intensity + 0.3)) continue;
      const outOf = q.questions.length;
      assignmentResults[q.id] = {
        score: Math.round(outOf * between(Math.max(0, ability - 0.3), Math.min(1, ability + 0.1))),
        outOf,
      };
    }
    if (Object.keys(assignmentResults).length)
      practice.assignments = Object.keys(assignmentResults).length;
    if (chance(0.75)) {
      for (const topic of sample(GRADE_TOPICS, rint(2, 5))) {
        const outOf = pick([10, 20, 25, 50]);
        const score = Math.round(
          outOf * between(Math.max(0.2, ability - 0.25), Math.min(1, ability + 0.1)),
        );
        const pct = score / outOf;
        grades[topic] = {
          score,
          outOf,
          ...(chance(0.4)
            ? {
                feedback: pick([
                  "Good effort — review the hints.",
                  "Excellent work.",
                  "Needs more practice on this topic.",
                  "Big improvement from last time.",
                ]),
              }
            : {}),
        };
        mastery[topic] =
          pct >= 0.9
            ? "mastered"
            : pct >= 0.7
              ? "proficient"
              : pct >= 0.4
                ? "developing"
                : "not-started";
      }
    }
    const ws: Record<string, Record<string, number>> = {};
    ws.Q1 = {};
    for (const it of cls.gradeItems.Q1)
      ws.Q1[it.id] = Math.round(
        it.total * between(Math.max(0.25, ability - 0.25), Math.min(1, ability + 0.08)),
      );
    if (chance(0.7)) {
      ws.Q2 = {};
      for (const it of cls.gradeItems.Q2.slice(0, rint(1, 2)))
        ws.Q2[it.id] = Math.round(
          it.total * between(Math.max(0.25, ability - 0.25), Math.min(1, ability + 0.08)),
        );
    }
    weightedScores[cls.id] = ws;
  }

  // Scavenger evidence
  const evidence: Record<string, unknown>[] = [];
  const nEv =
    archetype === "new" || archetype === "dormant"
      ? rint(0, 1)
      : Math.round(rint(0, 5) * intensity);
  for (let i = 0; i < nEv; i++) {
    const [sym, name, examples] = pick(SCAVENGER);
    const correct = chance(0.8);
    const source = chance(0.75) ? "gemini" : "fallback";
    evidence.push({
      element: sym,
      elementName: name,
      question: `Find something at home that contains ${name} (${sym}).`,
      answer: pick(examples),
      image: initialsSvg(sym, "#2a3340"),
      correct,
      confidence: Number(between(correct ? 0.62 : 0.3, correct ? 0.98 : 0.6).toFixed(2)),
      feedback: correct
        ? `Yes — ${pick(examples)} really does contain ${name.toLowerCase()}.`
        : `Not convincing — try ${pick(examples)} instead.`,
      needsManualReview: source === "fallback" && chance(0.6),
      source,
      createdAt: ts(between(createdAt, lastActive)),
      seed: true,
    });
  }
  if (evidence.length) {
    practice.scavenger = evidence.length;
    practice.scavengerVerified = evidence.filter((e) => e.correct).length;
  }

  const profile: Record<string, unknown> = {
    uid,
    email,
    displayName,
    firstName: n.first,
    middleName: n.middle,
    lastName: n.last,
    ...(school ? { schoolName: school.name } : {}),
    photoURL: null,
    role: "student",
    ...(school ? { schoolId: school.id } : {}),
    ...(cls ? { classId: cls.id, className: cls.name } : {}),
    ...(request
      ? { pendingClassId: request.id, pendingClassName: request.name }
      : { pendingClassId: null, pendingClassName: null }),
    createdAt: ts(createdAt),
    lastLoginAt: ts(lastActive),
    grades,
    mastery,
    practice,
    ...(Object.keys(weightedScores).length ? { weightedScores } : {}),
    grimoire,
    grimoireScans,
    compounds,
    forged,
    forgedAt,
    badges: grimoire.length >= 5 ? ["ar-alchemist"] : [],
    pathProgress,
    reviews,
    trials,
    aurum,
    starterStreak: {
      count: streakCount,
      lastDay: dayKey(lastActive),
      best: Math.max(streakCount, rint(0, 20)),
    },
    starterHistory,
    dropVessels,
    inventory,
    equipped,
    duelRecord,
    assignmentResults,
    walkthroughDone: archetype !== "new",
    craft: { mastered, count: mastered.length, tier },
    seed: true,
  };

  const roster = cls
    ? {
        uid,
        name: displayName,
        email,
        joinedAt: ts(createdAt + rint(1, 48) * 3_600_000),
        displayName,
        stars: trialStars,
        aurum,
        duelWins: Object.values(duelRecord).reduce((s, d) => s + d.wins, 0),
        compounds: compounds.length,
        streak: streakCount,
        statsAt: ts(lastActive),
      }
    : null;

  return { uid, email, displayName, profile, archetype, cls, roster, evidence, request };
}

// ─────────────────────────────────────────────────────────────────────────────
// Build the whole plan
// ─────────────────────────────────────────────────────────────────────────────
interface Plan {
  schools: SchoolPlan[];
  admins: (AccountPlan & { schoolId: string })[];
  teachers: TeacherPlan[];
  verifications: Record<string, unknown>[];
  classes: ClassPlan[];
  students: StudentPlan[];
  duels: Record<string, unknown>[];
  superUid: string;
}

function buildPlan(superUid: string, superEmail: string | null): Plan {
  const S = SCALES[SCALE];
  const schools: SchoolPlan[] = [];
  const admins: Plan["admins"] = [];
  const teachers: TeacherPlan[] = [];
  const verifications: Record<string, unknown>[] = [];
  const classes: ClassPlan[] = [];
  const students: StudentPlan[] = [];
  const duels: Record<string, unknown>[] = [];
  const superActor = { uid: superUid, email: superEmail, schoolId: null };

  let teacherCounter = 0;
  for (let si = 0; si < S.schools; si++) {
    const meta = SCHOOL_NAMES[si % SCHOOL_NAMES.length];
    const school: SchoolPlan = {
      id: `${UID_PREFIX}sch-${si + 1}`,
      name: meta.name,
      code: code6(),
      brandColor: meta.brand,
      adminEmails: [],
      teacherEmails: [],
    };
    schools.push(school);
    const schoolCreatedAt = jitterHours(daysAgo(rint(95, 130)));
    auditEntry(
      "school.create",
      superActor,
      { type: "school", id: school.id, label: school.name },
      { code: school.code },
      schoolCreatedAt,
    );

    // School admin
    const an = personName();
    const aUid = `${UID_PREFIX}a-${si + 1}`;
    const aEmail = `schooladmin${si + 1}@${EMAIL_DOMAIN}`;
    school.adminEmails.push(aEmail);
    admins.push({
      uid: aUid,
      email: aEmail,
      displayName: `${an.first} ${an.last}`,
      schoolId: school.id,
      profile: {
        uid: aUid,
        email: aEmail,
        displayName: `${an.first} ${an.last}`,
        firstName: an.first,
        lastName: an.last,
        photoURL: null,
        role: "school_admin",
        schoolId: school.id,
        createdAt: ts(schoolCreatedAt + 3_600_000),
        lastLoginAt: ts(daysAgo(rint(0, 5))),
        grades: {},
        mastery: {},
        practice: {},
        seed: true,
      },
    });
    auditEntry(
      "schoolAdmin.create",
      superActor,
      { type: "user", id: aUid, label: aEmail },
      { schoolId: school.id },
      schoolCreatedAt + 3_600_000,
    );
    const adminActor = { uid: aUid, email: aEmail, schoolId: school.id };

    // Teachers: the approved ones, plus one pending (and, in the 3rd school, one rejected)
    const extra: ("pending" | "rejected")[] = si === 2 ? ["pending", "rejected"] : ["pending"];
    const statuses: TeacherPlan["status"][] = [
      ...Array(S.teachersPerSchool).fill("approved"),
      ...extra,
    ];
    for (const status of statuses) {
      teacherCounter += 1;
      const tn = personName();
      const uid = `${UID_PREFIX}t-${pad(teacherCounter, 2)}`;
      const email = `teacher${pad(teacherCounter, 2)}@${EMAIL_DOMAIN}`;
      const displayName = `${tn.first} ${tn.last}`;
      const createdAt = jitterHours(daysAgo(rint(60, 94)));
      school.teacherEmails.push(email);
      const t: TeacherPlan = {
        uid,
        email,
        displayName,
        schoolId: school.id,
        status,
        name: tn,
        profile: {
          uid,
          email,
          displayName,
          firstName: tn.first,
          lastName: tn.last,
          role: "teacher",
          status,
          schoolId: school.id,
          schoolCode: school.code,
          photoURL: null,
          createdAt: ts(createdAt),
          lastLoginAt: ts(status === "approved" ? daysAgo(rint(0, 4)) : daysAgo(rint(1, 12))),
          grades: {},
          mastery: {},
          practice: {},
          seed: true,
        },
      };
      teachers.push(t);
      auditEntry(
        "teacher.create",
        adminActor,
        { type: "user", id: uid, label: email },
        { schoolId: school.id },
        createdAt,
      );
      if (status !== "approved") {
        verifications.push({
          uid,
          name: displayName,
          email,
          idImage: initialsSvg(`${tn.first[0]}${tn.last[0]}`, "#3b2f5c"),
          selfie: initialsSvg(`${tn.first[0]}${tn.last[0]}`, "#1f4d3a"),
          faceMatch: Number(between(0.55, 0.9).toFixed(2)),
          faceMatched: true,
          status: status === "pending" ? "submitted" : "rejected",
          submittedAt: ts(createdAt + DAY),
          ...(status === "rejected" ? { reviewedAt: ts(createdAt + 3 * DAY) } : {}),
          seed: true,
        });
        if (status === "rejected")
          auditEntry(
            "verification.reject",
            adminActor,
            { type: "verification", id: uid, label: email },
            undefined,
            createdAt + 3 * DAY,
          );
        continue;
      }

      // Classes
      const nClasses = S.classesPerTeacher + (chance(0.3) ? 1 : 0);
      for (let ci = 0; ci < nClasses; ci++) {
        const id = code6();
        const grade = pick([8, 9, 10]);
        const name = `Grade ${grade} - ${pick(SECTIONS)}`;
        const classCreatedAt = jitterHours(daysAgo(rint(25, 58)));
        const archived = ci === nClasses - 1 && nClasses > S.classesPerTeacher; // the extra one is archived
        const regenerated = chance(0.25);
        const joinCode = regenerated ? code6() : id;
        const expired = chance(0.12);
        const grading = buildGrading();
        const lessons = buildLessons(classCreatedAt);
        const quizzes = buildQuizzes(classCreatedAt, lessons);
        const cls: ClassPlan = {
          id,
          name,
          teacher: t,
          schoolId: school.id,
          quizzes,
          gradeItems: grading.items,
          doc: {
            name,
            teacherId: uid,
            teacherName: displayName,
            createdAt: ts(classCreatedAt),
            joinCode,
            joinCodeExpiresAt: ts(expired ? daysAgo(rint(1, 10)) : NOW + rint(5, 30) * DAY),
            archived,
            schoolId: school.id,
            quizzes,
            missions: buildMissions(classCreatedAt, lessons),
            announcements: buildAnnouncements(classCreatedAt),
            lessons,
            grading: grading.config,
            seed: true,
          },
        };
        classes.push(cls);
        auditEntry(
          "class.create",
          { uid, email, schoolId: school.id },
          { type: "class", id, label: name },
          { code: id },
          classCreatedAt,
        );
        if (archived)
          auditEntry(
            "class.archive",
            { uid, email, schoolId: school.id },
            { type: "class", id, label: name },
            undefined,
            classCreatedAt + 20 * DAY,
          );

        // Students
        const n = archived ? rint(6, 12) : rint(...S.studentsPerClass);
        const members: StudentPlan[] = [];
        for (let k = 0; k < n; k++) {
          const s = buildStudent(cls, school, null);
          students.push(s);
          members.push(s);
        }

        // Class duels — simulated with the real engine
        if (!archived && members.length >= 4) {
          const nDuels = rint(3, 7);
          for (let d = 0; d < nDuels; d++) {
            const [a, b] = sample(
              members.filter((m) => m.archetype !== "new"),
              2,
            );
            if (!a || !b) break;
            const seedN = rint(1, 2_000_000_000);
            const drafted = chance(0.4) ? sample(BASE_CARDS, 4).map((c) => c.symbol) : undefined;
            let state: DuelState = createDuel(seededRng(seedN), drafted);
            const status = pick(["done", "done", "done", "active", "active", "pending"] as const);
            if (status !== "pending") {
              const rng = seededRng(seedN + 7);
              const limit = status === "done" ? 400 : rint(2, 9);
              let moves = 0;
              while (state.winner === null && moves++ < limit) {
                const diff: Difficulty = pick(["easy", "medium", "hard"]);
                state = applyMove(state, chooseAiMove(state, diff, rng));
              }
            }
            const finished = state.winner !== null;
            const at = between(classCreatedAt + 3 * DAY, NOW);
            duels.push({
              players: [a.uid, b.uid],
              names: [a.displayName, b.displayName],
              classId: id,
              seed: seedN,
              ...(drafted ? { draft0: drafted } : {}),
              draft1: null,
              state,
              status: finished ? "done" : status,
              ...(finished ? { winnerUid: state.winner === 0 ? a.uid : b.uid } : {}),
              createdAt: ts(at),
              updatedAt: ts(at + rint(1, 72) * 3_600_000),
              // (no `seed: true` here — the app's DuelDoc already uses `seed` for
              // the engine seed; the wipe finds duels by their `seed-duel-…` id.)
            });
          }
        }
      }
    }

    // Unenrolled students of this school: some with pending join requests
    const openClasses = classes.filter((c) => c.schoolId === school.id && !c.doc.archived);
    for (let k = 0; k < S.unenrolledPerSchool; k++) {
      const req = openClasses.length && chance(0.6) ? pick(openClasses) : null;
      students.push(buildStudent(null, school, req));
    }
  }

  // Students with no school at all (self-registered at /signup)
  for (let k = 0; k < S.freeStudents; k++) students.push(buildStudent(null, null, null));

  return { schools, admins, teachers, verifications, classes, students, duels, superUid };
}

// ─────────────────────────────────────────────────────────────────────────────
// Firebase
// ─────────────────────────────────────────────────────────────────────────────
function findKey(): string {
  const candidates = [
    KEY_PATH,
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.join(ROOT, "scripts", "serviceAccount.json"),
    path.join(ROOT, "serviceAccount.json"),
    path.join(ROOT, "serviceAccountKey.json"),
  ].filter(Boolean) as string[];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  console.error(
    "\nNo service-account key found.\n" +
      "  Firebase console → Project settings → Service accounts → Generate new private key,\n" +
      "  save it as scripts/serviceAccount.json (git-ignored), or pass --key <path>.\n",
  );
  process.exit(1);
}

function connect(): { db: Firestore; auth: ReturnType<typeof getAuth>; projectId: string } {
  const keyPath = findKey();
  const sa = JSON.parse(fs.readFileSync(keyPath, "utf8")) as ServiceAccount & {
    project_id?: string;
  };
  const projectId = sa.projectId ?? sa.project_id ?? "?";
  initializeApp({ credential: cert(sa), projectId });
  const db = getFirestore();
  db.settings({ ignoreUndefinedProperties: true });
  return { db, auth: getAuth(), projectId };
}

async function withRetry<T>(fn: () => Promise<T>, label: string, tries = 6): Promise<T> {
  let delay = 500;
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      const retriable = /quota|too-many|unavailable|deadline|internal|ECONNRESET|ETIMEDOUT/i.test(
        code + String(err),
      );
      if (!retriable || i >= tries) throw err;
      await new Promise((r) => setTimeout(r, delay));
      delay = Math.min(delay * 2, 8000);
      if (i === 2) console.log(`  … retrying ${label}`);
    }
  }
}

async function pool<T>(
  items: T[],
  size: number,
  fn: (item: T, i: number) => Promise<void>,
  onTick?: (done: number) => void,
) {
  let next = 0,
    done = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      await fn(items[i], i);
      done++;
      onTick?.(done);
    }
  });
  await Promise.all(workers);
}

async function upsertAuthUser(auth: ReturnType<typeof getAuth>, a: AccountPlan): Promise<void> {
  const props = {
    email: a.email,
    password: PASSWORD,
    displayName: a.displayName,
    emailVerified: true,
  };
  await withRetry(async () => {
    try {
      await auth.createUser({ uid: a.uid, ...props });
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "auth/uid-already-exists") {
        await auth.updateUser(a.uid, props);
      } else if (code === "auth/email-already-exists") {
        const existing: UserRecord = await auth.getUserByEmail(a.email);
        if (existing.uid !== a.uid) {
          await auth.deleteUser(existing.uid);
          await auth.createUser({ uid: a.uid, ...props });
        }
      } else throw err;
    }
  }, a.email);
}

function progress(label: string) {
  let last = -1;
  return (done: number, total: number) => {
    const pct = Math.floor((done / total) * 20);
    if (pct !== last || done === total) {
      last = pct;
      process.stdout.write(`\r  ${label}: ${done}/${total}`);
      if (done === total) process.stdout.write("\n");
    }
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Seed
// ─────────────────────────────────────────────────────────────────────────────
async function seed() {
  const { db, auth, projectId } = DRY
    ? ({ db: null, auth: null, projectId: "(dry run)" } as never)
    : connect();
  console.log(
    `\nAlcheMix seeder — scale "${SCALE}", seed ${SEED}, project ${projectId}${DRY ? " — DRY RUN" : ""}\n`,
  );

  // The real super admin (actor on school-level audit rows), if it exists.
  let superUid = "seed-superadmin";
  let superEmail: string | null = "superadmin@gmail.com";
  if (!DRY) {
    try {
      const u = await auth.getUserByEmail("superadmin@gmail.com");
      superUid = u.uid;
    } catch {
      superEmail = null;
    }
  }
  const plan = buildPlan(superUid, superEmail);
  const accounts: AccountPlan[] = [...plan.admins, ...plan.teachers, ...plan.students];
  const byType = (t: Archetype) => plan.students.filter((s) => s.archetype === t && s.cls).length;

  console.log(
    [
      `  schools             ${plan.schools.length}`,
      `  school admins       ${plan.admins.length}`,
      `  teachers            ${plan.teachers.length} (${plan.teachers.filter((t) => t.status === "approved").length} approved, ${plan.verifications.length} with a verification doc)`,
      `  classes             ${plan.classes.length} (${plan.classes.filter((c) => c.doc.archived).length} archived)`,
      `  students            ${plan.students.length} — enrolled ${plan.students.filter((s) => s.cls).length}, pending request ${plan.students.filter((s) => s.request).length}, unattached ${plan.students.filter((s) => !s.cls && !s.request).length}`,
      `    by archetype      star ${byType("star")} · steady ${byType("steady")} · struggling ${byType("struggling")} · dormant ${byType("dormant")} · new ${byType("new")}`,
      `  quizzes / missions  ${plan.classes.reduce((n, c) => n + c.quizzes.length, 0)} / ${plan.classes.reduce((n, c) => n + (c.doc.missions as unknown[]).length, 0)}`,
      `  lessons / notices   ${plan.classes.reduce((n, c) => n + (c.doc.lessons as unknown[]).length, 0)} / ${plan.classes.reduce((n, c) => n + (c.doc.announcements as unknown[]).length, 0)}`,
      `  class duels         ${plan.duels.length}`,
      `  scavenger evidence  ${plan.students.reduce((n, s) => n + s.evidence.length, 0)}`,
      `  audit entries       ${audit.length}`,
      `  auth accounts       ${accounts.length}`,
    ].join("\n"),
  );
  writeRosterDoc(plan);
  if (DRY) {
    console.log("\nDry run — nothing written. docs/SEED_DATA.md shows what would be created.\n");
    return;
  }

  // 1 ── Auth accounts
  console.log("\n1/4  Auth accounts");
  const tick = progress("accounts");
  await pool(
    accounts,
    6,
    (a) => upsertAuthUser(auth, a),
    (d) => tick(d, accounts.length),
  );

  // 2 ── Tenancy docs
  console.log("2/4  Schools, codes, invites");
  let w = db.bulkWriter();
  w.onWriteError((err) => err.failedAttempts < 5);
  for (const s of plan.schools) {
    w.set(db.doc(`schools/${s.id}`), {
      name: s.name,
      code: s.code,
      logoUrl: null,
      brandColor: s.brandColor,
      adminEmails: s.adminEmails,
      teacherEmails: s.teacherEmails,
      createdBy: plan.superUid,
      active: true,
      createdAt: ts(daysAgo(100)),
      seed: true,
    });
    w.set(db.doc(`schoolCodes/${s.code}`), {
      schoolId: s.id,
      name: s.name,
      logoUrl: null,
      brandColor: s.brandColor,
      updatedAt: ts(NOW),
      seed: true,
    });
    for (const e of s.adminEmails)
      w.set(db.doc(`schoolAdminInvites/${e}`), {
        email: e,
        schoolId: s.id,
        createdAt: ts(daysAgo(100)),
        seed: true,
      });
    for (const e of s.teacherEmails)
      w.set(db.doc(`teacherInvites/${e}`), {
        email: e,
        schoolId: s.id,
        createdAt: ts(daysAgo(90)),
        seed: true,
      });
  }
  for (const a of plan.admins) w.set(db.doc(`users/${a.uid}`), a.profile);
  for (const t of plan.teachers) w.set(db.doc(`users/${t.uid}`), t.profile);
  for (const v of plan.verifications) w.set(db.doc(`verifications/${v.uid as string}`), v);
  await w.close();

  // 3 ── Classes + students
  console.log("3/4  Classes, students, rosters, requests, evidence");
  w = db.bulkWriter();
  w.onWriteError((err) => err.failedAttempts < 5);
  let n = 0;
  const total = plan.classes.length + plan.students.length;
  const tick3 = progress("docs");
  for (const c of plan.classes) {
    w.set(db.doc(`classes/${c.id}`), c.doc);
    tick3(++n, total);
  }
  for (const s of plan.students) {
    w.set(db.doc(`users/${s.uid}`), s.profile);
    if (s.cls && s.roster) w.set(db.doc(`classes/${s.cls.id}/roster/${s.uid}`), s.roster);
    if (s.request)
      w.set(db.doc(`classes/${s.request.id}/requests/${s.uid}`), {
        uid: s.uid,
        name: s.displayName,
        email: s.email,
        requestedAt: ts(daysAgo(rint(0, 6))),
        seed: true,
      });
    s.evidence.forEach((e, i) => w.set(db.doc(`users/${s.uid}/evidence/seed-ev-${i}`), e));
    tick3(++n, total);
  }
  await w.close();

  // 4 ── Duels + audit log
  console.log("4/4  Duels, audit log");
  w = db.bulkWriter();
  w.onWriteError((err) => err.failedAttempts < 5);
  plan.duels.forEach((d, i) => w.set(db.doc(`duels/seed-duel-${pad(i + 1, 4)}`), d));
  audit.forEach((a, i) => w.set(db.doc(`auditLog/seed-audit-${pad(i + 1, 4)}`), a));
  await w.close();

  console.log("\nDone. Logins (password for every seeded account: " + PASSWORD + ")\n");
  for (const s of plan.schools) {
    const admin = plan.admins.find((a) => a.schoolId === s.id)!;
    console.log(`  ${s.name}  — school code ${s.code}`);
    console.log(`    school admin  ${admin.email}   (/school/signin)`);
    for (const t of plan.teachers.filter((t) => t.schoolId === s.id)) {
      const cls = plan.classes.filter((c) => c.teacher.uid === t.uid);
      console.log(
        `    teacher       ${t.email}   ${t.status.padEnd(8)} ${cls.map((c) => `${c.name} [${c.doc.joinCode}${c.doc.archived ? ", archived" : ""}]`).join(" · ")}`,
      );
    }
    const sample1 = plan.students.find(
      (st) => st.cls?.schoolId === s.id && st.archetype === "star",
    );
    if (sample1)
      console.log(`    student       ${sample1.email}   (${sample1.cls!.name}, a strong one)`);
  }
  console.log("\n  Password + codes: docs/SEED_CREDENTIALS.md · full roster: docs/SEED_DATA.md\n");
}

function writeRosterDoc(plan: Plan) {
  const lines: string[] = [];
  lines.push("# Seeded test data (generated by `scripts/seed.ts`)", "");
  const stamp = `${dayKey(NOW)} ${pad(new Date(NOW).getHours(), 2)}:${pad(new Date(NOW).getMinutes(), 2)}`;
  lines.push(`> Generated ${stamp} · scale **${SCALE}** · seed ${SEED}.`);
  lines.push(
    `> Every seeded account's password is **\`${PASSWORD}\`**. Emails end in \`@${EMAIL_DOMAIN}\`.`,
  );
  lines.push(
    `> Remove it all with \`npx tsx scripts/seed.ts --wipe\`; re-running the seeder is safe (same ids).`,
    "",
  );
  lines.push("## Schools", "");
  lines.push("| School | School code | School admin | Teachers |", "|---|---|---|---|");
  for (const s of plan.schools) {
    const admin = plan.admins.find((a) => a.schoolId === s.id)!;
    const ts_ = plan.teachers.filter((t) => t.schoolId === s.id);
    lines.push(
      `| ${s.name} | \`${s.code}\` | ${admin.email} | ${ts_.length} (${
        ts_
          .filter((t) => t.status !== "approved")
          .map((t) => `${t.email} ${t.status}`)
          .join(", ") || "all approved"
      }) |`,
    );
  }
  lines.push("", "## Teachers & classes", "");
  lines.push(
    "| Teacher | Status | School | Class | Class id | Active join code | Students | Pending |",
    "|---|---|---|---|---|---|---|---|",
  );
  for (const t of plan.teachers) {
    const school = plan.schools.find((s) => s.id === t.schoolId)!;
    const cls = plan.classes.filter((c) => c.teacher.uid === t.uid);
    if (!cls.length)
      lines.push(`| ${t.email} | ${t.status} | ${school.name} | — | — | — | — | — |`);
    for (const c of cls) {
      const members = plan.students.filter((s) => s.cls?.id === c.id).length;
      const pending = plan.students.filter((s) => s.request?.id === c.id).length;
      const expired = (c.doc.joinCodeExpiresAt as Timestamp).toMillis() < NOW;
      lines.push(
        `| ${t.email} | ${t.status} | ${school.name} | ${c.name}${c.doc.archived ? " (archived)" : ""} | \`${c.id}\` | \`${c.doc.joinCode}\`${expired ? " (expired)" : ""} | ${members} | ${pending} |`,
      );
    }
  }
  lines.push("", "## Students", "");
  lines.push(
    "Archetypes: **star** (daily, high scores) · **steady** · **struggling** (low scores, many lapses) · **dormant** (no activity for 10–40 days) · **new** (joined in the last two days, tour not yet taken).",
    "",
  );
  lines.push(
    "| Email | Name | Archetype | School | Class | Aurum | Compounds |",
    "|---|---|---|---|---|---|---|",
  );
  for (const s of plan.students) {
    const school = plan.schools.find((x) => x.id === (s.profile.schoolId as string | undefined));
    const where = s.cls ? s.cls.name : s.request ? `pending → ${s.request.name}` : "—";
    lines.push(
      `| ${s.email} | ${s.displayName} | ${s.archetype} | ${school?.name ?? "—"} | ${where} | ${s.profile.aurum as number} | ${(s.profile.compounds as string[]).length} |`,
    );
  }
  lines.push("");
  fs.writeFileSync(path.join(ROOT, "docs", "SEED_DATA.md"), lines.join("\n"), "utf8");
  writeCredentialsDoc(plan);
}

/** The short version: the one password, the email patterns, every code. */
function writeCredentialsDoc(plan: Plan) {
  const L: string[] = [];
  L.push("# Seed accounts — the one password", "");
  L.push("> Generated by `npm run seed` (`scripts/seed.ts`). Test data only. Remove every");
  L.push("> seeded account with `npm run seed:wipe`. Regenerated on each run.", "");
  L.push("## Password", "", "**Every seeded account uses the same password:**", "");
  L.push("```", PASSWORD, "```", "");
  L.push(`Emails all end in \`@${EMAIL_DOMAIN}\`:`, "");
  L.push("| Role | Emails | Login page |", "|---|---|---|");
  L.push(
    `| School admin | \`schooladmin1@${EMAIL_DOMAIN}\` … \`schooladmin${plan.schools.length}@…\` | \`/school/signin\` |`,
  );
  L.push(
    `| Teacher | \`teacher01@${EMAIL_DOMAIN}\` … \`teacher${pad(plan.teachers.length, 2)}@…\` | \`/teacher/login\` |`,
  );
  L.push(
    `| Student | \`student0001@${EMAIL_DOMAIN}\` … \`student${pad(plan.students.length, 4)}@…\` | \`/login\` |`,
    "",
  );
  L.push(
    "The super admin is unchanged: `superadmin@gmail.com` / `Password123!` at `/admin/login`.",
    "",
  );
  L.push("## Schools and school codes", "");
  L.push("| School | School code | School admin | Teachers |", "|---|---|---|---|");
  for (const s of plan.schools) {
    const admin = plan.admins.find((a) => a.schoolId === s.id)!;
    const ts_ = plan.teachers.filter((t) => t.schoolId === s.id);
    const ok = ts_.filter((t) => t.status === "approved").map((t) => t.email);
    const other = ts_.filter((t) => t.status !== "approved").map((t) => `${t.email} (${t.status})`);
    L.push(`| ${s.name} | \`${s.code}\` | ${admin.email} | ${[...ok, ...other].join(", ")} |`);
  }
  L.push("", "## Classes and join codes", "");
  L.push("| Teacher | Class | Join code | Students |", "|---|---|---|---|");
  for (const c of plan.classes) {
    const members = plan.students.filter((s) => s.cls?.id === c.id).length;
    const expired = (c.doc.joinCodeExpiresAt as Timestamp).toMillis() < NOW;
    L.push(
      `| ${c.teacher.email} | ${c.name}${c.doc.archived ? " (archived)" : ""} | \`${c.doc.joinCode}\`${expired ? " (expired)" : ""} | ${members} |`,
    );
  }
  L.push("", "## One student of each kind", "");
  L.push("| Email | Name | Kind | Class |", "|---|---|---|---|");
  for (const kind of ["star", "steady", "struggling", "dormant", "new"] as Archetype[]) {
    const s = plan.students.find((x) => x.archetype === kind && x.cls);
    if (s) L.push(`| ${s.email} | ${s.displayName} | ${kind} | ${s.cls!.name} |`);
  }
  const pend = plan.students.find((x) => x.request);
  if (pend)
    L.push(`| ${pend.email} | ${pend.displayName} | pending request | → ${pend.request!.name} |`);
  L.push("", "Full roster (every student): `docs/SEED_DATA.md`.", "");
  fs.writeFileSync(path.join(ROOT, "docs", "SEED_CREDENTIALS.md"), L.join("\n"), "utf8");
}

// ─────────────────────────────────────────────────────────────────────────────
// Wipe
// ─────────────────────────────────────────────────────────────────────────────
async function wipe() {
  const { db, auth, projectId } = connect();
  console.log(`\nAlcheMix seeder — WIPE on project ${projectId}\n`);

  // Auth users with the seed prefix
  let token: string | undefined;
  let removed = 0;
  do {
    const page = await auth.listUsers(1000, token);
    const uids = page.users.filter((u) => u.uid.startsWith(UID_PREFIX)).map((u) => u.uid);
    if (uids.length) {
      const res = await auth.deleteUsers(uids);
      removed += res.successCount;
    }
    token = page.pageToken;
  } while (token);
  console.log(`  auth accounts removed: ${removed}`);

  // Firestore: everything stamped seed: true, recursively (roster/requests/evidence come along).
  const w: BulkWriter = db.bulkWriter();
  w.onWriteError((err) => err.failedAttempts < 5);
  let docs = 0;
  const delRefs = async (refs: DocumentReference[]) => {
    for (const r of refs) {
      await db.recursiveDelete(r, w);
      docs++;
    }
  };
  for (const col of [
    "users",
    "classes",
    "schools",
    "schoolCodes",
    "schoolAdminInvites",
    "teacherInvites",
    "verifications",
    "duels",
    "auditLog",
  ]) {
    const snap = await db.collection(col).where("seed", "==", true).select().get();
    await delRefs(snap.docs.map((d) => d.ref));
    // Older seed runs / docs that lost the marker: fall back to the id prefix.
    if (col === "users" || col === "duels" || col === "auditLog") {
      const byId = await db
        .collection(col)
        .where(FieldPath.documentId(), ">=", UID_PREFIX)
        .where(FieldPath.documentId(), "<", UID_PREFIX + "")
        .select()
        .get();
      await delRefs(
        byId.docs.filter((d) => !snap.docs.some((x) => x.id === d.id)).map((d) => d.ref),
      );
    }
    console.log(`  ${col}: cleared`);
  }
  await w.close();
  console.log(`\n  Firestore documents removed (top-level): ${docs}\n`);
  for (const f of ["SEED_DATA.md", "SEED_CREDENTIALS.md"]) {
    const fp = path.join(ROOT, "docs", f);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
}

(WIPE ? wipe() : seed()).catch((err) => {
  console.error("\nSeeding failed:", err);
  process.exit(1);
});
