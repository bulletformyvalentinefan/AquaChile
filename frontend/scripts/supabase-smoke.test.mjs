import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkSupabase, contracts } from './supabase-smoke.mjs'

const config = { url: 'https://example.supabase.co', key: 'sb_publishable_test' }
test('consulta los seis contratos solo con GET y limit=0, sin descargar datos', async () => {
  const calls = []
  const tables = await checkSupabase({ ...config, request: async (url, options) => {
    calls.push(url)
    assert.equal(options.method, 'GET')
    assert.equal(url.searchParams.get('limit'), '0')
    assert.equal(options.headers.apikey, config.key)
    assert.equal(options.headers.Authorization, undefined)
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    assert.equal(options.body, undefined)
    return new Response('[]')
  } })
  assert.deepEqual(tables, contracts.map(([name]) => name))
  assert.equal(calls.length, 6)
  assert.ok(calls.some((url) => url.searchParams.get('select').includes('candidato:candidatos')))
})

for (const config of [
  {}, { url: 'http://example.com', key: 'sb_publishable_test' },
  { url: 'https://user:pass@example.com', key: 'sb_publishable_test' },
  { url: 'https://example.com/path', key: 'sb_publishable_test' },
  { url: 'https://example.com/?key=secret', key: 'sb_publishable_test' },
  { url: 'https://example.com', key: 'sb_secret_invalid' },
  { url: 'https://example.com', key: `a.${Buffer.from('{"role":"service_role"}').toString('base64url')}.c` },
]) {
  test('rechaza configuración inválida o privilegiada antes de hacer red', async () => {
    let called = false
    await assert.rejects(checkSupabase({ ...config, request: async () => { called = true } }))
    assert.equal(called, false)
  })
}

test('admite JWT anon legacy y envía Authorization', async () => {
  const key = `a.${Buffer.from('{"role":"anon"}').toString('base64url')}.c`
  await checkSupabase({ ...config, key, request: async (_, options) => {
    assert.equal(options.headers.Authorization, `Bearer ${key}`)
    return new Response('[]')
  } })
})

for (const status of [401, 403, 404, 500]) {
  test(`HTTP ${status} hace fallar el smoke sin filtrar el cuerpo del error`, async () => {
    await assert.rejects(checkSupabase({ ...config, request: async () => new Response('dato privado', { status }) }),
      (error) => error.message.includes(`HTTP ${status}`) && !error.message.includes('dato privado'))
  })
}
for (const body of ['{}', '[{"nombre":"dato privado"}]', 'no-json']) {
  test('rechaza respuestas que no respetan el contrato vacío', async () => {
    await assert.rejects(checkSupabase({ ...config, request: async () => new Response(body) }))
  })
}
test('no oculta errores de red o timeout con fixtures', async () => {
  await assert.rejects(checkSupabase({ ...config, request: async () => { throw new Error('offline') } }), /offline/)
})
