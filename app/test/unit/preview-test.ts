import assert from 'node:assert/strict'
import { describe, it, mock } from 'node:test'
import { getProductName, getVersion } from '../../package-info'
import custom from '../../custom.json'
import { productName } from '../../package.json'
import {
  getAutoInstallUpdates,
  setAutoInstallUpdates,
} from '../../src/lib/auto-install-updates'

describe('Standalone preview', () => {
  it('uses the Custom brand and ignores a stored update opt-in', t => {
    const channel = process.env.RELEASE_CHANNEL
    const previous = { __RELEASE_CHANNEL__ }
    t.after(() => {
      if (channel === undefined) {
        delete process.env.RELEASE_CHANNEL
      } else {
        process.env.RELEASE_CHANNEL = channel
      }
      Object.assign(globalThis, previous)
      localStorage.removeItem('auto-install-updates')
    })
    process.env.RELEASE_CHANNEL = 'preview'
    Object.assign(globalThis, { __RELEASE_CHANNEL__: 'preview' })
    assert.equal(getProductName(), custom.name)
    assert.equal(getVersion(), custom.version)
    setAutoInstallUpdates(true)
    assert.equal(getAutoInstallUpdates(), false)
    process.env.RELEASE_CHANNEL = 'custom'
    Object.assign(globalThis, { __RELEASE_CHANNEL__: 'custom' })
    assert.equal(getProductName(), custom.name)
    assert.equal(getVersion(), custom.version)
    assert.equal(getAutoInstallUpdates(), true)
    process.env.RELEASE_CHANNEL = 'production'
    assert.equal(getProductName(), productName)
    Object.assign(globalThis, { __RELEASE_CHANNEL__: 'production' })
    assert.equal(getAutoInstallUpdates(), true)
  })

  it('separates saved credentials without changing the regular build keys', async t => {
    const previous = { __RELEASE_CHANNEL__, __APP_NAME__ }
    t.after(() => {
      Object.assign(globalThis, previous)
    })
    const services: string[] = []
    const record = async (service: string) => {
      services.push(service)
    }
    mock.module('keytar', {
      namedExports: {
        getPassword: record,
        setPassword: record,
        deletePassword: record,
      },
    })
    const { TokenStore } = await import('../../src/lib/stores/token-store')
    Object.assign(globalThis, {
      __RELEASE_CHANNEL__: 'preview',
      __APP_NAME__: custom.name,
    })
    await TokenStore.setItem('test', 'local', 'dummy')
    await TokenStore.getItem('test', 'local')
    await TokenStore.deleteItem('test', 'local')
    Object.assign(globalThis, {
      __RELEASE_CHANNEL__: 'custom',
      __APP_NAME__: 'Desktop Plus Custom',
    })
    await TokenStore.getItem('test', 'local')
    Object.assign(globalThis, { __RELEASE_CHANNEL__: 'production' })
    await TokenStore.getItem('test', 'local')
    assert.deepEqual(services, [
      'Desktop Plus Preview: test',
      'Desktop Plus Preview: test',
      'Desktop Plus Preview: test',
      'Desktop Plus Preview: test',
      'test',
    ])
  })
})
