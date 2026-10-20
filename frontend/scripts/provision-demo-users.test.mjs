import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./provision-demo-users.mjs', import.meta.url))
const args = [
  '--input-type=module', '--eval',
  `globalThis.fetch = () => { throw new Error('Red prohibida en tests') }; await import(${JSON.stringify(new URL('./provision-demo-users.mjs', import.meta.url).href)})`,
  script,
]

for (const password of [undefined, '']) {
  test(`exige DEMO_PASSWORD ${password === undefined ? 'ausente' : 'vacio'} antes de hacer red`, () => {
    const env = {
      ...process.env,
      SUPABASE_URL: 'https://example.invalid',
      SUPABASE_SECRET_KEY: 'test-secret-not-to-log',
    }
    delete env.DEMO_PASSWORD
    if (password !== undefined) env.DEMO_PASSWORD = password

    const result = spawnSync(process.execPath, args, {
      env, encoding: 'utf8', timeout: 5000,
    })

    assert.ifError(result.error)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.equal(result.stderr.trim(), 'Falta DEMO_PASSWORD en el entorno.')
  })
}

test('no imprime la password ni la clave cuando falta la configuracion de Supabase', () => {
  const env = {
    ...process.env,
    DEMO_PASSWORD: 'test-password-not-to-log',
    SUPABASE_SECRET_KEY: 'test-secret-not-to-log',
  }
  delete env.SUPABASE_URL

  const result = spawnSync(process.execPath, args, {
    env, encoding: 'utf8', timeout: 5000,
  })

  assert.ifError(result.error)
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.equal(result.stderr.trim(), 'Faltan SUPABASE_URL o SUPABASE_SECRET_KEY en el entorno.')
  assert.ok(!result.stderr.includes(env.DEMO_PASSWORD))
  assert.ok(!result.stderr.includes(env.SUPABASE_SECRET_KEY))
})
