import { hasCustomBrand } from '../custom-brand'
import chinese from './zh-CN.json'

export type DisplayLanguage = 'en' | 'zh-CN'
export type LanguagePreference = DisplayLanguage | 'system'
export type Message = keyof typeof chinese

let preference: LanguagePreference = 'system'
let language: DisplayLanguage = 'en'

/** Old configurations and unrecognized values follow the system. */
export function parseLanguage(value: unknown): LanguagePreference {
  return value === 'zh-CN' || value === 'en' ? value : 'system'
}

export function resolveLanguage(
  selected: LanguagePreference,
  systemLocale: string
): DisplayLanguage {
  return selected === 'system'
    ? /^zh(?:[-_]|$)/i.test(systemLocale)
      ? 'zh-CN'
      : 'en'
    : selected
}

export function getLanguagePreference() {
  return preference
}

export function getLanguage() {
  return language
}

/** Called on startup and on receipt of a saved preference from the main process. */
export function applyLanguage(selected: unknown, systemLocale: string) {
  preference = parseLanguage(selected)
  language = resolveLanguage(preference, systemLocale)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language
  }
}

/** Expand developer builds to expose clipping and untranslated labels. */
export function pseudoLocalize(message: string) {
  return '［' + message.replace(/[aeiou]/gi, vowel => vowel + vowel) + '］'
}

/**
 * English source text is the key and the fallback. Only marked UI strings
 * pass through here. Substitutions are opaque, including '$&' and '{0}'.
 * Optional slots such as {1?} are for English-only grammar (e.g. a plural s).
 */
export function tr(
  message: Message,
  ...values: ReadonlyArray<unknown>
): string {
  const translated = chinese[message]
  if (__DEV__ && !translated) {
    console.warn('[i18n] Missing translation', message)
  }
  const localized =
    __DEV__ && process.env.DESKTOP_PSEUDO_LOCALE === '1'
      ? pseudoLocalize(message)
      : language === 'zh-CN' && translated
      ? translated
      : message

  const template = hasCustomBrand(__RELEASE_CHANNEL__)
    ? localized.replace(/Desktop Plus(?: Preview)?/g, __APP_NAME__)
    : localized
  return values.length === 0
    ? template
    : template.replace(/\{(\d+)\??\}/g, (_, index) =>
        String(values[Number(index)])
      )
}
