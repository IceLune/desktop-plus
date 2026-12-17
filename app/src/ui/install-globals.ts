declare const __I18N_UI_LITERALS__: ReadonlyArray<readonly [string, string]>

/** Install some globally available values for dev mode. */
export function installDevGlobals() {
  const g: any = global
  // Expose GitPerf as a global so it can be started.
  g.GitPerf = require('./lib/git-perf')
  if (__DEV__ && typeof __I18N_UI_LITERALS__ !== 'undefined') {
    const { observeTranslations } =
      require('../lib/i18n/audit') as typeof import('../lib/i18n/audit')
    g.i18nAudit?.stop()
    g.i18nAudit = observeTranslations(document, new Map(__I18N_UI_LITERALS__))
  }
}
