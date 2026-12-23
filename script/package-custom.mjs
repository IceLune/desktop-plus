import { build, Platform, Arch } from 'electron-builder'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import {
  cp,
  copyFile,
  lstat,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  rm,
  writeFile,
  stat,
} from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { resolve, join, dirname } from 'node:path'

const config = JSON.parse(await readFile('app/custom.json', 'utf8'))
const { name, id, version, repository } = config
const output = resolve('dist/nsis')
const prepackaged = join(output, id + '-win32-x64')
const resources = join(prepackaged, 'resources')
const app = join(resources, 'app')
const pkg = JSON.parse(await readFile(join(app, 'package.json'), 'utf8'))
if (
  process.platform !== 'win32' ||
  pkg.productName !== name ||
  pkg.version !== version ||
  !/^\d+\.\d+\.\d+$/.test(version)
) {
  throw new Error(
    'Run npm run build:custom for this version on Windows x64 first'
  )
}
const feed = 'https://github.com/' + repository + '/releases/'
const file = id + '-v' + version + '-windows-x64.exe'
const icon = resolve('app/static/logos/custom/icon-logo.ico')
const provider = { provider: 'generic', url: feed + 'latest/download/' }
await writeFile(
  join(resources, 'app-update.yml'),
  JSON.stringify({
    ...provider,
    updaterCacheDirName: 'desktop-plus-custom-updater',
  })
)

// Keep the public NSIS artifact and its differential block map. The same
// archive is also extracted by the installed client before it offers Restart.
execFileSync('cmd.exe', ['/d', '/c', 'script\\build-custom-launcher.cmd'], {
  stdio: 'inherit',
})
const layout = await mkdtemp(join(output, 'payload-'))
const versionDir = join(layout, 'app-' + version)
// Git checks these aliases out as symlinks or as plain target-name files
// (core.symlinks=false). Materialize only these known sibling templates before
// hashing, without following arbitrary links or requiring symlink privileges.
async function copyUpdateFiles(source, dest) {
  const templates = join(source, 'resources/app/static/gitignore')
  const aliases = new Map([
    [join(templates, 'Clojure.gitignore'), 'Leiningen.gitignore'],
    [join(templates, 'Fortran.gitignore'), 'C++.gitignore'],
    [join(templates, 'Global/Octave.gitignore'), 'MATLAB.gitignore'],
  ])
  const copies = new Map()
  await cp(source, dest, {
    recursive: true,
    async filter(from, to) {
      const alias = aliases.get(from)
      if (!alias) return true
      const entry = await lstat(from)
      if (entry.isFile() && (await readFile(from, 'utf8')) !== alias)
        return true
      if (
        !entry.isFile() &&
        !(entry.isSymbolicLink() && (await readlink(from)) === alias)
      ) {
        throw new Error('Invalid gitignore alias: ' + from)
      }
      copies.set(to, join(dirname(to), alias))
      return false
    },
  })
  for (const [to, target] of copies) {
    if (!(await lstat(target)).isFile()) {
      throw new Error('Invalid gitignore target: ' + target)
    }
    await copyFile(target, to)
  }
}

const manifest = []
async function inventory(dir, prefix = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    const relative = prefix + entry.name
    if (entry.isDirectory()) {
      await inventory(path, relative + '/')
    } else if (entry.isFile()) {
      const hash = createHash('sha256')
      for await (const chunk of createReadStream(path)) hash.update(chunk)
      manifest.push([relative, hash.digest('hex')])
    } else {
      throw new Error('Unsupported update entry: ' + relative)
    }
  }
}

try {
  await copyUpdateFiles(prepackaged, versionDir)
  await writeFile(join(versionDir, '.desktop-plus-version'), version)
  await inventory(versionDir)
  await writeFile(join(layout, 'payload.json'), JSON.stringify(manifest))
  await writeFile(join(layout, 'current'), version)
  await copyFile(
    join(output, 'launcher', id + '.exe'),
    join(layout, id + '.exe')
  )
  await build({
    targets: Platform.WINDOWS.createTarget('nsis', Arch.x64),
    prepackaged: layout,
    publish: 'never',
    config: {
      appId: pkg.bundleID,
      productName: name,
      executableName: id,
      extraMetadata: { name: 'desktop-plus-custom', author: 'IceLune' },
      directories: { app, output },
      electronVersion: JSON.parse(
        await readFile('node_modules/electron/package.json', 'utf8')
      ).version,
      win: { icon, signAndEditExecutable: false },
      publish: [provider],
      nsis: {
        artifactName: file,
        oneClick: false,
        perMachine: false,
        allowElevation: false,
        allowToChangeInstallationDirectory: true,
        displayLanguageSelector: true,
        installerLanguages: ['en_US', 'zh_CN'],
        shortcutName: name,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        deleteAppDataOnUninstall: false,
        differentialPackage: true,
        packElevateHelper: false,
        installerIcon: icon,
        uninstallerIcon: icon,
        include: resolve('script/custom-installer.nsh'),
      },
    },
  })
} finally {
  await rm(layout, { recursive: true, force: true })
}

// Pin the payload to its tag so a newer Latest cannot race a pending download.
const path = join(output, file)
const sha = createHash('sha512')
for await (const chunk of createReadStream(path)) {
  sha.update(chunk)
}
const sha512 = sha.digest('base64')
const url = feed + 'download/custom-v' + version + '/' + file
const { size } = await stat(path)
await writeFile(
  join(output, 'latest.yml'),
  JSON.stringify(
    {
      version,
      customLayout: 1,
      releaseNotes: config.releaseNotes,
      releaseNotesZh: config.releaseNotesZh,
      files: [{ url, sha512, size }],
      path: url,
      sha512,
      releaseDate: new Date().toISOString(),
    },
    null,
    2
  ) + '\n'
)
