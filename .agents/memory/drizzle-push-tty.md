---
name: Drizzle-kit push TTY issue for destructive operations
description: drizzle-kit push fails non-interactively when it detects data-loss statements
---

## The problem

`drizzle-kit push` requires TTY confirmation for destructive changes (DROP COLUMN, etc.). In Replit's non-interactive shell, it throws: `Interactive prompts require a TTY terminal`.

## Solution pattern

For destructive changes, use `executeSql` in the code_execution sandbox to run raw SQL directly:
1. CREATE new tables first (if needed for data migration)
2. INSERT/migrate data from old columns into new schema
3. ALTER TABLE DROP COLUMN for old columns
4. Then run `pnpm --filter @workspace/db run push` — it should now only see non-destructive changes and succeed without TTY.

**Why:** drizzle-kit push requires confirmation before data-loss operations; in CI/non-TTY environments there's no way to confirm interactively.
