# Tech Stack

> Consolidated ECC doc. Covers technology stack, build/tooling, and coding standards.

## Stack

| Layer | Choice | Version | Notes |
|-------|--------|---------|-------|
| Language | TypeScript | ^7.1.2 | `strict` and `noEmit` come from WXT's generated tsconfig. |
| Extension framework | WXT | ^0.20.x | Web Extension Toolkit — entrypoint conventions, `browser` polyfill, storage, MV3 build. |
| UI | React | ^19.1.0 | Popup only, via `@wxt-dev/module-react`. |
| HTML parsing | node-html-parser | ^9.0.22 | Server-side Steam HTML scraping in the background worker. |
| Build / dev | WXT CLI (`wxt`) | | `dev`, `build`, `zip`, per-browser (`-b firefox`). |
| Package manager | npm | | `wxt-dev-wxt/package-lock.json` is the only lockfile; CI runs `npm ci`. |

## Build & tooling

- **Verification gates (all green):** `npm run compile` (`tsc --noEmit`, **0 errors**), `npm test` (Vitest), and `npm run build` (`wxt build`).
- **Tests:** Vitest 5 via WXT's `WxtVitest` plugin (mocks `#imports`/`browser`/`storage`). The unit suite uses `happy-dom` by default. Files that need Node use `// @vitest-environment node`.
- **Build:** `npm run build` (Chrome) / `build:firefox`. Output → `wxt-dev-wxt/dist/`.
- **Package:** `npm run zip` / `zip:firefox` for store submission.
- **Targets:** Chrome (MV3) and Firefox (MV2, desktop 113+ and Android 120+).

## Repository layout

```
epic-free-games-claim/          # git root — README, store-assets/, CLAUDE.md, docs/
└── wxt-dev-wxt/                # ← the actual project
    ├── wxt.config.ts           # manifest, permissions, browser targets
    ├── tsconfig.json           # extends .wxt/tsconfig.json; @/* → project root
    └── entrypoints/
        ├── background.ts       # service worker (orchestrator)
        ├── epic.content.ts     # content script (Epic)
        ├── steam.content.ts    # content script (Steam)
        ├── popup/              # React popup (App, main, html/css)
        ├── components/         # React components
        ├── hooks/useStorage.ts # storage abstraction
        ├── utils/              # helpers, oncePerPageRun
        ├── types/              # shared TS models
        └── enums/              # ClaimFrequency, Platforms, StorageValues, ActiveTabs
```

## Conventions

- **Imports:** absolute via `@/entrypoints/...` (alias `@` → `wxt-dev-wxt/`). Note: imports
  include the `.ts` extension (`allowImportingTsExtensions`).
- **Browser APIs:** import `browser` from `wxt/browser`; storage via `#imports`.
- **Immutability:** prefer new objects/state over in-place mutation (per ECC coding-style).
- **Commits:** Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- **No `console.log`** in production code (one currently violates this — see tech debt).
- Global ECC TypeScript rules apply: `~/.claude/rules/ecc/typescript/{coding-style,testing,security}.md`.
