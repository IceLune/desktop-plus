import * as common from './webpack.common'

import * as webpack from 'webpack'
import merge from 'webpack-merge'
import MiniCssExtractPlugin from 'mini-css-extract-plugin'
import { BundleAnalyzerPlugin } from 'webpack-bundle-analyzer'

const previewCache =
  process.env.RELEASE_CHANNEL === 'preview'
    ? process.env.DESKTOP_PREVIEW_CACHE
    : undefined

function config(name: string): webpack.Configuration {
  if (!previewCache) {
    return { mode: 'production', devtool: 'source-map' }
  }

  // Each compiler needs its own pack. Fresh CI checkouts change timestamps
  // even when file contents are unchanged.
  return {
    mode: 'production',
    devtool: false,
    cache: { type: 'filesystem', cacheDirectory: previewCache, name },
    snapshot: {
      module: { timestamp: false, hash: true },
      buildDependencies: { timestamp: false, hash: true },
    },
  }
}

const mainConfig = merge({}, common.main, config('main'))
const cliConfig = merge({}, common.cli, config('cli'))
const highlighterConfig = merge({}, common.highlighter, config('highlighter'))

const rendererConfig = merge({}, common.renderer, config('renderer'), {
  module: {
    rules: [
      // This will cause the compiled CSS to be output to a
      // styles.css and a <link rel="stylesheet"> tag to be
      // appended to the index.html HEAD at compile time
      {
        test: /\.(scss|css)$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader', 'sass-loader'],
      },
    ],
  },
  plugins: [
    // Necessary to be able to use MiniCssExtractPlugin as a loader.
    new MiniCssExtractPlugin({ filename: 'renderer.css' }),
    new BundleAnalyzerPlugin({
      // this generates the static HTML file to view afterwards, rather
      // than disrupting the user
      analyzerMode: previewCache ? 'disabled' : 'static',
      openAnalyzer: false,
      // we can't emit this directly to the dist directory because the
      // build script immediately blows away dist after webpack is done
      // compiling the source into bundles
      reportFilename: 'renderer.report.html',
    }),
  ],
})

const crashConfig = merge({}, common.crash, config('crash'), {
  module: {
    rules: [
      // This will cause the compiled CSS to be output to a
      // styles.css and a <link rel="stylesheet"> tag to be
      // appended to the index.html HEAD at compile time
      {
        test: /\.(scss|css)$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader', 'sass-loader'],
      },
    ],
  },
  plugins: [
    // Necessary to be able to use MiniCssExtractPlugin as a loader.
    new MiniCssExtractPlugin({ filename: 'crash.css' }),
  ],
})

// eslint-disable-next-line no-restricted-syntax
export default [
  mainConfig,
  rendererConfig,
  crashConfig,
  cliConfig,
  highlighterConfig,
]
