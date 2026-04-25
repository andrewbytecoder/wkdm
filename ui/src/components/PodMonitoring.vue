<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NAlert, NCard, NSelect, NSpace, type SelectOption } from 'naive-ui'

import { toSimpleContainer } from '@/lib/k8s'
import { formatBytes } from '@/lib/utils'
import { usePodMetrics } from '../composables/use-pod-metrics'
import LineAreaChart from './charts/LineAreaChart.vue'

type ContainerLike = { name: string; image?: string }
type PodLike = { metadata?: { name?: string; generateName?: string } }

const props = defineProps<{
  namespace: string
  podName?: string
  defaultQueryName?: string
  pods?: PodLike[]
  containers?: ContainerLike[]
  initContainers?: ContainerLike[]
  labelSelector?: string
}>()

const { t } = useI18n()

const containers = computed(() => toSimpleContainer(props.initContainers as any, props.containers as any))
const selectedPod = ref<string | undefined>(props.podName || undefined)
const timeRange = ref<'30m' | '1h' | '24h'>('30m')
const selectedContainer = ref<string | undefined>(undefined)
const refreshInterval = ref<number>(30_000)

watch(
  () => props.podName,
  (v) => {
    if (v) selectedPod.value = v
  }
)

const queryPodName = computed(() => {
  return (
    selectedPod.value ||
    props.podName ||
    props.defaultQueryName ||
    props.pods?.[0]?.metadata?.generateName?.split('-').slice(0, -2).join('-') ||
    ''
  )
})

const metrics = usePodMetrics(props.namespace, queryPodName.value, timeRange.value, {
  container: selectedContainer.value,
  refreshInterval: refreshInterval.value || 0,
  labelSelector: props.labelSelector,
  enabled: true,
})

const timeRangeOptions = computed<SelectOption[]>(() => [
  { value: '30m', label: t('monitoringControls.last30Min', 'Last 30 minutes') },
  { value: '1h', label: t('monitoringControls.last1Hour', 'Last 1 hour') },
  { value: '24h', label: t('monitoringControls.last24Hours', 'Last 24 hours') },
])

const refreshIntervalOptions = computed<SelectOption[]>(() => [
  { value: 0, label: t('monitoringControls.off', 'Off') },
  { value: 5_000, label: t('monitoringControls.seconds', { count: 5 }) as string },
  { value: 10_000, label: t('monitoringControls.seconds', { count: 10 }) as string },
  { value: 30_000, label: t('monitoringControls.seconds', { count: 30 }) as string },
  { value: 60_000, label: t('monitoringControls.seconds', { count: 60 }) as string },
])

const containerOptions = computed<SelectOption[]>(() => [
  { value: undefined as any, label: t('monitoringControls.allContainers', 'All containers') },
  ...containers.value.map((c) => ({ value: c.name, label: c.name })),
])

const cpuSeries = computed(() => metrics.data.value?.cpu || [])
const memSeriesRaw = computed(() => metrics.data.value?.memory || [])
const useGB = computed(() => {
  const max = Math.max(0, ...memSeriesRaw.value.map((p) => Math.max(0, p.value)))
  return max > 900
})
const memSeries = computed(() =>
  memSeriesRaw.value.map((p) => ({ ...p, value: useGB.value ? p.value / 1024 : p.value }))
)

const bytesPerSec = (v: number) => {
  if (v === 0) return '0 B/s'
  const k = 1024
  const sizes = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  const i = Math.floor(Math.log(v) / Math.log(k))
  const value = v / Math.pow(k, i)
  return value >= 10 ? `${Math.round(value)}${sizes[i]}` : `${value.toFixed(1)}${sizes[i]}`
}
</script>

<template>
  <div class="space-y-4">
    <NCard size="small">
      <NSpace wrap align="center">
        <NSelect v-model:value="timeRange" :options="timeRangeOptions" style="width: 220px" />
        <NSelect v-model:value="refreshInterval" :options="refreshIntervalOptions" style="width: 220px" />
        <NSelect v-model:value="selectedContainer" :options="containerOptions" style="width: 260px" />
        <NSelect
          v-if="pods && pods.length > 1 && !podName"
          v-model:value="selectedPod"
          :options="pods.map((p) => ({ value: p.metadata?.name || '', label: p.metadata?.name || '-' }))"
          style="width: 260px"
        />
      </NSpace>
    </NCard>

    <NAlert v-if="metrics.data.value?.fallback" type="warning" :show-icon="true">
      Current data is from metrics-server, limited historical data.
    </NAlert>

    <div class="grid grid-cols-1 xl:grid-cols-2 gap-3">
      <NCard size="small">
        <template #header>{{ t('monitoring.cpuUsage', 'CPU Usage') }}</template>
        <div class="h-[250px]">
          <LineAreaChart
            :series="[
              {
                name: 'CPU (cores)',
                color: 'hsl(210, 80%, 60%)',
                data: cpuSeries,
                area: true,
                valueFormatter: (v) => `${v.toFixed(3)}`,
              },
            ]"
            :y-formatter="(v) => `${v.toFixed(3)}`"
          />
        </div>
      </NCard>

      <NCard size="small">
        <template #header>
          {{ t('monitoring.memoryUsage', 'Memory Usage') }} ({{ useGB ? 'GB' : 'MB' }})
        </template>
        <div class="h-[250px]">
          <LineAreaChart
            :series="[
              {
                name: `Memory (${useGB ? 'GB' : 'MB'})`,
                color: 'hsl(150, 80%, 60%)',
                data: memSeries,
                area: true,
                valueFormatter: (v) => `${v.toFixed(useGB ? 2 : 1)}${useGB ? 'GB' : 'MB'}`,
              },
            ]"
            :y-formatter="(v) => `${v.toFixed(useGB ? 2 : 1)}${useGB ? 'GB' : 'MB'}`"
          />
        </div>
      </NCard>

      <NCard size="small">
        <template #header>{{ t('monitoring.networkUsage', 'Network Usage') }}</template>
        <div class="h-[250px]">
          <LineAreaChart
            :series="[
              {
                name: t('charts.outgoing', 'Outgoing') as string,
                color: 'oklch(0.55 0.22 235)',
                data: metrics.data.value?.networkOut || [],
                area: true,
                valueFormatter: (v) => bytesPerSec(v),
              },
              {
                name: t('charts.incoming', 'Incoming') as string,
                color: 'oklch(0.55 0.2 145)',
                data: metrics.data.value?.networkIn || [],
                area: true,
                negative: true,
                valueFormatter: (v) => bytesPerSec(v),
              },
            ]"
            :y-formatter="(v) => bytesPerSec(v)"
          />
        </div>
      </NCard>

      <NCard size="small">
        <template #header>{{ t('monitoring.diskIOUsage', 'Disk IO') }}</template>
        <div class="h-[250px]">
          <LineAreaChart
            :series="[
              {
                name: t('charts.read', 'Read') as string,
                color: 'oklch(0.62 0.16 45)',
                data: metrics.data.value?.diskRead || [],
                area: true,
                valueFormatter: (v) => `${formatBytes(v)}/s`,
              },
              {
                name: t('charts.write', 'Write') as string,
                color: 'oklch(0.62 0.18 320)',
                data: metrics.data.value?.diskWrite || [],
                area: true,
                valueFormatter: (v) => `${formatBytes(v)}/s`,
              },
            ]"
            :y-formatter="(v) => `${formatBytes(v)}/s`"
          />
        </div>
      </NCard>
    </div>
  </div>
</template>

