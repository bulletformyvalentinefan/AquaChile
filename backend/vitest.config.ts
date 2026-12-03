import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      // La suite se enfoca en seguridad: auth, permisos, validación, cierre y
      // correo. La cobertura se mide solo sobre esos módulos críticos.
      include: [
        'src/config.ts',
        'src/middleware/**/*.ts',
        'src/modules/auth/**/*.ts',
        'src/modules/postulaciones/**/*.ts',
        'src/modules/solicitudes/solicitudes.service.ts',
        'src/modules/solicitudes/solicitudes.controller.ts',
        'src/modules/portal/**/*.ts',
        'src/modules/documentos/documentos.service.ts',
        'src/modules/documentos/documentos.controller.ts',
        'src/modules/notificaciones/notificaciones.service.ts',
        'src/modules/notificaciones/notificaciones.destinatarios.ts',
        'src/modules/notificaciones/notificaciones.plantillas.ts',
        'src/modules/asistente/asistente.herramientas.ts',
      ],
      exclude: ['src/test/**', 'src/server.ts', 'src/**/*.d.ts', 'src/db.ts', 'src/**/*.repository.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { lines: 70 },
    },
  },
});
