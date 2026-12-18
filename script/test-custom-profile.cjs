// Exercise actual Chromium storage and a disposable credential across NSIS upgrades.
// Only the hosted runner uses the application's profile directory.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { app, BrowserWindow } = require('electron')
const hosted =
  process.env.GITHUB_ACTIONS === 'true' &&
  process.env.RUNNER_ENVIRONMENT === 'github-hosted'
const seed = process.argv.includes('--seed')
const profile = app.getPath('userData')
const marker = path.join(profile, '.upgrade-fixture.html')
const config = path.join(profile, '.main-process-config')

async function storage(seed) {
  if (seed) {
    localStorage.setItem(
      'users',
      JSON.stringify([{ login: 'upgrade-fixture' }])
    )
    localStorage.setItem('auto-install-updates', '0')
  }
  const repo = await new Promise((resolve, reject) => {
    const request = indexedDB.open('Database', 1)
    request.onupgradeneeded = () =>
      request.result.createObjectStore('repositories', { keyPath: 'id' })
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('repositories', seed ? 'readwrite' : 'readonly')
      const table = tx.objectStore('repositories')
      if (seed) table.put({ id: 1, path: 'C:/test/repository' })
      const query = table.get(1)
      tx.oncomplete = () => {
        db.close()
        resolve(query.result?.path)
      }
      tx.onabort = () => reject(tx.error)
    }
  })
  return [
    repo,
    JSON.parse(localStorage.getItem('users'))?.[0]?.login,
    localStorage.getItem('auto-install-updates'),
  ]
}

async function test() {
  if (hosted) {
    assert.equal(
      profile,
      path.join(app.getPath('appData'), 'Desktop Plus Preview')
    )
  } else {
    assert.ok(path.basename(profile).startsWith('custom-test-profile-'))
    assert.equal(path.dirname(profile), require('node:os').tmpdir())
  }
  if (seed) {
    assert.ok(!fs.existsSync(config) && !fs.existsSync(marker))
    fs.writeFileSync(marker, '<!doctype html><title>Upgrade fixture</title>', {
      flag: 'wx',
    })
    fs.writeFileSync(
      config,
      JSON.stringify({ language: 'zh-CN', titleBarStyle: 'native' }),
      { flag: 'wx' }
    )
  }
  assert.equal(JSON.parse(fs.readFileSync(config, 'utf8')).language, 'zh-CN')
  const win = new BrowserWindow({ show: false })
  await win.loadFile(marker)
  const stored = await win.webContents.executeJavaScript(
    '(' + storage.toString() + ')(' + seed + ')'
  )
  assert.deepEqual(stored, ['C:/test/repository', 'upgrade-fixture', '0'])
  if (hosted) {
    const keytar = require('../app/node_modules/keytar')
    const service =
      'Desktop Plus Preview: upgrade-test-' + process.env.GITHUB_RUN_ID
    if (seed) await keytar.setPassword(service, 'fixture', 'test-only')
    assert.equal(await keytar.getPassword(service, 'fixture'), 'test-only')
    if (!seed) await keytar.deletePassword(service, 'fixture')
  }
  await win.webContents.session.flushStorageData()
  win.destroy()
  console.log(seed ? 'Created isolated profile' : 'Verified retained profile')
}
app
  .whenReady()
  .then(test)
  .then(
    () => app.quit(),
    error => {
      console.error(error)
      app.exit(1)
    }
  )
