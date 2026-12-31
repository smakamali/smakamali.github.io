/** Copies dist/ to a folder that also works below a sub-address, for sharing a private preview. Usage: node scripts/private-preview.mjs <folder> */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { rolldown } from 'rolldown';

const [out] = process.argv.slice(2);
if (!out) throw new Error('Name the folder to write to.');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const f of ['assets', 'blog', 'favicon.svg']) await cp(join('dist', f), join(out, f), { recursive: true });
let html = await readFile('dist/index.html', 'utf8');
html = html
  .replace(/((?:src|href|srcset)=")([^"]*)"/g, (_, start, value) => `${start}${value.replace(/(^|, )\/(?=assets|blog|favicon)/g, '$1').replace(/^\/wp-content/, 'https://aminkamali.com/wp-content')}"`)
  .replace(/<link rel="apple-touch-icon"[^>]*>|<link rel="sitemap"[^>]*>|<link rel="canonical"[^>]*>/g, '')
  .replace('</title>', '</title><meta name="robots" content="noindex"><meta name="claude:search" content="Private preview of a one-page website for a machine learning researcher: introduction, career timeline, interactive research figures, publications with search and BibTeX, patents, projects, education and blog posts.">');

// some preview hosts block separate script, style and font files, so those go into the page itself
const css = (await readdir('dist/assets')).find((f) => f.endsWith('.css'));
let styles = await readFile(join('dist/assets', css), 'utf8');
for (const [url, file] of styles.matchAll(/\/assets\/([\w.-]+-latin-wght-normal\.[\w-]+\.woff2)/g)) {
  styles = styles.replaceAll(url, `data:font/woff2;base64,${await readFile(join('dist/assets', file), 'base64')}`);
}
const bundle = await rolldown({ input: 'preview', plugins: [{
  name: 'preview',
  resolveId: (id) => (id === 'preview' ? id : null),
  load: (id) => (id === 'preview' ? `import ${JSON.stringify(resolve('src/scripts/site.ts'))}; import ${JSON.stringify(resolve('src/scripts/search.ts'))};` : null),
}] });
const { output } = await bundle.generate({ format: 'iife', codeSplitting: false });
const script = output[0].code.replace(/<\/script/gi, '<\\/script');
html = html
  .replace(/<link rel="(?:preload|stylesheet)"[^>]*>/g, '')
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace('</head>', () => `<style>${styles}</style></head>`)
  .replace('</body>', () => `<script>${script}</script></body>`);
await writeFile(join(out, 'index.html'), html);
await rm(join(out, 'assets'), { recursive: true });
await mkdir(join(out, 'assets'));
for (const f of await readdir('dist/assets')) if (f.endsWith('.webp')) await cp(join('dist/assets', f), join(out, 'assets', f));
