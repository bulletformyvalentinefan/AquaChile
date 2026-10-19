// Karma usando Zen Browser (Firefox) para entornos sin Chrome.
// Uso: FIREFOX_BIN=/opt/zen-browser-bin/zen-bin pnpm exec karma start karma.zen.conf.cjs --single-run
const base = require('./karma.conf.cjs')

module.exports = function (config) {
  base(config)
  config.set({
    plugins: [
      require('karma-jasmine'),
      require('karma-webpack'),
      require('karma-sourcemap-loader'),
      require('karma-firefox-launcher'),
      require('karma-spec-reporter'),
      require('karma-coverage-istanbul-reporter'),
    ],
    browsers: ['ZenHeadless'],
    customLaunchers: {
      ZenHeadless: {
        base: 'FirefoxHeadless',
        flags: [],
      },
    },
  })
}
