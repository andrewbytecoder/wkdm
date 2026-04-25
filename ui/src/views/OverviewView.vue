<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NProgress, NSpace, NTag } from 'naive-ui'

import { formatBytes } from '@/lib/utils'
import { useCurrentCluster } from '../composables/use-cluster'
import { useOverview } from '../composables/use-overview'

const { currentCluster } = useCurrentCluster()
const { t } = useI18n()

const { data, isLoading, error, refetch, isFetching } = useOverview()

const cpu = computed(() => data.value?.resource?.cpu)
const mem = computed(() => data.value?.resource?.mem)

function formatMillicores(v?: number) {
  if (!v && v !== 0) return '—'
  const cores = v / 1000
  return `${cores.toFixed(3)} cores`
}

function milliBytesToBytes(v?: number) {
  if (!v && v !== 0) return 0
  return Math.max(0, v / 1000)
}

function pct(n?: number, d?: number) {
  if (!n && n !== 0) return 0
  if (!d || d <= 0) return 0
  return Math.max(0, Math.min(100, (n / d) * 100))
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div class="text-sm opacity-70">{{ t('overview.currentCluster', 'Current cluster') }}</div>
        <div class="mt-1 text-lg font-medium">{{ currentCluster || '—' }}</div>
      </div>
      <NSpace align="center">
        <NTag size="small" :type="data?.prometheusEnabled ? 'success' : 'warning'">
          {{ data?.prometheusEnabled ? t('overview.prom.enabled', 'Prometheus: enabled') : t('overview.prom.disabled', 'Prometheus: disabled') }}
        </NTag>
        <NButton size="small" secondary :loading="isFetching" @click="refetch()">
          {{ t('detail.buttons.refresh', 'Refresh') }}
        </NButton>
      </NSpace>
    </div>

    <NCard v-if="error" size="small">
      <div class="text-sm text-red-500">{{ (error as any)?.message || error }}</div>
    </NCard>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
      <NCard size="small" :segmented="{ content: true }">
        <template #header>{{ t('overview.nodes', 'Nodes') }}</template>
        <div class="flex items-end justify-between">
          <div class="text-3xl font-semibold">{{ data?.readyNodes ?? '—' }}</div>
          <div class="text-sm text-muted-foreground">
            / {{ data?.totalNodes ?? '—' }}
          </div>
        </div>
        <div class="mt-3">
          <NProgress
            type="line"
            :percentage="pct(data?.readyNodes, data?.totalNodes)"
            :processing="isLoading"
          />
        </div>
      </NCard>

      <NCard size="small" :segmented="{ content: true }">
        <template #header>{{ t('overview.pods', 'Pods') }}</template>
        <div class="flex items-end justify-between">
          <div class="text-3xl font-semibold">{{ data?.runningPods ?? '—' }}</div>
          <div class="text-sm text-muted-foreground">
            / {{ data?.totalPods ?? '—' }}
          </div>
        </div>
        <div class="mt-3">
          <NProgress
            type="line"
            :percentage="pct(data?.runningPods, data?.totalPods)"
            :processing="isLoading"
          />
        </div>
      </NCard>

      <NCard size="small" :segmented="{ content: true }">
        <template #header>{{ t('overview.objects', 'Objects') }}</template>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="text-xs text-muted-foreground">{{ t('overview.namespaces', 'Namespaces') }}</div>
            <div class="text-lg font-semibold">{{ data?.totalNamespaces ?? '—' }}</div>
          </div>
          <div>
            <div class="text-xs text-muted-foreground">{{ t('overview.services', 'Services') }}</div>
            <div class="text-lg font-semibold">{{ data?.totalServices ?? '—' }}</div>
          </div>
        </div>
      </NCard>
    </div>

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <NCard
        size="small"
        :segmented="{ content: true }"
      >
        <template #header>
          {{ t('overview.cpu', 'CPU') }}
        </template>
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3 text-sm">
            <span class="text-muted-foreground">{{ t('overview.allocatable', 'Allocatable') }}</span>
            <span class="font-mono">{{ formatMillicores(cpu?.allocatable) }}</span>
          </div>
          <div class="space-y-2">
            <div class="flex items-center justify-between text-xs text-muted-foreground">
              <span>{{ t('overview.requested', 'Requested') }}</span>
              <span class="font-mono">{{ formatMillicores(cpu?.requested) }}</span>
            </div>
            <NProgress type="line" :percentage="pct(cpu?.requested, cpu?.allocatable)" :processing="isLoading" />
          </div>
          <div class="space-y-2">
            <div class="flex items-center justify-between text-xs text-muted-foreground">
              <span>{{ t('overview.limited', 'Limited') }}</span>
              <span class="font-mono">{{ formatMillicores(cpu?.limited) }}</span>
            </div>
            <NProgress type="line" :percentage="pct(cpu?.limited, cpu?.allocatable)" :processing="isLoading" />
          </div>
        </div>
      </NCard>

      <NCard size="small" :segmented="{ content: true }">
        <template #header>{{ t('overview.memory', 'Memory') }}</template>
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-3 text-sm">
            <span class="text-muted-foreground">{{ t('overview.allocatable', 'Allocatable') }}</span>
            <span class="font-mono">{{ formatBytes(milliBytesToBytes(mem?.allocatable)) }}</span>
          </div>
          <div class="space-y-2">
            <div class="flex items-center justify-between text-xs text-muted-foreground">
              <span>{{ t('overview.requested', 'Requested') }}</span>
              <span class="font-mono">{{ formatBytes(milliBytesToBytes(mem?.requested)) }}</span>
            </div>
            <NProgress type="line" :percentage="pct(mem?.requested, mem?.allocatable)" :processing="isLoading" />
          </div>
          <div class="space-y-2">
            <div class="flex items-center justify-between text-xs text-muted-foreground">
              <span>{{ t('overview.limited', 'Limited') }}</span>
              <span class="font-mono">{{ formatBytes(milliBytesToBytes(mem?.limited)) }}</span>
            </div>
            <NProgress type="line" :percentage="pct(mem?.limited, mem?.allocatable)" :processing="isLoading" />
          </div>
        </div>
      </NCard>
    </div>
  </div>
</template>

