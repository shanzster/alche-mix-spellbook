import { Plus } from "lucide-react";
import type { AboutContent, AboutSection } from "../../lib/content";
import {
  Field,
  GHOST_BTN,
  Group,
  INPUT,
  LinesField,
  RowControls,
  SaveBar,
  TEXTAREA,
  deepTrim,
  moveItem,
  useDraft,
} from "./kit";

function sectionId(label: string, taken: Set<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "section";
  let id = base;
  let n = 2;
  while (taken.has(id)) id = `${base}-${n++}`;
  return id;
}

/** Editor for `content/about` — sections, colophon, privacy. */
export function AboutEditor() {
  const d = useDraft("about");
  const c = d.draft;
  const set = <K extends keyof AboutContent>(k: K, v: AboutContent[K]) =>
    d.patch({ [k]: v } as Partial<AboutContent>);
  const setSection = (i: number, p: Partial<AboutSection>) =>
    set(
      "sections",
      c.sections.map((s, j) => (j === i ? { ...s, ...p } : s)),
    );

  const validate = (x: AboutContent): string | null => {
    if (!x.heroTitle) return "The page needs a title.";
    if (x.sections.length === 0) return "Add at least one section.";
    for (let i = 0; i < x.sections.length; i++) {
      const s = x.sections[i];
      if (!s.label || !s.title) return `Section ${i + 1} needs a label and a title.`;
      if (s.paragraphs.length === 0) return `Section ${i + 1} needs at least one paragraph.`;
    }
    return null;
  };

  // Omit `bullets` when empty — never store an empty optional.
  const clean = (x: AboutContent): AboutContent => {
    const t = deepTrim(x);
    return {
      ...t,
      sections: t.sections.map((s) => {
        const { bullets, ...rest } = s;
        return bullets && bullets.length > 0 ? { ...rest, bullets } : rest;
      }),
    };
  };

  return (
    <div className="space-y-5">
      <Group title="Hero" sub="Title and the one-line tagline under it.">
        <Field label="Title">
          <input
            value={c.heroTitle}
            onChange={(e) => set("heroTitle", e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Tagline">
          <textarea
            value={c.heroTagline}
            onChange={(e) => set("heroTagline", e.target.value)}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
      </Group>

      <Group
        title="Sections"
        sub="Numbered chapters, in order. Keep About to what the platform IS and WHY — how it works belongs on the How It Works page."
        right={
          <button
            type="button"
            onClick={() =>
              set("sections", [
                ...c.sections,
                {
                  id: sectionId("new-section", new Set(c.sections.map((s) => s.id))),
                  label: "",
                  title: "",
                  paragraphs: [],
                },
              ])
            }
            className={GHOST_BTN}
          >
            <Plus className="h-3.5 w-3.5" /> Add section
          </button>
        }
      >
        {c.sections.length === 0 && (
          <p className="text-sm text-parchment/55">No sections — add one above.</p>
        )}
        {c.sections.map((s, i) => (
          <div
            key={s.id}
            className="rounded-xl p-4"
            style={{ border: "1px solid var(--color-border)" }}
          >
            <div className="mb-3 flex items-center gap-2">
              <span className="w-7 flex-none text-center font-ui text-xs font-semibold text-parchment/45">
                {i + 1}
              </span>
              <input
                value={s.label}
                onChange={(e) => {
                  const taken = new Set(c.sections.filter((_, j) => j !== i).map((x) => x.id));
                  setSection(i, {
                    label: e.target.value,
                    id: s.id.startsWith("new-section") ? sectionId(e.target.value, taken) : s.id,
                  });
                }}
                placeholder="Label (eyebrow), e.g. What it is"
                aria-label={`Section ${i + 1} label`}
                className={`${INPUT} sm:max-w-xs`}
              />
              <input
                value={s.title}
                onChange={(e) => setSection(i, { title: e.target.value })}
                placeholder="Section title"
                aria-label={`Section ${i + 1} title`}
                className={INPUT}
              />
              <RowControls
                index={i}
                total={c.sections.length}
                onMove={(a, b) => set("sections", moveItem(c.sections, a, b))}
                onDelete={() =>
                  set(
                    "sections",
                    c.sections.filter((_, j) => j !== i),
                  )
                }
                deleteLabel="Delete section"
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
              <LinesField
                label="Paragraphs"
                hint="One paragraph per line."
                value={s.paragraphs}
                onChange={(v) => setSection(i, { paragraphs: v })}
                rows={5}
              />
              <LinesField
                label="Bullets (optional)"
                hint="One bullet per line; leave empty for none."
                value={s.bullets}
                onChange={(v) => setSection(i, { bullets: v })}
                rows={5}
              />
            </div>
          </div>
        ))}
      </Group>

      <Group title="Colophon — who built it" sub="Shown as a small table of facts.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Proponent">
            <input
              value={c.colophon.proponent}
              onChange={(e) => set("colophon", { ...c.colophon, proponent: e.target.value })}
              className={INPUT}
            />
          </Field>
          <Field label="Institution">
            <input
              value={c.colophon.institution}
              onChange={(e) => set("colophon", { ...c.colophon, institution: e.target.value })}
              className={INPUT}
            />
          </Field>
          <Field label="Adviser">
            <input
              value={c.colophon.adviser}
              onChange={(e) => set("colophon", { ...c.colophon, adviser: e.target.value })}
              className={INPUT}
            />
          </Field>
          <Field label="Piloted at">
            <input
              value={c.colophon.pilot}
              onChange={(e) => set("colophon", { ...c.colophon, pilot: e.target.value })}
              className={INPUT}
            />
          </Field>
        </div>
      </Group>

      <Group title="Privacy" sub="Written for the parents and teachers who read it first.">
        <div className="grid gap-4 sm:grid-cols-2">
          <LinesField
            label="What is collected"
            value={c.privacyCollected}
            onChange={(v) => set("privacyCollected", v)}
            rows={5}
          />
          <LinesField
            label="What is not"
            value={c.privacyNot}
            onChange={(v) => set("privacyNot", v)}
            rows={5}
          />
        </div>
        <Field label="Closing note">
          <textarea
            value={c.privacyNote}
            onChange={(e) => set("privacyNote", e.target.value)}
            className={TEXTAREA}
            rows={3}
          />
        </Field>
      </Group>

      <SaveBar
        d={d}
        onSave={() => d.save(clean, validate)}
        resetBody="This deletes your saved About copy. The page goes back to the built-in text immediately."
      />
    </div>
  );
}
