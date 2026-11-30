import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      // Cobertura unitaria de servicios, controladores y dominio. Los
      // repositorios SQL se validan contra Postgres con el seed y los scripts
      // de verificación, no con mocks de la capa de datos.
      include: ['src/**/*.ts'],
      exclude: ['src/test/**', 'src/server.ts', 'src/**/*.d.ts', 'src/db.ts', 'src/**/*.repository.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { lines: 85 },
    },
  },
});
