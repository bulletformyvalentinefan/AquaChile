// Provisiona las cuentas demo (REQ §4.2) en Supabase Auth y en public.usuarios.
// Es idempotente: si el usuario ya existe, reutiliza su UUID y actualiza su perfil.
// Uso (solo contra un proyecto de PRUEBAS):
//   SUPABASE_URL=... SUPABASE_SECRET_KEY=... DEMO_PASSWORD=... node scripts/provision-demo-users.mjs
// No hay contraseña por defecto: DEMO_PASSWORD es obligatoria y no se commitea.
import { pathToFileURL } from 'node:url'

export const cuentas = [
  { email: 'analista1@aquademo.cl', nombre: 'Ana Analista', rol: 'analista' },
  { email: 'analista2@aquademo.cl', nombre: 'Alan Analista', rol: 'analista' },
  { email: 'evaluador1@aquademo.cl', nombre: 'Eva Evaluadora', rol: 'evaluador' },
  { email: 'evaluador2@aquademo.cl', nombre: 'Evan Evaluador', rol: 'evaluador' },
  { email: 'jefatura1@aquademo.cl', nombre: 'Juan Jefatura', rol: 'jefatura' },
  { email: 'admin1@aquademo.cl', nombre: 'Ada Administración', rol: 'admin' },
]

/** Valida el entorno y devuelve la configuración, o lanza con el faltante. */
export function leerConfig(env = process.env) {
  const faltantes = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'DEMO_PASSWORD'].filter((k) => !env[k])
  if (faltantes.length) throw new Error(`Faltan variables de entorno: ${faltantes.join(', ')}`)
  if (env.DEMO_PASSWORD.length < 12) throw new Error('DEMO_PASSWORD debe tener al menos 12 caracteres.')
  return { url: env.SUPABASE_URL.replace(/\/+$/, ''), secret: env.SUPABASE_SECRET_KEY, password: env.DEMO_PASSWORD }
}

function cabeceras(secret) {
  return { apikey: secret, Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }
}

async function asegurarUsuarioAuth({ url, secret, password }, cuenta, http) {
  const headers = cabeceras(secret)
  const r = await http(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email: cuenta.email, password, email_confirm: true }),
  })
  if (r.ok) return (await r.json()).id

  // 422/400 => ya existe: se busca por listado
  const lista = await http(`${url}/auth/v1/admin/users?per_page=200`, { headers })
  if (!lista.ok) throw new Error(`No se pudo listar usuarios: HTTP ${lista.status}`)
  const { users = [] } = await lista.json()
  const encontrado = users.find((u) => u.email === cuenta.email)
  if (!encontrado) throw new Error(`No se pudo crear ni localizar ${cuenta.email}: HTTP ${r.status}`)
  return encontrado.id
}

// El perfil interno (rol) vive en public.usuarios; se crea con la función
// provisionar_usuario, ejecutable solo por service_role.
async function asegurarPerfil({ url, secret }, cuenta, http) {
  const r = await http(`${url}/rest/v1/rpc/provisionar_usuario`, {
    method: 'POST',
    headers: cabeceras(secret),
    body: JSON.stringify({ p_email: cuenta.email, p_nombre: cuenta.nombre, p_rol: cuenta.rol }),
  })
  if (!r.ok) throw new Error(`No se pudo provisionar el perfil de ${cuenta.email}: HTTP ${r.status}`)
}

export async function provisionar(config, lista = cuentas, http = fetch) {
  const resultado = []
  for (const cuenta of lista) {
    const id = await asegurarUsuarioAuth(config, cuenta, http)
    await asegurarPerfil(config, cuenta, http)
    resultado.push({ ...cuenta, id })
  }
  return resultado
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const resultado = await provisionar(leerConfig())
    console.log(JSON.stringify(resultado, null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
