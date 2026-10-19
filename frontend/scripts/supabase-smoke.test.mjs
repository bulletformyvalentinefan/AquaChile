import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkAnonSinAcceso, checkEsquemaMigrado, contracts, tablasProtegidas } from './supabase-smoke.mjs'

const publishable = 'sb_publishable_test'
const secret = 'sb_secret_test'
const url = 'https://example.supabase.co'

test('el esquema migrado se consulta con clave privilegiada, limit=0 y sin filas', async () => {
  const calls = []
  const tablas = await checkEsquemaMigrado({ url, key: secret, request: async (endpoint, options) => {
    calls.push(endpoint)
    assert.equal(options.method, 'GET')
    assert.equal(endpoint.searchParams.get('limit'), '0')
    assert.equal(options.headers.apikey, secret)
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    assert.equal(options.body, undefined)
    return new Response('[]')
  } })
  assert.deepEqual(tablas, contracts.map(([name]) => name))
  assert.equal(calls.length, contracts.length)
  assert.ok(calls.some((endpoint) => endpoint.searchParams.get('select').includes('analista_id')))
  assert.ok(calls.some((endpoint) => endpoint.searchParams.get('select').includes('actor_id')))
})

test('las columnas del esquema legacy ya no se comprueban', async () => {
  const selects = contracts.map(([, columns]) => columns).join(' ')
  assert.ok(!selects.includes('analista_solicitante'))
  assert.ok(!selects.includes('actor,'))
})

test('anon debe ser rechazado en cada tabla protegida', async () => {
  const calls = []
  const tablas = await checkAnonSinAcceso({ url, key: publishable, request: async (endpoint, options) => {
    calls.push(endpoint)
    assert.equal(options.headers.apikey, publishable)
    return new Response('[]', { status: 403 })
  } })
  assert.deepEqual(tablas, tablasProtegidas)
  assert.equal(calls.length, tablasProtegidas.length)
})

for (const config of [
  {}, { url: 'http://example.com', key: publishable },
  { url: 'https://user:pass@example.com', key: publishable },
  { url: 'https://example.com/path', key: publishable },
  { url: 'https://example.com/?key=secret', key: publishable },
]) {
  test('rechaza configuración inválida antes de hacer red', async () => {
    let called = false
    await assert.rejects(checkAnonSinAcceso({ ...config, request: async () => { called = true } }))
    assert.equal(called, false)
  })
}

test('la comprobación de esquema exige clave privilegiada', async () => {
  let called = false
  await assert.rejects(
    checkEsquemaMigrado({ url, key: publishable, request: async () => { called = true } }),
    /privilegiada/,
  )
  assert.equal(called, false)
})

test('la comprobación de anon rechaza claves privilegiadas', async () => {
  let called = false
  await assert.rejects(
    checkAnonSinAcceso({ url, key: secret, request: async () => { called = true } }),
    /service_role/,
  )
  assert.rejects(
    checkAnonSinAcceso({ url, key: `a.${Buffer.from('{"role":"service_role"}').toString('base64url')}.c`, request: async () => { called = true } }),
    /service_role/,
  )
  assert.equal(called, false)
})

test('anon con acceso accidental hace fallar la comprobación', async () => {
  await assert.rejects(
    checkAnonSinAcceso({ url, key: publishable, request: async () => new Response('[]', { status: 200 }) }),
    /anon tuvo acceso/,
  )
})

for (const status of [401, 403]) {
  test(`HTTP ${status} en la comprobación de anon es el resultado esperado`, async () => {
    const tablas = await checkAnonSinAcceso({ url, key: publishable, request: async () => new Response('', { status }) })
    assert.equal(tablas.length, tablasProtegidas.length)
  })
}

for (const status of [404, 500]) {
  test(`HTTP ${status} en la comprobación de anon hace fallar sin filtrar el cuerpo`, async () => {
    await assert.rejects(
      checkAnonSinAcceso({ url, key: publishable, request: async () => new Response('dato privado', { status }) }),
      (error) => error.message.includes(`HTTP ${status}`) && !error.message.includes('dato privado'),
    )
  })
}

for (const body of ['{}', '[{"nombre":"dato privado"}]', 'no-json']) {
  test('rechaza respuestas que no respetan el contrato vacío', async () => {
    await assert.rejects(checkEsquemaMigrado({ url, key: secret, request: async () => new Response(body) }))
  })
}

test('no oculta errores de red o timeout', async () => {
  await assert.rejects(checkEsquemaMigrado({ url, key: secret, request: async () => { throw new Error('offline') } }), /offline/)
  await assert.rejects(checkAnonSinAcceso({ url, key: publishable, request: async () => { throw new Error('offline') } }), /offline/)
})
