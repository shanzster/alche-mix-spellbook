/**
 * Lexicon source lines → clickable references (owner, 2026-12-01: "in lexicon
 * the sources should have hyperlinks").
 *
 * A source line is free text (built-in entries and admin-added terms alike),
 * e.g. `Encyclopædia Britannica — "Atom"; Brown, LeMay … (14th ed., Pearson),
 * ch. 2.` This splits it into plain and linked segments:
 *   • a raw http(s) URL links to itself;
 *   • Britannica + a quoted article title links to that article's search page
 *     on britannica.com (the title alone, when no quote follows);
 *   • the two standard textbooks link to their WorldCat records, which any
 *     library can check — the "checkable reference" the adviser asked for.
 * Pure — no React — so the admin editor and the public page share it.
 */

export interface SourceSegment {
  text: string;
  href?: string;
}

interface Matcher {
  re: RegExp;
  href: (m: RegExpMatchArray) => string;
}

const BRITANNICA_SEARCH = "https://www.britannica.com/search?query=";
const WORLDCAT = "https://search.worldcat.org/search?q=";

const MATCHERS: Matcher[] = [
  // A bare URL (stop at whitespace, a closing paren or a trailing ; , .)
  { re: /https?:\/\/[^\s)]+?(?=[;,.]?(?:\s|$|\)))/, href: (m) => m[0] },
  // Encyclopædia Britannica — "Article title"
  {
    re: /Encyclop(?:æ|ae)dia Britannica(?:\s*[—–-]\s*"([^"]+)")?/,
    href: (m) =>
      m[1] ? BRITANNICA_SEARCH + encodeURIComponent(m[1]) : "https://www.britannica.com/",
  },
  {
    re: /Brown, LeMay, Bursten & Murphy — Chemistry: The Central Science \(14th ed\., Pearson\)/,
    href: () =>
      WORLDCAT +
      encodeURIComponent("Chemistry: The Central Science Brown LeMay Bursten Murphy 14th"),
  },
  {
    re: /Zumdahl & Zumdahl — Chemistry \(10th ed\., Cengage\)/,
    href: () => WORLDCAT + encodeURIComponent("Zumdahl Chemistry 10th edition Cengage"),
  },
];

/** Split a source line into plain-text and linked segments, in order. */
export function sourceSegments(text: string): SourceSegment[] {
  const out: SourceSegment[] = [];
  let rest = text;
  while (rest.length) {
    let best: { index: number; m: RegExpMatchArray; href: string } | null = null;
    for (const { re, href } of MATCHERS) {
      const m = rest.match(re);
      if (m && m.index !== undefined && (best === null || m.index < best.index)) {
        best = { index: m.index, m, href: href(m) };
      }
    }
    if (!best) {
      out.push({ text: rest });
      break;
    }
    if (best.index > 0) out.push({ text: rest.slice(0, best.index) });
    out.push({ text: best.m[0], href: best.href });
    rest = rest.slice(best.index + best.m[0].length);
  }
  return out;
}
