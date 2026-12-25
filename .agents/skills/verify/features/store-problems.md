# A store that is down or changed

When a store fails, the popup says so and keeps the games it last listed. A scheduled check that cannot reach a store stays quiet for 20 hours. A check the user started shows it at once.

## Sub-features

- `Can't reach store` and `Store changed` on the store's row
- The line under the tabs names the store that failed
- The list survives a failure
- Recovery

## How to get to it (user POV)

Press `Check now` on the Settings tab while a store does not answer. Read the store's row there, and the first line of the Free Games tab.

## Driving it with playwright-cli

Preconditions: `check-now.md` has run, so `Stub Game` is listed and Epic has worked.

`state` prints the listed games, the last problem, and whether the last check was fine.

```sh
state() { stored '[s.epicGames.map((g) => g.title).join(), s.epicHealth.lastError?.problem ?? null, s.epicHealth.lastOkAt > (s.epicHealth.lastError?.at ?? "")]'; }
```

1. Turn Steam on, so that one store answers while Epic is down. The box is checked.

```sh
tab Settings; pw click "getByRole('checkbox', { name: 'Steam', exact: true })" > /dev/null; see "getByRole('checkbox', { name: 'Steam', exact: true, checked: true })"
```

2. Epic answers 500. After about 17 seconds of retries, Epic's row shows `Can't reach store`. Free Games says `Checked just now, Epic Games: Can't reach store`, still lists `Stub Game`, and never says `no new games`. State: `Stub Game`, `network`, `false`.

```sh
stub --status=500 --body=oops; check; see "getByRole('button', { name: /reach store/ })"
tab 'Free Games'; pw --raw snapshot | grep -E 'status|link "Stub Game|no new games'; state; shot store-down
```

3. Epic answers in an unknown shape. The line and the row say `Store changed`, and `Stub Game` stays. State: `Stub Game`, `changed`, `false`.

```sh
stub --body='{"data":{}}'; check; see "getByRole('button', { name: 'Store changed' })"
tab 'Free Games'; pw --raw snapshot | grep -E 'status|link "Stub Game|no new games'; state
```

4. Epic recovers. No warning is left, and the line ends in `no new games`. State: `Stub Game`, `changed`, `true`.

```sh
stub --body-file=epic.json; check; pw --raw snapshot | grep -cE "Can't reach store|Store changed"
tab 'Free Games'; see "getByText('no new games')"; state
```

5. Break it: Epic answers, but nothing is free any more. The list must empty, so state starts with an empty name.

```sh
stub --body='{"data":{"Catalog":{"searchStore":{"elements":[]}}}}'; check; state; stub --body-file=epic.json; check; state
```

## Gotchas

- With Epic as the only store, a failed check does not update `Checked ...`, because no store was reached.
- `lastError` stays stored after a recovery. A newer `lastOkAt` is what clears the warning.
