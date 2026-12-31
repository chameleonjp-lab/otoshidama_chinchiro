import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Never place this page in dist, which supplies the playable site.
const target = 'https://chameleonjp.com/otoshidama_chinchiro/';
const game = await readFile('dist/index.html','utf8');
assert.ok(game.includes('./game.js') && !game.includes('data-move-link'));
const tags = [...game.matchAll(/<meta (?:name="twitter:|property="og:)[^>]+>/g)]
  .map(([tag])=>tag.replaceAll('https://chameleonjp-lab.github.io/otoshidama_chinchiro/',target))
  .join('\n');
assert.ok(tags.includes(target+'assets/otoshidama-chinchiro-share.jpg'));
const result = await build({
  entryPoints:['scripts/move.js'],bundle:true,write:false,format:'iife',
  target:'safari16',minify:true
});
const script=result.outputFiles[0].text;
assert.ok(!/<\/script/i.test(script));
await mkdir('legacy-dist');
await writeFile('legacy-dist/index.html',`<!doctype html><html lang="ja">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>お年玉チンチロ</title>
${tags}
<link rel="canonical" href="${target}">
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head><body><p>お年玉チンチロ</p>
<a data-move-link href="${target}">新しいページへ移動します / Open game</a>
<script>${script}</script></body></html>`);
