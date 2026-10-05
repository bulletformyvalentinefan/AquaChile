// Configuración Karma 6 + Jasmine 5 para componentes React (COBERTURA_TESTING §2).
// Transpila con webpack + babel (sin Angular). Runner ChromeHeadless.
const path = require('path')

// Instrumentación de cobertura solo durante los tests.
process.env.BABEL_ENV = 'test'

module.exports = function (config) {
  config.set({
    basePath: '',
    plugins: [
      require('karma-jasmine'),
      require('karma-webpack'),
      require('karma-sourcemap-loader'),
      require('karma-chrome-launcher'),
      require('karma-spec-reporter'),
      require('karma-coverage-istanbul-reporter'),
    ],
    frameworks: ['jasmine', 'webpack'],
    files: ['src/test/**/*.spec.js'],
    preprocessors: {
      'src/test/**/*.spec.js': ['webpack', 'sourcemap'],
    },
    webpack: {
      mode: 'development',
      devtool: 'inline-source-map',
      module: {
        rules: [
          {
            test: /\.(js|jsx|ts|tsx)$/,
            exclude: /node_modules/,
            resolve: { fullySpecified: false },
            use: { loader: 'babel-loader' },
          },
        ],
      },
      resolve: {
        extensions: ['.js', '.jsx', '.ts', '.tsx'],
        fullySpecified: false,
        alias: { '@': path.resolve(__dirname, 'src') },
      },
    },
    webpackMiddleware: { stats: 'errors-only' },
    reporters: ['spec', 'coverage-istanbul'],
    coverageIstanbulReporter: {
      reports: ['html', 'text-summary', 'lcovonly'],
      dir: path.join(__dirname, 'coverage'),
      combineBrowserReports: true,
      fixWebpackSourcePaths: true,
      thresholds: { global: { lines: 80, functions: 80 } },
    },
    browsers: ['ChromeHeadlessNoSandbox'],
    customLaunchers: {
      ChromeHeadlessNoSandbox: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      },
    },
    singleRun: true,
    concurrency: 1,
    client: { clearContext: false },
  })
}
