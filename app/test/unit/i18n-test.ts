import assert from 'node:assert/strict'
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
import { formatRelative } from '../../src/lib/format-relative'
import { formatDate } from '../../src/lib/format-date'

describe('Display language', () => {
  afterEach(() => applyLanguage('system', 'en-US'))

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

  it('expands pseudo-localized text while preserving slots', () => {
    assert.equal(pseudoLocalize('Open {0}'), '［OOpeen {0}］')
  })
})
