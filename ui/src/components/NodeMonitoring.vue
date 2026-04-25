<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NCard, NSelect, NSpace, NSpin, NTag } from 'naive-ui'

import LineAreaChart from './charts/LineAreaChart.vue'
import { formatBytes } from '@/lib/utils'
import { useResourceUsageHistory } from '../composables/use-resource-usage-history'

const props = defineProps<{ name: string }>()
const { t } = useI18n()

const timeRange = ref<'30m' | '1h' | '24h'>('1h')
const timeRangeOptions = computed(() => [
  { label: t('monitoringControls.last30Min', 'Last 30 min'), value: '30m' },
  { label: t('monitoringControls.last1Hour', 'Last 1 hour'), value: '1h' },
  { label: t('monitoringControls.last24Hours', 'Last 24 hours'), value: '24h' },
])

const { data, isLoading, error } = useResourceUsageHistory(timeRange, computed(() => props.name))

const cpuSeries = computed(() => [
  {
    name: t('monitoring.cpu', 'CPU'),
    data: (data.value?.cpu || []).map((p) => [p.timestamp, p.value]),
  },
])
const memSeries = computed(() => [
  {
    name: t('monitoring.memory', 'Memory'),
    data: (data.value?.memory || []).map((p) => [p.timestamp, p.value * 1024 * 1024]),
  },
])
const netInSeries = computed(() => [
  {
    name: t('monitoring.networkIn', 'Network In'),
    data: (data.value?.networkIn || []).map((p) => [p.timestamp, p.value]),
  },
])
const netOutSeries = computed(() => [
  {
    name: t('monitoring.networkOut', 'Network Out'),
    data: (data.value?.networkOut || []).map((p) => [p.timestamp, p.value]),
  },
])
</script>

<template>
  <div class="space-y-4">
    <NSpace align="center" justify="space-between">
      <NSelect v-model:value="timeRange" :options="timeRangeOptions" class="w-[220px]" />
      <NTag v-if="data?.warnings?.length" type="warning" size="small">
        {{ t('monitoring.warnings', 'Warnings') }}: {{ data?.warnings?.length }}
      </NTag>
    </NSpace>

    <NCard size="small">
      <template #header>{{ t('monitoring.cpu', 'CPU') }}</template>
      <NSpin :show="isLoading">
        <LineAreaChart :series="cpuSeries" y-axis-label="cores" />
      </NSpin>
      <div v-if="error" class="mt-2 text-sm text-red-500">{{ (error as any)?.message || error }}</div>
    </NCard>

    <NCard size="small">
      <template #header>{{ t('monitoring.memory', 'Memory') }}</template>
      <NSpin :show="isLoading">
        <LineAreaChart
          :series="memSeries"
          :y-axis-formatter="(v:number) => formatBytes(v)"
        />
      </NSpin>
      <div v-if="error" class="mt-2 text-sm text-red-500">{{ (error as any)?.message || error }}</div>
    </NCard>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <NCard size="small">
        <template #header>{{ t('monitoring.networkIn', 'Network In') }}</template>
        <NSpin :show="isLoading">
          <LineAreaChart
            :series="netInSeries"
            :y-axis-formatter="(v:number) => formatBytes(v) + '/s'"
          />
        </NSpin>
      </NCard>
      <NCard size="small">
        <template #header>{{ t('monitoring.networkOut', 'Network Out') }}</template>
        <NSpin :show="isLoading">
          <LineAreaChart
            :series="netOutSeries"
            :y-axis-formatter="(v:number) => formatBytes(v) + '/s'"
          />
        </NSpin>
      </NCard>
    </div>
  </div>
</template>

