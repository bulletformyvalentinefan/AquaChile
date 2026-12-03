/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // En desarrollo el frontend usa rutas relativas; Vite las envía al backend.
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    coverage: {
      provider: 'v8',
      // Solo rutas, sesión y formularios públicos: el resto de la interfaz no
      // forma parte de la suite de seguridad.
      include: [
        'src/App.tsx',
        'src/components/Layout.tsx',
        'src/components/RutaPermitida.tsx',
        'src/components/RutaPrivada.tsx',
        'src/context/SesionContext.tsx',
        'src/lib/reuniones.ts',
        'src/lib/sesion.ts',
        'src/lib/validaciones.ts',
        'src/pages/LoginPage.tsx',
        'src/pages/PostularPage.tsx',
        'src/pages/SolicitudDetallePage.tsx',
      ],
      exclude: ['src/test/**', 'src/**/*.d.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { lines: 70 },
    },
  },
});
