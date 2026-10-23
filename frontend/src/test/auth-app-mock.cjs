// Solo se reemplaza el adaptador Vite; router, guarda y store son reales.
let dependencies
const apiId = require.resolve('../lib/api')
const previous = require.cache[apiId]
const isolated = [
  require.resolve('../pages/AdminPage'), require.resolve('../pages/ArchivosPage'), require.resolve('../pages/BandejaPage'),
  require.resolve('../pages/InicioPage'), require.resolve('../pages/MetricasPage'), require.resolve('../pages/PlannerPage'),
  require.resolve('../pages/PostularPage'), require.resolve('../pages/SolicitudNuevaPage'), require.resolve('../pages/TriajePage'),
  require.resolve('../components/DetalleDrawer'),
].map((id) => ({ id, previous: require.cache[id] }))
require.cache[apiId] = { exports: {
  get dataMode() { return dependencies.demo ? 'fixtures' : 'api' },
  get usaFixtures() { return dependencies.demo },
  get supabase() { return dependencies.client },
  configurationError: null,
  fetchPerfil: (signal) => dependencies.fetchPerfil(signal),
  fetchSolicitudes: (signal) => dependencies.fetchSolicitudes(signal),
  fetchPostulaciones: (signal) => dependencies.fetchPostulaciones(signal),
} }
module.exports = {
  App: require('../App').default,
  configure(value) { dependencies = value },
}
if (previous) require.cache[apiId] = previous
else delete require.cache[apiId]
for (const entry of isolated) {
  if (entry.previous) require.cache[entry.id] = entry.previous
  else delete require.cache[entry.id]
}
