# Check now and the games list

`Check now` asks each store that is on for its free games, and the Free Games tab lists them. In list-only mode it opens no claim tab.

## Sub-features

- First-run state: nothing claimed, first claim 30 minutes after install
- The list of current games, and the `Coming next` section
- One run at a time

## How to get to it (user POV)

Click the toolbar icon. `Check now` is at the top of the Settings tab, and the games are on the Free Games tab.

## Driving it with playwright-cli

Preconditions: a fresh launch, with nothing checked by hand yet.

1. Open the popup. It shows `0 games claimed`, `First claim at ...`, and `List only, don't claim` switched on.

```sh
pw --raw snapshot | grep -E 'games claimed|First claim|List only'; shot settings
```

2. Press `Check now`, then open Free Games. `Stub Game` has `Claim`, and `Coming next (1)` shows `<b>Next</b> Week` as plain text. Still `0 games claimed`. Only the popup and the blocked welcome page are open.

```sh
check && tab 'Free Games' && see "getByRole('link', { name: 'Stub Game' })"
pw --raw snapshot | grep -E 'claimed"|status|link "Stub Game|"Claim"|Coming next|paragraph.*Next'; shot games; pw --raw tab-list
```

3. Break it: press `Check now` twice at once. The log gains exactly one run, so this prints `1`.

```sh
runs() { stored 's.activityLog.filter((e) => e.text.startsWith("run (")).length' | tr -d '"'; }
BEFORE=$(runs); tab Settings
pw eval "() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Check now'); b.click(); b.click(); }" > /dev/null
check; for i in $(seq 40); do [ "$(stored 's.isClaiming')" = '"false"' ] && break; sleep 0.25; done; echo "$(($(runs) - BEFORE - 1))"
```

4. Break it: reload the popup. The list is still there, because it comes from storage.

```sh
pw reload > /dev/null; tab 'Free Games'; see "getByRole('link', { name: 'Stub Game' })"
```

## Gotchas

- `check` in step 3 adds one run of its own, which the last command subtracts.
- Look at both screenshots: nothing may be cut off at 360 px.
