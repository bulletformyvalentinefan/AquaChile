// Comprobación del lado Supabase del proyecto de pruebas.
//
// Desde las migraciones 0008 el portal público NO usa el Data API: entra por
// la API Go con service_role y anon no tiene acceso a las tablas de negocio.
// Por eso la comprobación se parte en dos:
//
//   1. checkEsquemaMigrado  -> con clave privilegiada, confirma que las tablas
//      y columnas del esquema nuevo existen. Usa limit=0: no descarga filas.
//   2. checkAnonSinAcceso  -> con clave pública, confirma que anon sigue
//      siendo rechazado. Es la garantía de RLS que exige REQ-SEC-03.
//
// Ninguna de las dos imprime cuerpos de error ni datos del proyecto.
import { pathToFileURL } from 'node:url'

/** Tablas y columnas que las migraciones deben haber dejado en su sitio. */
export const contracts = [
  ['familias_cargo_plantillas', 'id,nombre_familia'],
  ['estados_flujo', 'id,nombre,orden'],
  ['usuarios', 'id,email,nombre,rol,activo'],
  ['candidatos', 'id,nombre_completo,nombre_normalizado'],
  ['postulaciones_publicas', 'id,nombre_completo,cargo_interes,familia_cargo,estado,created_at,expires_at,motivo_rechazo,consent_at'],
  ['solicitudes_evaluacion', 'id,reclutador_asignado,analista_id,evaluador_id,origen,familia_cargo,nombre_cargo,ubicacion,requiere_referencias,ceco,documento_ref,aspectos,referido,fecha_solicitud,fecha_entrevista,fecha_envio,categoria,ajuste,estado'],
  ['asignaciones', 'id,solicitud_id,evaluador_id'],
  ['evaluaciones', 'id,solicitud_id,evaluador_id,notas,competencias'],
  ['documentos', 'id,solicitud_id,postulacion_id,tipo,storage_path,nombre_original,mime,bytes'],
  ['eventos', 'id,solicitud_id,postulacion_id,actor_id,entidad,entidad_id,accion,created_at'],
  ['notificaciones', 'id,usuario_id,tipo,texto,solicitud_id,leida_at,created_at'],
]

/** Tablas de negocio que anon no debe poder leer. */
export const tablasProtegidas = [
  'postulaciones_publicas',
  'solicitudes_evaluacion',
  'usuarios',
  'evaluaciones',
]

function validarOrigen(url) {
  const base = new URL(url)
  if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
    throw new Error('La URL debe ser el origen HTTPS del proyecto, sin credenciales ni rutas.')
  }
  return base
}

function esClavePrivilegiada(key) {
  if (key.startsWith('sb_secret_')) return true
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'service_role'
  } catch {
    return false
  }
}

function cabeceras(key) {
  const headers = { apikey: key, Accept: 'application/json' }
  if (!key.startsWith('sb_publishable_') && !key.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${key}`
  }
  return headers
}

/**
 * Confirma que el esquema de las migraciones está aplicado.
 * Requiere clave privilegiada: es una comprobación de servidor.
 */
export async function checkEsquemaMigrado({ url, key, request = fetch }) {
  if (!url || !key) throw new Error('Configura SUPABASE_URL y SUPABASE_SECRET_KEY; no hay fallback a fixtures.')
  const base = validarOrigen(url)
  if (!esClavePrivilegiada(key)) {
    throw new Error('La comprobación del esquema necesita una clave privilegiada (service_role).')
  }
  const checked = []
  for (const [table, columns] of contracts) {
    const endpoint = new URL(`/rest/v1/${table}`, base)
    endpoint.searchParams.set('select', columns)
    endpoint.searchParams.set('limit', '0')
    const response = await request(endpoint, {
      method: 'GET', headers: cabeceras(key), redirect: 'error', signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`Esquema ${table}: HTTP ${response.status}. Revisa si las migraciones están aplicadas.`)
    const data = await response.json()
    if (!Array.isArray(data) || data.length !== 0) throw new Error(`Esquema ${table}: se esperaba un array vacío con limit=0.`)
    checked.push(table)
  }
  return checked
}

/**
 * Confirma que anon sigue sin acceso a las tablas de negocio (RLS).
 * Solo admite claves públicas: el objetivo es precisamente probar el rechazo.
 */
export async function checkAnonSinAcceso({ url, key, request = fetch }) {
  if (!url || !key) throw new Error('Configura SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY; no hay fallback a fixtures.')
  const base = validarOrigen(url)
  if (esClavePrivilegiada(key)) {
    throw new Error('Usa una publishable key o JWT anon, nunca service_role ni secret keys.')
  }
  const checked = []
  for (const table of tablasProtegidas) {
    const endpoint = new URL(`/rest/v1/${table}`, base)
    endpoint.searchParams.set('select', 'id')
    endpoint.searchParams.set('limit', '0')
    const response = await request(endpoint, {
      method: 'GET', headers: cabeceras(key), redirect: 'error', signal: AbortSignal.timeout(10_000),
    })
    if (response.ok) {
      throw new Error(`RLS ${table}: anon tuvo acceso; el Data API no debe quedar abierto.`)
    }
    if (response.status !== 401 && response.status !== 403) {
      throw new Error(`RLS ${table}: HTTP ${response.status}. Se esperaba 401 o 403.`)
    }
    checked.push(table)
  }
  return checked
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.SUPABASE_URL
  const secret = process.env.SUPABASE_SECRET_KEY
  const publishable = process.env.SUPABASE_PUBLISHABLE_KEY
  try {
    const esquema = await checkEsquemaMigrado({ url, key: secret })
    const protegidos = await checkAnonSinAcceso({ url, key: publishable })
    console.log(`Supabase: ${esquema.length} tablas migradas verificadas y ${protegidos.length} tablas sin acceso para anon; cero filas descargadas y cero escrituras.`)
  } catch {
    console.error('Falló la comprobación Supabase. Revisa configuración, conectividad y migraciones con el equipo; no se muestran credenciales ni datos.')
    process.exitCode = 1
  }
}
