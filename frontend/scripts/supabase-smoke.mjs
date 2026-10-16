import { pathToFileURL } from 'node:url'

// Solo valida el contrato de lectura del MVP demo. No descarga filas ni PII.
export const contracts = [
  ['familias_cargo_plantillas', 'id,nombre_familia'],
  ['estados_flujo', 'id,nombre,orden'],
  ['candidatos', 'id,nombre_completo'],
  ['postulaciones_publicas', 'id,nombre_completo,cargo_interes,familia_cargo,estado,created_at,expires_at,motivo_rechazo'],
  ['solicitudes_evaluacion', 'id,reclutador_asignado,analista_solicitante,origen,familia_cargo,nombre_cargo,ubicacion,requiere_referencias,ceco,documento_ref,aspectos,referido,fecha_solicitud,fecha_entrevista,fecha_envio,categoria,ajuste,estado,candidato:candidatos(nombre_completo)'],
  ['eventos', 'id,solicitud_id,postulacion_id,actor,created_at'],
]

export async function checkSupabase({ url, key, request = fetch }) {
  if (!url || !key) throw new Error('Configura SUPABASE_TEST_URL y SUPABASE_TEST_ANON_KEY; no hay fallback a fixtures.')
  const base = new URL(url)
  if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
    throw new Error('SUPABASE_TEST_URL debe ser el origen HTTPS del proyecto, sin credenciales ni rutas.')
  }
  // Nunca aceptar claves privilegiadas: invalidar el objetivo de probar permisos anon.
  if (!key.startsWith('sb_publishable_')) {
    let role
    try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role } catch { /* clave inválida */ }
    if (role !== 'anon') throw new Error('Usa una publishable key o JWT anon, nunca service_role ni secret keys.')
  }
  const headers = { apikey: key, Accept: 'application/json' }
  if (!key.startsWith('sb_publishable_')) headers.Authorization = `Bearer ${key}`
  const checked = []
  for (const [table, columns] of contracts) {
    const endpoint = new URL(`/rest/v1/${table}`, base)
    endpoint.searchParams.set('select', columns)
    endpoint.searchParams.set('limit', '0')
    const response = await request(endpoint, {
      method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(10_000),
    })
    // No imprimir cuerpos de error: pueden contener datos del proyecto.
    if (!response.ok) throw new Error(`Contrato ${table}: HTTP ${response.status}. Revisa exposición, columnas y permisos.`)
    const data = await response.json()
    if (!Array.isArray(data) || data.length !== 0) throw new Error(`Contrato ${table}: se esperaba un array vacío con limit=0.`)
    checked.push(table)
  }
  return checked
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkSupabase({ url: process.env.SUPABASE_TEST_URL, key: process.env.SUPABASE_TEST_ANON_KEY })
    .then((tables) => console.log(`Supabase: ${tables.length} contratos de lectura verificados; cero filas descargadas y cero escrituras.`))
    .catch(() => {
      console.error('Falló la comprobación Supabase. Revisa configuración, conectividad y contratos con el equipo; no se muestran credenciales ni datos.')
      process.exitCode = 1
    })
}
