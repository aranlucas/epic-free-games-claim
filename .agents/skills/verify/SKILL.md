---
name: verify
description: Verify the Free Game Claimer extension by loading the built extension in headless Chromium with no network and driving the popup against stand-in Epic and Steam answers. Use after changing the popup, background checks, store parsing, storage or the build. Skip for docs, store listing images and test-only changes.
---

# Verify the extension

`npm run compile`, `npm test` and `npm run build` are the repo's own gates. This skill shows what a user sees in the popup.

The browser cannot reach any store: every host name fails to resolve, and only the store lists have stand-in answers. **Do not remove `--host-resolver-rules`, sign in to a store, or use a real browser profile.** With a signed-in account the extension claims real games.

## Launch

Needs Node 22 or newer. No secrets, no ports. Run everything in one zsh or bash shell, from the repo root. The npm cache, browser and profile go in a private folder, so the first launch downloads about 400 MB.

```sh
EVIDENCE=${VERIFY_EVIDENCE:-$(mktemp -d)}; RUN=$(mktemp -d); APP=$PWD/wxt-dev-wxt; mkdir "$RUN/home"; echo "RUN='$RUN' EVIDENCE='$EVIDENCE'"
iso() { HOME="$RUN/home" "$@"; }
sources() { (cd "$APP" && iso git ls-files -co --exclude-standard | sort | while read -r f; do [ -f "$f" ] && shasum "$f"; done); }
build() { (cd "$APP" && iso npm ci && iso npx playwright install --no-shell chromium && sources > "$RUN/sources" && iso npm run build && cp -R dist/chrome-mv3 "$RUN/ext" && shasum -a 256 "$RUN/ext/background.js" | cut -d' ' -f1 > "$RUN/built" && iso npm install --prefix "$RUN/cli" @playwright/cli@0.1.27); }
cli() { (cd "$RUN" && iso "$RUN/cli/node_modules/.bin/playwright-cli" -s=claimer "$@"); }
stub() { cli unroute > /dev/null; cli route '**/freeGamesPromotions*' "$@" > /dev/null; cli route '**/search/?*' --body='<div id="search_result_container"></div>' > /dev/null; }
run_file() { cli run-code --filename="$1" > "$RUN/out" 2>&1; ! grep -A3 '^### Error' "$RUN/out"; }
files() {
  cat > cli.json <<JSON
{"browser":{"browserName":"chromium","userDataDir":"$RUN/profile","launchOptions":{
  "executablePath":"$(cd "$APP" && iso node -p 'require("playwright").chromium.executablePath()')","headless":true,
  "args":["--disable-extensions-except=$RUN/ext","--load-extension=$RUN/ext","--host-resolver-rules=MAP * ~NOTFOUND"]}}}
JSON
  node -e '
const promo = (startDate, endDate) => [{ promotionalOffers: [{ startDate, endDate, discountSetting: { discountPercentage: 0 } }] }];
const game = (title, pageSlug, now, next) => ({ title, offerType: "BASE_GAME", price: { totalPrice: { discountPrice: 0, originalPrice: 1999 } },
  catalogNs: { mappings: [{ pageSlug }] }, promotions: { promotionalOffers: now, upcomingPromotionalOffers: next } });
console.log(JSON.stringify({ data: { Catalog: { searchStore: { elements: [
  game("Stub Game", "stub-game", promo("2020-01-01", "2099-01-01"), []),
  game("<b>Next</b> Week", "next-week", [], promo("2098-01-01", "2099-01-01"))] } } } }));' > epic.json
  cat > popup.js <<'JS'
async (page) => {
  const worker = page.context().serviceWorkers()[0] ?? await page.context().waitForEvent("serviceworker");
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
  await page.evaluate(() => chrome.storage.local.set({ listOnly: true, steamCheck: false, epicSalesCheck: false }));
  await page.getByRole("switch", { name: "List only, don't claim", checked: true }).waitFor();
}
JS
}
launch() {
  build > "$EVIDENCE/build.log" 2>&1 && (cd "$RUN" && files) || { tail -20 "$EVIDENCE/build.log"; return 1; }
  cli open --config="$RUN/cli.json" about:blank > "$EVIDENCE/open.log" 2>&1
  pgrep -f "$RUN/" > "$RUN/pids" && stub --body-file=epic.json && run_file popup.js
}
```

Two runs can share a machine from two checkouts. In one checkout, start the second after the first has launched: both use `node_modules` and `dist`.

## Doctor

It returns 1 unless the browser runs this checkout's current sources, has no network and holds no cookie.

```sh
doctor() {
  READY=
  sources | cmp -s - "$RUN/sources" || { echo "FAIL: sources changed since the build"; return 1; }
  cli --raw eval "async () => { const text = await (await fetch('/background.js')).text(); const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join(''); }" 2>&1 | grep -qF -f "$RUN/built" || { echo "FAIL: not this build, or no browser"; return 1; }
  cli --raw eval "() => fetch('https://store.steampowered.com/robots.txt').then(() => 'online', () => 'offline')" | grep -q offline || { echo "FAIL: the browser has network"; return 1; }
  cli cookie-list | grep -q 'No cookies' || { echo "FAIL: the profile holds cookies"; return 1; }
  READY=yes; echo "doctor ok"
}
launch && doctor
```

Go on only after `doctor ok`. The driving helpers refuse to run until then, and again after a failed `doctor`. A tab that failed to load `svitspindler.com` is the welcome page, blocked on purpose.

## Drive

Run the helpers in [features/README.md](features/README.md), then the files your change touches, or all of them, in its order.

## Clean up

Works after a crash too. It stops only processes whose command names this run's own folder, and keeps `$EVIDENCE`. In a new shell, first paste the `RUN=… EVIDENCE=…` line that Launch printed.

```sh
if [ -d "${RUN:-}" ]; then
  for s in TERM KILL; do
    for p in $(pgrep -f "$RUN/"); do kill -s "$s" "$p" 2> /dev/null; done
    for i in $(seq 40); do pgrep -f "$RUN/" > /dev/null || break; sleep 0.25; done
  done
  pgrep -fl "$RUN/" || { rm -rf "$RUN" && echo "stopped"; }
  ls -d "$EVIDENCE"
else echo "FAIL: paste the RUN= line from Launch first"; fi
```

## Report

Give the output of each step and the screenshots. Name the store and the setting your change touches. Not covered: real claims, signed-in stores and Firefox (`npm run release-check` opens the popup in both browsers and needs the network).
