import { git, isMaxBufferExceededError } from './core'
import { coerceToBuffer } from './coerce-to-buffer'

const totalBudget = 40000
const overviewBudget = 8000
const fileBudget = 8000
const maxPatches = 20

interface IChange {
  readonly path: string
  readonly oldPath?: string
  readonly status: string
  readonly added: string
  readonly removed: string
}

// --raw and --numstat describe the same ordered set of paths. With -z,
// rename paths are separate fields and names may contain tabs or newlines.
export function parseCommitStats(output: string): ReadonlyArray<IChange> {
  const fields = output.split('\0')
  const changes: IChange[] = []
  let i = 0
  const paths = []
  while (fields[i]?.startsWith(':')) {
    const status = fields[i++].split(' ').pop()!
    const oldPath = /^[RC]/.test(status) ? fields[i++] : undefined
    paths.push({ status, oldPath, path: fields[i++] })
  }
  for (const entry of paths) {
    const stat = fields[i++]
    const match = /^(\d+|-)\t(\d+|-)\t/.exec(stat)
    if (!match) {
      throw new Error('Invalid Git numstat entry')
    }
    if (entry.oldPath !== undefined) {
      i += 2
    }
    changes.push({ ...entry, added: match[1], removed: match[2] })
  }
  return changes
}

function priority(file: IChange) {
  const name = file.path
  const lines = Number(file.added) + Number(file.removed)
  if (
    file.added === '-' ||
    lines === 0 ||
    lines > 2000 ||
    /(?:\.meta|\.lock|\.min\.\w+|\.g\.cs|\.generated\.\w+|package-lock\.json|pnpm-lock\.yaml|\.(?:png|jpe?g|gif|webp|psd|mp[34]|wav|fbx|dll|exe|zip|pdf))$/i.test(
      name
    )
  ) {
    return 0
  }
  if (/\.(?:unity|prefab|mat|asset|anim|controller)$/i.test(name)) {
    return lines > 200 ? 0 : 1
  }
  const base =
    /\.(?:cs|ts|tsx|js|jsx|mjs|cjs|py|rb|go|rs|java|kt|lua|cpp|h|c|sh|shader|hlsl|swift|vue|php)$/i.test(
      name
    )
      ? 6
      : /\.(?:json|xml|ya?ml|csv|toml|ini|md|scss|css)$/i.test(name)
      ? 4
      : 3
  return base - (lines > 500 ? 2 : lines > 200 ? 1 : 0)
}

export async function buildCommitContext(
  files: ReadonlyArray<IChange>,
  read: (file: IChange, limit: number) => Promise<string>
) {
  if (files.length === 0) {
    return ''
  }
  const ranked = files
    .map(file => ({ file, score: priority(file) }))
    .sort((a, b) => b.score - a.score)
  let result =
    'Selected changes: ' +
    files.length +
    ' (status, additions, deletions, path)\n'
  let omitted = 0
  const counts = new Map<string, number>()
  for (const { file } of ranked) {
    const name =
      (file.oldPath === undefined
        ? ''
        : JSON.stringify(file.oldPath) + ' -> ') + JSON.stringify(file.path)
    const row = [file.status, file.added, file.removed, name].join('\t') + '\n'
    if (result.length + row.length <= overviewBudget) {
      result += row
    } else {
      omitted++
      const ext =
        /\.[a-z0-9]{1,12}$/i.exec(file.path)?.[0].toLowerCase() ?? 'other'
      counts.set(ext, (counts.get(ext) ?? 0) + 1)
    }
  }
  if (omitted) {
    const groups = Array.from(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
    result +=
      'Additional paths omitted: ' +
      omitted +
      '. Top types: ' +
      groups.map(([key, n]) => key + ' ' + n).join(', ') +
      '\n'
  }
  result +=
    '\nSelected patch excerpts (other files are listed by metadata only):\n'
  for (const { file, score } of ranked.slice(0, maxPatches)) {
    if (!score || totalBudget - result.length < 512) {
      break
    }
    const lines = Number(file.added) + Number(file.removed)
    const limit = Math.min(
      fileBudget,
      lines > 500 ? 2000 : lines > 200 ? 4000 : fileBudget,
      totalBudget - result.length - 32
    )
    const patch = await read(file, limit)
    const clipped = patch.length > limit
    result +=
      patch.slice(0, limit) + (clipped ? '\n[excerpt truncated]\n' : '\n')
  }
  return result
}

export async function getFilteredCommitDiff(
  path: string,
  env: { GIT_INDEX_FILE: string },
  base: string[],
  signal?: AbortSignal
) {
  const common = [
    '--literal-pathspecs',
    'diff',
    '--cached',
    '--no-ext-diff',
    '--no-textconv',
    '--no-color',
    '-M',
  ]
  const { stdout } = await git(
    [...common, '--raw', '--numstat', '-z', ...base, '--'],
    path,
    'commitMessageStats',
    { env, signal }
  )
  return buildCommitContext(parseCommitStats(stdout), async (file, limit) => {
    signal?.throwIfAborted()
    const names =
      file.oldPath === undefined ? [file.path] : [file.oldPath, file.path]
    try {
      const patch = await git(
        [...common, '--unified=2', ...base, '--', ...names],
        path,
        'commitMessageExcerpt',
        {
          env,
          signal,
          encoding: 'buffer',
          maxBuffer: 4 * (limit + 1),
        }
      )
      return patch.stdout.toString('utf8')
    } catch (error) {
      if (!isMaxBufferExceededError(error)) {
        throw error
      }
      return coerceToBuffer(error.stdout).toString('utf8')
    }
  })
}
