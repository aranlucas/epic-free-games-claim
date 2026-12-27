# Store listing images

Generated files, ready to upload: `chrome/` (screenshots, promo tile, marquee, `<locale>/` screenshots) and `firefox/`. The main README's images (`docs/readme/`) are copies of the marquee and screenshots 2 to 5.

The store doesn't take its icon from the zip: upload `chrome/store-icon-128.png` whenever the icon changes.

## The template

Every screenshot is one step of what the extension does: a flat purple background, one headline and one line on the left, no labels, arrows, badges or mock page content, and the real popup, captured from the built extension, on the right. A browser window appears only in the first image. Captions use Mona Sans (SIL Open Font License, `source/fonts/OFL.txt`).

## Making them

From `wxt-dev-wxt/`:

```bash
npm run store-images              # everything
npm run store-images -- pl it     # only those languages (en for the English set; es_419 renders es)
```

Once per machine: `npx playwright install chromium`, `npm ci` in `wxt-dev-wxt/` for Sharp and Selenium, and Firefox in /Applications. Look at every image before uploading.

- `tools/showcaseGames.mjs` lists the games the popup shows. Keep it to games that were really free on the store each card names.
- To add a language, run `node store-assets/tools/captions.mjs <locale>` from the repository's root and translate the captions with the popup's own words. Have a native speaker check them. `npm test` checks the file.
- Capturing another language has only been run on macOS.
- Chinese captions break only at the zero-width spaces between phrases; keep them.
