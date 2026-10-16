import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkTestSource } from './test-policy.mjs'

for (const source of [
  "fit('a', () => {})", "fdescribe('a', () => {})", "xit('a', () => {})",
  "xdescribe('a', () => {})", "it.only('a', () => {})", "describe.skip('a', () => {})",
  "it['skip']('a', () => {})", "it('a')", "describe('a')", "pending('pendiente')",
]) {
  test(`rechaza ${source}`, () => assert.ok(checkTestSource(source).length > 0))
}

test('acepta JSX, tests parametrizados y comentarios que mencionan fit', () => {
  assert.deepEqual(checkTestSource(`
    // No usar fit('a')
    const texto = "xit('ejemplo')"
    for (const value of [1, 2]) it('caso', () => { expect(<span>{value}</span>).toBeDefined() })
  `), [])
})
