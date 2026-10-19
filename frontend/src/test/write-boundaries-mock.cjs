// CommonJS lets webpack replace only the Vite environment adapter for UI tests.
let fixtures = true
const apiId = require.resolve('../lib/api')
const previous = require.cache[apiId]
require.cache[apiId] = { exports: { get usaFixtures() { return fixtures } } }
module.exports = {
  setFixtures(value) { fixtures = value },
  ...require('../pages/BandejaPage'),
  ...require('../pages/PlannerPage'),
  ...require('../pages/TriajePage'),
  ...require('../pages/SolicitudNuevaPage'),
  ...require('../pages/PostularPage'),
  ...require('../pages/ArchivosPage'),
  ...require('../components/DetalleDrawer'),
}
if (previous) require.cache[apiId] = previous
else delete require.cache[apiId]
