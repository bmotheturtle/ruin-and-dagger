/* Makes dist/preview.html: the whole game as one page for quick testing, solo and without a server.
   Same art, controls and rules as the real thing, because it is built from the same files. */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), read = f => readFileSync(root + f, 'utf8');
const out = await build({
  entryPoints: [root + 'public/game.js'], bundle: true, write: false, format: 'esm', target: 'es2022', charset: 'utf8',
  plugins: [{ name: 'game', setup(b) {
    b.onResolve({ filter: /^\/net\.js$/ }, () => ({ path: root + 'tools/preview-net.js' }));
    b.onResolve({ filter: /^\/shared\// }, a => ({ path: root + a.path.slice(1) }));
    b.onResolve({ filter: /^\/[a-z]+\.js$/ }, a => ({ path: root + 'public' + a.path }));
    b.onResolve({ filter: /^node:crypto$/ }, () => ({ path: 'crypto', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const randomInt = n => Math.floor(Math.random() * n)' }));
  } }],
});
const script = out.outputFiles[0].text, font = readFileSync(root + 'public/vt323.woff2').toString('base64');
const about = 'Ruin & Dagger, a playable pixel art dungeon crawler. Unlock and upgrade five characters in a camp, then fight through random rooms from floor 1-1 to 3-5 with over 100 weapons, 30 kinds of monsters, buffs, crafting and six bosses. Top-down action roguelike with touch joystick, mouse and keyboard controls.';
const put = (s, a, b) => { if (!s.includes(a)) throw new Error('Missing: ' + a); return s.replace(a, () => b) };
let html = read('public/index.html');
html = put(html, '</title>', `</title>\n<meta name="claude:search" content="${about.replace('&', '&amp;')}">`);
html = put(html, '\n<link rel="manifest" href="/app.webmanifest">', '').replaceAll('/icon-180.png', 'data:image/png;base64,' + readFileSync(root + 'public/icon-180.png').toString('base64'));
html = put(html, '<link rel="stylesheet" href="/style.css">', `<style>\n${put(read('public/style.css'), '/vt323.woff2', 'data:font/woff2;base64,' + font)}</style>`);
html = put(html, '<script type="module" src="/game.js"></script>', `<script type="module">\n${script.replaceAll('</script', '<\\/script')}</script>`);
mkdirSync(root + 'dist', { recursive: true }); writeFileSync(root + 'dist/preview.html', html); console.log('dist/preview.html', html.length, 'characters');
