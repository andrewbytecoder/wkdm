<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NModal, NSelect, NSpace } from 'naive-ui'
import * as yaml from 'js-yaml'
import type { editor as monacoEditor } from 'monaco-editor'

import { useAppearance } from '../composables/use-appearance'
import { configureVueMonaco } from '../lib/monaco'
import { defineMonacoBackgroundThemes, getMonacoBackgroundColor } from '../lib/monaco-theme'

type DiffMode = 'original-vs-current' | 'current-vs-modified'

const props = withDefaults(
  defineProps<{
    original: string
    modified: string
    current?: string
    show: boolean
    title?: string
    height?: number
    isRollingBack?: boolean
  }>(),
  { title: 'YAML Diff', height: 600, isRollingBack: false }
)

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'rollback', yamlContent: string): void
  (e: 'update:diffMode', value: DiffMode): void
}>()

const { t } = useI18n()
const { actualTheme, colorTheme } = useAppearance()
const themeMode = computed(() => (actualTheme.value === 'dark' ? 'dark' : 'light') as 'dark' | 'light')
const backgroundColor = computed(() => getMonacoBackgroundColor('--background', themeMode.value))
const themeName = computed(() =>
  actualTheme.value === 'dark' ? `custom-dark-${colorTheme.value}` : `custom-vs-${colorTheme.value}`
)

const diffMode = ref<DiffMode>('original-vs-current')
watch(diffMode, (v) => emit('update:diffMode', v))

const el = ref<HTMLDivElement | null>(null)
let monaco: typeof import('monaco-editor') | null = null
let diffEditor: monacoEditor.IStandaloneDiffEditor | null = null
let originalModel: monacoEditor.ITextModel | null = null
let modifiedModel: monacoEditor.ITextModel | null = null

function removeStatusField(yamlContent: string): string {
  if (!yamlContent.trim()) return yamlContent
  try {
    const parsed = yaml.load(yamlContent)
    if (!parsed || typeof parsed !== 'object') return yamlContent

    const strip = (obj: any): any => {
      if (!obj || typeof obj !== 'object') return obj
      if (Array.isArray(obj)) return obj.map(strip)
      const out: Record<string, any> = {}
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'status') continue
        out[k] = strip(v)
      }
      return out
    }
    return yaml.dump(strip(parsed), { indent: 2, sortKeys: true })
  } catch {
    return yamlContent
  }
}

const leftRight = computed(() => {
  if (diffMode.value === 'current-vs-modified' && props.current) {
    return {
      left: removeStatusField(props.current),
      right: removeStatusField(props.modified),
    }
  }
  return {
    left: removeStatusField(props.original),
    right: removeStatusField(props.current ?? props.modified),
  }
})

async function ensureDiffEditor() {
  if (!props.show) return
  if (!el.value) return
  if (diffEditor) return

  const monacoApi = await configureVueMonaco()
  monaco = monacoApi as unknown as typeof import('monaco-editor')

  defineMonacoBackgroundThemes(monaco, {
    darkThemeName: `custom-dark-${colorTheme.value}`,
    lightThemeName: `custom-vs-${colorTheme.value}`,
    backgroundColor: backgroundColor.value,
  })
  monaco.editor.setTheme(themeName.value)

  diffEditor = monaco.editor.createDiffEditor(el.value, {
    readOnly: true,
    minimap: { enabled: true },
    scrollBeyondLastLine: false,
    wordWrap: 'on',
    folding: true,
    lineNumbers: 'relative',
    fontSize: 14,
    fontFamily:
      "'Maple Mono',Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, 'Courier New', monospace",
    renderSideBySide: true,
    enableSplitViewResizing: true,
    renderOverviewRuler: true,
    overviewRulerBorder: true,
    overviewRulerLanes: 2,
    automaticLayout: true,
  })

  originalModel = monaco.editor.createModel(leftRight.value.left, 'yaml')
  modifiedModel = monaco.editor.createModel(leftRight.value.right, 'yaml')
  diffEditor.setModel({ original: originalModel, modified: modifiedModel })
}

function disposeEditor() {
  diffEditor?.dispose()
  diffEditor = null
  originalModel?.dispose()
  originalModel = null
  modifiedModel?.dispose()
  modifiedModel = null
  monaco = null
}

watch(
  () => props.show,
  async (v) => {
    if (v) await ensureDiffEditor()
    else disposeEditor()
  }
)

watch([() => actualTheme.value, () => colorTheme.value, () => backgroundColor.value], () => {
  if (!monaco) return
  defineMonacoBackgroundThemes(monaco, {
    darkThemeName: `custom-dark-${colorTheme.value}`,
    lightThemeName: `custom-vs-${colorTheme.value}`,
    backgroundColor: backgroundColor.value,
  })
  monaco.editor.setTheme(themeName.value)
})

watch(
  () => leftRight.value,
  (lr) => {
    if (!diffEditor || !originalModel || !modifiedModel) return
    if (originalModel.getValue() !== lr.left) originalModel.setValue(lr.left)
    if (modifiedModel.getValue() !== lr.right) modifiedModel.setValue(lr.right)
  }
)

onMounted(() => {
  // lazy create on show
})
onUnmounted(() => disposeEditor())
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: min(1280px, calc(100vw - 1rem)); height: min(80vh, calc(100dvh - 1rem));"
    :mask-closable="true"
    @update:show="emit('update:show', $event)"
  >
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="text-base font-medium">{{ title }}</div>
        <NSpace align="center">
          <NSelect
            v-if="current"
            v-model:value="diffMode"
            :options="[
              { label: t('resourceHistory.previousVsModified', 'Original vs Current'), value: 'original-vs-current' },
              { label: t('resourceHistory.currentVsModified', 'Current vs Modified'), value: 'current-vs-modified' },
            ]"
            style="width: 220px"
          />
          <NButton
            secondary
            size="small"
            :disabled="isRollingBack"
            @click="emit('rollback', leftRight.left)"
          >
            {{ t('resourceHistory.rollback.previous', 'Use left') }}
          </NButton>
          <NButton
            secondary
            size="small"
            :disabled="isRollingBack"
            @click="emit('rollback', leftRight.right)"
          >
            {{ t('resourceHistory.rollback.modified', 'Use right') }}
          </NButton>
        </NSpace>
      </div>
    </template>

    <div class="w-full" :style="{ height: `${height}px` }">
      <div ref="el" class="h-full w-full border rounded overflow-hidden" />
    </div>
  </NModal>
</template>

