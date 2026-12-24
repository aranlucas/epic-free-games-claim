# Settings

Each switch is stored at once and read by the background. A closed popup loses nothing.

## Sub-features

- Store and mode switches
- Skip rules
- Turning a store off

## How to get to it (user POV)

Open the popup on the Settings tab. The skip rules are folded at the bottom.

## Driving it with playwright-cli

Preconditions: `store-problems.md` has run, so Steam is on and Epic answers.

1. Turn on `Mature content` in the skip rules, then reopen the popup. The box is still checked, and storage has the same value.

```sh
tab Settings; pw click "locator('details.skip-rules summary')" > /dev/null
pw click "locator('#skip-mature')" > /dev/null; see "locator('#skip-mature:checked')"
pw reload > /dev/null; pw click "locator('details.skip-rules summary')" > /dev/null; see "locator('#skip-mature:checked')"; stored 's.skipMature'
pw eval "() => document.querySelector('#skip-mature').scrollIntoView()" > /dev/null; shot skip-rules
```

2. Break it: turn Epic off while its last check failed. The warning leaves the Settings row and the line on Free Games, because an unused store must not ask for attention. The count is `0`.

```sh
stub --status=500 --body=oops; check; see "getByRole('button', { name: /reach store/ })"
pw click "getByRole('checkbox', { name: 'Epic Games', exact: true })" > /dev/null; see "getByRole('checkbox', { name: 'Epic Games', exact: true, checked: false })"
pw --raw snapshot | grep -c "Can't reach store"; tab 'Free Games'; pw --raw snapshot | grep -c "Can't reach store"
```

## Gotchas

- Switches for GOG, IndieGala and Prime Gaming ask the browser for site access. Headless Chromium cannot answer that prompt, so they are not covered.
