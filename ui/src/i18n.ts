import { createI18n } from 'vue-i18n'

import en from '@/i18n/locales/en.json'
import zh from '@/i18n/locales/zh.json'

const LANGUAGE_STORAGE_KEY = 'i18nextLng'

export const i18n = createI18n({
  legacy: false,
  locale:
    (window.localStorage.getItem(LANGUAGE_STORAGE_KEY) as 'en' | 'zh' | null) ||
    'en',
  fallbackLocale: 'en',
  messages: {
    en,
    zh,
  },
})

if (typeof document !== 'undefined') {
  document.documentElement.lang = String(i18n.global.locale.value || 'en')
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== LANGUAGE_STORAGE_KEY) return
    const next = event.newValue?.trim()
    if (!next || next === i18n.global.locale.value) return
    const nextLocale = next as 'en' | 'zh'
    i18n.global.locale.value = nextLocale
    document.documentElement.lang = nextLocale
  })
}

