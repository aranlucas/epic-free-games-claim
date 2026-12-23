import { afterEach, describe, expect, it, vi } from 'vitest';
import { firefoxUpgradePackage, predecessor } from './storePackages';

function listed(version: string) {
  return {
    version, channel: 'listed',
    file: { status: 'public', url: 'https://addons.mozilla.org/firefox/downloads/file/1/test.xpi', hash: 'sha256:invalid' },
  };
}

describe('Firefox upgrade baseline', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['4.3.0', '4.2.0'],
    ['4.3.3', '4.3.2'],
    ['4.4.0', '4.3.3'],
  ])('uses the newest predecessor of %s', (target, expected) => {
    const versions = ['4.3.2', '4.2.0', '4.3.3', '4.3.0'].map(listed);
    expect(predecessor(versions, target).version).toBe(expected);
  });

  it('compares numeric components and excludes unpublished versions', () => {
    const hidden = listed('4.12.0');
    hidden.file.status = 'disabled';
    expect(predecessor([listed('4.10.0'), listed('4.9.0'), hidden], '4.13.0').version).toBe('4.10.0');
    expect(() => predecessor([listed('4.3.0')], '4.3')).toThrow('No public Firefox release');
  });

  it('reads later pages and rejects an untrusted package URL before downloading', async () => {
    const older = listed('4.2.0');
    older.file.url = 'https://example.org/firefox/downloads/file/1/test.xpi';
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ results: [listed('4.3.2')], page_count: 2 }))
      .mockResolvedValueOnce(Response.json({ results: [older], page_count: 2 }));
    vi.stubGlobal('fetch', fetch);
    await expect(firefoxUpgradePackage({ version: '4.3.0' })).rejects.toThrow('Unexpected Firefox download URL');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('rejects a checksum mismatch before unpacking', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ results: [listed('4.2.0')], page_count: 1 }))
      .mockResolvedValueOnce(new Response('corrupt')));
    await expect(firefoxUpgradePackage({ version: '4.3.0' })).rejects.toThrow('checksum mismatch');
  });
});
