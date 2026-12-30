/* Makes dist/preview.html: the whole game as one page for quick testing, solo and without a server.
   Same art, controls and rules as the real thing, because it is built from the same files. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
function wrap(file, wants, gives) { // each file keeps its own names; only what others need comes out
  const code = read(file).replace(/^import\b[^;\n]*;?$/gm, '').replace(/^export /gm, '');
  if (/^\s*(import|export)\b/m.test(code)) throw new Error('Unhandled import or export in ' + file);
  return `const { ${gives} } = await (async () => {\n${wants}\n${code}\nreturn { ${gives} };\n})();\n`;
}
const simNames = Object.keys(await import('../shared/sim.js')).join(', ');
const script = wrap('shared/sim.js', '', simNames) + wrap('server/world.js', '', 'World')
  + wrap('server/rooms.js', 'const randomInt = n => Math.floor(Math.random() * n);', 'Rooms') + wrap('tools/preview-net.js', '', 'api, Net') + wrap('public/game.js', '', '');
const font = readFileSync(new URL('../public/pixelify-sans.woff2', import.meta.url)).toString('base64');
const css = read('public/style.css').replace('/pixelify-sans.woff2', 'data:font/woff2;base64,' + font);
const about = 'Ruin & Dagger, a playable pixel art dungeon crawler test room. A cloaked hero with a sword and two weapon slots clears waves of slimes and mushrooms in an autumn courtyard, picks up guns, and has hearts, shield, energy and a second chance. Top-down action roguelike with touch joystick, mouse and keyboard controls.';
const put = (s, a, b) => { if (!s.includes(a)) throw new Error('Missing in index.html: ' + a); return s.replace(a, () => b) };
let html = read('public/index.html');
html = put(html, '</title>', `</title>\n<meta name="claude:search" content="${about.replace('&', '&amp;')}">`);
html = put(html, '<link rel="stylesheet" href="/style.css">', `<style>\n${css}</style>`);
html = put(html, '<script type="module" src="/game.js"></script>', `<script type="module">\n${script.replaceAll('</script', '<\\/script')}</script>`);
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/preview.html', import.meta.url), html); console.log('dist/preview.html', html.length, 'characters');
