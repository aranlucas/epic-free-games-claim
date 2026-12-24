// Saves each rendered PNG as 24-bit RGB with no alpha, the Chrome Web Store's format.
//
// Usage: node finalize.mjs <rendered dir> <output dir>
// Needs sharp, which comes from wxt-dev-wxt/node_modules (the working directory when run
// by hand; render.mjs calls finalize() directly).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const sharp = createRequire(path.resolve("package.json"))("sharp");
const EXPECTED_SIZES = new Set(["1280x800", "440x280", "1400x560"]);

export async function finalize(source, target) {
    const pngs = fs.readdirSync(source).filter((name) => name.endsWith(".png")).sort();
    for (const name of pngs) {
        const input = path.join(source, name);
        const { width, height } = await sharp(input).metadata();
        if (!EXPECTED_SIZES.has(`${width}x${height}`)) {
            throw new Error(`${name}: (${width}, ${height}) is not a store size`);
        }
        await sharp(input).removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(target, name));
        console.log(`saved ${path.join(target, name)}`);
    }
}

if (process.argv[1] === import.meta.filename) {
    const [source, target] = process.argv.slice(2);
    if (!source || !target) {
        console.error("Usage: node finalize.mjs <rendered dir> <output dir>");
        process.exit(2);
    }
    await finalize(path.resolve(source), path.resolve(target));
}
