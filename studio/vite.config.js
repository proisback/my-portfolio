import { defineConfig } from 'vite';
import { resolve, dirname, join, relative } from 'node:path';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

// Every .html file under sites/<slug>/ is a page. STUDIO_ONLY=<slug> builds
// one site on its own (used while several sites are being worked on at once).
function htmlFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) htmlFiles(full, out);
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

function inputs() {
  const only = process.env.STUDIO_ONLY;
  const input = {};
  if (!only && existsSync(resolve(root, 'index.html'))) input.index = resolve(root, 'index.html');
  // The owner's index of everything in this project (not linked from the showcase).
  if (!only && existsSync(resolve(root, 'hub/index.html'))) input.hub = resolve(root, 'hub/index.html');
  const sites = resolve(root, 'sites');
  if (!existsSync(sites)) return input;
  for (const slug of readdirSync(sites)) {
    if (only && slug !== only) continue;
    const dir = resolve(sites, slug);
    if (!statSync(dir).isDirectory()) continue;
    for (const file of htmlFiles(dir)) {
      input[relative(root, file).replace(/\.html$/, '').replace(/[\\/]/g, '-')] = file;
    }
  }
  return input;
}

export default defineConfig({
  // Relative base: the build works at a domain root (Vercel) and under a
  // sub-path (GitHub Pages) without changes.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    assetsInlineLimit: 2048,
    rollupOptions: { input: inputs() },
  },
  optimizeDeps: { include: ['three', 'gsap', 'gsap/ScrollTrigger'] },
  server: { port: 5180, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4180, strictPort: true, host: '127.0.0.1' },
});
