#!/usr/bin/env node
// Chequeo liviano de documentación: enlaces, bloques de código e índice.
// Sin dependencias externas. Uso: pnpm docs:check
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

const root = resolve(process.cwd());
const docsDir = join(root, 'docs');
const errors = [];
const warnings = [];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (entry.endsWith('.md')) out.push(full);
  }
  return out;
}

function rel(file) {
  return relative(root, file).split('\\').join('/');
}

const docFiles = walk(docsDir);
// Además de docs/ y README, revisar los README de paquetes y el changelog.
const allFiles = [
  ...docFiles,
  join(root, 'README.md'),
  join(root, 'CHANGELOG.md'),
  join(root, 'backend', 'README.md'),
  join(root, 'backend', 'certs', 'README.md'),
  join(root, 'frontend', 'README.md'),
  join(root, 'supabase', 'README.md'),
  join(root, 'k8s', 'asistente', 'README.md'),
  join(root, 'clusters', 'k3s', 'README.md'),
  join(root, 'infra', 'README.md'),
];

// 1. Enlaces locales y bloques de código.
for (const file of allFiles) {
  if (!existsSync(file)) continue;
  const text = readFileSync(file, 'utf8');
  const fences = (text.match(/^```/gm) || []).length;
  if (fences % 2 !== 0) errors.push(`${rel(file)}: bloques de código impares (${fences})`);

  const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
  let match;
  while ((match = linkRe.exec(text))) {
    let url = match[1].trim();
    if (!url || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('mailto:') || url.startsWith('#')) continue;
    url = url.replace(/^<|>$/g, '');
    const [pathPart] = url.split('#');
    if (!pathPart) continue;
    const target = resolve(dirname(file), decodeURIComponent(pathPart));
    if (!existsSync(target)) errors.push(`${rel(file)}: enlace roto -> ${url}`);
  }
}

// 2. Todo documento debe estar en el índice correspondiente.
const index = readFileSync(join(docsDir, 'README.md'), 'utf8');
const archiveIndex = readFileSync(join(docsDir, 'archivo', 'README.md'), 'utf8');

for (const file of docFiles) {
  if (file === join(docsDir, 'README.md')) continue;
  const r = relative(docsDir, file).split('\\').join('/');
  const isArchive = r.startsWith('archivo/') && r !== 'archivo/README.md';
  const haystack = isArchive ? archiveIndex : index;
  const needle = isArchive ? basename(file) : r;
  if (!haystack.includes(needle)) {
    errors.push(`${r}: no está en ${isArchive ? 'docs/archivo/README.md' : 'docs/README.md'}`);
  }
}

// 3. Resumen.
if (warnings.length) {
  console.warn('Advertencias:');
  for (const w of warnings) console.warn(`  - ${w}`);
}

if (errors.length) {
  console.error(`docs:check falló con ${errors.length} problema(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`docs:check OK · ${docFiles.length} documentos · ${allFiles.length} archivos revisados`);
