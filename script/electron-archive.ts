import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { version } from 'electron/package.json'
import checksums from 'electron/checksums.json'

// Electron's cache is keyed by download URL, so an npm mirror and GitHub
// can store the same release in different directories.
export async function findElectronArchive(
  root: string,
  filename: string,
  expected: string
): Promise<string | undefined> {
  const entries = await readdir(root, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') {
      return []
    }
    throw error
  })
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue
    }
    const dir = join(root, entry.name)
    const hash = createHash('sha256')
    try {
      for await (const chunk of createReadStream(join(dir, filename))) {
        hash.update(chunk)
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        continue
      }
      throw error
    }
    if (hash.digest('hex') === expected) {
      return dir
    }
    console.warn('忽略 SHA-256 校验失败的缓存文件', join(dir, filename))
  }
  return undefined
}

export async function windowsElectronOptions(arch: string) {
  const filename = `electron-v${version}-win32-${arch}.zip`
  const expected = (checksums as Record<string, string>)[filename]
  if (!expected) {
    throw new Error('缺少 Electron 校验值：' + filename)
  }
  const root =
    process.env.electron_config_cache ||
    (process.env.LOCALAPPDATA &&
      join(process.env.LOCALAPPDATA, 'electron', 'Cache'))
  console.log('正在检查 Electron 缓存：' + filename)
  const dir = root && (await findElectronArchive(root, filename, expected))
  if (dir) {
    console.log('Electron 缓存通过 SHA-256 校验，正在本地打包…')
    return { electronZipDir: dir }
  }

  console.log('没有可用缓存，正在下载 ' + filename + '（最长 10 分钟）…')
  let last = 0
  return {
    download: {
      checksums,
      cacheRoot: root || undefined,
      downloadOptions: {
        signal: AbortSignal.timeout(10 * 60 * 1000),
        quiet: true,
        getProgressCallback: ({
          transferred,
          total,
        }: {
          transferred: number
          total: number | null
        }) => {
          const now = Date.now()
          if (now - last < 3000 && transferred !== total) {
            return
          }
          last = now
          const percent = total
            ? ' (' + Math.floor((100 * transferred) / total) + '%)'
            : ''
          console.log(
            'Electron 已下载 ' +
              (transferred / 1048576).toFixed(1) +
              ' MiB' +
              percent
          )
        },
      },
    },
  }
}
