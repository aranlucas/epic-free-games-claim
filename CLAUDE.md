# CLAUDE.md

A Chrome (MV3) and Firefox (MV2) extension that claims free games from Epic, Steam, GOG, IndieGala and Prime Gaming. The project is in `wxt-dev-wxt/`: run every command there. More than 20,000 people use it and no store can roll a release back, so follow the rules in [RELEASING.md](RELEASING.md) for every change.

**Verify:** `npm run compile`, `npm test` and `npm run build` must stay green. For manifest, popup or storage changes also run `npm run build:firefox` and `npm run release-check` (needs network, Chromium and Firefox). `npm run canary` checks the live stores in a visible browser: Epic answers headless ones with 403. After a store changes, update the canary with the code. npm is the only package manager; don't add another lockfile.

## Claiming

- Never complete an order that isn't free. `epicOrderTotal.ts` reads the total again right before the click; an unreadable total refuses the order.
- Epic claim tabs open one at a time, on every path. A card's pick never runs alongside a run's checkout (`pickQueue`), and never goes through `claimEpicGames` / `claimIndieGalaFreebies`: they prune the claimed records to the games given.
- List-only mode opens no claim tab except for a game the user picks. Prime Gaming can't be picked: its page claims every offer at once.
- Shared stored lists change only through `updateStorageItem`, in the background. Tabs and the popup send a message; overlapping writes lost claims and codes before.
- Chrome ends an MV3 worker after about 30 s without an event or extension API call, and a pending timer doesn't count. Every long background wait makes a cheap API call every 3 s, and a message for a long job is answered at once.
- Every background store request goes through `fetchStore`, so it has a time limit.
- Where a response has an unexpected shape, throw `StoreChangedError`; never fail silently. A 403 is a rate limit or bot check ("network"), except from Luna's GraphQL, where it means the Origin rule failed.
- A background sign-in recheck records only `true`: a worker's request may lack the cookie, so a negative proves nothing.
- Epic's checkout and "Get" are read in English only; claim tabs open Epic in English.

## `wxt.config.ts` and access

- `host_permissions` holds only Steam and Epic's API. A new install-time host, permission or static content-script match makes Chrome disable the extension until each user approves it. Every other host is an optional group in `utils/optionalAccess.ts`, requested when its switch is turned on.
- A feature is on only when its flag is on **and** its groups are granted, in the background and the popup. Never gate on the flag alone.
- Chrome counts a static content-script match as granted only while that origin is not also declared optional, so `epicStore` is optional on MV2 only (`MV2_ONLY_GROUPS`).
- Requesting an undeclared origin throws in Chrome. Check `dist/chrome-mv3/manifest.json` after a build.

## Privacy

- The Firefox manifest declares `data_collection_permissions: none`: put no diagnostics, language or install date in an address there. Problem reports go through the clipboard.
- Logs and reports never hold account names, codes, page body text, or the text of Epic's alerts.

## Popup

- Firefox for Android opens the popup as a full page: no hover, narrow screen. Test UI changes there (`npx web-ext run -t firefox-android`) and in Firefox.
- Every popup default matches the background's default for that key, since nothing writes defaults to storage.
- No emoji or glyph icons (use `Icon.tsx`), no "·" separators. Explain settings with `InfoTip`. Game titles and store names carry `translate="no"`.
- A new text key goes in all 15 catalogs in `public/_locales/`, with a `description` in English's; then run `npx wxt prepare`. Slovenian addresses the user formally.

## Conventions

- Use `browser` from `wxt/browser`, import through `@/entrypoints/...`, and create new objects instead of mutating.
- Storage tests need `// @vitest-environment node` to avoid an esbuild/jsdom `TextEncoder` clash.
- PRs merge as one squashed commit with a Conventional Commits subject ending in `(#<n>)`.
- `.github/scripts/scamCommentGuard.mjs` deletes download-and-run comments that bots post on new issues. Test it with `node --test .github/scripts/*.test.mjs` from the repo root.
