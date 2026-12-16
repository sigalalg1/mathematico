import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { BANDS, BAND_IDS, type BandId } from '../src/bands/bandConfig.ts';

/**
 * Emits the per-band PWA files (manifest, service worker, icon links, title)
 * when `VITE_BAND` is set. With no band the plugin does nothing and the files
 * in public/ ship untouched, exactly as before.
 */

export interface ManifestFile {
  [key: string]: unknown;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
}

export function buildManifest(base: ManifestFile, band: BandId): ManifestFile {
  const { manifest } = BANDS[band];
  return {
    ...base,
    name: manifest.name,
    description: manifest.description,
    short_name: manifest.shortName,
    start_url: manifest.startUrl,
    scope: manifest.scope,
    theme_color: manifest.themeColor,
    background_color: manifest.backgroundColor,
    icons: base.icons.map((icon) => ({
      ...icon,
      src: icon.src.replace('/brand/', `/brand/${band}/`),
    })),
  };
}

/** Service worker for a band: its own cache name (never shared with the other app) and its own icons. */
export function transformServiceWorker(source: string, band: BandId): string {
  const out = source
    .replace("const CACHE_PREFIX = 'mathletica-shell-';", `const CACHE_PREFIX = 'mathletica-${band}-shell-';`)
    .replace(/'\/brand\/(mathletica-icon-192\.png|mathletica-icon-512\.png|apple-touch-icon\.png)'/g, `'/brand/${band}/$1'`);
  if (!out.includes(`mathletica-${band}-shell-`)) {
    throw new Error('bandPwa: public/sw.js no longer contains the CACHE_PREFIX line it rewrites.');
  }
  return out;
}

export function transformIndexHtml(html: string, band: BandId): string {
  const { manifest } = BANDS[band];
  // The shared page links the full app's SVG favicon first, which browsers prefer for the tab. The primary band
  // links its own fox icon instead (public/brand/primary/cheshbonix-favicon-32.png), so the tab never shows the old logo.
  const sharedSvgIcon = /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg" \/>/;
  const withoutSharedSvgIcon =
    band === 'primary'
      ? html.replace(sharedSvgIcon, '<link rel="icon" type="image/png" sizes="32x32" href="/brand/primary/cheshbonix-favicon-32.png" />')
      : html;
  return withoutSharedSvgIcon
    .replace(/<title>[^<]*<\/title>/, `<title>${manifest.name}</title>`)
    .replace(/(<meta name="theme-color" content=")[^"]*(")/, `$1${manifest.themeColor}$2`)
    .replace(/(<meta name="application-name" content=")[^"]*(")/, `$1${manifest.shortName}$2`)
    .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*(")/, `$1${manifest.shortName}$2`)
    .replace(/(href=")\/brand\/(mathletica-icon-192\.png|apple-touch-icon\.png)(")/g, `$1/brand/${band}/$2$3`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${manifest.description}$2`);
}

export function bandPwa(band: BandId | null): Plugin {
  let outDir = '';
  let publicDir = '';
  return {
    name: 'mathletica-band-pwa',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      publicDir = config.publicDir;
    },
    // Dev server: serve the band's manifest from memory (the build writes it to disk instead).
    configureServer(server) {
      if (band === null) return;
      server.middlewares.use('/manifest.webmanifest', (_req, res) => {
        const base = JSON.parse(fs.readFileSync(path.join(publicDir, 'manifest.webmanifest'), 'utf8')) as ManifestFile;
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(JSON.stringify(buildManifest(base, band), null, 2));
      });
    },
    transformIndexHtml(html) {
      return band === null ? html : transformIndexHtml(html, band);
    },
    writeBundle() {
      if (band === null) return;
      const base = JSON.parse(fs.readFileSync(path.join(publicDir, 'manifest.webmanifest'), 'utf8')) as ManifestFile;
      fs.writeFileSync(
        path.join(outDir, 'manifest.webmanifest'),
        `${JSON.stringify(buildManifest(base, band), null, 2)}\n`,
      );
      const sw = fs.readFileSync(path.join(publicDir, 'sw.js'), 'utf8');
      fs.writeFileSync(path.join(outDir, 'sw.js'), transformServiceWorker(sw, band));
      // Each app ships only its own icon set.
      for (const other of BAND_IDS) {
        if (other !== band) fs.rmSync(path.join(outDir, 'brand', other), { recursive: true, force: true });
      }
    },
  };
}
