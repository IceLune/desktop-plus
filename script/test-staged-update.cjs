// Run a real packaged renderer with disposable settings. Only the temporary
// fixture is modified, never the release artifact or the installed application.
const fs = require('node:fs')
const { join, resolve, basename } = require('node:path')
const { tmpdir } = require('node:os')
const { execFileSync } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')
const assert = require('node:assert/strict')
require('ts-node').register({
  transpileOnly: true,
  project: 'script/tsconfig.json',
})
const { StagedUpdate } = require('../app/src/main-process/staged-update.ts')

const dist = resolve(process.argv[2] || 'dist/nsis')
const feed = JSON.parse(fs.readFileSync(join(dist, 'latest.yml'), 'utf8'))
const root = fs.mkdtempSync(join(tmpdir(), 'Desktop Plus 升级-'))
const launcher = join(root, 'DesktopPlusCustom.exe')
const old = join(root, 'app-0.0.1')
const current = join(root, 'current')
const pending = join(root, 'pending')
const profile = join(root, 'profile')
const env = {
  ...process.env,
  APPDATA: profile,
  LOCALAPPDATA: profile,
  HOME: profile,
  GIT_CONFIG_GLOBAL: join(profile, '.gitconfig'),
  DP_TEST_ROOT: root,
}

async function waitFor(file) {
  for (let i = 0; i < 900; i++) {
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8')
    await delay(50)
  }
  throw new Error('Timed out waiting for ' + file)
}

const bootstrap = `
  const {app} = require('electron')
  const fs = require('node:fs')
  const {join} = require('node:path')
  const root = process.env.DP_TEST_ROOT
  for (const key of ['appData', 'userData', 'sessionData']) app.setPath(key, join(root, 'profile'))
  const write = (file, data) => fs.writeFileSync(join(root, file), String(data))
  setTimeout(() => app.exit(2), 35000)
`

async function test() {
  fs.mkdirSync(profile)
  fs.copyFileSync(join(dist, 'launcher', 'DesktopPlusCustom.exe'), launcher)
  fs.writeFileSync(current, '0.0.1')
  fs.cpSync('node_modules/electron/dist', old, { recursive: true })
  const exe = join(old, 'DesktopPlusCustom.exe')
  fs.renameSync(join(old, 'electron.exe'), exe)
  fs.writeFileSync(join(old, '.desktop-plus-version'), '0.0.1')
  const fixture = join(old, 'resources/app')
  fs.mkdirSync(fixture)
  fs.writeFileSync(
    join(fixture, 'package.json'),
    '{"name":"old","main":"main.cjs"}'
  )
  fs.writeFileSync(
    join(fixture, 'main.cjs'),
    bootstrap +
      `
    app.whenReady().then(() => {
      if (!process.argv.includes('--restart-test')) {
        write('rollback', process.argv.at(-1))
        app.exit()
        return
      }
      if (!app.requestSingleInstanceLock()) throw Error('Busy')
      app.on('quit', () => fs.renameSync(join(root, 'next'), join(root, 'pending')))
      write('restart', Date.now())
      app.relaunch({execPath: join(root,'DesktopPlusCustom.exe'), args: []})
      app.quit()
    })
  `
  )
  const run = (...args) =>
    execFileSync(launcher, args, {
      env,
      cwd: root,
      windowsHide: true,
      timeout: 60000,
    })
  const staged = new StagedUpdate(exe)
  const installer = join(dist, basename(feed.path))
  await assert.rejects(staged.prepare(installer, feed.version, 'bad'), /sha512/)
  console.time('Background preparation')
  await staged.prepare(installer, feed.version, feed.sha512)
  console.timeEnd('Background preparation')
  assert.equal(fs.readFileSync(current, 'utf8'), '0.0.1')
  assert.ok(!fs.existsSync(pending))

  // A missing trial executable must reopen the previous version with its arguments.
  fs.writeFileSync(pending, '0.0.2')
  run('path with spaces 中文')
  assert.equal(await waitFor(join(root, 'rollback')), 'path with spaces 中文')
  assert.ok(await staged.wasRejected('0.0.2'))
  assert.ok(!fs.existsSync(pending))
  await delay(500)

  const appDir = join(root, 'app-' + feed.version, 'resources/app')
  const templates = join(appDir, 'static', 'gitignore')
  for (const [alias, target] of [
    ['Clojure', 'Leiningen'],
    ['Fortran', 'C++'],
    ['Global/Octave', 'Global/MATLAB'],
  ]) {
    const file = join(templates, alias + '.gitignore')
    assert.ok(fs.lstatSync(file).isFile())
    assert.deepEqual(
      fs.readFileSync(file),
      fs.readFileSync(join(templates, target + '.gitignore'))
    )
  }
  const pkgFile = join(appDir, 'package.json')
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))
  fs.writeFileSync(pkgFile, JSON.stringify({ ...pkg, main: 'probe.cjs' }))
  fs.writeFileSync(
    join(appDir, 'probe.cjs'),
    bootstrap +
      `
    if (process.argv.includes('--fail-trial')) process.exit(1)
    write('started', Date.now())
    app.on('browser-window-created', (_, win) => {
      win.show = win.showInactive = () => {}
    })
    const watch = setInterval(() => {
      if (fs.readFileSync(join(root, 'current'), 'utf8') !== app.getVersion()) return
      clearInterval(watch)
      write('ready', Date.now())
      setTimeout(() => app.exit(), 500)
    }, 10)
    require('./main.js')
  `
  )
  // Also cover a trial process that starts, then exits before renderer-ready.
  fs.unlinkSync(join(root, 'rollback'))
  fs.writeFileSync(pending, feed.version)
  run('--fail-trial')
  assert.equal(await waitFor(join(root, 'rollback')), '--fail-trial')
  assert.ok(await staged.wasRejected(feed.version))
  assert.equal(fs.readFileSync(current, 'utf8'), '0.0.1')
  await delay(500)
  run('--restart-test')
  const start = Number(await waitFor(join(root, 'restart')))
  const ready = Number(await waitFor(join(root, 'ready')))
  const started = Number(await waitFor(join(root, 'started')))
  console.log(
    'Restart to JS:',
    started - start,
    'ms. Restart to renderer ready:',
    ready - start,
    'ms.'
  )
  assert.equal(fs.readFileSync(current, 'utf8'), feed.version)
  assert.ok(!fs.existsSync(pending))
  await delay(1500)
}

test().then(
  () => {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 })
  },
  error => {
    console.error('Staged update fixture:', root, error)
    process.exitCode = 1
  }
)
