import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, mock } from 'node:test'
import { RegistryValueType } from 'registry-js'
import { preparePreviewOAuth } from '../../../src/main-process/preview-oauth'

const protocol = 'x-github-desktop-dev-auth'
const value = (name: string, data: string) => ({
  type: RegistryValueType.REG_SZ as const,
  name,
  data,
})

function fakeClient() {
  let registered = false
  return {
    isDefaultProtocolClient: () => registered,
    setAsDefaultProtocolClient: mock.fn(
      (scheme: string, exe?: string, args?: string[]) => {
        assert.equal(scheme, protocol)
        assert.equal(exe, process.execPath)
        assert.deepEqual(args, ['--protocol-launcher'])
        registered = true
        return true
      }
    ),
  }
}

describe('Windows preview browser sign-in', () => {
  const defaults = { __WIN32__, __RELEASE_CHANNEL__, __DEV_SECRETS__ }

  afterEach(() => {
    Object.assign(globalThis, defaults)
  })

  beforeEach(() => {
    Object.assign(globalThis, {
      __WIN32__: true,
      __RELEASE_CHANNEL__: 'preview',
      __DEV_SECRETS__: true,
    })
  })

  it('registers only the development callback and reuses it on retry', () => {
    const client = fakeClient()
    assert.equal(
      preparePreviewOAuth(client, () => []),
      true
    )
    assert.equal(
      preparePreviewOAuth(client, () => []),
      true
    )
    assert.equal(client.setAsDefaultProtocolClient.mock.callCount(), 1)
  })

  it('allows Custom to take over a preview callback or update its own path', () => {
    Object.assign(globalThis, { __RELEASE_CHANNEL__: 'custom' })
    for (const name of ['Preview', 'Custom']) {
      const command = `"C:\\Old\\DesktopPlus${name}.exe" --protocol-launcher "%1"`
      assert.equal(
        preparePreviewOAuth(fakeClient(), (_, key) =>
          key.endsWith('\\command') ? [value('', command)] : []
        ),
        true
      )
    }
  })

  it('rebinds a moved portable preview', () => {
    const client = fakeClient()
    const command =
      '"C:\\Old Preview\\DesktopPlusPreview.exe" --protocol-launcher "%1"'
    const result = preparePreviewOAuth(client, (_, key) =>
      key.endsWith('\\command') ? [value('', command)] : []
    )
    assert.equal(result, true)
    assert.equal(client.setAsDefaultProtocolClient.mock.callCount(), 1)
  })

  it('preserves other development clients and explicit Windows choices', () => {
    const client = fakeClient()
    for (const suffix of ['\\command', '\\UserChoice']) {
      const result = preparePreviewOAuth(client, (_, key) =>
        key.endsWith(suffix)
          ? [value(suffix === '\\command' ? '' : 'ProgId', 'OtherApp')]
          : []
      )
      assert.equal(result, false)
    }
    assert.equal(client.setAsDefaultProtocolClient.mock.callCount(), 0)
  })

  it('rejects a registration that Windows did not apply', () => {
    const client = { ...fakeClient(), isDefaultProtocolClient: () => false }
    assert.equal(
      preparePreviewOAuth(client, () => []),
      false
    )
  })

  it('does not register outside Windows previews with development OAuth', () => {
    const client = fakeClient()
    for (const override of [
      { __DEV_SECRETS__: false },
      { __RELEASE_CHANNEL__: 'production' },
      { __WIN32__: false },
    ]) {
      const previous = { __WIN32__, __RELEASE_CHANNEL__, __DEV_SECRETS__ }
      Object.assign(globalThis, override)
      assert.equal(
        preparePreviewOAuth(client, () => []),
        false
      )
      Object.assign(globalThis, previous)
    }
    assert.equal(client.setAsDefaultProtocolClient.mock.callCount(), 0)
  })
})
