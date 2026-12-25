# Feature map

| Order | Feature | File |
| --- | --- | --- |
| 1 | Check now and the games list | [check-now.md](check-now.md) |
| 2 | A store that is down or changed | [store-problems.md](store-problems.md) |
| 3 | Picking a game in list-only mode | [pick-a-game.md](pick-a-game.md) |
| 4 | Settings | [settings.md](settings.md) |

## Baseline preconditions

Run Launch and Doctor from [SKILL.md](../SKILL.md) in the same shell, and see `doctor ok`. The files share one profile. Run them in this order, because each starts from the state the one before it leaves.

## Helpers

Run this once, in the same shell.

```sh
cat > "$RUN/check.js" <<'JS'
async (page) => {
  const since = new Date().toISOString();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Check now" }).click();
  for (let i = 0; i < 240; i++) {
    const done = await page.evaluate(async (since) => {
      const { isClaiming, epicHealth } = await chrome.storage.local.get(["isClaiming", "epicHealth"]);
      return !isClaiming && [epicHealth?.lastOkAt, epicHealth?.lastError?.at].some((at) => at > since);
    }, since);
    if (done) return;
    await page.waitForTimeout(250);
  }
  throw new Error("the check did not finish in 60 s");
}
JS
pw() { [ "$READY" = yes ] || { echo "run doctor first" >&2; return 1; }; cli "$@"; }
stored() { pw --raw eval "async () => { const s = await chrome.storage.local.get(null); return JSON.stringify($1); }"; }
check() { [ "$READY" = yes ] && run_file check.js; }
see() { pw --raw run-code "async (page) => { await page.$1.first().waitFor({ timeout: 10000 }); return 'visible'; }"; }
tab() { pw click "getByRole('button', { name: '$1', exact: true })" > /dev/null; }
shot() { pw screenshot --filename="$EVIDENCE/$1.png" > /dev/null; }
```

- `pw` drives the popup, and refuses unless the last `doctor` passed.
- `check` presses `Check now` and waits until the run ends. It leaves the popup on Settings.
- `stub` sets Epic's answer. Steam always answers with an empty result list.
- `see` waits up to 10 seconds for a Playwright locator, and prints `"visible"`.
- `stored` reads the extension's own storage as `s`. `shot` saves a screenshot in `$EVIDENCE`.

## Proof rules

- Read the popup and the stored state. Either one alone can be wrong.
- `0 games claimed` must hold in every file. A higher number means a stand-in was mistaken for a claim.
- Say that the stores were stand-ins. Nothing here proves that a real store still answers in this shape.
