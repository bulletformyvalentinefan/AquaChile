const isTest = process.env.BABEL_ENV === 'test' || process.env.NODE_ENV === 'test'

module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
    '@babel/preset-typescript',
  ],
  // Alcance explícito: no confundir la cobertura del núcleo con toda la app.
  plugins: isTest ? [['babel-plugin-istanbul', {
    include: [
      'src/lib/logic.ts', 'src/lib/api-client.ts', 'src/lib/api-demo.ts', 'src/lib/backend.ts', 'src/lib/acciones.ts',
      'src/lib/estado.ts', 'src/lib/permisos.ts', 'src/lib/sesion.tsx', 'src/lib/useCarga.ts', 'src/lib/ui.ts',
      'src/components/charts.tsx', 'src/components/ui.tsx', 'src/components/Toast.tsx',
    ],
    exclude: ['src/test/**'],
  }]] : [],
}
