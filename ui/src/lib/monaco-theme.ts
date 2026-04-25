import { formatHex } from 'culori'

type MonacoModule = typeof import('monaco-editor')

const definedThemeSignatures = new Map<string, string>()

function getDefaultBackground(actualTheme: 'dark' | 'light') {
  return actualTheme === 'dark' ? '#18181b' : '#ffffff'
}

function defineThemeIfNeeded(
  monaco: MonacoModule,
  themeName: string,
  signature: string,
  definition: Parameters<MonacoModule['editor']['defineTheme']>[1]
) {
  if (definedThemeSignatures.get(themeName) === signature) return
  monaco.editor.defineTheme(themeName, definition)
  definedThemeSignatures.set(themeName, signature)
}

export function getMonacoBackgroundColor(
  cssVariableName: '--background' | '--card',
  actualTheme: 'dark' | 'light'
) {
  const background = getComputedStyle(document.documentElement)
    .getPropertyValue(cssVariableName)
    .trim()
  return formatHex(background) || getDefaultBackground(actualTheme)
}

export function defineMonacoBackgroundThemes(
  monaco: MonacoModule,
  opts: {
    darkThemeName: string
    lightThemeName: string
    backgroundColor: string
  }
) {
  defineThemeIfNeeded(monaco, opts.darkThemeName, `${opts.darkThemeName}:${opts.backgroundColor}`, {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: { 'editor.background': opts.backgroundColor },
  })

  defineThemeIfNeeded(monaco, opts.lightThemeName, `${opts.lightThemeName}:${opts.backgroundColor}`, {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: { 'editor.background': opts.backgroundColor },
  })
}

