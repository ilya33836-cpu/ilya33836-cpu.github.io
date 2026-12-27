import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const studioDir = 'dist/studio-exact';
const indexPath = join(studioDir, 'index.html');
const html = await readFile(indexPath, 'utf8');
const styleLinks = [...html.matchAll(/<link data-studio-style=""[^>]*href="([^"?]+)[^"]*"[^>]*\/>/g)];
const entry = html.match(/<script data-studio-main="" src="studio\.js(\?[^"]+)" type="module"><\/script>/);

if (!styleLinks.length || !entry) throw new Error('Missing studio entry points');

// Bundle the shared Three.js instance separately so a flat visit skips the GPU runtime.
const [vendor] = (await build({
  entryPoints: [join(studioDir, 'studio-vendor/runtime.js')],
  bundle: true, format: 'esm', target: 'es2022', minify: true, write: false,
})).outputFiles;
const runtime = 'room-' + createHash('sha256').update(vendor.contents).digest('hex').slice(0,12) + '.js';
await writeFile(join(studioDir, runtime), vendor.contents);
const { outputFiles } = await build({
  entryPoints: [join(studioDir, 'studio.js')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  write: false,
  define: { 'import.meta.url': 'document.baseURI', STUDIO_RUNTIME: JSON.stringify(runtime) },
});

// The same module can be imported from the normal URL or rebuilt from its
// small downloads. Importing it never starts a second renderer.
const moduleCode = `export async function startStudio(){\n${outputFiles[0].text}\n}\n`;
const compressed = gzipSync(moduleCode, { level: 9 });
const sha256 = createHash('sha256').update(moduleCode).digest('hex');
const version = sha256.slice(0, 12);
const partDirectory = `studio-start-parts/${version}`;
const partSize = 12 * 1024;
const sizes = [];

await mkdir(join(studioDir, partDirectory), { recursive: true });
const writes = [writeFile(join(studioDir, 'studio-start.js'), moduleCode)];
for (let offset = 0; offset < compressed.length; offset += partSize) {
  const part = compressed.subarray(offset, offset + partSize);
  writes.push(writeFile(join(studioDir, partDirectory, `part-${sizes.length}.bin`), part));
  sizes.push(part.length);
}

const styles = await Promise.all(styleLinks.map(([, file]) =>
  readFile(join(studioDir, file), 'utf8'),
));
let bundledHtml = html.replace('<meta charset="utf-8"/>', `$&<script>
  const flatEntry = new URLSearchParams(location.search).get('view') === 'flat' || matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  const smallScreen = matchMedia('(max-width:760px), (pointer:coarse) and (max-width:1024px)');
  if (window === window.top && flatEntry && smallScreen.matches && !location.hash.startsWith('#case-')) {
    location.replace('../?view=flat' + location.hash);
  }
  if (flatEntry && !smallScreen.matches) {
    document.documentElement.classList.add('flat-start');
    addEventListener('studio:revealed', () => {
      if (!document.body.classList.contains('desktop-flat-active')) document.documentElement.classList.remove('flat-start');
    }, { once: true });
  }
  const early = document.createElement('link');
  early.rel = 'modulepreload';
  early.href = flatEntry ? './desktop-flat.js?v=studio-desk-5' : './${runtime}';
  document.head.appendChild(early);
  if (flatEntry && !smallScreen.matches) {
    const cover = document.createElement('link');
    const style = document.createElement('link');
    style.rel = 'preload'; style.as = 'style'; style.href = './desktop-flat.css?v=studio-desk-5';
    document.head.appendChild(style);
    cover.rel = 'preload'; cover.as = 'image'; cover.href = 'apple-media/studio-desk-hd.webp?v=studio-palette-50';
    document.head.appendChild(cover);
  }
</script><style>
  html.flat-start body :is(.intro-fallback,.scene-poster) { background-image: none; }
  html.flat-start body > main .intro-fallback, html.flat-start .scene-poster { display: none; }
</style>`);
for (const [index, [link]] of styleLinks.entries()) {
  bundledHtml = bundledHtml.replace(link, () => index === 0
    ? `<style id="studio-built-style">\n${styles.join('\n')}\n</style>`
    : '');
}

const loader = await readFile('scripts/studio-module-loader.js', 'utf8');
const manifest = { entry: `./studio-start.js?v=${version}`, partDirectory, sizes, sha256 };
bundledHtml = bundledHtml
  .replace(/<noscript>\s*<link href="apple-fonts\.css[^]*?<\/noscript>/, '')
  .replace(entry[0], () => `<script data-studio-main type="module">\n${loader}\nloadStudio(${JSON.stringify(manifest)});\n</script>`);

await Promise.all(writes);
await writeFile(indexPath, bundledHtml);

// Reuse the phone portfolio for desktop static mode, loaded only on demand.
await build({
  entryPoints: ['src/desktop-flat-entry.tsx'],
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  target: 'es2022',
  minify: true,
  outfile: join(studioDir, 'desktop-flat.js'),
  define: { 'import.meta.env.BASE_URL': '"../"', 'process.env.NODE_ENV': '"production"' },
  external: ['*.woff2?v=fonts-1', '*.woff2'],
});
