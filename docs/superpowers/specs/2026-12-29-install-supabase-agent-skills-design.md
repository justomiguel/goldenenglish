# Install Supabase agent skills

**Intent:** Run `npx skills add supabase/agent-skills` so this repo has the current Supabase agent skills.

**Done when:**
- The command has run in the repo root.
- `skills-lock.json` lists the skills from `supabase/agent-skills`.
- Each installed skill has a `SKILL.md` under `.agents/skills/`.

**Out of scope:**
- Product code, env files, and local app startup.
- Other skill packs.

**Current state:** `skills-lock.json` already has `supabase-postgres-best-practices` from `supabase/agent-skills`. The pack also ships a `supabase` skill that is not in the lock file.

**Gate 0:** Cursor hooks block `npx skills add` until this spec is approved.
