// The 20 physical "Grimoire" base-element cards — hydrogen to calcium, atomic
// numbers 1–20 (owner, 2026-12-01: "its now 20 base cards") — plus the
// rule-based logic that
// lets collected cards be mixed into compounds. (This combine logic used to live
// in the Bonding module.)

export type Kind = "metal" | "nonmetal";

export interface Card {
  symbol: string;
  name: string;
  number: number;
  electrons: string;
  color: string;
  nucleus: string;
  category: string;
  /** Combining power (valence magnitude). */
  val: number;
  /** +1 = tends to give electrons (metal/H), -1 = tends to gain them. */
  sign: 1 | -1;
  kind: Kind;
  /** Rough electronegativity — decides which element is written first. */
  en: number;
  /** Root used to name the anion, e.g. "Chlor" → chloride. */
  anionRoot?: string;
}

export const BASE_CARDS: Card[] = [
  {
    symbol: "H",
    name: "Hydrogen",
    number: 1,
    electrons: "1",
    color: "#60a5fa",
    nucleus: "#93c5fd",
    category: "Nonmetal",
    val: 1,
    sign: 1,
    kind: "nonmetal",
    en: 2.2,
    anionRoot: "Hydr",
  },
  {
    symbol: "He",
    name: "Helium",
    number: 2,
    electrons: "2",
    color: "#e879f9",
    nucleus: "#f0abfc",
    category: "Noble Gas",
    val: 0,
    sign: -1,
    kind: "nonmetal",
    en: 0,
  },
  {
    symbol: "Li",
    name: "Lithium",
    number: 3,
    electrons: "2,1",
    color: "#fb7185",
    nucleus: "#fda4af",
    category: "Alkali Metal",
    val: 1,
    sign: 1,
    kind: "metal",
    en: 1.0,
  },
  {
    symbol: "Be",
    name: "Beryllium",
    number: 4,
    electrons: "2,2",
    color: "#a3e635",
    nucleus: "#bef264",
    category: "Alkaline Earth Metal",
    val: 2,
    sign: 1,
    kind: "metal",
    en: 1.6,
  },
  {
    symbol: "B",
    name: "Boron",
    number: 5,
    electrons: "2,3",
    color: "#f59e0b",
    nucleus: "#fcd34d",
    category: "Metalloid",
    val: 3,
    sign: -1,
    kind: "nonmetal",
    en: 2.0,
    anionRoot: "Bor",
  },
  {
    symbol: "C",
    name: "Carbon",
    number: 6,
    electrons: "2,4",
    color: "#a3a3a3",
    nucleus: "#d4d4d4",
    category: "Nonmetal",
    val: 4,
    sign: -1,
    kind: "nonmetal",
    en: 2.5,
    anionRoot: "Carb",
  },
  {
    symbol: "N",
    name: "Nitrogen",
    number: 7,
    electrons: "2,5",
    color: "#93c5fd",
    nucleus: "#bfdbfe",
    category: "Nonmetal",
    val: 3,
    sign: -1,
    kind: "nonmetal",
    en: 3.0,
    anionRoot: "Nitr",
  },
  {
    symbol: "O",
    name: "Oxygen",
    number: 8,
    electrons: "2,6",
    color: "#f87171",
    nucleus: "#fca5a5",
    category: "Nonmetal",
    val: 2,
    sign: -1,
    kind: "nonmetal",
    en: 3.5,
    anionRoot: "Ox",
  },
  {
    symbol: "F",
    name: "Fluorine",
    number: 9,
    electrons: "2,7",
    color: "#4ade80",
    nucleus: "#86efac",
    category: "Halogen",
    val: 1,
    sign: -1,
    kind: "nonmetal",
    en: 4.0,
    anionRoot: "Fluor",
  },
  {
    symbol: "Ne",
    name: "Neon",
    number: 10,
    electrons: "2,8",
    color: "#f472b6",
    nucleus: "#f9a8d4",
    category: "Noble Gas",
    val: 0,
    sign: -1,
    kind: "nonmetal",
    en: 0,
  },
  {
    symbol: "Na",
    name: "Sodium",
    number: 11,
    electrons: "2,8,1",
    color: "#f87171",
    nucleus: "#fca5a5",
    category: "Alkali Metal",
    val: 1,
    sign: 1,
    kind: "metal",
    en: 0.9,
  },
  {
    symbol: "Mg",
    name: "Magnesium",
    number: 12,
    electrons: "2,8,2",
    color: "#34d399",
    nucleus: "#6ee7b7",
    category: "Alkaline Earth Metal",
    val: 2,
    sign: 1,
    kind: "metal",
    en: 1.3,
  },
  {
    symbol: "Al",
    name: "Aluminium",
    number: 13,
    electrons: "2,8,3",
    color: "#60a5fa",
    nucleus: "#93c5fd",
    category: "Post-transition Metal",
    val: 3,
    sign: 1,
    kind: "metal",
    en: 1.6,
  },
  {
    symbol: "Si",
    name: "Silicon",
    number: 14,
    electrons: "2,8,4",
    color: "#94a3b8",
    nucleus: "#cbd5e1",
    category: "Metalloid",
    val: 4,
    sign: -1,
    kind: "nonmetal",
    en: 1.9,
    anionRoot: "Silic",
  },
  {
    symbol: "P",
    name: "Phosphorus",
    number: 15,
    electrons: "2,8,5",
    color: "#2dd4bf",
    nucleus: "#5eead4",
    category: "Nonmetal",
    val: 3,
    sign: -1,
    kind: "nonmetal",
    en: 2.19,
    anionRoot: "Phosph",
  },
  {
    symbol: "S",
    name: "Sulfur",
    number: 16,
    electrons: "2,8,6",
    color: "#facc15",
    nucleus: "#fde68a",
    category: "Nonmetal",
    val: 2,
    sign: -1,
    kind: "nonmetal",
    en: 2.6,
    anionRoot: "Sulf",
  },
  {
    symbol: "Cl",
    name: "Chlorine",
    number: 17,
    electrons: "2,8,7",
    color: "#34d399",
    nucleus: "#86efac",
    category: "Halogen",
    val: 1,
    sign: -1,
    kind: "nonmetal",
    en: 3.2,
    anionRoot: "Chlor",
  },
  {
    symbol: "Ar",
    name: "Argon",
    number: 18,
    electrons: "2,8,8",
    color: "#a5b4fc",
    nucleus: "#c7d2fe",
    category: "Noble Gas",
    val: 0,
    sign: -1,
    kind: "nonmetal",
    en: 0,
  },
  {
    symbol: "K",
    name: "Potassium",
    number: 19,
    electrons: "2,8,8,1",
    color: "#c084fc",
    nucleus: "#d8b4fe",
    category: "Alkali Metal",
    val: 1,
    sign: 1,
    kind: "metal",
    en: 0.8,
  },
  {
    symbol: "Ca",
    name: "Calcium",
    number: 20,
    electrons: "2,8,8,2",
    color: "#fb923c",
    nucleus: "#fdba74",
    category: "Alkaline Earth Metal",
    val: 2,
    sign: 1,
    kind: "metal",
    en: 1.0,
  },
];

/**
 * Cards that were in an earlier deck but are not printed any more. They are NOT
 * offered anywhere in the UI; they exist only so a `mix:<formula>` id already
 * saved in a student's profile (e.g. `mix:FeO` from the 12-card deck) still
 * resolves to a card in the Grimoire. Never add a retired card back here.
 */
export const RETIRED_CARDS: Card[] = [
  {
    symbol: "Fe",
    name: "Iron",
    number: 26,
    electrons: "2,8,14,2",
    color: "#a78bfa",
    nucleus: "#c4b5fd",
    category: "Transition Metal",
    val: 2,
    sign: 1,
    kind: "metal",
    en: 1.8,
  },
];

export function cardBySymbol(symbol: string): Card | undefined {
  return BASE_CARDS.find((c) => c.symbol === symbol);
}

const PREFIX = ["", "", "Di", "Tri", "Tetra", "Penta", "Hexa"];
function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

export interface MixResult {
  valid: boolean;
  reason?: string;
  formula?: string;
  bond?: "ionic" | "covalent";
  name?: string;
  first?: Reagent;
  second?: Reagent;
  /** Enrichment from the known-compound table (below). */
  commonName?: string;
  uses?: string;
  hazard?: Hazard;
  unstable?: boolean;
  note?: string;
}

/**
 * Noble gases (val 0) have a full outer shell. The engine refuses them
 * honestly — the refusal IS the lesson ("noble gases politely refuse").
 */
function nobleRefusal(a: Reagent, b: Reagent): MixResult | undefined {
  const noble = [a, b].find((r) => !isIon(r) && r.val === 0);
  if (!noble) return undefined;
  return {
    valid: false,
    reason: `${noble.name} is a noble gas — its outer shell is already full, so it refuses to bond with anything.`,
  };
}

/** Combine two element cards into a compound using valence rules. */
export function combineCards(a: Card, b: Card): MixResult {
  const noble = nobleRefusal(a, b);
  if (noble) return noble;
  if (a.kind === "metal" && b.kind === "metal")
    return { valid: false, reason: "Two metals form an alloy, not a molecular compound." };
  // Boron is a metalloid: it never takes a metal's electrons as a B³⁻ anion, so
  // the valence maths would invent salts (Li₃B, Mg₃B₂…) that don't exist. Real
  // metal borides (MgB₂, CaB₆…) are rigid networks, not simple ionic compounds.
  if ((a.symbol === "B" && b.kind === "metal") || (b.symbol === "B" && a.kind === "metal")) {
    const metal = a.kind === "metal" ? a : b;
    return {
      valid: false,
      reason: `Boron won't take ${metal.name}'s electrons as a simple salt — it builds rigid boride networks instead (like MgB₂, a superconductor). Pair boron with hydrogen, oxygen or a halogen.`,
    };
  }
  if (a.symbol === b.symbol)
    return { valid: false, reason: "Mix two different cards to forge a compound." };

  const bond: "ionic" | "covalent" = a.kind !== b.kind ? "ionic" : "covalent";
  const [first, second] = a.en <= b.en ? [a, b] : [b, a];

  let s1 = second.val,
    s2 = first.val;
  const g = gcd(s1, s2) || 1;
  s1 /= g;
  s2 /= g;

  const sub = (n: number) => (n === 1 ? "" : String(n));
  const formula = `${first.symbol}${sub(s1)}${second.symbol}${sub(s2)}`;

  let name: string;
  if (bond === "ionic") {
    name = `${first.name} ${second.anionRoot ?? second.name}ide`;
  } else {
    const p1 = s1 < PREFIX.length ? PREFIX[s1] : "";
    const p2 = s2 < PREFIX.length ? PREFIX[s2] : "";
    const firstPart = p1 ? p1 + " " : "";
    name = `${firstPart}${first.name} ${p2 || "Mono"}${(second.anionRoot ?? second.name).toLowerCase()}ide`;
  }

  return enrich({ valid: true, formula, bond, name, first, second });
}

// ════════════════════════════════════════════════════════════════════════════
//  Polyatomic ions — so real compounds (CaCO₃, NaOH, acids…) become forgeable.
//  A polyatomic ion is a group of atoms that stays together as one unit.
// ════════════════════════════════════════════════════════════════════════════
export interface PolyIon {
  symbol: string; // e.g. "CO3"
  display: string; // e.g. "CO₃²⁻"
  name: string; // e.g. "Carbonate"
  val: number; // charge magnitude (combining power)
  sign: 1 | -1; // +1 = behaves as a cation (ammonium), -1 = anion
  color: string;
  isIon: true;
}

export const POLYATOMIC_IONS: PolyIon[] = [
  {
    symbol: "OH",
    display: "OH⁻",
    name: "Hydroxide",
    val: 1,
    sign: -1,
    color: "#38bdf8",
    isIon: true,
  },
  {
    symbol: "NO3",
    display: "NO₃⁻",
    name: "Nitrate",
    val: 1,
    sign: -1,
    color: "#f472b6",
    isIon: true,
  },
  {
    symbol: "HCO3",
    display: "HCO₃⁻",
    name: "Bicarbonate",
    val: 1,
    sign: -1,
    color: "#a3e635",
    isIon: true,
  },
  {
    symbol: "CO3",
    display: "CO₃²⁻",
    name: "Carbonate",
    val: 2,
    sign: -1,
    color: "#facc15",
    isIon: true,
  },
  {
    symbol: "SO4",
    display: "SO₄²⁻",
    name: "Sulfate",
    val: 2,
    sign: -1,
    color: "#fb923c",
    isIon: true,
  },
  {
    symbol: "PO4",
    display: "PO₄³⁻",
    name: "Phosphate",
    val: 3,
    sign: -1,
    color: "#c084fc",
    isIon: true,
  },
  {
    symbol: "NH4",
    display: "NH₄⁺",
    name: "Ammonium",
    val: 1,
    sign: 1,
    color: "#60a5fa",
    isIon: true,
  },
];

/** Anything you can drop into the cauldron: an element card or a polyatomic ion. */
export type Reagent = Card | PolyIon;
export function isIon(r: Reagent): r is PolyIon {
  return (r as PolyIon).isIon === true;
}

// ── Hazard / stability metadata for known real compounds ──────────────────────
export type Hazard = "toxic" | "corrosive" | "flammable" | "oxidiser" | "harmful" | "none";
interface CompoundInfo {
  name: string;
  uses: string;
  hazard: Hazard;
  unstable?: boolean;
  note?: string;
}

/** Keyed by the exact formula `combine` generates. Unknown mixes stay "none". */
const COMPOUND_INFO: Record<string, CompoundInfo> = {
  NaCl: {
    name: "Sodium chloride (table salt)",
    uses: "Seasoning and preserving food.",
    hazard: "none",
  },
  H2O: { name: "Water", uses: "Essential to all life; the universal solvent.", hazard: "none" },
  CO2: {
    name: "Carbon dioxide",
    uses: "Fizzy drinks and fire extinguishers.",
    hazard: "harmful",
    note: "Not poisonous, but suffocating in high concentration.",
  },
  CaCO3: {
    name: "Calcium carbonate",
    uses: "Limestone, chalk, marble and eggshells.",
    hazard: "none",
  },
  NaOH: {
    name: "Sodium hydroxide (lye)",
    uses: "Making soap and unblocking drains.",
    hazard: "corrosive",
  },
  "Ca(OH)2": {
    name: "Calcium hydroxide (slaked lime)",
    uses: "Treating soil and making cement.",
    hazard: "corrosive",
  },
  H2SO4: { name: "Sulfuric acid", uses: "Car batteries and industry.", hazard: "corrosive" },
  HNO3: { name: "Nitric acid", uses: "Fertilisers and explosives.", hazard: "corrosive" },
  HCl: {
    name: "Hydrogen chloride (hydrochloric acid)",
    uses: "Stomach acid; cleaning metal.",
    hazard: "corrosive",
  },
  KNO3: {
    name: "Potassium nitrate (saltpetre)",
    uses: "Fertiliser and gunpowder.",
    hazard: "oxidiser",
  },
  Na2CO3: {
    name: "Sodium carbonate (washing soda)",
    uses: "Making glass and softening water.",
    hazard: "harmful",
  },
  NaHCO3: {
    name: "Sodium bicarbonate (baking soda)",
    uses: "Baking and gentle cleaning.",
    hazard: "none",
  },
  CaO: { name: "Calcium oxide (quicklime)", uses: "Making cement and steel.", hazard: "corrosive" },
  MgO: { name: "Magnesium oxide", uses: "Antacids and heat-resistant bricks.", hazard: "none" },
  Na2O: { name: "Sodium oxide", uses: "Making glass and ceramics.", hazard: "corrosive" },
  Al2O3: {
    name: "Aluminium oxide",
    uses: "Sandpaper and ceramics; protects aluminium.",
    hazard: "none",
  },
  H3N: {
    name: "Ammonia",
    uses: "Fertilisers and cleaning products.",
    hazard: "toxic",
    note: "Choking fumes — handle with ventilation.",
  },
  NCl3: {
    name: "Nitrogen trichloride",
    uses: "Almost none — dangerously explosive.",
    hazard: "toxic",
    unstable: true,
    note: "Detonates from heat or shock — an unstable compound.",
  },
  FeS: { name: "Iron(II) sulfide", uses: "Releases rotten-egg gas in acid.", hazard: "harmful" },
  FeO: { name: "Iron(II) oxide", uses: "Pigments; a form of rust.", hazard: "none" },
  FeCl2: { name: "Iron(II) chloride", uses: "Treating waste water.", hazard: "harmful" },
  K2CO3: {
    name: "Potassium carbonate (potash)",
    uses: "Making soap and glass.",
    hazard: "harmful",
  },
  "(NH4)2SO4": {
    name: "Ammonium sulfate",
    uses: "A common nitrogen fertiliser.",
    hazard: "harmful",
  },
  "Mg(OH)2": {
    name: "Magnesium hydroxide",
    uses: "Milk of magnesia — an antacid.",
    hazard: "none",
  },
  CaSO4: {
    name: "Calcium sulfate",
    uses: "Plaster of Paris and blackboard chalk.",
    hazard: "none",
  },
  // ── The eight reactive cards added with the 20-card deck (2026-12-01) ──
  HF: {
    name: "Hydrogen fluoride (hydrofluoric acid)",
    uses: "Etching glass; making Teflon and refrigerants.",
    hazard: "toxic",
    note: "Burns through skin to the bone — one of the most dangerous acids.",
  },
  NaF: {
    name: "Sodium fluoride",
    uses: "Toothpaste and water fluoridation — hardens tooth enamel.",
    hazard: "harmful",
  },
  CaF2: {
    name: "Calcium fluoride (fluorite)",
    uses: "The mineral fluorspar; steel-making and camera lenses.",
    hazard: "none",
  },
  MgF2: {
    name: "Magnesium fluoride",
    uses: "Anti-reflective coatings on lenses and screens.",
    hazard: "none",
  },
  OF2: {
    name: "Oxygen difluoride",
    uses: "A rocket oxidiser — too violent for gentler work.",
    hazard: "oxidiser",
  },
  CF4: {
    name: "Tetrafluoromethane",
    uses: "Etching silicon chips; a potent greenhouse gas.",
    hazard: "harmful",
  },
  LiH: {
    name: "Lithium hydride",
    uses: "Stores hydrogen; a rocket-fuel ingredient.",
    hazard: "flammable",
  },
  Li2O: { name: "Lithium oxide", uses: "Ceramic glazes and special glass.", hazard: "corrosive" },
  LiCl: {
    name: "Lithium chloride",
    uses: "Drying air in air-conditioners; a step toward lithium batteries.",
    hazard: "harmful",
  },
  BeO: {
    name: "Beryllium oxide",
    uses: "A heat-conducting ceramic in electronics.",
    hazard: "toxic",
    note: "Its dust causes a lasting lung disease — never inhale.",
  },
  B2O3: {
    name: "Boron trioxide",
    uses: "Borosilicate glass — the heat-proof glass of the laboratory.",
    hazard: "harmful",
  },
  BN: {
    name: "Boron nitride",
    uses: "A lubricant as slippery as graphite; a ceramic as hard as diamond.",
    hazard: "none",
  },
  BH3: {
    name: "Borane",
    uses: "Too reactive to bottle — two BH₃ instantly pair up as diborane (B₂H₆), a rocket-fuel candidate.",
    hazard: "flammable",
    unstable: true,
    note: "Pure BH₃ lasts only an instant before it dimerises to diborane.",
  },
  SiO2: {
    name: "Silicon dioxide (silica, quartz)",
    uses: "Sand, glass and the chips in every computer.",
    hazard: "none",
  },
  SiC: {
    name: "Silicon carbide",
    uses: "Grinding wheels and brake discs — nearly as hard as diamond.",
    hazard: "none",
  },
  SiCl4: {
    name: "Silicon tetrachloride",
    uses: "Purifying silicon for solar cells and chips.",
    hazard: "corrosive",
  },
  PH3: {
    name: "Phosphine",
    uses: "Fumigating stored grain; doping semiconductors.",
    hazard: "toxic",
    note: "Impure phosphine ignites by itself in air.",
  },
  PCl3: {
    name: "Phosphorus trichloride",
    uses: "Making pesticides, flame retardants and plasticisers.",
    hazard: "corrosive",
  },
  Ca3P2: {
    name: "Calcium phosphide",
    uses: "Marine flares and rodent bait — releases phosphine in water.",
    hazard: "toxic",
  },
};

function enrich(res: MixResult): MixResult {
  const info = res.formula ? COMPOUND_INFO[res.formula] : undefined;
  if (!info) return { ...res, hazard: "none" };
  return {
    ...res,
    commonName: info.name,
    uses: info.uses,
    hazard: info.hazard,
    unstable: info.unstable,
    note: info.note,
  };
}

// ════════════════════════════════════════════════════════════════════════════
//  Unified combine — elements AND polyatomic ions.
// ════════════════════════════════════════════════════════════════════════════
export function combine(a: Reagent, b: Reagent): MixResult {
  if (a.symbol === b.symbol)
    return { valid: false, reason: "Mix two different things to forge a compound." };
  const noble = nobleRefusal(a, b);
  if (noble) return noble;
  // Two element cards → the original valence logic (keeps covalent naming etc.).
  if (!isIon(a) && !isIon(b)) return combineCards(a, b);

  // At least one polyatomic ion → ionic assembly (needs one + and one −).
  const pos = [a, b].find((r) => r.sign === 1);
  const neg = [a, b].find((r) => r.sign === -1);
  if (!pos || !neg) {
    return {
      valid: false,
      reason:
        "No compound forms — you need one positive part (a metal, hydrogen or ammonium) and one negative part (a non-metal or an ion).",
    };
  }

  const g = gcd(pos.val, neg.val) || 1;
  const nPos = neg.val / g,
    nNeg = pos.val / g;
  const part = (r: Reagent, n: number) => {
    const s = n === 1 ? "" : String(n);
    return isIon(r) && n > 1 ? `(${r.symbol})${s}` : `${r.symbol}${s}`;
  };
  const formula = part(pos, nPos) + part(neg, nNeg);

  const catName = pos.name; // metal / "Hydrogen" / "Ammonium"
  const anName = isIon(neg) ? neg.name.toLowerCase() : `${(neg as Card).anionRoot ?? neg.name}ide`;
  const name = `${catName} ${anName}`;

  return enrich({ valid: true, formula, bond: "ionic", name, first: pos, second: neg });
}
