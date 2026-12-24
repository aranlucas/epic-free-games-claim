---
name: verify
description: Verify the Free Game Claimer extension by loading the built extension in headless Chromium with no network and driving the popup against a stubbed Epic store. Use after changing the popup, background checks, store parsing, storage or the build. Skip for docs, store listing images and test-only changes.
---

# Verify the extension

`npm run compile`, `npm test` and `npm run build` are the repo's own gates. This skill shows what a user sees in the popup.

The browser cannot reach any store: every host name fails to resolve, and only Epic's free games list has a stubbed answer. **Do not remove `--host-resolver-rules`, sign in to a store, or use a real browser profile without an explicit go-ahead.** With a signed-in account the extension claims real games.

## Launch

Needs Node 26. No secrets, no ports. Run everything in one shell, from the repo root.

```sh
cd wxt-dev-wxt && npm ci && npx playwright install --no-shell chromium && npm run build
EXT=$PWD/dist/chrome-mv3; OUT=$(mktemp -d)
CHROMIUM=$(node -p 'require("playwright").chromium.executablePath()')
cat > "$OUT/cli.json" <<JSON
{"browser":{"browserName":"chromium","userDataDir":"$OUT/profile","launchOptions":{
  "executablePath":"$CHROMIUM","headless":true,
  "args":["--disable-extensions-except=$EXT","--load-extension=$EXT","--host-resolver-rules=MAP * ~NOTFOUND"]}}}
JSON
cd "$OUT"
node -e '
const promo = (startDate, endDate) => [{ promotionalOffers: [{ startDate, endDate, discountSetting: { discountPercentage: 0 } }] }];
const game = (title, pageSlug, now, next) => ({ title, offerType: "BASE_GAME", price: { totalPrice: { discountPrice: 0, originalPrice: 1999 } },
  catalogNs: { mappings: [{ pageSlug }] }, promotions: { promotionalOffers: now, upcomingPromotionalOffers: next } });
console.log(JSON.stringify({ data: { Catalog: { searchStore: { elements: [
  game("Stub Game", "stub-game", promo("2020-01-01", "2099-01-01"), []),
  game("<b>Next</b> Week", "next-week", [], promo("2098-01-01", "2099-01-01"))] } } } }));' > epic.json
cat > popup.js <<'JS'
async (page) => {
  const worker = page.context().serviceWorkers()[0];
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
  await page.evaluate(() => chrome.storage.local.set({ listOnly: true, steamCheck: false, epicSalesCheck: false }));
}
JS
cat > check.js <<'JS'
async (page) => {
  const since = new Date().toISOString();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Check now" }).click();
  const finished = () => page.evaluate(async (since) => {
    const { isClaiming, epicHealth } = await chrome.storage.local.get(["isClaiming", "epicHealth"]);
    return !isClaiming && [epicHealth?.lastOkAt, epicHealth?.lastError?.at].some((at) => at > since);
  }, since);
  for (let i = 0; i < 120 && !(await finished()); i++) await page.waitForTimeout(250);
}
JS
pw() { npx -y @playwright/cli@latest -s=claimer "$@"; }
stub() { pw unroute > /dev/null; pw route '**/freeGamesPromotions*' "$@" > /dev/null; }
pw open --config="$OUT/cli.json" about:blank
stub --body-file=epic.json
pw run-code --filename=popup.js
```

Ready when the page title is `Free Game Claimer`. A second tab that failed to load `svitspindler.com` is the welcome page, blocked on purpose.

## Drive

1. Fresh install. The popup shows `0 games claimed`, a `First claim at ...` time 30 minutes after install, and `List only, don't claim` switched on.

```sh
pw --raw snapshot | grep -E 'games claimed|First claim|List only'
pw screenshot --filename="$OUT/settings.png" > /dev/null
```

2. Check the store. `Stub Game` is listed with `Open` and `Claim`, and `Coming next (1)` shows `<b>Next</b> Week` as plain text. Still `0 games claimed`, and no new tab.

```sh
pw run-code --filename=check.js > /dev/null
pw click "getByRole('button', { name: 'Free Games' })" > /dev/null
pw --raw snapshot | grep -E 'claimed"|link "Stub Game|"Claim"|Coming next|paragraph.*Next'
pw screenshot --filename="$OUT/games.png" > /dev/null; pw --raw tab-list
```

Look at both screenshots: nothing is cut off at 360 px.

Then try to break it:

```sh
state() { pw run-code --filename=check.js > /dev/null; pw --raw snapshot | grep -E "Can't reach store|Store changed"
  pw --raw eval "async () => { const { epicGames, epicHealth } = await chrome.storage.local.get(['epicGames', 'epicHealth']); return [epicGames.map((g) => g.title).join(), epicHealth.lastError?.problem, epicHealth.lastOkAt > (epicHealth.lastError?.at ?? '')]; }"; }
stub --status=500 --body=oops; state         # 3
stub --body='{"data":{}}'; state             # 4
stub --body-file=epic.json; state            # 5
```

`state` prints the warning in Settings, if any, then the listed games, the last problem, and whether the last check was fine.

3. The store fails: `["", "network", false]` after about 17 seconds of retries. No warning shows yet, because the popup hides network trouble until it has lasted 20 hours.
4. The store changes its answer: `Store changed` appears, and `["", "changed", false]`.
5. The store recovers: the warning goes away, and `["Stub Game", "changed", true]`.

Not covered: real claims, signed-in stores and Firefox. `npm run release-check` opens the popup in both browsers and needs the network.

## Clean up

```sh
pw close; cd - > /dev/null; cd ..; rm -rf "${OUT:?}"
```

## Report

Give the output of each step and both screenshots. Name the store and the setting your change touches, and say what stayed unverified.
