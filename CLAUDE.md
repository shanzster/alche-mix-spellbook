# AlcheMix

**Read `SCOPE.md` and `REQUIREMENTS.md` before doing anything.** REQUIREMENTS.md
holds owner-set engineering rules (R1: data management renders as TABLES, not
card lists; R2: filter/paginate in the database — never load a whole collection
to filter client-side). SCOPE.md is the scope contract:
what AlcheMix is, the design principles, the shipped module surface, the
prioritized roadmap, what is explicitly out of scope, and the working
conventions (route registration checklist, verification commands).

Quick facts:
- TanStack Start file routes in `src/routes/` (no `src/pages/`, no Next.js
  conventions); `src/routeTree.gen.ts` is auto-generated — never hand-edit.
- Tailwind v4 with CSS custom-property tokens; every surface must work in
  dark AND light mode.
- Real chemistry values only; every AI feature needs a keyless fallback;
  practice counters are engagement, never grades.
- Verify with `npx tsc --noEmit` and `npm run build` before calling work done.

Background documents: `FEATURE_BRAINSTORM.md` (feature gap analysis vs 25
chem-ed platforms) and `docs/brainstorm/` (research pack).

`docs/DATA_INVENTORY.md` is the canonical feature + data-storage inventory
(store IDs D1–D9) used for the owner's DFD and ERD work — consult it for any
diagramming task, and update it in the same commit whenever a feature or
storage shape changes.

More living docs in `docs/`: `LOGS.md` (dated dev log — append a dated entry
for each working day's changes), `SYSTEM_TECHNICALITIES.md` (architecture
reference), `ALGORITHM_OF_THE_SYSTEM.md` (how the core mechanics work), and
`DESIGN_DIRECTION.md` (the approved visual direction — fonts, art recipes,
motion rules; consult it before ANY visual work, update it when a new visual
precedent is set). Keep all four current when features change.
