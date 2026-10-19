import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cuentas, leerConfig, provisionar } from './provision-demo-users.mjs'

const entorno = { SUPABASE_URL: 'https://example.supabase.co/', SUPABASE_SECRET_KEY: 'sb_secret_test', DEMO_PASSWORD: 'una-clave-larga-de-prueba' }

test('exige DEMO_PASSWORD: no existe contraseña por defecto', () => {
  assert.throws(() => leerConfig({ ...entorno, DEMO_PASSWORD: '' }), /DEMO_PASSWORD/)
  assert.throws(() => leerConfig({ ...entorno, DEMO_PASSWORD: 'corta' }), /12 caracteres/)
  assert.throws(() => leerConfig({}), /SUPABASE_URL, SUPABASE_SECRET_KEY, DEMO_PASSWORD/)
})

test('normaliza la URL y conserva la configuración', () => {
  assert.deepEqual(leerConfig(entorno), {
    url: 'https://example.supabase.co', secret: 'sb_secret_test', password: 'una-clave-larga-de-prueba',
  })
})

test('crea la cuenta en Auth y el perfil interno en public.usuarios', async () => {
  const llamadas = []
  const http = async (url, init = {}) => {
    llamadas.push({ url, init })
    if (url.endsWith('/auth/v1/admin/users')) return { ok: true, json: async () => ({ id: 'uuid-1' }) }
    return { ok: true, json: async () => ({}) }
  }
  const resultado = await provisionar(leerConfig(entorno), [cuentas[0]], http)
  assert.deepEqual(resultado, [{ ...cuentas[0], id: 'uuid-1' }])
  assert.equal(llamadas[1].url, 'https://example.supabase.co/rest/v1/rpc/provisionar_usuario')
  assert.deepEqual(JSON.parse(llamadas[1].init.body), { p_email: cuentas[0].email, p_nombre: cuentas[0].nombre, p_rol: 'analista' })
})

test('falla si no puede crear el perfil interno', async () => {
  const http = async (url) => (url.includes('/rpc/')
    ? { ok: false, status: 500 }
    : { ok: true, json: async () => ({ id: 'uuid-1' }) })
  await assert.rejects(provisionar(leerConfig(entorno), [cuentas[0]], http), /perfil de analista1/)
})
