import { build } from 'esbuild';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
await mkdir(dist, { recursive: true });
await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ['src/main.js'],
  outfile: 'dist/game.js',
  bundle: true,
  minify: true,
  target: 'safari16',
  format: 'iife'
});
const entry = '<script type="module" src="./src/main.js"></script>';
const html = await readFile(new URL('index.html', root), 'utf8');
if (!html.includes(entry)) throw new Error('index.html の起動ファイルを確認してください。');
await writeFile(new URL('index.html', dist), html.replace(entry, '<script src="./game.js" defer></script>'));
for (const folder of ['assets', 'styles']) {
  await cp(new URL(folder, root), new URL(folder, dist), { recursive: true });
}
await cp(new URL('vendor/third-party.txt', root), new URL('third-party.txt', dist));
