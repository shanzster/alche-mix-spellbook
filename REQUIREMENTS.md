# AlcheMix — Engineering Requirements (owner-set)

> Standing requirements the owner has set for how features must be built.
> Check this file before building or restyling any surface. Companions:
> `SCOPE.md` (what to build), `docs/DESIGN_DIRECTION.md` (how it looks —
> §13 Apple-minimal consoles + `reference_ui/`).

## R1 · Data management = TABLES, not cards (owner, 2026-11-11)

Any console surface whose job is managing records — rosters, teacher lists,
user directories, class lists, audit logs, inventories — renders as a real
`<table>` with one row per record and one column per attribute. Stacked
"card rows" (name + a pile of chips) are banned for data management; they
hide the schema and don't scale visually.

- Columns are scannable attributes (name, status, counts, dates, code…);
  actions live in a trailing column.
- Row details that don't fit a column (e.g. an ID/selfie review) expand as
  a secondary row beneath (`colSpan`), not a separate card.
- Wide tables scroll horizontally inside their own container (SCOPE rule 7).
- Cards remain correct for NON-tabular surfaces: stat tiles, summaries,
  settings forms, single-entity detail panes.

## R2 · Big data: filter in the DATABASE, never load-everything (owner, 2026-11-11)

Lists must stay correct and affordable at real scale (thousands of rows):

- **Query-side narrowing first.** Filters that the user picks (school, class,
  role, status) belong in the Firestore query (`where(...)`), not in a
  client-side `Array.filter` over a full collection download.
- **Page in the database.** Use `limit()` + `startAfter()` cursors (or
  equivalent) so a page of N rows costs N reads — never fetch the whole
  collection and slice it in memory.
- **Aggregate cheaply.** Prefer denormalized counters / `getCountFromServer`
  over downloading documents just to count them.
- Free-text search over a page of results may stay client-side; anything
  structural (status, class, role, date range) must be query-side.
- **Current state (known debt):** the school/admin consoles subscribe to
  whole school-scoped (or platform-wide) collections and filter/paginate in
  the client. Acceptable at pilot scale; MUST move to query-side filters +
  cursors before a real multi-school deployment. Any NEW list built from
  today follows this rule from the start.

## R3 · Carried-over non-negotiables (see SCOPE.md for detail)

- Real chemistry values only · keyless AI fallbacks · practice ≠ grades.
- Both themes, token-driven styling, mobile-friendly.
- Verify with `npx tsc --noEmit` + `npm run build` before calling work done.
