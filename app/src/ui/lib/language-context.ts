import * as React from 'react'
import { DisplayLanguage } from '../../lib/i18n'

/** Invalidate memoized views on language changes without remounting editors. */
export const LanguageContext = React.createContext<DisplayLanguage>('en')
