<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { LineChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'

import { formatChartXTicks, formatDate } from '@/lib/utils'

echarts.use([GridComponent, TooltipComponent, LegendComponent, LineChart, CanvasRenderer])

type Point = { timestamp: string; value: number }

const props = withDefaults(
  defineProps<{
    series: Array<{
      name: string
      color: string
      data: Point[]
      area?: boolean
      negative?: boolean
      valueFormatter?: (v: number) => string
    }>
    height?: number
    yFormatter?: (v: number) => string
  }>(),
  { height: 250 }
)

const el = ref<HTMLDivElement | null>(null)
let chart: echarts.ECharts | null = null

const allPoints = computed(() => props.series.flatMap((s) => s.data))
const isSameDay = computed(() => {
  if (allPoints.value.length < 2) return true
  const sorted = [...allPoints.value].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  )
  return new Date(sorted[0].timestamp).toDateString() === new Date(sorted[sorted.length - 1].timestamp).toDateString()
})

const buildOption = (): echarts.EChartsOption => {
  const series = props.series.map((s) => {
    const items = [...(s.data || [])]
      .map((p) => [new Date(p.timestamp).getTime(), (s.negative ? -1 : 1) * Math.max(0, p.value)])
      .sort((a, b) => (a[0] as number) - (b[0] as number))

    return {
      name: s.name,
      type: 'line',
      showSymbol: false,
      smooth: true,
      data: items,
      lineStyle: { color: s.color, width: 2 },
      areaStyle: s.area ? { color: s.color, opacity: 0.18 } : undefined,
      emphasis: { focus: 'series' },
    } as echarts.SeriesOption
  })

  return {
    animation: false,
    grid: { left: 48, right: 16, top: 16, bottom: 28 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'line' },
      valueFormatter: (value: any) => {
        const v = typeof value === 'number' ? value : Number(value)
        if (Number.isNaN(v)) return String(value)
        return props.yFormatter ? props.yFormatter(Math.abs(v)) : String(Math.abs(v))
      },
      formatter: (params: any) => {
        const items = Array.isArray(params) ? params : [params]
        const ts = items[0]?.value?.[0]
        const label = typeof ts === 'number' ? formatDate(new Date(ts).toISOString()) : ''
        const rows = items
          .map((it: any) => {
            const name = it.seriesName
            const v = Math.abs(Number(it.value?.[1] ?? 0))
            const seriesMeta = props.series.find((s) => s.name === name)
            const vf = seriesMeta?.valueFormatter || props.yFormatter
            const val = vf ? vf(v) : String(v)
            return `${it.marker}${name}: ${val}`
          })
          .join('<br/>')
        return `${label}<br/>${rows}`
      },
    },
    xAxis: {
      type: 'time',
      axisLabel: {
        formatter: (val: number) => formatChartXTicks(new Date(val).toISOString(), isSameDay.value),
      },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (val: number) =>
          props.yFormatter ? props.yFormatter(Math.abs(val)) : String(Math.abs(val)),
      },
      splitLine: { lineStyle: { color: 'rgba(0,0,0,0.08)' } },
    },
    series,
  }
}

const render = () => {
  if (!chart) return
  chart.setOption(buildOption(), { notMerge: true })
}

onMounted(() => {
  if (!el.value) return
  chart = echarts.init(el.value)
  render()
  const ro = new ResizeObserver(() => chart?.resize())
  ro.observe(el.value)
  onUnmounted(() => ro.disconnect())
})

onUnmounted(() => {
  chart?.dispose()
  chart = null
})

watch(
  () => props.series,
  () => render(),
  { deep: true }
)
</script>

<template>
  <div ref="el" :style="{ height: `${height}px`, width: '100%' }" />
</template>

