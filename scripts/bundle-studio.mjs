import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'esbuild';

const studioDir = 'dist/studio-exact';
const indexPath = join(studioDir, 'index.html');
const html = await readFile(indexPath, 'utf8');
const styleLinks = [...html.matchAll(/<link data-studio-style=""[^>]*href="([^"?]+)[^"]*"[^>]*\/>/g)];

if (!styleLinks.length || !html.includes('src="studio.js?')) {
  throw new Error('Missing studio entry points');
}

const styles = await Promise.all(styleLinks.map(([, file]) =>
  readFile(join(studioDir, file), 'utf8'),
));

await build({
  entryPoints: [join(studioDir, 'studio.js')],
  outfile: join(studioDir, 'studio-start.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
});

let bundledHtml = html;
for (const [index, [link]] of styleLinks.entries()) {
  bundledHtml = bundledHtml.replace(link, () => index === 0
    ? `<style id="studio-built-style">\n${styles.join('\n')}\n</style>`
    : '');
}

bundledHtml = bundledHtml
  .replace(/<noscript>\s*<link href="apple-fonts\.css[^]*?<\/noscript>/, '')
  .replace('src="studio.js?', 'src="studio-start.js?');

await writeFile(indexPath, bundledHtml);
