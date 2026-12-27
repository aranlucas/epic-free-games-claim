# Free Game Claimer

![Free Game Claimer claims free games from Epic Games, Steam, GOG, Prime Gaming and IndieGala](docs/readme/banner.png)

A browser extension that claims free games from the Epic Games Store, Steam, GOG, IndieGala and Prime Gaming. It checks the stores on a schedule and adds new free games to the accounts you are signed in to.

[Chrome Web Store](https://chromewebstore.google.com/detail/free-game-claimer-for-ste/mndghaafpgiinfecbbbcppppiblmjepk?utm_source=epic-free-games-claim-readme) · [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/free-game-claime-steam-epic/?utm_source=epic-free-games-claim-readme)

Also runs in Firefox for Android (4.2.0 and later, from the same Firefox Add-ons page). Available in 15 languages.

[Set up a store](#setup) · [Review permissions and privacy](#privacy) · [Build the extension](CONTRIBUTING.md)

<p>
  <img src="docs/readme/screenshot-2-settings.png" width="49%" alt="Settings: stores and schedule">
  <img src="docs/readme/screenshot-3-prime.png" width="49%" alt="Prime Gaming: where each code is redeemed">
</p>
<p>
  <img src="docs/readme/screenshot-4-library.png" width="49%" alt="Current and upcoming free games">
  <img src="docs/readme/screenshot-5-pending.png" width="49%" alt="Codes waiting for a manual redeem">
</p>

## Setup

1. Sign in to the stores you use, in the same browser.
2. Open the popup and choose your stores and schedule. Steam and Epic Games are on by default. GOG, IndieGala and Prime Gaming ask for access to their site when you turn them on. Prime Gaming requires Amazon Prime.

Prefer to review offers yourself? Choose **List-only** before the first scheduled claim, 30 minutes after installation. The extension then lists offers and waits for you to choose what to claim.

It claims while the browser is running; on Android, the check runs when you open Firefox again. To claim while your computer is off, the browser has to run on a machine that stays on, in a normal window (Epic blocks headless browsers).

## Privacy

It claims with the store accounts you're already signed in to, by clicking the same buttons you would.

- It never sees your passwords and can't read other websites. Your sign-ins, settings and claimed games stay in your browser. There's no server and no analytics.
- It doesn't read your browsing history. Chrome and Edge show that warning for the tabs permission, used to open a store page and close it after the claim.
- A Legacy Games email, if you enter one, is sent only to Legacy Games.
- On uninstall, a feedback page on svitspindler.com opens with the extension version and browser in its address (on Chrome also the browser language and install date).
- Report a problem opens a GitHub issue form, and nothing is posted until you submit it. On Chrome the diagnostics are filled in through its address, so GitHub receives them when it opens; on Firefox the popup copies them for you to paste.

## Support

I maintain Free Game Claimer in my spare time. Sponsorships and donations help keep it free, and so do ratings on the [Chrome Web Store](https://chromewebstore.google.com/detail/free-game-claimer-for-ste/mndghaafpgiinfecbbbcppppiblmjepk?utm_source=epic-free-games-claim-readme) and [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/free-game-claime-steam-epic/?utm_source=epic-free-games-claim-readme).

[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-GitHub-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/spin311?metadata_source=epic-free-games-claim-readme)

[![Donate with PayPal button](https://www.paypalobjects.com/en_US/i/btn/btn_donateCC_LG.gif)](https://www.paypal.com/donate/?hosted_button_id=4WXEWMN3QGLGY)

### Sponsors

<!-- sponsors:start: written daily from GitHub Sponsors and the marketing workspace's sponsor-extras.json.
     Edits between the markers are overwritten. -->

Thank you to everyone who sponsors these extensions. [Become a sponsor](https://github.com/sponsors/spin311?metadata_source=epic-free-games-claim-readme).

<table>
  <tr>
    <td align="center" valign="top" width="96">
      <a href="https://github.com/ThudMackie"><img src="https://avatars.githubusercontent.com/u/354200217?v=4&s=128" width="64" height="64" alt="ThudMackie"><br><sub>ThudMackie</sub></a>
    </td>
    <td align="center" valign="top" width="96">
      <a href="https://github.com/Mryhc"><img src="https://avatars.githubusercontent.com/u/68847845?v=4&s=128" width="64" height="64" alt="Mryhc"><br><sub>Mryhc</sub></a>
    </td>
    <td align="center" valign="top" width="96">
      <a href="https://github.com/jpguz"><img src="https://avatars.githubusercontent.com/u/523759?v=4&s=128" width="64" height="64" alt="jpguz"><br><sub>jpguz</sub></a>
    </td>
  </tr>
</table>

#### Past sponsors

<table>
  <tr>
    <td align="center" valign="top" width="180">
      <a href="https://github.com/Borsckor"><img src="https://avatars.githubusercontent.com/u/131564239?v=4&s=192" width="96" height="96" alt="Borsckor"><br><b>Borsckor</b></a>
    </td>
    <td align="center" valign="top" width="180">
      <a href="https://github.com/taka0405"><img src="https://avatars.githubusercontent.com/u/54236769?v=4&s=192" width="96" height="96" alt="taka0405"><br><b>taka0405</b></a>
    </td>
  </tr>
</table>

<!-- sponsors:end -->

#### What sponsors get

- $5 a month (Backer): your name and avatar in this list, in all three extension READMEs.
- $15 a month (Champion): the biggest personal card in this section (your avatar, your name in bold, a short message and a link to you) and your name in the thank-you line of every release's notes.
- $25 a month (Sponsor), for an app, game, tool or company: your logo, one line and one link at the top of this section, marked "Sponsor", and the same line in every release's notes and its Ko-fi post. At most two at a time. I review each one first; the tier lists what I don't accept.
- $50 once, through [GitHub Sponsors](https://github.com/sponsors/spin311?metadata_source=epic-free-games-claim-readme) or [PayPal](https://www.paypal.com/donate/?hosted_button_id=4WXEWMN3QGLGY): a card under Past sponsors, with a short message and a link.

Send your message and link, or your logo for the Sponsor tier, through the [contact form](https://svitspindler.com/contact) or in the PayPal note. I review each one before adding it.

## Development

Built with [WXT](https://wxt.dev/), React and TypeScript. Use Node.js 22.24 or a newer supported release.

```bash
cd wxt-dev-wxt
npm ci
npm run dev              # Chrome, hot reload (dev:firefox for Firefox)
npm run compile          # type check
npm test                 # unit tests
npm run build            # dist/chrome-mv3 (build:firefox: dist/firefox-mv2)
```

To load a build, open `chrome://extensions`, enable Developer mode and choose Load unpacked with `dist/chrome-mv3`. In Firefox, open `about:debugging`, select This Firefox and load `dist/firefox-mv2/manifest.json`.

## Contributing

For a broken store, use Report a problem in the popup. If a comment on your issue tells you to run a command or download a fix, don't: Free Game Claimer never needs you to run anything in PowerShell, Terminal or the Run box, so that comment is a scam. See [CONTRIBUTING.md](CONTRIBUTING.md) for pull requests and translations.

## License

[GPL-3.0](LICENSE)
