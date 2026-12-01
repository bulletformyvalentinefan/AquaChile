#!/usr/bin/env node
// Chequeo liviano de documentación: enlaces locales y bloques de código.
// Sin dependencias externas. Uso: bun docs:check
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(process.cwd());
const docsDir = join(root, 'docs');
const errors = [];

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
const requiredFiles = [
  join(root, 'README.md'),
  join(root, 'CHANGELOG.md'),
  join(root, 'backend', 'README.md'),
  join(root, 'frontend', 'README.md'),
  join(root, 'asistente', 'README.md'),
  join(root, 'supabase', 'README.md'),
];

for (const file of requiredFiles) {
  if (!existsSync(file)) errors.push(`${rel(file)}: documento obligatorio faltante`);
}

const allFiles = [...docFiles, ...requiredFiles.filter(existsSync)];

for (const file of allFiles) {
  const text = readFileSync(file, 'utf8');

  // 1. Bloques de código balanceados.
  const fences = (text.match(/^```/gm) || []).length;
  if (fences % 2 !== 0) errors.push(`${rel(file)}: bloques de código impares (${fences})`);

  // 2. Enlaces locales e imágenes.
  const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
  let match;
  while ((match = linkRe.exec(text))) {
    let url = match[1].trim();
    if (!url || /^(https?:|mailto:|#)/i.test(url)) continue;
    url = url.replace(/^<|>$/g, '');
    const [pathPart] = url.split('#');
    if (!pathPart) continue;
    const target = resolve(dirname(file), decodeURIComponent(pathPart));
    if (!existsSync(target)) errors.push(`${rel(file)}: enlace roto -> ${url}`);
  }
}

if (errors.length) {
  console.error(`docs:check falló con ${errors.length} problema(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

const totalDocs = docFiles.length;
console.log(`docs:check OK · ${totalDocs} documento${totalDocs === 1 ? '' : 's'} en docs/ · ${allFiles.length} archivos revisados`);
