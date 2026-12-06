import { useEffect, useState } from 'react'
import { TEXTS } from './i18n.js'

const STORAGE_KEY = 'oopsend-lang'

// Κρατάει την επιλεγμένη γλώσσα και τη θυμάται στην επόμενη επίσκεψη.
export function useLanguage() {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    return Object.hasOwn(TEXTS, saved) ? saved : 'el'
  })
  const t = TEXTS[lang]

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang)
    document.documentElement.lang = lang
    document.title = t.pageTitle
  }, [lang, t])

  return { lang, setLang, t }
}
