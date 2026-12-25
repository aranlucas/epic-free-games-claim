// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LOCALES_DIR = join(__dirname, '..', '..', 'public', '_locales');
const catalogs = Object.fromEntries(
  readdirSync(LOCALES_DIR).map((locale) => [
    locale,
    JSON.parse(readFileSync(join(LOCALES_DIR, locale, 'messages.json'), 'utf8')) as Record<string, { message: string }>,
  ]),
);

describe('Donate labels', () => {
  it('says Donate in English', () => {
    expect(catalogs.en.sponsorPill.message).toBe('Donate');
    expect(catalogs.en.sponsorCardButton.message).toBe('Donate from $$2');
  });
});
