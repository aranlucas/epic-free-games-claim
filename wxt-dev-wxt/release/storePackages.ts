// The packages the stores serve today, which is what current users run: the baseline a new build is checked
// against. Both downloads are public and need no account.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gecko, isHigherVersion, type Manifest } from './manifestGuard';

const CHROME_WEB_STORE_ID = 'mndghaafpgiinfecbbbcppppiblmjepk';
const AMO_SLUG = 'free-game-claime-steam-epic';
// Any current Chrome version: the update service answers with the newest package that version can run.
const CHROME_PRODUCT_VERSION = '150.0';

export interface StorePackage {
  version: string;
  manifest: Manifest;
  // The package as downloaded (a zip; for Chrome without its CRX header) and unpacked.
  file: string;
  dir: string;
}

async function download(url: string, what: string, redirect: RequestRedirect = 'follow'): Promise<Buffer> {
  const response = await fetch(url, { redirect, signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${what} answered ${response.status} for ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

// CRX3: "Cr24", the format version, the header's length (both little-endian 32-bit), the header, then a zip.
function zipOfCrx(crx: Buffer): Buffer {
  if (crx.subarray(0, 4).toString('latin1') !== 'Cr24') throw new Error('The Chrome Web Store sent no CRX file');
  return crx.subarray(12 + crx.readUInt32LE(8));
}

function unpack(zip: Buffer, name: string): StorePackage {
  const root = mkdtempSync(join(tmpdir(), `fgc-${name}-`));
  const file = join(root, `${name}.zip`);
  const dir = join(root, name);
  writeFileSync(file, zip);
  execFileSync('unzip', ['-q', file, '-d', dir]);
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest;
  return { version: String(manifest.version), manifest, file, dir };
}

export async function chromeStorePackage(): Promise<StorePackage> {
  const url = 'https://clients2.google.com/service/update2/crx?response=redirect'
    + `&prodversion=${CHROME_PRODUCT_VERSION}&acceptformat=crx3&x=id%3D${CHROME_WEB_STORE_ID}%26uc`;
  return unpack(zipOfCrx(await download(url, 'The Chrome Web Store')), 'chrome-store');
}

export async function firefoxStorePackage(): Promise<StorePackage> {
  const info = await download(`https://addons.mozilla.org/api/v5/addons/addon/${AMO_SLUG}/`, 'Firefox Add-ons');
  const url = (JSON.parse(info.toString('utf8')) as { current_version?: { file?: { url?: string } } })
    .current_version?.file?.url;
  if (!url) throw new Error('Firefox Add-ons named no file for the current version');
  return unpack(await download(url, 'Firefox Add-ons'), 'firefox-store');
}

interface AmoVersion {
  version: string;
  channel: string;
  file: { status: string; url: string; hash: string };
}

// Firefox treats a newer store package as a downgrade. Even for a same-version
// build, exercise a real upgrade from the highest strictly older public release.
export function predecessor(versions: AmoVersion[], target: string): AmoVersion {
  if (!/^\d+(\.\d+){0,3}$/.test(target)) throw new Error(`Unsupported build version: ${target}`);
  let best: AmoVersion | undefined;
  for (const entry of versions) {
    if (entry.channel !== 'listed' || entry.file.status !== 'public') continue;
    if (!/^\d+(\.\d+){0,3}$/.test(entry.version)) continue;
    if (isHigherVersion(target, entry.version) && (!best || isHigherVersion(entry.version, best.version))) best = entry;
  }
  if (!best) throw new Error(`No public Firefox release older than ${target}`);
  return best;
}

export async function firefoxUpgradePackage(build: Manifest): Promise<StorePackage> {
  const versions: AmoVersion[] = [];
  for (let page = 1; ; page++) {
    const url = `https://addons.mozilla.org/api/v5/addons/addon/${AMO_SLUG}/versions/?page_size=50&page=${page}`;
    const data = await download(url, 'Firefox Add-ons', 'error');
    const { results, page_count } = JSON.parse(data.toString()) as { results: AmoVersion[]; page_count: number };
    if (!Number.isInteger(page_count) || page_count < page) throw new Error('Invalid Firefox version page count');
    versions.push(...results);
    if (page >= page_count) break;
  }
  const { version, file } = predecessor(versions, String(build.version));
  const url = new URL(file.url);
  if (url.origin !== 'https://addons.mozilla.org' || !url.pathname.startsWith('/firefox/downloads/file/')) {
    throw new Error(`Unexpected Firefox download URL: ${url}`);
  }
  const xpi = await download(url.href, 'Firefox Add-ons', 'error');
  if (`sha256:${createHash('sha256').update(xpi).digest('hex')}` !== file.hash) {
    throw new Error(`Firefox package checksum mismatch for ${version}`);
  }
  const store = unpack(xpi, 'firefox-store');
  const id = gecko(build, 'gecko').id;
  if (!id || gecko(store.manifest, 'gecko').id !== id || store.version !== version) {
    throw new Error(`Expected Firefox package ${id} version ${version}`);
  }
  return store;
}
