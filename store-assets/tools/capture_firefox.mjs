// Captures the real Firefox popup at 2x in each view of views.mjs, plus where the elements
// a screenshot can focus on are (raw-ui/firefox/rects.js). The Chrome twin is capture.mjs.
//
// Needs selenium-webdriver (its Selenium Manager fetches geckodriver) and sharp, both from
// wxt-dev-wxt/node_modules, Firefox, and MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1 (to read the
// add-on's moz-extension host).
// Run from wxt-dev-wxt/ after `npm run build:firefox`:
//     MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1 node ../store-assets/tools/capture_firefox.mjs
// The add-on is installed from a copy without its background (nothing is checked or
// claimed) and with its optional hosts granted, as a user who turned every store on.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { VIEWS, viewStorage, SHOWN_POPUP_HEIGHT } from "./views.mjs";

// Dependencies come from wxt-dev-wxt/node_modules (the working directory), not from here.
const require = createRequire(path.resolve("package.json"));
const { Builder, By } = require("selenium-webdriver");
const firefox = require("selenium-webdriver/firefox");
const sharp = require("sharp");

const TOOLS_DIR = import.meta.dirname;
const OUT_DIR = path.join(TOOLS_DIR, "..", "raw-ui", "firefox");
const DIST_DIR = path.resolve("dist/firefox-mv2");
const FIREFOX = "/Applications/Firefox.app/Contents/MacOS/firefox";
const SCALE = 2;
const POPUP_MAX_HEIGHT = 600;

const SEED = `
const [data, done] = arguments;
browser.storage.local.clear().then(() => browser.storage.local.set(data)).then(() => done(true), (e) => done(String(e)));
`;
const RECTS = `
const targets = arguments[0];
return Object.fromEntries(Object.entries(targets).map(([key, selector]) => {
    const element = document.querySelector(selector);
    if (!element) return [key, null];
    const { x, y, width, height } = element.getBoundingClientRect();
    return [key, { x, y, w: width, h: height }];
}));
`;
const IMAGES_LOADED = "return [...document.images].every((img) => img.complete);";
const SCROLL_TO = `
const [selector, shownHeight] = arguments;
const element = document.querySelector(selector);
if (!element) return false;
const root = document.getElementById("root");
root.style.maxHeight = \`\${shownHeight}px\`;
element.scrollIntoView({ block: "end" });
// A sliver of the tab bar left at the top edge reads as a glitch.
const top = root.getBoundingClientRect().top;
const tabs = document.querySelector(".tabs")?.getBoundingClientRect();
if (tabs && tabs.top < top && tabs.bottom > top) root.scrollTop += Math.ceil(tabs.bottom - top);
return true;
`;

function prepareExtension(workDir) {
    const extDir = path.join(workDir, "ext");
    fs.cpSync(DIST_DIR, extDir, { recursive: true });
    const manifestPath = path.join(extDir, "manifest.json");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    delete manifest.background;
    delete manifest.content_scripts;
    const optional = manifest.optional_permissions ?? [];
    delete manifest.optional_permissions;
    const granted = optional.filter((o) => !o.includes("luna.amazon.") || o === "https://luna.amazon.com/*");
    manifest.permissions = [...manifest.permissions, ...granted];
    fs.writeFileSync(manifestPath, JSON.stringify(manifest));
    return { extDir, addonId: manifest.browser_specific_settings.gecko.id };
}

async function waitFor(driver, script, timeoutMs = 20_000) {
    const end = Date.now() + timeoutMs;
    while (!(await driver.executeScript(script))) {
        if (Date.now() > end) throw new Error(`timed out waiting for: ${script}`);
        await sleep(200);
    }
}

async function captureView(driver, url, name, view) {
    const seeded = await driver.executeAsyncScript(SEED, viewStorage(view));
    if (seeded !== true) throw new Error(`${name}: seeding storage failed: ${seeded}`);
    await driver.get(url);
    await sleep(1500);
    await waitFor(driver, IMAGES_LOADED);
    await sleep(500);
    if (view.scrollTo) {
        if (!(await driver.executeScript(SCROLL_TO, view.scrollTo, SHOWN_POPUP_HEIGHT))) {
            throw new Error(`${name}: scrollTo found no ${view.scrollTo}`);
        }
        // An overlay scrollbar shows after a scroll and fades out.
        await sleep(2500);
    }
    const rects = await driver.executeScript(RECTS, view.targets);
    // #root is the popup's 600 px box, scrolled to the top. A screenshot of the taller
    // .App inside it would scroll #root to the end, away from the rects measured above.
    const png = Buffer.from(await driver.findElement(By.css("#root")).takeScreenshot(), "base64");
    // Firefox caps a popup at 600 px, like Chrome.
    const { width, height } = await sharp(png).metadata();
    await sharp(png)
        .extract({ left: 0, top: 0, width, height: Math.min(height, POPUP_MAX_HEIGHT * SCALE) })
        .png()
        .toFile(path.join(OUT_DIR, `${name}.png`));
    return rects;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "fgc-capture-firefox-"));
const { extDir, addonId } = prepareExtension(workDir);

const options = new firefox.Options()
    .setBinary(FIREFOX)
    .addArguments("-headless")
    .setPreference("layout.css.devPixelsPerPx", String(SCALE))
    .setPreference("intl.accept_languages", "en-US")
    .setPreference("ui.useOverlayScrollbars", 1);
const driver = await new Builder().forBrowser("firefox").setFirefoxOptions(options).build();
const rects = {};
try {
    await driver.installAddon(extDir, true);
    await sleep(2000);
    await driver.setContext(firefox.Context.CHROME);
    const host = await driver.executeScript(`return WebExtensionPolicy.getByID(${JSON.stringify(addonId)}).mozExtensionHostname;`);
    await driver.setContext(firefox.Context.CONTENT);
    // Firefox windows are at least 500 px wide; the popup body is 360 px, captured alone.
    await driver.manage().window().setRect({ width: 700, height: 1000 });
    const url = `moz-extension://${host}/popup.html`;
    await driver.get(url);
    // The first load writes its defaults to storage: let it finish before seeding.
    await sleep(1500);
    for (const [name, view] of Object.entries(VIEWS)) {
        rects[`${name}.png`] = await captureView(driver, url, name, view);
    }
} finally {
    await driver.quit();
    fs.rmSync(workDir, { recursive: true, force: true });
}

fs.writeFileSync(path.join(OUT_DIR, "rects.js"), `window.RECTS = ${JSON.stringify(rects, null, 1)};\n`);
const missing = Object.entries(rects).flatMap(([file, targets]) => Object.entries(targets).filter(([, rect]) => !rect).map(([key]) => `${file}:${key}`));
console.log(JSON.stringify({ files: fs.readdirSync(OUT_DIR).sort(), missing }));
