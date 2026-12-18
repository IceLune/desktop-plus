// Test the draft via a loopback channel. Never execute its downloaded installer.
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { createServer } = require('node:http')
const fs = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const { once } = require('node:events')

function launch() {
  const folder = path.resolve(process.argv[2] || 'dist/nsis')
  const version = process.argv[3]
  assert.match(version, /^\d+\.\d+\.\d+$/)
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'desktop-plus-feed-'))
  try {
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: 'custom-update-test', version, main: 'main.cjs' })
    )
    fs.writeFileSync(
      path.join(dir, 'main.cjs'),
      'require(' + JSON.stringify(__filename) + ')'
    )
    fs.writeFileSync(
      path.join(dir, 'dev-app-update.yml'),
      JSON.stringify({ updaterCacheDirName: 'test-cache' })
    )
    const result = spawnSync(
      require('electron'),
      [dir, '--user-data-dir=' + dir],
      {
        windowsHide: true,
        timeout: 120000,
        stdio: 'inherit',
        env: {
          ...process.env,
          LOCALAPPDATA: dir,
          APPDATA: dir,
          XDG_CACHE_HOME: dir,
          TEST_FEED: folder,
        },
      }
    )
    if (result.error) throw result.error
    assert.equal(result.status, 0)
    assert.equal(fs.readFileSync(path.join(dir, 'verified'), 'utf8'), version)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4 })
  }
}

async function verify(app) {
  const { NsisUpdater } = require('electron-updater')
  await app.whenReady()
  const dir = app.getAppPath()
  const root = process.env.TEST_FEED
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'latest.yml'), 'utf8')
  )
  const file = 'DesktopPlusCustom-v' + manifest.version + '-windows-x64.exe'
  assert.equal(
    manifest.files[0].url,
    'https://github.com/IceLune/desktop-plus/releases/download/custom-v' +
      manifest.version +
      '/' +
      file
  )
  const payload = path.join(root, file)
  assert.equal(fs.statSync(payload).size, manifest.files[0].size)
  let transfers = 0
  let ranges = 0
  let differential = false
  let corrupt = true
  let channel
  const server = createServer((req, res) => {
    const url = new URL(req.url, channel)
    if (url.pathname === '/latest.yml') {
      const local = channel + file
      res.end(
        JSON.stringify({
          ...manifest,
          path: local,
          files: [{ ...manifest.files[0], url: local }],
        })
      )
    } else if (url.pathname === '/' + file + '.blockmap') {
      fs.createReadStream(payload + '.blockmap').pipe(res)
    } else if (url.pathname === '/' + file) {
      transfers++
      if (corrupt) res.end('invalid installer')
      else if (differential && req.headers.range) {
        const [, a, b] = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range)
        ranges++
        res.writeHead(206, {
          'Content-Range':
            'bytes ' + a + '-' + b + '/' + manifest.files[0].size,
          'Content-Length': Number(b) - Number(a) + 1,
        })
        fs.createReadStream(payload, { start: Number(a), end: Number(b) }).pipe(
          res
        )
      } else {
        res.setHeader('Content-Length', manifest.files[0].size)
        fs.createReadStream(payload).pipe(res)
      }
    } else {
      res.writeHead(404).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  channel = 'http://127.0.0.1:' + server.address().port + '/'
  try {
    for (const mode of ['corrupt', 'cancel', 'full', 'delta']) {
      corrupt = mode === 'corrupt'
      differential = mode === 'delta'
      const cache = path.join(dir, 'test-cache')
      if (differential) {
        // Simulate a prior installer with one changed block and no pending download.
        const zlib = require('node:zlib')
        const map = JSON.parse(
          zlib.gunzipSync(fs.readFileSync(payload + '.blockmap'))
        )
        map.files[0].checksums[0] = 'changed'
        fs.renameSync(path.join(cache, 'pending'), path.join(cache, 'previous'))
        fs.copyFileSync(payload, path.join(cache, 'installer.exe'))
        fs.writeFileSync(
          path.join(cache, 'current.blockmap'),
          zlib.gzipSync(JSON.stringify(map))
        )
      }
      const before = transfers
      const updater = new NsisUpdater({
        provider: 'generic',
        url: channel,
        useMultipleRangeRequest: false,
      })
      updater.forceDevUpdateConfig = true
      updater.autoInstallOnAppQuit = false
      updater.disableWebInstaller = true
      updater.disableDifferentialDownload = false
      updater.autoDownload = false
      let progress = false
      updater.on('download-progress', () => {
        progress = true
      })
      updater.logger = null
      const result = await updater.checkForUpdates()
      assert.equal(result.isUpdateAvailable, true)
      assert.equal(transfers, before)
      assert.equal(result.downloadPromise, null)
      const task = updater.downloadUpdate(result.cancellationToken)
      if (mode === 'cancel') {
        result.cancellationToken.cancel()
        await assert.rejects(task, /cancel/i)
      } else if (corrupt) {
        await assert.rejects(task, /checksum|sha512/i)
      } else {
        const [download] = await task
        if (differential) {
          assert.ok(ranges > 0)
          assert.equal(transfers - before, ranges)
        } else assert.ok(progress)
        assert.equal(
          path.dirname(download),
          path.join(dir, 'test-cache', 'pending')
        )
        assert.equal(fs.statSync(download).size, fs.statSync(payload).size)
      }
    }
    console.log(
      'Verified update download and checksum rejection',
      app.getVersion(),
      manifest.version
    )
    fs.writeFileSync(path.join(dir, 'verified'), app.getVersion())
  } finally {
    server.close()
  }
}

if (process.versions.electron) {
  const { app } = require('electron')
  verify(app).then(
    () => app.exit(0),
    error => {
      console.error(error)
      app.exit(1)
    }
  )
} else {
  launch()
}
