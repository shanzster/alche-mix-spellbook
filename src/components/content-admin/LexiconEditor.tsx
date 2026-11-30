import { useMemo, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "../console-kit";
import { mergeLexicon, termIdFromName, type LexiconContent } from "../../lib/content";
import { GLOSSARY, LEXICON, type GlossaryWord, type LexiconEntry } from "../../lib/lexicon";
import {
  ACCENT,
  CARD,
  Field,
  GHOST_BTN,
  INPUT,
  LinesField,
  PRIMARY_BTN,
  ROW_BORDER,
  SaveBar,
  TEXTAREA,
  TH,
  THEAD_ROW,
  deepTrim,
  useDraft,
} from "./kit";

/**
 * Editor for `content/lexicon` — adds to or overrides the built-in Lexicon.
 * REQUIREMENTS.md R1: the entries are records, so they render as TABLES.
 * Built-in entries can be overridden (same id) or hidden; admin-authored
 * entries can be deleted. Every term must cite a reliable source — never
 * Wikipedia (adviser rule).
 */

type Origin = "Built-in" | "Custom" | "Overridden";
const BUILTIN_IDS = new Set(LEXICON.map((t) => t.id));
const BUILTIN_WORDS = new Set(GLOSSARY.map((g) => g.word));

function OriginChip({ origin, hidden }: { origin: Origin; hidden?: boolean }) {
  const color =
    origin === "Custom"
      ? "var(--color-emerald-elixir)"
      : origin === "Overridden"
        ? "var(--color-gold)"
        : "color-mix(in oklab, var(--color-parchment) 70%, transparent)";
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold"
      style={{ color }}
    >
      {origin}
      {hidden && <span className="font-normal text-parchment/45">· hidden</span>}
    </span>
  );
}

const ACTION_BTN =
  "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-parchment/70 transition hover:bg-[color-mix(in_oklab,var(--color-spectral)_6%,transparent)] hover:text-spectral";

// ── Term form (add / edit / override) ───────────────────────────────────────
function TermForm({
  initial,
  takenIds,
  onSave,
  onClose,
}: {
  initial?: LexiconEntry;
  takenIds: Set<string>;
  onSave: (entry: LexiconEntry) => void;
  onClose: () => void;
}) {
  const [term, setTerm] = useState(initial?.term ?? "");
  const [preview, setPreview] = useState(initial?.preview ?? "");
  const [body, setBody] = useState<string[]>(initial?.body ?? []);
  const [source, setSource] = useState(initial?.source ?? "");
  const [err, setErr] = useState("");

  const submit = () => {
    setErr("");
    if (!term.trim()) return setErr("Give the term a name.");
    if (!preview.trim()) return setErr("Write the one–two sentence hover preview.");
    if (body.length === 0) return setErr("Write at least one paragraph for the full page.");
    if (!source.trim()) return setErr("Every term must name a reliable source.");
    if (/wikipedia/i.test(source))
      return setErr(
        "Wikipedia isn't accepted as a source — cite Britannica or a standard textbook.",
      );
    let id = initial?.id ?? termIdFromName(term);
    if (!initial) {
      let n = 2;
      const base = id;
      while (takenIds.has(id)) id = `${base}-${n++}`;
    }
    onSave(deepTrim({ id, term, preview, body, source }));
  };

  return (
    <div
      className="rounded-2xl p-5"
      style={{ ...CARD, border: `1px solid color-mix(in oklab, ${ACCENT} 40%, transparent)` }}
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-ui text-[15px] font-semibold text-spectral">
          {initial
            ? BUILTIN_IDS.has(initial.id)
              ? `Override “${initial.term}”`
              : `Edit “${initial.term}”`
            : "Add a chemistry term"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-8 w-8 items-center justify-center rounded-full text-parchment/55 transition hover:text-spectral"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <Field
            label="Term"
            hint={
              initial
                ? `id: ${initial.id}`
                : term.trim()
                  ? `id: ${termIdFromName(term)}`
                  : "The id is derived from the name."
            }
          >
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Catalyst"
              className={INPUT}
            />
          </Field>
          <Field label="Hover preview" hint="One or two sentences — what a student sees on hover.">
            <textarea
              value={preview}
              onChange={(e) => setPreview(e.target.value)}
              className={TEXTAREA}
              rows={2}
            />
          </Field>
        </div>
        <LinesField
          label="Full page body"
          hint="One paragraph per line, plain prose."
          value={body}
          onChange={setBody}
          rows={6}
        />
        <Field
          label="Source"
          hint="Required. Name a checkable reference — Encyclopædia Britannica or a standard textbook (never Wikipedia)."
        >
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder='Encyclopædia Britannica — "Catalysis"; Brown et al., Chemistry: The Central Science, ch. 14.'
            className={INPUT}
          />
        </Field>
        {err && (
          <p
            role="alert"
            className="rounded-lg px-3 py-2 text-xs text-crimson"
            style={{
              background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
              border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
            }}
          >
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={GHOST_BTN}>
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className={PRIMARY_BTN}
            style={{ background: ACCENT }}
          >
            {initial ? "Apply to draft" : "Add to draft"}
          </button>
        </div>
        <p className="mt-2 text-right text-[11px] text-parchment/50">
          This only updates the draft — press <strong className="text-gold">Save</strong> in the bar
          below to publish it to the Lexicon page.
        </p>
      </div>
    </div>
  );
}

// ── Grimoire word form ──────────────────────────────────────────────────────
function WordForm({
  initial,
  takenWords,
  onSave,
  onClose,
}: {
  initial?: GlossaryWord;
  takenWords: Set<string>;
  onSave: (w: GlossaryWord) => void;
  onClose: () => void;
}) {
  const [word, setWord] = useState(initial?.word ?? "");
  const [meaning, setMeaning] = useState(initial?.meaning ?? "");
  const [err, setErr] = useState("");
  const locked = !!initial;
  const submit = () => {
    setErr("");
    if (!word.trim()) return setErr("Give the word itself.");
    if (!meaning.trim()) return setErr("Write what it means.");
    if (!initial && takenWords.has(word.trim()))
      return setErr("That word already exists — edit it in the table instead.");
    onSave(deepTrim({ word, meaning }));
  };
  return (
    <div
      className="rounded-2xl p-5"
      style={{ ...CARD, border: `1px solid color-mix(in oklab, ${ACCENT} 40%, transparent)` }}
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-ui text-[15px] font-semibold text-spectral">
          {initial
            ? BUILTIN_WORDS.has(initial.word)
              ? `Override “${initial.word}”`
              : `Edit “${initial.word}”`
            : "Add a grimoire word"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-8 w-8 items-center justify-center rounded-full text-parchment/55 transition hover:text-spectral"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <Field label="Word">
          <input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder="The Crucible"
            className={INPUT}
            disabled={locked}
          />
        </Field>
        <Field label="Meaning">
          <textarea
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
      </div>
      {err && (
        <p
          role="alert"
          className="mt-3 rounded-lg px-3 py-2 text-xs text-crimson"
          style={{
            background: "color-mix(in oklab, var(--color-crimson) 10%, transparent)",
            border: "1px solid color-mix(in oklab, var(--color-crimson) 30%, transparent)",
          }}
        >
          {err}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={GHOST_BTN}>
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          className={PRIMARY_BTN}
          style={{ background: ACCENT }}
        >
          {initial ? "Apply to draft" : "Add to draft"}
        </button>
      </div>
      <p className="mt-2 text-right text-[11px] text-parchment/50">
        This only updates the draft — press <strong className="text-gold">Save</strong> in the bar
        below to publish it to the Lexicon page.
      </p>
    </div>
  );
}

// ── The editor ──────────────────────────────────────────────────────────────
export function LexiconEditor() {
  const d = useDraft("lexicon");
  const c = d.draft;
  const set = <K extends keyof LexiconContent>(k: K, v: LexiconContent[K]) =>
    d.patch({ [k]: v } as Partial<LexiconContent>);

  const [q, setQ] = useState("");
  const [termForm, setTermForm] = useState<{ open: boolean; initial?: LexiconEntry }>({
    open: false,
  });
  const [wordForm, setWordForm] = useState<{ open: boolean; initial?: GlossaryWord }>({
    open: false,
  });
  const [confirm, setConfirm] = useState<{
    kind: "term" | "word";
    key: string;
    label: string;
  } | null>(null);

  // Rows = what the public page would show from this draft, PLUS hidden
  // built-ins (greyed) so they can be un-hidden.
  const merged = useMemo(() => mergeLexicon(c), [c]);
  const hiddenTerms = new Set(c.hiddenTermIds ?? []);
  const hiddenWords = new Set(c.hiddenWords ?? []);
  const customTermById = new Map((c.terms ?? []).map((t) => [t.id, t]));
  const customWordByWord = new Map((c.glossary ?? []).map((g) => [g.word, g]));

  const termRows = useMemo(() => {
    const rows: { entry: LexiconEntry; origin: Origin; hidden: boolean }[] = merged.terms.map(
      (entry) => ({
        entry,
        origin: customTermById.has(entry.id)
          ? BUILTIN_IDS.has(entry.id)
            ? "Overridden"
            : "Custom"
          : "Built-in",
        hidden: false,
      }),
    );
    for (const t of LEXICON)
      if (hiddenTerms.has(t.id) && !customTermById.has(t.id))
        rows.push({ entry: t, origin: "Built-in", hidden: true });
    rows.sort((a, b) => a.entry.term.localeCompare(b.entry.term));
    const needle = q.trim().toLowerCase();
    return needle
      ? rows.filter((r) =>
          `${r.entry.term} ${r.entry.preview} ${r.entry.source}`.toLowerCase().includes(needle),
        )
      : rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merged, c, q]);

  const wordRows = useMemo(() => {
    const rows: { w: GlossaryWord; origin: Origin; hidden: boolean }[] = merged.glossary.map(
      (w) => ({
        w,
        origin: customWordByWord.has(w.word)
          ? BUILTIN_WORDS.has(w.word)
            ? "Overridden"
            : "Custom"
          : "Built-in",
        hidden: false,
      }),
    );
    for (const g of GLOSSARY)
      if (hiddenWords.has(g.word) && !customWordByWord.has(g.word))
        rows.push({ w: g, origin: "Built-in", hidden: true });
    rows.sort((a, b) => a.w.word.localeCompare(b.w.word));
    const needle = q.trim().toLowerCase();
    return needle
      ? rows.filter((r) => `${r.w.word} ${r.w.meaning}`.toLowerCase().includes(needle))
      : rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merged, c, q]);

  // ── Mutations on the draft ──
  const upsertTerm = (entry: LexiconEntry) => {
    const rest = (c.terms ?? []).filter((t) => t.id !== entry.id);
    set(
      "terms",
      [...rest, entry].sort((a, b) => a.term.localeCompare(b.term)),
    );
    // An override un-hides the built-in it replaces.
    if (hiddenTerms.has(entry.id))
      set(
        "hiddenTermIds",
        (c.hiddenTermIds ?? []).filter((id) => id !== entry.id),
      );
    setTermForm({ open: false });
  };
  const removeCustomTerm = (id: string) =>
    set(
      "terms",
      (c.terms ?? []).filter((t) => t.id !== id),
    );
  const toggleHideTerm = (id: string) =>
    set(
      "hiddenTermIds",
      hiddenTerms.has(id)
        ? (c.hiddenTermIds ?? []).filter((x) => x !== id)
        : [...(c.hiddenTermIds ?? []), id],
    );

  const upsertWord = (w: GlossaryWord) => {
    const rest = (c.glossary ?? []).filter((g) => g.word !== w.word);
    set(
      "glossary",
      [...rest, w].sort((a, b) => a.word.localeCompare(b.word)),
    );
    if (hiddenWords.has(w.word))
      set(
        "hiddenWords",
        (c.hiddenWords ?? []).filter((x) => x !== w.word),
      );
    setWordForm({ open: false });
  };
  const removeCustomWord = (word: string) =>
    set(
      "glossary",
      (c.glossary ?? []).filter((g) => g.word !== word),
    );
  const toggleHideWord = (word: string) =>
    set(
      "hiddenWords",
      hiddenWords.has(word)
        ? (c.hiddenWords ?? []).filter((x) => x !== word)
        : [...(c.hiddenWords ?? []), word],
    );

  const validate = (x: LexiconContent): string | null => {
    for (const t of x.terms) {
      if (!t.term || !t.preview || !t.source || t.body.length === 0)
        return `“${t.term || t.id}” is missing a name, preview, body or source.`;
      if (/wikipedia/i.test(t.source))
        return `“${t.term}” cites Wikipedia — use Britannica or a textbook.`;
    }
    for (const g of x.glossary)
      if (!g.word || !g.meaning) return "Every grimoire word needs a word and a meaning.";
    return null;
  };
  const clean = (x: LexiconContent): LexiconContent => {
    const t = deepTrim(x);
    return {
      terms: t.terms ?? [],
      glossary: t.glossary ?? [],
      hiddenTermIds: t.hiddenTermIds ?? [],
      hiddenWords: t.hiddenWords ?? [],
    };
  };

  const takenIds = new Set([...BUILTIN_IDS, ...customTermById.keys()]);
  const takenWords = new Set([...BUILTIN_WORDS, ...customWordByWord.keys()]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search terms and words…"
            aria-label="Search the lexicon"
            className={`${INPUT} pl-9`}
          />
        </div>
        <p className="text-xs text-parchment/55">
          {merged.terms.length} terms · {merged.glossary.length} grimoire words live
          {(c.terms?.length ?? 0) + (c.glossary?.length ?? 0) > 0 && (
            <> · {(c.terms?.length ?? 0) + (c.glossary?.length ?? 0)} custom</>
          )}
        </p>
      </div>

      {/* ── Chemistry terms ── */}
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h3 className="font-ui text-[15px] font-semibold text-spectral">Chemistry terms</h3>
            <p className="mt-0.5 text-xs text-parchment/55">
              Built-in entries ship with the app; edit one to override it, hide it, or add your own.
              Every term names a reliable source.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTermForm({ open: true })}
            className={PRIMARY_BTN}
            style={{ background: ACCENT }}
          >
            <Plus className="h-3.5 w-3.5" /> Add term
          </button>
        </div>
        {termForm.open && (
          <div className="mb-4">
            <TermForm
              key={termForm.initial?.id ?? "new"}
              initial={termForm.initial}
              takenIds={takenIds}
              onSave={upsertTerm}
              onClose={() => setTermForm({ open: false })}
            />
          </div>
        )}
        <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className={THEAD_ROW}>
                <th className={TH}>Term</th>
                <th className={TH}>Preview</th>
                <th className={TH}>Source</th>
                <th className={TH}>Origin</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {termRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-sm text-parchment/50">
                    No terms match.
                  </td>
                </tr>
              )}
              {termRows.map(({ entry, origin, hidden }) => (
                <tr
                  key={entry.id}
                  className="border-t"
                  style={{ ...ROW_BORDER, opacity: hidden ? 0.5 : 1 }}
                >
                  <td className="px-3 py-2.5 align-top">
                    <span className="font-ui font-medium text-spectral">{entry.term}</span>
                    <span className="block font-mono text-[11px] text-parchment/45">
                      {entry.id}
                    </span>
                  </td>
                  <td className="max-w-[320px] px-3 py-2.5 align-top text-parchment/75">
                    <span className="line-clamp-2">{entry.preview}</span>
                  </td>
                  <td className="max-w-[260px] px-3 py-2.5 align-top text-xs text-parchment/60">
                    <span className="line-clamp-2" title={entry.source}>
                      {entry.source}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <OriginChip origin={origin} hidden={hidden} />
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setTermForm({ open: true, initial: entry })}
                        className={ACTION_BTN}
                      >
                        <Pencil className="h-3 w-3" /> {origin === "Built-in" ? "Override" : "Edit"}
                      </button>
                      {BUILTIN_IDS.has(entry.id) && origin !== "Overridden" && (
                        <button
                          type="button"
                          onClick={() => toggleHideTerm(entry.id)}
                          className={ACTION_BTN}
                          aria-pressed={hidden}
                        >
                          {hidden ? (
                            <>
                              <Eye className="h-3 w-3" /> Unhide
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" /> Hide
                            </>
                          )}
                        </button>
                      )}
                      {origin !== "Built-in" && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirm({ kind: "term", key: entry.id, label: entry.term })
                          }
                          className={`${ACTION_BTN} hover:text-crimson`}
                          title={
                            origin === "Overridden"
                              ? "Remove the override (the built-in text returns)"
                              : "Delete this custom term"
                          }
                        >
                          <Trash2 className="h-3 w-3" />{" "}
                          {origin === "Overridden" ? "Revert" : "Delete"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Grimoire words ── */}
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h3 className="font-ui text-[15px] font-semibold text-spectral">
              Words of the Grimoire
            </h3>
            <p className="mt-0.5 text-xs text-parchment/55">
              AlcheMix's own vocabulary — the invented words, defined. Mirrored in the manuscript's
              glossary appendix.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWordForm({ open: true })}
            className={PRIMARY_BTN}
            style={{ background: ACCENT }}
          >
            <Plus className="h-3.5 w-3.5" /> Add word
          </button>
        </div>
        {wordForm.open && (
          <div className="mb-4">
            <WordForm
              key={wordForm.initial?.word ?? "new"}
              initial={wordForm.initial}
              takenWords={takenWords}
              onSave={upsertWord}
              onClose={() => setWordForm({ open: false })}
            />
          </div>
        )}
        <div className="overflow-x-auto rounded-2xl p-2 sm:p-3" style={CARD}>
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className={THEAD_ROW}>
                <th className={TH}>Word</th>
                <th className={TH}>Meaning</th>
                <th className={TH}>Origin</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {wordRows.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-sm text-parchment/50">
                    No words match.
                  </td>
                </tr>
              )}
              {wordRows.map(({ w, origin, hidden }) => (
                <tr
                  key={w.word}
                  className="border-t"
                  style={{ ...ROW_BORDER, opacity: hidden ? 0.5 : 1 }}
                >
                  <td className="px-3 py-2.5 align-top font-ui font-medium text-gold whitespace-nowrap">
                    {w.word}
                  </td>
                  <td className="max-w-[460px] px-3 py-2.5 align-top text-parchment/75">
                    {w.meaning}
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <OriginChip origin={origin} hidden={hidden} />
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setWordForm({ open: true, initial: w })}
                        className={ACTION_BTN}
                      >
                        <Pencil className="h-3 w-3" /> {origin === "Built-in" ? "Override" : "Edit"}
                      </button>
                      {BUILTIN_WORDS.has(w.word) && origin !== "Overridden" && (
                        <button
                          type="button"
                          onClick={() => toggleHideWord(w.word)}
                          className={ACTION_BTN}
                          aria-pressed={hidden}
                        >
                          {hidden ? (
                            <>
                              <Eye className="h-3 w-3" /> Unhide
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" /> Hide
                            </>
                          )}
                        </button>
                      )}
                      {origin !== "Built-in" && (
                        <button
                          type="button"
                          onClick={() => setConfirm({ kind: "word", key: w.word, label: w.word })}
                          className={`${ACTION_BTN} hover:text-crimson`}
                        >
                          <Trash2 className="h-3 w-3" />{" "}
                          {origin === "Overridden" ? "Revert" : "Delete"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <SaveBar
        d={d}
        onSave={() => d.save(clean, validate)}
        resetBody="This deletes every custom term, override and hidden flag. The Lexicon goes back to the built-in entries immediately."
      />

      {confirm && (
        <ConfirmDialog
          title={
            confirm.kind === "term" ? `Remove “${confirm.label}”?` : `Remove “${confirm.label}”?`
          }
          body={
            (
              confirm.kind === "term"
                ? BUILTIN_IDS.has(confirm.key)
                : BUILTIN_WORDS.has(confirm.key)
            )
              ? "This drops your override from the draft — the built-in text comes back. Save afterwards to publish."
              : "This removes the custom entry from the draft. Save afterwards to publish."
          }
          confirmLabel="Remove"
          onConfirm={() => {
            if (confirm.kind === "term") removeCustomTerm(confirm.key);
            else removeCustomWord(confirm.key);
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
