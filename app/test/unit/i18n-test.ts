import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { createTempDirectory } from '../helpers/temp'
import { afterEach, describe, it } from 'node:test'
import {
  applyLanguage,
  getLanguage,
  getLanguagePreference,
  parseLanguage,
  pseudoLocalize,
  resolveLanguage,
  tr,
} from '../../src/lib/i18n'
import { observeTranslations } from '../../src/lib/i18n/audit'
import { formatRelative } from '../../src/lib/format-relative'
import { formatDate } from '../../src/lib/format-date'
import { formatGitProgress } from '../../src/ui/lib/format-git-progress'

describe('Display language', () => {
  afterEach(() => applyLanguage('system', 'en-US'))

  it('translates known Git stages without altering metrics or arbitrary output', () => {
    const line = 'remote: Receiving objects:  99% (99/100), 1 MiB | 2 MiB/s'
    applyLanguage('zh-CN', 'en')
    assert.equal(
      formatGitProgress(line),
      '远程端：正在接收对象：99% (99/100), 1 MiB | 2 MiB/s'
    )
    assert.equal(
      formatGitProgress('Checking out files: 100% (1/1), done.'),
      '正在检出文件：100% (1/1)，完成。'
    )
    for (const raw of [
      undefined,
      '',
      'Test',
      'remote: Custom: 1',
      'Receiving objects: file.txt',
    ]) {
      assert.equal(formatGitProgress(raw), raw)
    }
    applyLanguage('en', 'en')
    assert.equal(formatGitProgress(line), line)
  })

  it('defaults to the system language for old or invalid configurations', () => {
    for (const value of [undefined, null, 'unknown', 'system', 42]) {
      assert.equal(parseLanguage(value), 'system')
    }
    for (const locale of ['zh', 'zh_CN', 'zh-Hans-CN', 'zh-TW']) {
      assert.equal(resolveLanguage('system', locale), 'zh-CN')
    }
    for (const locale of ['', 'en-GB', 'fr-FR', 'zhx']) {
      assert.equal(resolveLanguage('system', locale), 'en')
    }
  })

  it('keeps the preference separate from the resolved language', () => {
    applyLanguage('system', 'zh-Hans')
    assert.equal(getLanguagePreference(), 'system')
    assert.equal(getLanguage(), 'zh-CN')
    assert.equal(tr('Save'), '保存')
    assert.equal(document.documentElement.lang, 'zh-CN')
    applyLanguage('en', 'zh-CN')
    assert.equal(getLanguagePreference(), 'en')
    assert.equal(document.documentElement.lang, 'en')
    assert.equal(tr('Save'), 'Save')
    applyLanguage('zh-CN', 'en-US')
    assert.equal(tr('&File'), '文件 (&F)')
  })

  it('reorders slots without interpreting user text as keys or substitutions', () => {
    applyLanguage('zh-CN', 'en-US')
    const branch = 'Save/$&/{0}/$1'
    assert.equal(
      tr('View {0} on {1}', branch, 'History'),
      `在 History 上查看 ${branch}`
    )
    assert.equal(
      tr('{0} conflicted files have been resolved.', 2),
      '已解决 2 个文件的冲突。'
    )
  })

  it('uses English plurals and Chinese classifiers for the same count', () => {
    const files = (n: number) =>
      tr('{0} changed file{1?}', n, n === 1 ? '' : 's')
    assert.equal(files(1), '1 changed file')
    assert.equal(files(2), '2 changed files')
    applyLanguage('zh-CN', 'en-US')
    assert.equal(files(1), '1 个更改的文件')
    assert.equal(files(2), '2 个更改的文件')
  })

  it('refreshes cached time formatters and localizes invalid dates', () => {
    const yesterday = -24 * 60 * 60 * 1000
    assert.equal(formatRelative(yesterday), 'yesterday')
    applyLanguage('zh-CN', 'en-US')
    assert.equal(formatRelative(yesterday), '昨天')
    assert.equal(formatDate(new Date(NaN)), '无效日期')
    applyLanguage('en', 'zh-CN')
    assert.equal(formatRelative(yesterday), 'yesterday')
  })

  it('traces local display expressions without scanning private inputs', async t => {
    const cwd = await createTempDirectory(t)
    for (const dir of [
      'app/src/lib/i18n',
      'app/src/lib/git',
      'app/src/ui',
      'app/styles',
      'app/static',
    ]) {
      await mkdir(join(cwd, dir), { recursive: true })
    }
    await writeFile(
      join(cwd, 'app/src/lib/i18n/zh-CN.json'),
      '{"Ready":"就绪"}'
    )
    await writeFile(join(cwd, 'tsconfig.json'), '{}')
    await writeFile(join(cwd, 'app/static/index.html'), '<html></html>')
    await writeFile(
      join(cwd, 'app/src/sample.tsx'),
      [
        "const renderHint = () => enabled ? 'Try again' : tr('Ready')",
        'function renderText() { return renderHint() }',
        "let copy = tr('Ready')",
        "if (status === 'internal') copy = 'Select files' + name",
        "copy += '. Choose a branch.'",
        'button.title = `Current branch: ${branch}`',
        "const unused = 'Internal diagnostics'",
        'const view = <button aria-label={copy}>{renderText()}</button>',
      ].join('\n')
    )
    await writeFile(
      join(cwd, 'app/src/lib/git/checkout.ts'),
      "function options(initialDescription: string) {}\noptions('Switching to branch')"
    )
    await writeFile(
      join(cwd, 'app/src/ui/picker.ts'),
      "const filters = [{ name: 'Executables', extensions: ['exe'] }]\nconst item = { name: 'Hide button', text: [] }"
    )
    const result = await promisify(execFile)(
      process.execPath,
      [resolve('script/i18n.mjs'), '--report'],
      { cwd }
    )
    assert.match(result.stdout, /7 candidates/)
    await assert.rejects(
      promisify(execFile)(
        process.execPath,
        [resolve('script/i18n.mjs'), '--check'],
        { cwd }
      ),
      { code: 1 }
    )
    const report = JSON.parse(
      await readFile(join(cwd, 'coverage/i18n-report.json'), 'utf8')
    )
    assert.deepEqual(
      report.candidates.map((c: { text: string }) => c.text).sort(),
      [
        'Try again',
        'Select files',
        '. Choose a branch.',
        'Current branch: {}',
        'Switching to branch',
        'Executables',
        'Hide button',
      ].sort()
    )
  })

  it('audits live Chinese UI text without retaining private values', async t => {
    const root = document.createElement('section')
    root.id = 'preferences'
    const button = document.createElement('button')
    button.textContent = 'Save'
    root.appendChild(button)
    document.body.appendChild(root)
    const suffix = '. Files must be selected to generate a commit message.'
    const audit = observeTranslations(
      document,
      new Map([
        ['Save', 'button.tsx:10'],
        [suffix, 'commit.tsx:7'],
        ['Command Prompt', 'shell.tsx:20'],
      ])
    )
    t.after(() => {
      audit.stop()
      root.remove()
    })
    assert.deepEqual(audit.report(), [])
    applyLanguage('zh-CN', 'en')
    await delay(150)
    assert.deepEqual(audit.report(), [
      {
        screen: 'preferences',
        field: 'text',
        component: 'button',
        text: 'Save',
        source: 'button.tsx:10',
      },
    ])
    button.setAttribute('aria-label', '生成提交说明' + suffix)
    button.title = 'private author details should stay private'
    button.textContent = 'Save'
    const input = document.createElement('input')
    input.value = 'private input contents should stay private'
    input.placeholder = 'Save'
    root.appendChild(input)
    for (const value of [
      'Command Prompt',
      'git push origin main',
      'C:/private user/my branch',
      'private user details@example.com',
    ]) {
      const label = document.createElement('label')
      label.textContent = value
      root.appendChild(label)
    }
    const commit = document.createElement('p')
    commit.className = 'commit-description'
    commit.textContent = 'Save'
    root.appendChild(commit)
    await Promise.resolve()
    const report = audit.report()
    assert.equal(report.length, 4)
    assert.ok(
      report.some(
        entry => entry.field === 'aria-label' && entry.text === suffix
      )
    )
    assert.ok(
      report.some(
        entry => entry.field === 'title' && entry.text === '[redacted]'
      )
    )
    assert.ok(
      report.some(
        entry => entry.field === 'placeholder' && entry.text === 'Save'
      )
    )
    assert.doesNotMatch(JSON.stringify(report), /private|example\.com|git push/)
    audit.clear()
    applyLanguage('en', 'en')
    button.title = 'Save'
    await Promise.resolve()
    assert.deepEqual(audit.report(), [])
    audit.stop()
    applyLanguage('zh-CN', 'zh')
    await Promise.resolve()
    assert.deepEqual(audit.report(), [])
  })

  it('expands pseudo-localized text while preserving slots', () => {
    assert.equal(pseudoLocalize('Open {0}'), '［OOpeen {0}］')
  })
})
