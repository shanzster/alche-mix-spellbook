import { Plus } from "lucide-react";
import type { LandingContent } from "../../lib/content";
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

/** Editor for `content/landing` — the public home page's copy. */
export function LandingEditor() {
  const d = useDraft("landing");
  const c = d.draft;
  const set = <K extends keyof LandingContent>(k: K, v: LandingContent[K]) =>
    d.patch({ [k]: v } as Partial<LandingContent>);

  const validate = (x: LandingContent): string | null => {
    if (!x.heroTitleA || !x.heroTitleB) return "The headline needs both lines.";
    if (!x.whatTitle) return "Chapter I needs a title.";
    if (x.whatParagraphs.length === 0) return "Chapter I needs at least one paragraph.";
    if (x.steps.length === 0) return "The journey needs at least one step.";
    if (x.steps.some((s) => !s.title || !s.body))
      return "Every journey step needs a title and a body.";
    if (x.stats.some((s) => !s.n || !s.label)) return "Every stat needs a number and a label.";
    if (x.trust.some((t) => !t.label || !t.body))
      return "Every source in the trust strip needs a short name and a sentence.";
    return null;
  };

  return (
    <div className="space-y-5">
      <Group title="Hero" sub="The first screen. Keep the headline to two short lines.">
        <Field label="Eyebrow">
          <input
            value={c.heroEyebrow}
            onChange={(e) => set("heroEyebrow", e.target.value)}
            className={INPUT}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Headline — line 1">
            <input
              value={c.heroTitleA}
              onChange={(e) => set("heroTitleA", e.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Headline — line 2">
            <input
              value={c.heroTitleB}
              onChange={(e) => set("heroTitleB", e.target.value)}
              className={INPUT}
            />
          </Field>
        </div>
        <Field label="Tagline">
          <textarea
            value={c.heroTagline}
            onChange={(e) => set("heroTagline", e.target.value)}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Primary button">
            <input
              value={c.primaryCta}
              onChange={(e) => set("primaryCta", e.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Secondary button">
            <input
              value={c.secondaryCta}
              onChange={(e) => set("secondaryCta", e.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Footnote">
            <input
              value={c.heroFootnote}
              onChange={(e) => set("heroFootnote", e.target.value)}
              className={INPUT}
            />
          </Field>
        </div>
      </Group>

      <Group
        title="Chapter I — What is AlcheMix"
        sub="The plain explanation a first-time reader needs. Honest first, poetry second."
      >
        <Field label="Title">
          <input
            value={c.whatTitle}
            onChange={(e) => set("whatTitle", e.target.value)}
            className={INPUT}
          />
        </Field>
        <LinesField
          label="Paragraphs"
          hint="One paragraph per line."
          value={c.whatParagraphs}
          onChange={(v) => set("whatParagraphs", v)}
          rows={6}
        />
        <div>
          <p className="mb-2 text-xs font-medium text-parchment/55">Tallies</p>
          <div className="space-y-2">
            {c.stats.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={s.n}
                  onChange={(e) =>
                    set(
                      "stats",
                      c.stats.map((x, j) => (j === i ? { ...x, n: e.target.value } : x)),
                    )
                  }
                  placeholder="12"
                  aria-label={`Stat ${i + 1} number`}
                  className={`${INPUT} w-24 flex-none`}
                />
                <input
                  value={s.label}
                  onChange={(e) =>
                    set(
                      "stats",
                      c.stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                    )
                  }
                  placeholder="physical cards"
                  aria-label={`Stat ${i + 1} label`}
                  className={INPUT}
                />
                <RowControls
                  index={i}
                  total={c.stats.length}
                  onMove={(a, b) => set("stats", moveItem(c.stats, a, b))}
                  onDelete={() =>
                    set(
                      "stats",
                      c.stats.filter((_, j) => j !== i),
                    )
                  }
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => set("stats", [...c.stats, { n: "", label: "" }])}
            className={`${GHOST_BTN} mt-2`}
          >
            <Plus className="h-3.5 w-3.5" /> Add tally
          </button>
        </div>
      </Group>

      <Group
        title="Where the chemistry comes from"
        sub="The trust strip under Chapter I — the standards and sources behind the data (IUPAC, GHS, DepEd…). Short name + one sentence each."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Eyebrow">
            <input
              value={c.trustEyebrow}
              onChange={(e) => set("trustEyebrow", e.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Title">
            <input
              value={c.trustTitle}
              onChange={(e) => set("trustTitle", e.target.value)}
              className={INPUT}
            />
          </Field>
        </div>
        <div className="space-y-3">
          {c.trust.map((t, i) => (
            <div
              key={i}
              className="rounded-xl p-3"
              style={{ border: "1px solid var(--color-border)" }}
            >
              <div className="mb-2 flex items-center gap-2">
                <input
                  value={t.label}
                  onChange={(e) =>
                    set(
                      "trust",
                      c.trust.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                    )
                  }
                  placeholder="IUPAC"
                  aria-label={`Source ${i + 1} name`}
                  className={`${INPUT} sm:w-56 sm:flex-none`}
                />
                <RowControls
                  index={i}
                  total={c.trust.length}
                  onMove={(a, b) => set("trust", moveItem(c.trust, a, b))}
                  onDelete={() =>
                    set(
                      "trust",
                      c.trust.filter((_, j) => j !== i),
                    )
                  }
                />
              </div>
              <textarea
                value={t.body}
                onChange={(e) =>
                  set(
                    "trust",
                    c.trust.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)),
                  )
                }
                placeholder="What this source guarantees, in one sentence"
                aria-label={`Source ${i + 1} body`}
                className={TEXTAREA}
                rows={2}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => set("trust", [...c.trust, { label: "", body: "" }])}
          className={GHOST_BTN}
        >
          <Plus className="h-3.5 w-3.5" /> Add source
        </button>
      </Group>

      <Group
        title="Chapter II — The journey"
        sub="The start-to-end story, in the order a class meets it. Five steps is the sweet spot."
      >
        <Field label="Title">
          <input
            value={c.journeyTitle}
            onChange={(e) => set("journeyTitle", e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Intro">
          <textarea
            value={c.journeyIntro}
            onChange={(e) => set("journeyIntro", e.target.value)}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
        <div className="space-y-3">
          {c.steps.map((s, i) => (
            <div
              key={i}
              className="rounded-xl p-3"
              style={{ border: "1px solid var(--color-border)" }}
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="w-7 flex-none text-center font-ui text-xs font-semibold text-parchment/45">
                  {i + 1}
                </span>
                <input
                  value={s.title}
                  onChange={(e) =>
                    set(
                      "steps",
                      c.steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)),
                    )
                  }
                  placeholder="Step title"
                  aria-label={`Step ${i + 1} title`}
                  className={INPUT}
                />
                <RowControls
                  index={i}
                  total={c.steps.length}
                  onMove={(a, b) => set("steps", moveItem(c.steps, a, b))}
                  onDelete={() =>
                    set(
                      "steps",
                      c.steps.filter((_, j) => j !== i),
                    )
                  }
                />
              </div>
              <textarea
                value={s.body}
                onChange={(e) =>
                  set(
                    "steps",
                    c.steps.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)),
                  )
                }
                placeholder="What happens in this step"
                aria-label={`Step ${i + 1} body`}
                className={TEXTAREA}
                rows={2}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => set("steps", [...c.steps, { title: "", body: "" }])}
          className={GHOST_BTN}
        >
          <Plus className="h-3.5 w-3.5" /> Add step
        </button>
      </Group>

      <Group
        title="The forge demo"
        sub="The label and explanation shown above the live forge — the reviewer asked that the demo never appears unexplained."
      >
        <Field label="Title">
          <input
            value={c.forgeTitle}
            onChange={(e) => set("forgeTitle", e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Explainer">
          <textarea
            value={c.forgeExplainer}
            onChange={(e) => set("forgeExplainer", e.target.value)}
            className={TEXTAREA}
            rows={3}
          />
        </Field>
      </Group>

      <Group title="The two doors" sub="Students and educators.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-4">
            <Field label="Students — title">
              <input
                value={c.studentsTitle}
                onChange={(e) => set("studentsTitle", e.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Students — blurb">
              <textarea
                value={c.studentsBlurb}
                onChange={(e) => set("studentsBlurb", e.target.value)}
                className={TEXTAREA}
                rows={3}
              />
            </Field>
          </div>
          <div className="space-y-4">
            <Field label="Educators — title">
              <input
                value={c.educatorsTitle}
                onChange={(e) => set("educatorsTitle", e.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Educators — blurb">
              <textarea
                value={c.educatorsBlurb}
                onChange={(e) => set("educatorsBlurb", e.target.value)}
                className={TEXTAREA}
                rows={3}
              />
            </Field>
          </div>
        </div>
      </Group>

      <Group title="Closing summons" sub="The last call to action.">
        <Field label="Title">
          <input
            value={c.summonsTitle}
            onChange={(e) => set("summonsTitle", e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Body">
          <textarea
            value={c.summonsBody}
            onChange={(e) => set("summonsBody", e.target.value)}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
      </Group>

      <SaveBar
        d={d}
        onSave={() => d.save((x) => deepTrim(x), validate)}
        resetBody="This deletes your saved landing copy. The home page goes back to the built-in text immediately."
      />
    </div>
  );
}
