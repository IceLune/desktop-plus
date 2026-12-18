import assert from 'node:assert/strict'
import { it } from 'node:test'
import {
  customUpdateFailure,
  customUpdateMessage,
} from '../../../src/lib/custom-update-error'
import {
  applyLanguage,
  getLanguage,
  getLanguagePreference,
} from '../../../src/lib/i18n'

it('keeps response headers out of update messages in both languages', t => {
  const previous = getLanguagePreference()
  const language = getLanguage()
  t.after(() => applyLanguage(previous, language))
  for (const [message, reason] of [
    [
      'Cannot find channel "latest.yml" update info: HttpError: 404',
      'missing-feed',
    ],
    ['net::ERR_CONNECTION_RESET', 'network'],
    ['sha512 checksum mismatch', 'verification'],
    ['Unexpected error', 'failed'],
  ]) {
    const failure = customUpdateFailure(
      new Error(message + '\nset-cookie: private-test-value')
    )
    assert.equal(failure, reason)
    applyLanguage('en', 'en')
    assert.doesNotMatch(
      customUpdateMessage(failure),
      /private-test-value|set-cookie/
    )
    applyLanguage('zh-CN', 'en')
    assert.match(customUpdateMessage(failure), /[\u4e00-\u9fff]/)
    assert.doesNotMatch(
      customUpdateMessage(failure),
      /private-test-value|set-cookie/
    )
  }
})
