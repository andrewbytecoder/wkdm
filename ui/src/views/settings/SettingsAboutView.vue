<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NAlert, NButton, NCard, NCode, NDivider, NSpace, NTag, useMessage } from 'naive-ui'
import {
  IconBrandGithub,
  IconDownload,
  IconExternalLink,
  IconFolderOpen,
  IconInfoCircle,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
} from '@tabler/icons-vue'

import { PROJECT_REPOSITORY_URL } from '@/lib/project'
import { getDesktopAppInfo, openURL, revealPath, type DesktopAppInfo } from '@/lib/desktop'
import { useRuntime } from '../../composables/use-runtime'
import { useDesktopUpdate } from '../../composables/use-desktop-update'
import { useVersionInfo } from '../../composables/use-version-info'

const { t } = useI18n()
const message = useMessage()
const { isDesktop } = useRuntime()

const desktopInfo = ref<DesktopAppInfo | null>(null)

async function loadDesktopInfo() {
  try {
    desktopInfo.value = await getDesktopAppInfo()
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('aboutManagement.messages.loadFailed', 'Failed to load application information')
    message.error(msg)
  }
}

void loadDesktopInfo()

const { data: versionInfo, isLoading: versionLoading } = useVersionInfo()
const {
  state,
  check,
  ignore,
  clearIgnore,
  startDownload,
  retryDownload,
  cancelDownload,
  applyUpdate,
  isChecking,
  isIgnoring,
  isClearingIgnore,
  isStartingDownload,
  isRetryingDownload,
  isCancellingDownload,
  isApplyingUpdate,
} = useDesktopUpdate()

function normalizeVersion(v?: string) {
  const trimmed = v?.trim()
  if (!trimmed) return '-'
  return trimmed.replace(/^v/, '')
}

function formatMaybeTime(ts?: string) {
  if (!ts) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ts
  return d.toLocaleString()
}

const appName = computed(() => desktopInfo.value?.name || t('aboutManagement.productName', 'Kite'))
const currentVersion = computed(() => normalizeVersion(desktopInfo.value?.version || versionInfo.value?.version))
const buildDate = computed(() => desktopInfo.value?.buildDate || versionInfo.value?.buildDate || '-')
const commitId = computed(() => desktopInfo.value?.commitId || versionInfo.value?.commitId || '-')
const runtime = computed(() => desktopInfo.value?.runtime || '-')

const updateResult = computed(() => state.value?.lastCheck)
const ignoredVersion = computed(() => state.value?.ignoredVersion || '')
const download = computed(() => state.value?.download)
const readyToApply = computed(() => state.value?.readyToApply)

const latestVersion = computed(() => updateResult.value?.latestVersion || '')

const canDownloadUpdate = computed(() => {
  return (
    isDesktop.value &&
    updateResult.value?.comparison === 'update_available' &&
    !updateResult.value.ignored &&
    updateResult.value.assetAvailable &&
    !!latestVersion.value &&
    !download.value &&
    !readyToApply.value
  )
})

const updateStatusKind = computed<'info' | 'success' | 'warning' | 'error'>(() => {
  if (isChecking.value) return 'info'
  if (!updateResult.value) return 'info'
  if (updateResult.value.comparison === 'update_available') return 'warning'
  if (updateResult.value.comparison === 'local_newer') return 'warning'
  if (updateResult.value.comparison === 'up_to_date') return 'success'
  return 'info'
})

const updateStatusTitle = computed(() => {
  if (isChecking.value) return t('aboutManagement.update.checkingTitle', 'Checking for updates...')
  if (!updateResult.value) return t('aboutManagement.update.idleTitle', 'Manual update check')
  if (updateResult.value.comparison === 'uncomparable')
    return t('aboutManagement.update.skippedTitle', 'Release comparison unavailable')
  if (updateResult.value.comparison === 'update_available')
    return updateResult.value.ignored
      ? t('aboutManagement.update.ignoredTitle', 'Update ignored')
      : t('aboutManagement.update.availableTitle', 'Update available')
  if (updateResult.value.comparison === 'local_newer')
    return t('aboutManagement.update.localNewerTitle', 'Local build is newer')
  return t('aboutManagement.update.upToDateTitle', 'You are up to date')
})

const updateStatusDescription = computed(() => {
  if (isChecking.value)
    return t(
      'aboutManagement.update.checkingDescription',
      'Comparing the current build with the latest GitHub release.'
    )
  if (!updateResult.value)
    return t(
      'aboutManagement.update.idleDescription',
      'Click "Check for updates" to compare this build with the latest GitHub release.'
    )

  if (updateResult.value.comparison === 'uncomparable')
    return t(
      'aboutManagement.update.skippedDescription',
      'The current build is a development version, so it cannot be compared with GitHub releases.'
    )

  if (updateResult.value.comparison === 'update_available') {
    return updateResult.value.ignored
      ? t(
          'aboutManagement.update.ignoredDescription',
          'This version was marked as ignored. You can enable it again at any time.'
        )
      : t('aboutManagement.update.availableDescription', 'A newer release is available.')
  }

  if (updateResult.value.comparison === 'local_newer')
    return t(
      'aboutManagement.update.localNewerDescription',
      'The local build version is higher than the latest published GitHub release.'
    )

  return t(
    'aboutManagement.update.upToDateDescription',
    'The current build already matches the latest GitHub release.'
  )
})

async function handleCheck() {
  try {
    await check(true)
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleDownload() {
  if (!latestVersion.value) return
  try {
    await startDownload(latestVersion.value)
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleRetryDownload() {
  try {
    await retryDownload()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleCancelDownload() {
  try {
    await cancelDownload()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleApplyUpdate() {
  try {
    await applyUpdate()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleIgnore() {
  if (!updateResult.value?.latestVersion) return
  try {
    await ignore(updateResult.value.latestVersion)
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleClearIgnore() {
  try {
    await clearIgnore()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="flex items-center gap-2">
        <IconInfoCircle :size="18" />
        <span>{{ t('aboutManagement.title', 'About') }}</span>
      </div>
    </template>

    <div class="text-sm text-muted-foreground">
      {{
        t(
          'aboutManagement.description',
          'View build metadata and compare your local version with the latest GitHub release.'
        )
      }}
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2">
      <NTag type="info" size="small">{{ appName }}</NTag>
      <NTag type="default" size="small">v{{ currentVersion }}</NTag>
      <NTag type="default" size="small">{{ runtime }}</NTag>
    </div>

    <div class="mt-4">
      <NSpace wrap>
        <NButton type="primary" :loading="isChecking" :disabled="isChecking" @click="handleCheck">
          <template #icon><IconRefresh :size="16" /></template>
          {{ t('aboutManagement.actions.checkUpdate', 'Check for updates') }}
        </NButton>
        <NButton secondary @click="openURL(PROJECT_REPOSITORY_URL)">
          <template #icon><IconBrandGithub :size="16" /></template>
          {{ t('aboutManagement.actions.openGithub', 'GitHub Repository') }}
        </NButton>
        <NButton
          v-if="updateResult?.releaseUrl"
          secondary
          @click="openURL(updateResult.releaseUrl)"
        >
          <template #icon><IconExternalLink :size="16" /></template>
          {{ t('aboutManagement.actions.viewRelease', 'View release') }}
        </NButton>

        <NButton
          v-if="canDownloadUpdate"
          secondary
          :loading="isStartingDownload"
          :disabled="isStartingDownload"
          @click="handleDownload"
        >
          <template #icon><IconDownload :size="16" /></template>
          {{ t('aboutManagement.actions.downloadUpdate', 'Download update') }}
        </NButton>

        <NButton
          v-if="download?.status === 'download_failed'"
          secondary
          :loading="isRetryingDownload"
          :disabled="isRetryingDownload"
          @click="handleRetryDownload"
        >
          <template #icon><IconRefresh :size="16" /></template>
          {{ t('common.retry', 'Retry') }}
        </NButton>

        <NButton
          v-if="download?.status === 'downloading'"
          secondary
          :loading="isCancellingDownload"
          :disabled="isCancellingDownload"
          @click="handleCancelDownload"
        >
          {{ t('common.cancel', 'Cancel') }}
        </NButton>

        <template v-if="readyToApply">
          <NButton secondary @click="revealPath(readyToApply.path)">
            <template #icon><IconFolderOpen :size="16" /></template>
            {{ t('aboutManagement.actions.showInstaller', 'Show installer file') }}
          </NButton>
          <NButton
            type="primary"
            :loading="isApplyingUpdate"
            :disabled="isApplyingUpdate"
            @click="handleApplyUpdate"
          >
            <template #icon><IconPlayerPlay :size="16" /></template>
            {{ t('aboutManagement.actions.restartAndInstall', 'Restart and install') }}
          </NButton>
        </template>

        <NButton
          v-if="
            isDesktop &&
            updateResult?.comparison === 'update_available' &&
            updateResult.latestVersion &&
            !updateResult.ignored &&
            !download &&
            !readyToApply
          "
          secondary
          :loading="isIgnoring"
          :disabled="isIgnoring"
          @click="handleIgnore"
        >
          <template #icon><IconPlayerPause :size="16" /></template>
          {{ t('aboutManagement.actions.ignoreVersion', 'Ignore this version') }}
        </NButton>

        <NButton
          v-if="isDesktop && updateResult?.ignored"
          secondary
          :loading="isClearingIgnore"
          :disabled="isClearingIgnore"
          @click="handleClearIgnore"
        >
          <template #icon><IconRefresh :size="16" /></template>
          {{ t('aboutManagement.actions.clearIgnored', 'Show update again') }}
        </NButton>
      </NSpace>
    </div>

    <div class="mt-4">
      <NAlert :type="updateStatusKind" :title="updateStatusTitle">
        <div class="space-y-1">
          <div>{{ updateStatusDescription }}</div>
          <div v-if="updateResult?.latestVersion">
            {{ t('aboutManagement.update.currentVersion', 'Current version') }}: v{{ normalizeVersion(updateResult.currentVersion) }}
            |
            {{ t('aboutManagement.update.latestVersion', 'Latest version') }}: v{{ normalizeVersion(updateResult.latestVersion) }}
          </div>
          <div v-if="updateResult?.assetAvailable === false">
            {{
              t(
                'aboutManagement.update.noAssetDescription',
                'The latest release is available, but there is no in-app update package for the current platform yet.'
              )
            }}
          </div>
          <div v-if="updateResult?.publishedAt">
            {{ t('aboutManagement.update.publishedAt', 'Published at') }}:
            {{ formatMaybeTime(updateResult.publishedAt) }}
          </div>
          <div v-if="updateResult?.checkedAt">
            {{ t('aboutManagement.update.checkedAt', 'Checked at') }}:
            {{ formatMaybeTime(updateResult.checkedAt) }}
          </div>
          <div v-if="download?.status === 'downloading'">
            {{ t('aboutManagement.update.downloading', 'Downloading') }}:
            {{ Math.round((download.receivedBytes / Math.max(1, download.totalBytes)) * 100) }}%
          </div>
          <div v-if="download?.status === 'download_failed' && download.error" class="text-red-600">
            {{ download.error }}
          </div>
          <div v-if="ignoredVersion">
            {{ t('aboutManagement.update.ignored', 'Ignored') }}: v{{ normalizeVersion(ignoredVersion) }}
          </div>
        </div>
      </NAlert>
    </div>

    <NDivider />

    <div class="grid gap-3 md:grid-cols-2">
      <div class="rounded-xl border bg-muted/20 p-4">
        <div class="text-xs text-muted-foreground">{{ t('aboutManagement.fields.version', 'Version') }}</div>
        <div class="mt-2 break-all text-sm font-medium">v{{ currentVersion }}</div>
      </div>
      <div class="rounded-xl border bg-muted/20 p-4">
        <div class="text-xs text-muted-foreground">{{ t('aboutManagement.fields.buildDate', 'Build Date') }}</div>
        <div class="mt-2 break-all text-sm font-medium">{{ buildDate }}</div>
      </div>
      <div class="rounded-xl border bg-muted/20 p-4">
        <div class="text-xs text-muted-foreground">{{ t('aboutManagement.fields.commit', 'Commit') }}</div>
        <div class="mt-2 break-all text-sm font-medium">{{ commitId }}</div>
      </div>
      <div class="rounded-xl border bg-muted/20 p-4">
        <div class="text-xs text-muted-foreground">{{ t('aboutManagement.fields.repository', 'Repository') }}</div>
        <div class="mt-2 break-all text-sm font-medium">{{ PROJECT_REPOSITORY_URL }}</div>
      </div>
    </div>
  </NCard>
</template>

