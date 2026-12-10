// Impacchetta public/ + API in dist/_worker.js (Pages advanced mode).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { build } from 'esbuild';
const root = new URL('..', import.meta.url).pathname;
const pub = join(root, 'public');
const TEXT = /\.(html|css|js|svg|json|webmanifest|txt)$/;
const files = {};
(function walk(d) {
  for (const n of readdirSync(d)) {
    const f = join(d, n);
    if (statSync(f).isDirectory()) { walk(f); continue; }
    if (n.startsWith('_')) continue; // _headers ecc.: gestiti nel worker
    const p = '/' + relative(pub, f).split('\\').join('/');
    files[p] = TEXT.test(n) ? { p, d: readFileSync(f, 'utf8') } : { p, b: 1, d: readFileSync(f).toString('base64') };
  }
})(pub);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/files.gen.js'), 'export const FILES = ' + JSON.stringify(files) + ';\n');
await build({ entryPoints: [join(root, 'src/pages-worker.js')], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022',
  outfile: join(root, 'dist/_worker.js'), minify: false, logLevel: 'warning' });
console.log('dist/_worker.js:', (statSync(join(root, 'dist/_worker.js')).size / 1024).toFixed(0), 'KB ·', Object.keys(files).length, 'file');
