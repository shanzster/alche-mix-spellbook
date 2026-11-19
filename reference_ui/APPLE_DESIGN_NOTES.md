# reference_ui — Apple design reference (owner-requested, 2026-11-11)

> The owner wants console UIs (starting with the School Admin console) to be
> **as clean and minimalistic as Apple's designs**. This folder is the standing
> reference — consult it whenever UI is discussed. Images below are Apple's own
> published UI (newsroom press shots + WWDC session art + HIG banner).

## The images

| File | What it shows |
|---|---|
| `macos-tahoe-music-sidebar.jpg` | **The console blueprint**: macOS Tahoe Apple Music — translucent light sidebar (plain text rows, tiny inline icons, soft rounded active pill), white content plane, one LARGE bold title ("Home"), generous whitespace, content (album art) is the only color |
| `macos-tahoe-safari.jpg` | Chrome recedes: floating rounded toolbar, content edge-to-edge |
| `macos-tahoe-control-center.jpg` | Control tiles: soft rounded rects, hairline separation, one accent per control |
| `macos-tahoe-shortcuts-notes.jpg` | Productivity surfaces: flat white/neutral cards, SF Pro, minimal borders |
| `macos-tahoe-messages.jpg` | Lists: avatar + two text lines, hairline dividers, no boxes-in-boxes |
| `apple-wwdc-design-session-1.jpg` | Dark-mode component sheet: near-black neutrals, pill buttons, ONE blue accent + red only for destructive |
| `apple-wwdc-design-session-2.jpg` | Light materials: layered soft grays, big radii, diffuse shadows |
| `apple-hig-landing.jpg` | HIG banner |

## The distilled system (apply to AlcheMix consoles)

**Principles (HIG):** Clarity · Deference (chrome serves content, never competes)
· Depth (hierarchy via layers/space, not ornament).

1. **Neutral canvas, one accent.** Background is near-white (`#f5f5f7`-ish) /
   near-black; cards are flat white / dark-elevated. ONE accent color used
   sparingly (active nav, primary button, links); red only for destructive.
   No gradients-as-decoration, no glows, no aurora orbs.
2. **Typography carries the hierarchy.** One sans family (SF Pro ≈ our
   `--font-ui` system sans). Big semibold page title (~28–34px), section heads
   ~17px semibold, body ~15px, captions 12–13px in secondary gray. No display/
   fantasy font anywhere in an Apple-style surface. Numbers get tabular feel,
   weight — not color.
3. **Space, not boxes.** 8pt spacing grid, generous padding. Prefer whitespace
   + hairline dividers (`1px`, ~8% fg) over nested bordered cards. Max one
   level of card.
4. **Soft geometry.** Radius 10–16px (cards ~12–16, controls ~8–10, pills for
   segmented controls). Shadows: barely-there, diffuse (`0 1px 3px` levels) —
   or none; hairline border instead.
5. **Sidebar = text rows.** Translucent/flat sidebar, small icon + label rows,
   rounded soft-fill active state (tinted, not loud), section captions in tiny
   gray uppercase. Identity/footer quiet.
6. **Tables/lists are quiet.** No zebra stripes; hairline row separators,
   left-aligned labels, secondary info in gray, row hover = faint fill.
   Controls (search/filter) in one slim toolbar row.
7. **Buttons:** primary = filled accent, rounded (~10px), medium weight;
   secondary = quiet gray fill or plain text button. 44px min touch target.
8. **Motion:** subtle, fast, purposeful (fades/slides ≤200ms); respect
   `prefers-reduced-motion`.

## AlcheMix adaptation rules (set with the /school rebuild, 2026-11-11)

- Keep the existing CSS tokens + dark/light pairing (SCOPE rule 7) — express
  the Apple look THROUGH tokens (`--color-card`, `--color-border`, accent)
  rather than new hexes.
- The console accent stays the role accent (school admin = amber) but used
  Apple-sparingly: active nav pill, primary buttons, small highlights only.
- `font-ui` everywhere in Apple-style consoles; NO `font-display`/Cinzel, no
  `orb-rune`, no `ArcaneField`, no `glass` stacking inside the console.
- Student-facing surfaces KEEP the grimoire voice — this minimal direction is
  for admin/management consoles (see `docs/DESIGN_DIRECTION.md` §13).
