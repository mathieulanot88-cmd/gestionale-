---
name: Orval codegen auto-fix for api-zod index.ts
description: The post-merge task added a node script to orval.config that auto-removes the duplicate export
---

## The quirk

Orval generates `lib/api-zod/src/index.ts` with two exports:
```ts
export * from "./generated/api";
export * from './generated/types';  // ← stale duplicate, causes TS errors
```

## The fix

The codegen script in `lib/api-spec/package.json` includes a node inline script that auto-removes the duplicate line after orval runs. As of the current session, this works automatically — no manual fix needed after `pnpm --filter @workspace/api-spec run codegen`.

**Why:** If this stops working or gets reverted, manually overwrite lib/api-zod/src/index.ts to contain only `export * from "./generated/api";`
