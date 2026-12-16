import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bandPwa, buildManifest, transformIndexHtml, transformServiceWorker, type ManifestFile } from './bandPwa.ts';

const at = (relative: string) => path.join(import.meta.dirname, '..', relative);
const manifest = JSON.parse(fs.readFileSync(at('public/manifest.webmanifest'), 'utf8')) as ManifestFile;
const sw = fs.readFileSync(at('public/sw.js'), 'utf8');
const html = fs.readFileSync(at('index.html'), 'utf8');

describe('bandPwa', () => {
  it('builds a per-band manifest from the band table', () => {
    const primary = buildManifest(manifest, 'primary');
    expect(primary.name).toBe('חשבוניקס');
    expect(primary.start_url).toBe('/');
    expect(primary.scope).toBe('/');
    expect(primary.icons.map((i) => i.src)).toEqual([
      '/brand/primary/mathletica-icon-192.png',
      '/brand/primary/mathletica-icon-512.png',
    ]);
    expect(buildManifest(manifest, 'middle').short_name).toBe('Mathletica חטיבה');
  });

  it('gives each band its own service worker cache name and icons', () => {
    const primary = transformServiceWorker(sw, 'primary');
    const middle = transformServiceWorker(sw, 'middle');
    expect(primary).toContain("'mathletica-primary-shell-'");
    expect(middle).toContain("'mathletica-middle-shell-'");
    expect(primary).not.toContain("'mathletica-shell-'");
    expect(middle).toContain('/brand/middle/mathletica-icon-192.png');
  });

  it('keeps the default service worker cache name', () => {
    expect(sw).toContain("'mathletica-shell-'");
  });

  it('retitles index.html and points at the band icons', () => {
    const out = transformIndexHtml(html, 'middle');
    expect(out).toContain('<title>Mathletica חטיבה</title>');
    expect(out).toContain('href="/brand/middle/mathletica-icon-192.png"');
    expect(out).toContain('href="/brand/middle/apple-touch-icon.png"');
  });

  it('the primary tab icon is its own mark (SVG plus PNG), not the full app SVG favicon', () => {
    const out = transformIndexHtml(html, 'primary');
    expect(out).not.toContain('href="/favicon.svg"');
    expect(out).toContain('href="/brand/primary/cheshbonix-favicon-32.png"');
    expect(out).toContain('href="/brand/primary/mathletica-icon-192.png"');
    expect(fs.existsSync(at('public/brand/primary/cheshbonix-favicon-32.png'))).toBe(true);
  });

  it('every band has icon files', () => {
    for (const band of ['primary', 'middle']) {
      for (const name of ['mathletica-icon-192.png', 'mathletica-icon-512.png', 'apple-touch-icon.png']) {
        expect(fs.existsSync(at(`public/brand/${band}/${name}`))).toBe(true);
      }
    }
  });

  it('also runs in the dev server, so the tab shows the band title and icon', () => {
    const plugin = bandPwa('primary');
    expect(plugin.apply).toBeUndefined();
    expect(typeof plugin.configureServer).toBe('function');
  });
});
