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

const { outputFiles } = await build({
  entryPoints: [join(studioDir, 'studio.js')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  write: false,
  define: { 'import.meta.url': 'document.baseURI' },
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

// Pack the original encoded images without resampling or recompression. Six
// cached packs replace the serial image queue at the 42% stage.
const textureDir = join(studioDir, 'texture-packs');
await mkdir(textureDir, { recursive: true });
async function packTextures(name, files) {
  const contents = await Promise.all(files.map(file => readFile(join(studioDir, 'apple-media', file))));
  const bytes = Buffer.concat(contents);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const directory = `texture-packs/${name}-${hash}`;
  await mkdir(join(studioDir, directory), { recursive: true });
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += 24 * 1024) {
    const chunk = bytes.subarray(offset, offset + 24 * 1024);
    await writeFile(join(studioDir, directory, `part-${parts.length}.bin`), chunk);
    parts.push(chunk.length);
  }
  return { url: directory, parts, files: files.map((path, index) => ({ path, size: contents[index].length })) };
}
const scanKinds = ['oak', 'oakFloor', 'fabric', 'plaster', 'stone'];
const [desktopScans, compactScans] = await Promise.all([false, true].map(compact =>
  Promise.all(scanKinds.map(kind => packTextures(`${kind}-${compact ? 'compact' : 'full'}`,
    ['color', 'normal', 'roughness'].map(channel =>
      `materials/${kind}-${channel}${compact && channel === 'color' ? '-1k' : ''}.webp`))))));
const texturePacks = { desktop: desktopScans, compact: compactScans };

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
let bundledHtml = html;
for (const [index, [link]] of styleLinks.entries()) {
  bundledHtml = bundledHtml.replace(link, () => index === 0
    ? `<style id="studio-built-style">\n${styles.join('\n')}\n</style>`
    : '');
}

const loader = await readFile('scripts/studio-module-loader.js', 'utf8');
const manifest = { entry: `./studio-start.js?v=${version}`, partDirectory, sizes, sha256, texturePacks };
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
  external: ['*.woff2'],
});
