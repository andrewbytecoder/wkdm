<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NSpace, useMessage } from 'naive-ui'
import { IconFolderOpen, IconLogs, IconRefresh, IconInfoCircle } from '@tabler/icons-vue'

import { getDesktopAppInfo, openConfigDir, openLogsDir, type DesktopAppInfo } from '@/lib/desktop'

const { t } = useI18n()
const message = useMessage()

const info = ref<DesktopAppInfo | null>(null)
const loading = ref(true)

async function loadInfo() {
  loading.value = true
  try {
    info.value = await getDesktopAppInfo()
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('desktopManagement.messages.loadFailed', 'Failed to load desktop info')
    message.error(msg)
  } finally {
    loading.value = false
  }
}

const rows = computed(() => [
  { label: t('desktopManagement.fields.runtime', 'Runtime'), value: info.value?.runtime },
  { label: t('desktopManagement.fields.version', 'Version'), value: info.value?.version },
  { label: t('desktopManagement.fields.buildDate', 'Build Date'), value: info.value?.buildDate },
  { label: t('desktopManagement.fields.commit', 'Commit'), value: info.value?.commitId },
  { label: t('desktopManagement.fields.configDir', 'Config Directory'), value: info.value?.paths?.configDir },
  { label: t('desktopManagement.fields.logsDir', 'Logs Directory'), value: info.value?.paths?.logsDir },
  { label: t('desktopManagement.fields.cacheDir', 'Cache Directory'), value: info.value?.paths?.cacheDir },
  { label: t('desktopManagement.fields.tempDir', 'Temp Directory'), value: info.value?.paths?.tempDir },
])

void loadInfo()

async function handleOpenConfig() {
  try {
    await openConfigDir()
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('desktopManagement.messages.openConfigDirFailed', 'Failed to open config directory')
    message.error(msg)
  }
}

async function handleOpenLogs() {
  try {
    await openLogsDir()
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('desktopManagement.messages.openLogsDirFailed', 'Failed to open logs directory')
    message.error(msg)
  }
}
</script>

<template>
  <NCard :title="t('desktopManagement.title', 'Desktop')" size="small">
    <template #header-extra>
      <IconInfoCircle :size="18" />
    </template>

    <NSpace>
      <NButton secondary @click="handleOpenConfig">
        <template #icon><IconFolderOpen :size="16" /></template>
        {{ t('desktopManagement.actions.openConfigDir', 'Open Config Directory') }}
      </NButton>
      <NButton secondary @click="handleOpenLogs">
        <template #icon><IconLogs :size="16" /></template>
        {{ t('desktopManagement.actions.openLogsDir', 'Open Logs Directory') }}
      </NButton>
      <NButton quaternary @click="loadInfo">
        <template #icon><IconRefresh :size="16" /></template>
        {{ t('desktopManagement.actions.refresh', 'Refresh') }}
      </NButton>
    </NSpace>

    <div v-if="loading && !info" class="py-6 text-sm text-muted-foreground">
      {{ t('desktopManagement.loading', 'Loading desktop information...') }}
    </div>

    <div v-else class="mt-4 grid gap-3">
      <div
        v-for="row in rows"
        :key="row.label"
        class="flex items-start justify-between gap-3 rounded-lg border p-3"
      >
        <div class="text-xs text-muted-foreground">{{ row.label }}</div>
        <code class="text-right text-xs break-all">{{ row.value && String(row.value).trim() ? row.value : '-' }}</code>
      </div>
    </div>
  </NCard>
</template>

