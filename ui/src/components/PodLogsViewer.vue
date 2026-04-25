<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NInputNumber, NSelect, NSpace, NSwitch } from 'naive-ui'

import { usePodLogs } from '../composables/use-pod-logs'

type ContainerLike = { name: string }

const props = defineProps<{
  namespace: string
  podName: string
  containers?: ContainerLike[]
  initContainers?: ContainerLike[]
}>()

const { t } = useI18n()

const allContainers = computed(() => [...(props.initContainers || []), ...(props.containers || [])])

const selectedContainer = ref<string | undefined>(allContainers.value[0]?.name || undefined)
watch(allContainers, (arr) => {
  if (!selectedContainer.value && arr[0]?.name) selectedContainer.value = arr[0].name
})

const follow = ref(true)
const timestamps = ref(false)
const previous = ref(false)
const tailLines = ref(100)

const opts = computed(() => ({
  container: selectedContainer.value,
  follow: follow.value,
  timestamps: timestamps.value,
  previous: previous.value,
  tailLines: tailLines.value,
  enabled: true,
}))

const { logs, isLoading, error, isConnected, refetch, stop } = usePodLogs(props.namespace, props.podName, opts)

watch([selectedContainer, follow, timestamps, previous, tailLines], () => {
  // for static mode we refetch immediately
  if (!follow.value) void refetch()
})

const preRef = ref<HTMLPreElement | null>(null)
watch(
  () => logs.value.length,
  async () => {
    if (!follow.value) return
    await nextTick()
    const el = preRef.value
    if (el) el.scrollTop = el.scrollHeight
  }
)

const containerOptions = computed(() =>
  allContainers.value.map((c) => ({ label: c.name, value: c.name }))
)
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="text-base font-medium">{{ t('logViewer.title', 'Logs') }}</div>
        <NSpace align="center">
          <span class="text-xs text-muted-foreground">
            {{ isConnected ? t('common.connected', 'Connected') : t('common.disconnected', 'Disconnected') }}
          </span>
          <NButton secondary size="small" :loading="isLoading" @click="refetch()">
            {{ t('detail.buttons.refresh', 'Refresh') }}
          </NButton>
          <NButton secondary size="small" @click="stop()">
            {{ t('common.stop', 'Stop') }}
          </NButton>
        </NSpace>
      </div>
    </template>

    <NSpace wrap align="center" class="mb-3">
      <NSelect
        v-if="containerOptions.length > 0"
        v-model:value="selectedContainer"
        :options="containerOptions"
        style="width: 220px"
        :placeholder="t('logViewer.container', 'Container')"
      />
      <div class="flex items-center gap-2">
        <span class="text-sm">{{ t('logViewer.follow', 'Follow') }}</span>
        <NSwitch v-model:value="follow" />
      </div>
      <div class="flex items-center gap-2">
        <span class="text-sm">{{ t('logViewer.showTimestamps', 'Timestamps') }}</span>
        <NSwitch v-model:value="timestamps" />
      </div>
      <div class="flex items-center gap-2">
        <span class="text-sm">{{ t('logViewer.previousContainer', 'Previous') }}</span>
        <NSwitch v-model:value="previous" />
      </div>
      <div class="flex items-center gap-2">
        <span class="text-sm">{{ t('logViewer.tailLines', 'Tail lines') }}</span>
        <NInputNumber v-model:value="tailLines" :min="10" :max="5000" :step="50" style="width: 140px" />
      </div>
    </NSpace>

    <div v-if="error" class="py-2 text-sm text-red-600">
      {{ String(error) }}
    </div>

    <pre
      ref="preRef"
      class="h-[520px] overflow-auto rounded border bg-background p-3 text-xs font-mono leading-relaxed"
    >{{ logs.join('\n') }}</pre>
  </NCard>
</template>

