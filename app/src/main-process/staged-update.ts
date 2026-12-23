import { execFile } from 'child_process'
import { createHash } from 'crypto'
import { createReadStream, renameSync } from 'fs'
import {
  copyFile,
  lstat,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'fs/promises'
import { basename, dirname, join } from 'path'
import { promisify } from 'util'

const executable = 'DesktopPlusCustom.exe'
const versionPattern = /^\d+\.\d+\.\d+$/
const marker = '.desktop-plus-version'

export function versionRoot(exe: string) {
  const dir = dirname(exe)
  return basename(exe) === executable &&
    /^app-\d+\.\d+\.\d+$/.test(basename(dir))
    ? dirname(dir)
    : undefined
}

export function launcherPath(exe: string) {
  const root = versionRoot(exe)
  return root ? join(root, executable) : exe
}

async function readVersion(root: string, file: string) {
  try {
    return await readFile(join(root, file), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw e
    }
    return undefined
  }
}

async function digest(file: string, algorithm: 'sha256' | 'sha512') {
  const hash = createHash(algorithm)
  for await (const chunk of createReadStream(file)) {
    hash.update(chunk)
  }
  return hash.digest(algorithm === 'sha256' ? 'hex' : 'base64')
}

// Walk the actual tree, never paths supplied by the manifest. Reject extra
// files, links and incomplete extraction, including a missing Electron binary.
export async function verifyPayload(stage: string, version: string) {
  if (
    !versionPattern.test(version) ||
    (await readVersion(stage, 'current')) !== version
  ) {
    throw new Error('Update version mismatch')
  }
  const dir = join(stage, 'app-' + version)
  const files = new Map<string, string>(
    JSON.parse(await readFile(join(stage, 'payload.json'), 'utf8'))
  )
  for (const file of [
    executable,
    marker,
    'resources/app/package.json',
    'resources/app/main.js',
    'resources/app/renderer.js',
  ]) {
    if (!files.has(file)) {
      throw new Error('Incomplete update manifest')
    }
  }
  async function verify(folder: string, prefix: string) {
    if (!(await lstat(folder)).isDirectory()) {
      throw new Error('Invalid update directory')
    }
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name)
      const key = prefix + entry.name
      if (entry.isDirectory()) {
        await verify(path, key + '/')
      } else if (
        entry.isFile() &&
        files.has(key) &&
        files.get(key) === (await digest(path, 'sha256'))
      ) {
        files.delete(key)
      } else {
        throw new Error('Update checksum mismatch')
      }
    }
  }
  await verify(dir, '')
  const pkg = JSON.parse(
    await readFile(join(dir, 'resources/app/package.json'), 'utf8')
  )
  if (
    files.size ||
    pkg.version !== version ||
    pkg.productName !== 'Desktop Plus Custom' ||
    (await readVersion(dir, marker)) !== version
  ) {
    throw new Error('Incomplete update payload')
  }
  return dir
}

async function removeManaged(root: string, version: string) {
  if (!versionPattern.test(version)) {
    return
  }
  const dir = join(root, 'app-' + version)
  if (
    (await lstat(dir)).isDirectory() &&
    (await readVersion(dir, marker)) === version
  ) {
    // Preserve proof of ownership if the app exits mid-cleanup.
    for (const name of await readdir(dir)) {
      if (name !== marker) {
        await rm(join(dir, name), {
          recursive: true,
          force: true,
          maxRetries: 2,
        })
      }
    }
    await rm(dir, { recursive: true, force: true })
  }
}

export class StagedUpdate {
  private readonly root: string
  private readonly running: string

  public constructor(exe: string) {
    const root = versionRoot(exe)
    if (!root) {
      throw new Error('Not a versioned installation')
    }
    this.root = root
    this.running = basename(dirname(exe)).slice(4)
  }

  public async wasRejected(version: string) {
    return (await readVersion(this.root, 'failed')) === version
  }

  public async prepare(installer: string, version: string, sha512: string) {
    const root = this.root
    if (
      !versionPattern.test(version) ||
      version === this.running ||
      (await readVersion(root, 'current')) !== this.running ||
      (await readVersion(root, 'pending')) !== undefined
    ) {
      throw new Error('Unexpected update state')
    }
    if ((await digest(installer, 'sha512')) !== sha512) {
      throw new Error('Installer sha512 mismatch')
    }
    // A previous process may have been closed during extraction. Never remove
    // a recent directory (the installer can still be writing after app exit).
    for (const entry of await readdir(root, { withFileTypes: true })) {
      if (
        entry.isDirectory() &&
        /^\.prepare-[A-Za-z0-9]{6}$/.test(entry.name)
      ) {
        const folder = join(root, entry.name)
        const flag = await lstat(join(folder, '.dp-stage')).catch(
          () => undefined
        )
        if (flag?.isFile() && Date.now() - flag.mtimeMs > 3600000) {
          await rm(folder, { recursive: true, force: true }).catch(() => {})
        }
      }
    }
    const stage = await mkdtemp(join(root, '.prepare-'))
    try {
      await writeFile(join(stage, '.dp-stage'), '')
      await promisify(execFile)(installer, ['/S', '--dp-stage'], {
        env: { ...process.env, DESKTOP_PLUS_STAGE_DIR: stage },
        windowsHide: true,
        timeout: 300000,
      })
      const dir = await verifyPayload(stage, version)
      const target = join(root, 'app-' + version)
      // A cancelled restart or failed trial can leave this exact version behind.
      if ((await readdir(root)).includes('app-' + version)) {
        await removeManaged(root, version)
      }
      await rename(dir, target)
      await rename(join(stage, 'current'), join(root, 'next'))
      // NSIS normally saves the installer here. electron-updater already
      // promoted its blockmap, so keep the matching base for the next delta.
      if (basename(dirname(installer)) === 'pending') {
        const cache = dirname(dirname(installer))
        await copyFile(installer, join(cache, 'installer.exe')).catch(() => {
          log.warn('Could not refresh the differential installer cache')
        })
      }
    } finally {
      await rm(stage, { recursive: true, force: true }).catch(() => {})
    }
  }

  // Only at actual quit, after all windows have accepted it. Nothing is
  // activated by a cancelled quit or by closing a manual download.
  public activate() {
    // eslint-disable-next-line no-sync
    renameSync(join(this.root, 'next'), join(this.root, 'pending'))
  }

  public async confirm() {
    const root = this.root
    const pending = await readVersion(root, 'pending')
    const trial = pending === this.running
    if (trial) {
      await rename(join(root, 'pending'), join(root, 'current'))
      if (await this.wasRejected(this.running)) {
        await rm(join(root, 'failed'), { force: true })
      }
    } else if (
      pending ||
      (await readVersion(root, 'current')) !== this.running
    ) {
      return false
    }
    // Retry interrupted housekeeping on subsequent successful launches.
    // Never touch a newer version being prepared or a directory we don't own.
    for (const entry of await readdir(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith('app-')) {
        continue
      }
      const version = entry.name.slice(4)
      if (
        versionPattern.test(version) &&
        version.localeCompare(this.running, 'en', { numeric: true }) < 0
      ) {
        await removeManaged(root, version).catch(() =>
          log.warn('Previous version still in use')
        )
      }
    }
    return trial
  }
}
