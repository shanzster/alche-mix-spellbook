# Setup on another PC (Windows)

How to get this project — including all installed Claude Code skills — working on a second machine with the same Claude account.

## 1. Clone the repo

```
git clone https://github.com/shanzster/alche-mix-spellbook.git
cd alche-mix-spellbook
```

All project skills live **inside the repo**, so they arrive with the clone:

- `.agents/skills/` — the actual skill files (26 skills)
- `.claude/skills/` — symlinks into `.agents/skills/` so Claude Code picks them up
- `skills-lock.json` — pinned sources/commits for every skill

Open Claude Code in the repo folder and the skills should be listed automatically.

## 2. Windows symlink caveat

`.claude/skills/*` entries are **git symlinks**. On Windows they only check out as real links if symlink support is on. Before cloning (or re-checkout after):

```
git config --global core.symlinks true
```

and enable **Windows Developer Mode** (Settings → Privacy & Security → For developers), or run Git from an elevated prompt.

If symlinks still come out as plain text files, easiest fix — reinstall the skills from the lock file instead (run inside the repo):

```
npx skills add
```

(the same `skills` CLI used to install them originally; it reads `skills-lock.json`).

## 3. Installed skills (reference list)

If you ever need to reinstall from scratch, these are the sources:

| Skill | Source (GitHub) |
|---|---|
| academy-guide, frontend-design | anthropics/skills |
| agent-harness-construction | affaan-m/ECC |
| analytics | coreyhaines31/marketingskills |
| code-review | mattpocock/skills |
| context-engineering | addyosmani/agent-skills |
| design-taste-frontend | Leonxlnx/taste-skill |
| firebase-* (10 skills) + xcode-project-setup | firebase/agent-skills |
| hallmark | Nutlope/hallmark |
| impeccable | pbakaus/impeccable |
| ponytail | DietrichGebert/ponytail |
| reverse-engineer-anything | morluto/rea |
| seo-agentic | AgriciDaniel/claude-seo |
| ui-ux-pro-max | nextlevelbuilder/ui-ux-pro-max-skill |
| unslop | heydamir/unslop |
| web-design-guidelines | vercel-labs/agent-skills |

Install any one manually with:

```
npx skills add <owner>/<repo>
```

## 4. Plugins (NOT in the repo — install per machine)

Plugins are user-level, so they must be installed once on the new PC. In Claude Code run:

```
/plugin install remotion@remotion
```

Currently installed here: **remotion** v4.0.540.

## 5. Not synced, by design

- `.claude/settings.local.json` — machine-local permissions, gitignored. Each PC builds its own as you approve tools.
- `.env` / secrets — gitignored; copy manually if needed.
- `~/.claude/` personal config — per machine.
