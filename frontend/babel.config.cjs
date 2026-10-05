const isTest = process.env.BABEL_ENV === 'test' || process.env.NODE_ENV === 'test'

module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
    '@babel/preset-typescript',
  ],
  plugins: isTest ? ['babel-plugin-istanbul'] : [],
}
