import { computed, onMounted, ref, watch } from 'vue'

export type Theme = 'dark' | 'light' | 'system'
export type ColorTheme =
  | 'default'
  | 'eye-care'
  | 'darkmatter'
  | 'notebook'
  | 'clean-slate'
  | 'claude'
export type FontOption = 'system' | 'maple' | 'jetbrains'

const THEME_KEY = 'vite-ui-theme'
const COLOR_KEY = 'vite-ui-color-theme'
const FONT_KEY = 'vite-ui-font'

export function useAppearance() {
  const theme = ref<Theme>((window.localStorage.getItem(THEME_KEY) as Theme) || 'system')
  const colorTheme = ref<ColorTheme>(
    (window.localStorage.getItem(COLOR_KEY) as ColorTheme) || 'default'
  )
  const font = ref<FontOption>(
    (window.localStorage.getItem(FONT_KEY) as FontOption) || 'maple'
  )

  const actualTheme = ref<'light' | 'dark'>('light')

  const applyTheme = () => {
    const root = window.document.documentElement
    root.classList.remove('light', 'dark')
    if (theme.value === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      root.classList.add(systemTheme)
      actualTheme.value = systemTheme
      return
    }
    root.classList.add(theme.value)
    actualTheme.value = theme.value
  }

  const applyColorTheme = () => {
    const root = window.document.documentElement
    root.classList.remove(
      'color-default',
      'color-eye-care',
      'color-darkmatter',
      'color-notebook',
      'color-clean-slate',
      'color-claude'
    )
    root.classList.add(`color-${colorTheme.value}`)
  }

  const applyFont = () => {
    const root = window.document.documentElement
    let value = "'Maple Mono', var(--font-sans)"
    if (font.value === 'jetbrains') value = "'JetBrains Mono', var(--font-sans)"
    if (font.value === 'system') value = 'var(--font-sans)'
    root.style.setProperty('--app-font-sans', value)
  }

  const setTheme = (next: Theme) => {
    theme.value = next
    window.localStorage.setItem(THEME_KEY, next)
  }

  const setColorTheme = (next: ColorTheme) => {
    colorTheme.value = next
    window.localStorage.setItem(COLOR_KEY, next)
  }

  const setFont = (next: FontOption) => {
    font.value = next
    window.localStorage.setItem(FONT_KEY, next)
  }

  onMounted(() => {
    applyTheme()
    applyColorTheme()
    applyFont()
  })

  watch(theme, () => applyTheme())
  watch(colorTheme, () => applyColorTheme())
  watch(font, () => applyFont())

  return {
    theme: computed(() => theme.value),
    actualTheme: computed(() => actualTheme.value),
    setTheme,
    colorTheme: computed(() => colorTheme.value),
    setColorTheme,
    font: computed(() => font.value),
    setFont,
  }
}

