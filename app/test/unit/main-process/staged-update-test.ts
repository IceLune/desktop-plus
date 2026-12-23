import assert from 'node:assert/strict'
import { it } from 'node:test'
import { mkdir, readFile, readdir, writeFile } from 'fs/promises'
import { join } from 'path'
import { createTempDirectory } from '../../helpers/temp'
import {
  launcherPath,
  StagedUpdate,
} from '../../../src/main-process/staged-update'

it('uses the stable launcher only inside versioned Custom installations', () => {
  const exe = 'DesktopPlusCustom.exe'
  assert.equal(launcherPath(join('root', 'app-1.2.3', exe)), join('root', exe))
  for (const path of [
    join('root', exe),
    join('root', 'app-1.2.3', 'DesktopPlusPreview.exe'),
  ]) {
    assert.equal(launcherPath(path), path)
  }
})

it('activates only the pending version and resumes cleanup after interrupted removal', async t => {
  const root = await createTempDirectory(t)
  const folder = (v: string) => join(root, 'app-' + v)
  const update = (v: string) =>
    new StagedUpdate(join(folder(v), 'DesktopPlusCustom.exe'))
  const add = async (v: string, owned = true) => {
    await mkdir(folder(v))
    await writeFile(join(folder(v), 'file'), 'untouched')
    if (owned) {
      await writeFile(join(folder(v), '.desktop-plus-version'), v)
    }
  }
  await add('1.0.9')
  await add('1.0.10')
  await add('1.0.11')
  await add('1.0.1', false)
  await writeFile(join(root, 'current'), '1.0.9')
  await writeFile(join(root, 'next'), '1.0.10')
  update('1.0.9').activate()
  assert.equal(await update('1.0.9').confirm(), false)
  assert.equal(await readFile(join(root, 'current'), 'utf8'), '1.0.9')
  assert.equal(await update('1.0.10').confirm(), true)
  assert.equal(await readFile(join(root, 'current'), 'utf8'), '1.0.10')
  assert.ok(!(await readdir(root)).includes('app-1.0.9'))
  await add('1.0.8')
  assert.equal(await update('1.0.10').confirm(), false)
  assert.ok(!(await readdir(root)).includes('app-1.0.8'))
  for (const v of ['1.0.1', '1.0.10', '1.0.11']) {
    assert.equal(await readFile(join(folder(v), 'file'), 'utf8'), 'untouched')
  }
})
