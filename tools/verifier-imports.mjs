// Vérifie que tout le code de l'usine se résout : chaque import pointe vers un fichier qui existe. Usage : node tools/verifier-imports.mjs
import { build } from 'esbuild';
import fs from 'node:fs';
const plug = { name: 'medias', setup(b) {
  b.onLoad({ filter: /local\/router\.ts$/ }, a => ({ contents: fs.readFileSync(a.path, 'utf8').replace("import('../'+racine+'/'+f)", 'import(String(f))'), loader: 'ts' }));
  b.onResolve({ filter: /\.(mp4|webp|png|jpe?g|svg|woff2|ttf|otf|json|md|txt|html|css|sql)$/ }, a => ({ path: a.path, external: true }));
} };
const routes = fs.readdirSync('src/app/api/admin/os/usine', { recursive: true }).filter(f => f.endsWith('route.ts')).map(f => 'src/app/api/admin/os/usine/' + f);
const locaux = fs.readdirSync('local').filter(f => /\.(mjs|ts)$/.test(f)).map(f => 'local/' + f);
const graphe = {};
const r1 = await build({ entryPoints: ['serveur.mjs', ...locaux, ...routes, 'src/lib/usine/file.ts', 'src/lib/usine/drama/travaux.ts'], bundle: true, platform: 'node', format: 'esm', packages: 'external', metafile: true, write: false, outdir: '/tmp/verif', logLevel: 'error', splitting: true, plugins: [plug] });
const nav = process.cwd() + '/local/navigation.tsx';
const r2 = await build({ entryPoints: ['local/ui.tsx'], bundle: true, jsx: 'automatic', metafile: true, write: false, outfile: '/tmp/verif/ui.js', logLevel: 'error', packages: 'external', plugins: [plug], alias: { 'next/link': nav, 'next/navigation': nav } });
for (const r of [r1, r2]) for (const [f, v] of Object.entries(r.metafile.inputs)) graphe[f] = v.imports.map(i => i.path);
const utilises = new Set(Object.keys(graphe));
const code = [];
for (const d of ['src', 'local']) for (const f of fs.readdirSync(d, { recursive: true })) { const p = d + '/' + f; if (/\.(ts|tsx|mjs)$/.test(p) && fs.statSync(p).isFile()) code.push(p); }
const morts = code.filter(f => !utilises.has(f));
if (process.argv.includes('--morts')) console.log(morts.join('\n'));
console.log(`imports OK : ${utilises.size} fichiers utilisés, ${morts.length} jamais importés`);
