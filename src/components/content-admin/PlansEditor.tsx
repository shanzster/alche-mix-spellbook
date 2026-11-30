import { Plus } from "lucide-react";
import type { PlanTier, PlansContent } from "../../lib/content";
import {
  ACCENT,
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

function tierId(name: string, taken: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "plan";
  let id = base;
  let n = 2;
  while (taken.has(id)) id = `${base}-${n++}`;
  return id;
}

/** Editor for `content/plans` — the tiers shown on For Schools. */
export function PlansEditor() {
  const d = useDraft("plans");
  const c = d.draft;
  const set = <K extends keyof PlansContent>(k: K, v: PlansContent[K]) =>
    d.patch({ [k]: v } as Partial<PlansContent>);
  const setTier = (i: number, p: Partial<PlanTier>) =>
    set(
      "tiers",
      c.tiers.map((t, j) => (j === i ? { ...t, ...p } : t)),
    );

  const validate = (x: PlansContent): string | null => {
    if (!x.title) return "The plans section needs a title.";
    if (x.tiers.length === 0) return "Add at least one plan.";
    for (let i = 0; i < x.tiers.length; i++) {
      const t = x.tiers[i];
      if (!t.name) return `Plan ${i + 1} needs a name.`;
      if (!t.cta) return `Plan ${i + 1} needs a button label.`;
      if (t.features.length === 0) return `Plan ${i + 1} needs at least one feature line.`;
    }
    if (x.contactHref && !/^(mailto:|https?:\/\/|\/)/.test(x.contactHref))
      return "The contact link must start with mailto:, http(s):// or /.";
    const k = x.calculator;
    for (const [label, v] of [
      ["deck price", k.deckPrice],
      ["Classroom plan price", k.classroomPrice],
      ["School plan price", k.schoolPrice],
    ] as const)
      if (v != null && (!Number.isFinite(v) || v < 0))
        return `The ${label} must be a positive number.`;
    if (!Number.isInteger(k.studentsPerDeck) || k.studentsPerDeck < 1 || k.studentsPerDeck > 40)
      return "Students per deck must be a whole number from 1 to 40.";
    return null;
  };
  const setCalc = (p: Partial<PlansContent["calculator"]>) =>
    set("calculator", { ...c.calculator, ...p });
  const money = (v: number | null) => (v == null ? "" : String(v));
  const parseMoney = (s: string): number | null => {
    const t = s.replace(/[^\d.]/g, "");
    return t === "" ? null : Number(t);
  };

  // `highlight` is omitted when false — never store a dead optional.
  const clean = (x: PlansContent): PlansContent => {
    const t = deepTrim(x);
    return {
      ...t,
      tiers: t.tiers.map((tier) => {
        const { highlight, ...rest } = tier;
        return highlight ? { ...rest, highlight: true } : rest;
      }),
    };
  };

  return (
    <div className="space-y-5">
      <Group title="Section copy" sub="The heading over the tiers on For Schools.">
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <Field label="Eyebrow">
            <input
              value={c.eyebrow}
              onChange={(e) => set("eyebrow", e.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Title">
            <input
              value={c.title}
              onChange={(e) => set("title", e.target.value)}
              className={INPUT}
            />
          </Field>
        </div>
        <Field label="Intro">
          <textarea
            value={c.intro}
            onChange={(e) => set("intro", e.target.value)}
            className={TEXTAREA}
            rows={3}
          />
        </Field>
      </Group>

      <Group
        title="Tiers"
        sub="Each card on the page. Mark one as highlighted to draw the eye."
        right={
          <button
            type="button"
            onClick={() =>
              set("tiers", [
                ...c.tiers,
                {
                  id: tierId("new-plan", new Set(c.tiers.map((t) => t.id))),
                  name: "",
                  price: "",
                  period: "",
                  blurb: "",
                  features: [],
                  cta: "Enquire",
                },
              ])
            }
            className={GHOST_BTN}
          >
            <Plus className="h-3.5 w-3.5" /> Add plan
          </button>
        }
      >
        {c.tiers.length === 0 && (
          <p className="text-sm text-parchment/55">No plans — add one above.</p>
        )}
        {c.tiers.map((t, i) => (
          <div
            key={t.id}
            className="rounded-xl p-4"
            style={{
              border: `1px solid ${t.highlight ? `color-mix(in oklab, ${ACCENT} 45%, transparent)` : "var(--color-border)"}`,
            }}
          >
            <div className="mb-3 flex items-center gap-2">
              <span className="w-7 flex-none text-center font-ui text-xs font-semibold text-parchment/45">
                {i + 1}
              </span>
              <input
                value={t.name}
                onChange={(e) => {
                  const taken = new Set(c.tiers.filter((_, j) => j !== i).map((x) => x.id));
                  setTier(i, {
                    name: e.target.value,
                    id: t.id.startsWith("new-plan") ? tierId(e.target.value, taken) : t.id,
                  });
                }}
                placeholder="Plan name, e.g. School"
                aria-label={`Plan ${i + 1} name`}
                className={INPUT}
              />
              <label className="inline-flex flex-none cursor-pointer items-center gap-2 text-xs text-parchment/70">
                <input
                  type="checkbox"
                  checked={!!t.highlight}
                  onChange={(e) => setTier(i, { highlight: e.target.checked })}
                  style={{ accentColor: ACCENT }}
                />
                Highlight
              </label>
              <RowControls
                index={i}
                total={c.tiers.length}
                onMove={(a, b) => set("tiers", moveItem(c.tiers, a, b))}
                onDelete={() =>
                  set(
                    "tiers",
                    c.tiers.filter((_, j) => j !== i),
                  )
                }
                deleteLabel="Delete plan"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Price" hint="Leave empty to show “Ask for a quote”.">
                <input
                  value={t.price}
                  onChange={(e) => setTier(i, { price: e.target.value })}
                  placeholder="₱—"
                  className={INPUT}
                />
              </Field>
              <Field label="Period" hint="e.g. per school · per school year">
                <input
                  value={t.period}
                  onChange={(e) => setTier(i, { period: e.target.value })}
                  className={INPUT}
                />
              </Field>
              <Field label="Button label">
                <input
                  value={t.cta}
                  onChange={(e) => setTier(i, { cta: e.target.value })}
                  className={INPUT}
                />
              </Field>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Field label="Blurb">
                <textarea
                  value={t.blurb}
                  onChange={(e) => setTier(i, { blurb: e.target.value })}
                  className={TEXTAREA}
                  rows={4}
                />
              </Field>
              <LinesField
                label="Features"
                value={t.features}
                onChange={(v) => setTier(i, { features: v })}
                rows={4}
              />
            </div>
          </div>
        ))}
      </Group>

      <Group
        title="Under the tiers"
        sub="The card-set line, the pricing footnote and where the buttons go."
      >
        <Field label="Card-set note">
          <textarea
            value={c.cardSetNote}
            onChange={(e) => set("cardSetNote", e.target.value)}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
        <Field label="Footnote">
          <textarea
            value={c.footnote}
            onChange={(e) => set("footnote", e.target.value)}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
        <Field
          label="Contact link"
          hint="Where every “Enquire” button points — a mailto: address or a URL."
        >
          <input
            value={c.contactHref}
            onChange={(e) => set("contactHref", e.target.value)}
            placeholder="mailto:hello@example.com"
            className={INPUT}
          />
        </Field>
      </Group>

      <Group
        title="Deck calculator"
        sub="The “how many decks” panel under the tiers. Leave a price empty until it is decided — the calculator then shows counts only and the quote link carries the numbers."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Price per deck (₱)" hint="One 20-card set.">
            <input
              inputMode="decimal"
              value={money(c.calculator.deckPrice)}
              onChange={(e) => setCalc({ deckPrice: parseMoney(e.target.value) })}
              placeholder="e.g. 450"
              className={INPUT}
            />
          </Field>
          <Field label="Classroom plan (₱)" hint="Per section, per school year.">
            <input
              inputMode="decimal"
              value={money(c.calculator.classroomPrice)}
              onChange={(e) => setCalc({ classroomPrice: parseMoney(e.target.value) })}
              placeholder="e.g. 2500"
              className={INPUT}
            />
          </Field>
          <Field label="School plan (₱)" hint="Whole school, per school year.">
            <input
              inputMode="decimal"
              value={money(c.calculator.schoolPrice)}
              onChange={(e) => setCalc({ schoolPrice: parseMoney(e.target.value) })}
              placeholder="e.g. 15000"
              className={INPUT}
            />
          </Field>
          <Field label="Students per deck" hint="Drives the suggested decks per section.">
            <input
              type="number"
              min={1}
              max={40}
              value={c.calculator.studentsPerDeck}
              onChange={(e) => setCalc({ studentsPerDeck: Number(e.target.value) })}
              className={INPUT}
            />
          </Field>
        </div>
        <Field label="Small print under the total">
          <textarea
            value={c.calculator.note}
            onChange={(e) => setCalc({ note: e.target.value })}
            className={TEXTAREA}
            rows={2}
          />
        </Field>
      </Group>

      <SaveBar
        d={d}
        onSave={() => d.save(clean, validate)}
        resetBody="This deletes your saved plans. For Schools goes back to the built-in tiers (with no prices) immediately."
      />
    </div>
  );
}
