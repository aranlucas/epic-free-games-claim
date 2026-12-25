# Picking a game in list-only mode

In list-only mode the extension claims nothing by itself. `Claim` on a card opens a tab for that one game. Here the tab cannot load, so this proves the choice and the failure, not a claim.

## Sub-features

- One tab per pick, at the game's own page
- The card shows `Started`
- A tab that never loads counts as no claim

## How to get to it (user POV)

Turn on `List only, don't claim` in Settings, open Free Games and press `Claim` on a card.

## Driving it with playwright-cli

Preconditions: `Stub Game` is listed, and only the popup and the welcome page are open.

1. Press `Claim`. The card's button says `Started`, and one new tab is for `store.epicgames.com`.

```sh
doctor && tab 'Free Games' && pw click "getByRole('button', { name: 'Claim', exact: true })" > /dev/null
see "getByRole('button', { name: 'Started' })"; pw --raw tab-list; shot picked
```

2. Wait until the extension gives up on the tab. The log names `/p/stub-game` and says `got no answer`. The counter is still empty.

```sh
last_log() { stored '[s.activityLog.at(-1).text, s.counter ?? 0]'; }
for i in $(seq 80); do last_log | grep -q 'got no answer' && break; sleep 0.25; done; last_log
pw --raw snapshot | grep 'games claimed'
```

## Gotchas

- `doctor` runs again here because this is the one step that would touch a real store if the browser had network.
- Not covered: a claim that succeeds. It needs a signed-in account, which this skill must never use.
