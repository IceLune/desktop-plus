import * as React from 'react'
import * as ReactDOM from 'react-dom'

import { applyLanguage } from '../lib/i18n'
import * as ipcRenderer from '../lib/ipc-renderer'
import { CrashApp } from './crash-app'

if (!process.env.TEST_ENV) {
  /* This is the magic trigger for webpack to go compile
   * our sass into css and inject it into the DOM. */
  require('./styles/crash.scss')
}

document.body.classList.add(`platform-${process.platform}`)

const container = document.createElement('div')
container.id = 'desktop-crash-container'
document.body.appendChild(container)

// Keep the crash screen usable even if the main process is unavailable.
applyLanguage('system', navigator.language)
ReactDOM.render(<CrashApp />, container)
ipcRenderer
  .invoke('get-main-process-config')
  .then(config => {
    applyLanguage(config.language, config.systemLocale)
    ReactDOM.render(<CrashApp />, container)
  })
  .catch(() => undefined)
