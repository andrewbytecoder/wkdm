<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { editor as monacoEditor } from 'monaco-editor'

import { useAppearance } from '../composables/use-appearance'
import { configureVueMonaco } from '../lib/monaco'
import { defineMonacoBackgroundThemes, getMonacoBackgroundColor } from '../lib/monaco-theme'

const props = withDefaults(
  defineProps<{
    value: string
    disabled?: boolean
    height?: string
  }>(),
  {
    disabled: false,
    height: '400px',
  }
)

const emit = defineEmits<{
  (e: 'update:value', value: string): void
}>()

const el = ref<HTMLDivElement | null>(null)
let editor: monacoEditor.IStandaloneCodeEditor | null = null
let monaco: typeof import('monaco-editor') | null = null
let suppressChange = false

const { actualTheme, colorTheme } = useAppearance()
const themeMode = computed(() => (actualTheme.value === 'dark' ? 'dark' : 'light') as 'dark' | 'light')

const backgroundColor = computed(() =>
  getMonacoBackgroundColor('--background', themeMode.value)
)

const themeName = computed(() => {
  return actualTheme.value === 'dark'
    ? `custom-dark-${colorTheme.value}`
    : `custom-vs-${colorTheme.value}`
})

async function ensureEditor() {
  if (!el.value) return
  if (editor) return

  const monacoApi = await configureVueMonaco()
  monaco = monacoApi as unknown as typeof import('monaco-editor')

  defineMonacoBackgroundThemes(monaco, {
    darkThemeName: `custom-dark-${colorTheme.value}`,
    lightThemeName: `custom-vs-${colorTheme.value}`,
    backgroundColor: backgroundColor.value,
  })

  editor = monaco.editor.create(el.value, {
    value: props.value,
    language: 'yaml',
    theme: themeName.value,
    readOnly: props.disabled,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    automaticLayout: true,
    wordWrap: 'on',
    lineNumbers: 'on',
    folding: true,
    tabSize: 2,
    insertSpaces: true,
    detectIndentation: true,
    renderWhitespace: 'boundary',
    formatOnPaste: true,
    formatOnType: true,
    fontSize: 14,
    fontFamily:
      "'Maple Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, 'Courier New', monospace",
    scrollbar: {
      verticalScrollbarSize: 8,
      horizontalScrollbarSize: 8,
    },
  })

  editor.onDidChangeModelContent(() => {
    if (!editor || suppressChange) return
    emit('update:value', editor.getValue())
  })
}

function applyTheme() {
  if (!monaco) return
  defineMonacoBackgroundThemes(monaco, {
    darkThemeName: `custom-dark-${colorTheme.value}`,
    lightThemeName: `custom-vs-${colorTheme.value}`,
    backgroundColor: backgroundColor.value,
  })
  monaco.editor.setTheme(themeName.value)
}

watch(
  () => props.disabled,
  (v) => {
    editor?.updateOptions({ readOnly: v })
  }
)

watch(
  () => props.value,
  (v) => {
    if (!editor) return
    const current = editor.getValue()
    if (current === v) return
    suppressChange = true
    editor.setValue(v)
    suppressChange = false
  }
)

watch([() => actualTheme.value, () => colorTheme.value, () => backgroundColor.value], () => {
  applyTheme()
})

onMounted(() => {
  void ensureEditor()
})

onUnmounted(() => {
  editor?.dispose()
  editor = null
  monaco = null
})
</script>

<template>
  <div class="border rounded-md overflow-hidden" :style="{ height }">
    <div ref="el" class="h-full w-full" />
  </div>
</template>

