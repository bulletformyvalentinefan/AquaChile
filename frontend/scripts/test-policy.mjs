import { parseSync } from '@babel/core'
import { readdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export function checkTestSource(source) {
  const ast = parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
  const errors = []
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'CallExpression') {
      const callee = node.callee
      const name = callee.type === 'Identifier' ? callee.name : ''
      const property = callee.type === 'MemberExpression'
        ? (callee.computed ? callee.property.value : callee.property.name) : ''
      const owner = callee.type === 'MemberExpression' ? callee.object.name : ''
      if (['fit', 'fdescribe', 'xit', 'xdescribe', 'pending'].includes(name)
        || (['it', 'describe'].includes(owner) && ['only', 'skip'].includes(property))) {
        errors.push(`línea ${node.loc.start.line}: prueba enfocada o deshabilitada`)
      }
      if (['it', 'describe'].includes(name) && node.arguments.length < 2) {
        errors.push(`línea ${node.loc.start.line}: falta implementación`)
      }
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit)
      else if (value && typeof value === 'object') visit(value)
    }
  }
  visit(ast)
  return errors
}

async function main() {
  const directory = new URL('../src/test/', import.meta.url)
  const files = (await readdir(directory, { recursive: true })).filter((name) => name.endsWith('.spec.js'))
  if (!files.length) throw new Error('No se encontraron archivos de pruebas.')
  const errors = []
  for (const file of files) {
    const source = await readFile(new URL(file, directory), 'utf8')
    errors.push(...checkTestSource(source).map((error) => `${file}: ${error}`))
  }
  if (errors.length) throw new Error(errors.join('\n'))
  console.log(`Política de tests OK: ${files.length} archivos, sin pruebas enfocadas ni pendientes.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
