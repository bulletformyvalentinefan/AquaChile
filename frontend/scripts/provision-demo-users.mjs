// Crea las cuentas demo (REQ §4.2) en Supabase Auth; el perfil se configura aparte.
// Es idempotente: si el usuario ya existe, reutiliza su UUID.
// Uso: node scripts/provision-demo-users.mjs   (requiere SUPABASE_URL / SUPABASE_SECRET_KEY / DEMO_PASSWORD)
import { pathToFileURL } from 'node:url'

const url = process.env.SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY
const password = process.env.DEMO_PASSWORD

if (!password) {
  console.error('Falta DEMO_PASSWORD en el entorno.')
  process.exit(1)
}

if (!url || !secret) {
  console.error('Faltan SUPABASE_URL o SUPABASE_SECRET_KEY en el entorno.')
  process.exit(1)
}

export const cuentas = [
  { email: 'analista1@aquademo.cl', nombre: 'Ana Analista', rol: 'analista' },
  { email: 'analista2@aquademo.cl', nombre: 'Alan Analista', rol: 'analista' },
  { email: 'evaluador1@aquademo.cl', nombre: 'Eva Evaluadora', rol: 'evaluador' },
  { email: 'evaluador2@aquademo.cl', nombre: 'Evan Evaluador', rol: 'evaluador' },
  { email: 'jefatura1@aquademo.cl', nombre: 'Juan Jefatura', rol: 'jefatura' },
  { email: 'admin1@aquademo.cl', nombre: 'Ada Administración', rol: 'admin' },
]

const headers = { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }

async function asegurarUsuario(cuenta) {
  const r = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email: cuenta.email, password, email_confirm: true }),
  })
  if (r.ok) return (await r.json()).id

  // 422/400 => ya existe: se busca por listado
  const lista = await fetch(`${url}/auth/v1/admin/users?per_page=200`, { headers })
  if (!lista.ok) throw new Error(`No se pudo listar usuarios: HTTP ${lista.status}`)
  const { users = [] } = await lista.json()
  const encontrado = users.find((u) => u.email === cuenta.email)
  if (!encontrado) throw new Error(`No se pudo crear ni localizar el usuario: HTTP ${r.status}`)
  return encontrado.id
}

export async function provisionar(cuentas = globalThis.cuentas ?? []) {
  const resultado = []
  for (const cuenta of cuentas) {
    const id = await asegurarUsuario(cuenta)
    resultado.push({ ...cuenta, id })
  }
  return resultado
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const resultado = await provisionar(cuentas)
    console.log(JSON.stringify({ estado: 'completado', total: resultado.length }))
  } catch {
    console.error('No se pudo completar el provisioning.')
    process.exitCode = 1
  }
}
