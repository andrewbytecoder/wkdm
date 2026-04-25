<script setup lang="ts">
import { computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { NDropdown, NButton, useMessage, type DropdownOption } from 'naive-ui'
import {
  IconCheck,
  IconFolderCog,
  IconLogs,
  IconPalette,
  IconSettings2,
  IconKerning,
} from '@tabler/icons-vue'

import { openConfigDir, openLogsDir } from '@/lib/desktop'
import { useAppearance, type ColorTheme } from '../composables/use-appearance'

const { t } = useI18n()
const message = useMessage()
const { colorTheme, setColorTheme, font, setFont } = useAppearance()

const colorThemes = ['default', 'eye-care', 'darkmatter', 'notebook', 'clean-slate', 'claude'] as const
const fontOptions = ['system', 'maple', 'jetbrains'] as const

const handleOpenConfigDir = async () => {
  try {
    await openConfigDir()
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('userMenu.failedToOpenConfigDirectory')
    message.error(msg)
  }
}

const handleOpenLogsDir = async () => {
  try {
    await openLogsDir()
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('userMenu.failedToOpenLogsDirectory')
    message.error(msg)
  }
}

const options = computed<DropdownOption[]>(() => {
  const currentColor = colorTheme.value
  const currentFont = font.value

  return [
    {
      key: 'header',
      type: 'render',
      render: () =>
        h('div', { class: 'px-2 py-1.5' }, [
          h('div', { class: 'font-medium' }, t('app.name', 'Kite')),
          h('div', { class: 'text-xs text-muted-foreground' }, t('settings.tabs.desktop', 'Desktop')),
        ]),
    },
    { key: 'sep1', type: 'divider' },
    {
      key: 'open-config',
      label: () => t('userMenu.openConfigDirectory'),
      icon: () => h(IconFolderCog, { size: 16 }),
    },
    {
      key: 'open-logs',
      label: () => t('userMenu.openLogsDirectory'),
      icon: () => h(IconLogs, { size: 16 }),
    },
    { key: 'sep2', type: 'divider' },
    {
      key: 'color-theme',
      label: () => t('userMenu.colorTheme'),
      icon: () => h(IconPalette, { size: 16 }),
      children: colorThemes.map((key) => {
        const selected = key === currentColor
        return {
          key: `color-${key}`,
          label: key,
          icon: () => (selected ? h(IconCheck, { size: 16 }) : null),
        } satisfies DropdownOption
      }),
    },
    {
      key: 'font',
      label: () => t('userMenu.font'),
      icon: () => h(IconKerning, { size: 16 }),
      children: fontOptions.map((key) => {
        const selected = key === currentFont
        const label =
          key === 'system' ? t('userMenu.system') : key === 'maple' ? 'Maple' : 'JetBrains Mono'
        return {
          key: `font-${key}`,
          label,
          icon: () => (selected ? h(IconCheck, { size: 16 }) : null),
        } satisfies DropdownOption
      }),
    },
  ]
})

const onSelect = async (key: string | number) => {
  const k = String(key)
  if (k === 'open-config') return void handleOpenConfigDir()
  if (k === 'open-logs') return void handleOpenLogsDir()
  if (k.startsWith('color-')) return void setColorTheme(k.replace('color-', '') as ColorTheme)
  if (k.startsWith('font-')) return void setFont(k.replace('font-', '') as any)
}
</script>

<template>
  <NDropdown :options="options" trigger="click" placement="bottom-end" @select="onSelect">
    <NButton
      quaternary
      circle
      size="large"
      aria-label="Appearance settings"
      class="text-muted-foreground hover:text-foreground"
    >
      <template #icon>
        <IconSettings2 :size="20" />
      </template>
    </NButton>
  </NDropdown>
</template>

