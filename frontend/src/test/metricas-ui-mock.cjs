// Isolate the Vite adapter and hooks without changing webpack configuration.
let dependencies
const ids = [
  require.resolve('../lib/api'), require.resolve('../lib/useStore'), require.resolve('../lib/auth'),
  require.resolve('../pages/InicioPage'), require.resolve('../pages/MetricasPage'),
  require.resolve('../components/metricas/MetricasReales'),
]
const previous = ids.map((id) => require.cache[id])
for (const id of ids) delete require.cache[id]
require.cache[ids[0]] = { exports: {
  get usaFixtures() { return dependencies.demo },
  fetchMetricas: (signal) => dependencies.fetchMetricas(signal),
} }
require.cache[ids[1]] = { exports: { useStore: () => ({ state: dependencies.state, dispatch: dependencies.dispatch }) } }
require.cache[ids[2]] = { exports: { useAuth: () => dependencies.auth } }
module.exports = {
  ...require('../pages/InicioPage'),
  ...require('../pages/MetricasPage'),
  configure(value) { dependencies = value },
}
ids.forEach((id, index) => {
  if (previous[index]) require.cache[id] = previous[index]
  else delete require.cache[id]
})
