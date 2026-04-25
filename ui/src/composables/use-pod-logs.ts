import { computed, onUnmounted, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'
import { useQuery } from '@tanstack/vue-query'

import { apiClient, API_BASE_URL } from '@/lib/api-client'
import { withSubPath } from '@/lib/subpath'

export type LogsResponse = {
  logs: string[]
  container?: string
  pod: string
  namespace: string
}

export type PodLogsOptions = {
  container?: string
  tailLines?: number
  timestamps?: boolean
  previous?: boolean
  sinceSeconds?: number
  follow?: boolean
  enabled?: boolean
}

export function usePodLogs(
  namespace: string,
  podName: string,
  options: MaybeRefOrGetter<PodLogsOptions>
) {
  const logs = ref<string[]>([])
  const isConnected = ref(false)
  const error = ref<Error | null>(null)

  let es: EventSource | null = null

  const params = computed(() => {
    const o = toValue(options)
    const p = new URLSearchParams()
    p.append('follow', o.follow ? 'true' : 'false')
    if (o.container) p.append('container', o.container)
    if (o.tailLines !== undefined) p.append('tailLines', String(o.tailLines))
    if (o.timestamps !== undefined) p.append('timestamps', String(o.timestamps))
    if (o.previous !== undefined) p.append('previous', String(o.previous))
    if (o.sinceSeconds !== undefined) p.append('sinceSeconds', String(o.sinceSeconds))
    return p
  })

  const query = useQuery({
    queryKey: ['pod-logs', namespace, podName, params.value.toString()],
    enabled:
      (toValue(options).enabled ?? true) &&
      !!namespace &&
      !!podName &&
      !toValue(options).follow,
    queryFn: async () => {
      const endpoint = `/logs/${namespace}/${podName}?${params.value.toString()}`
      return apiClient.get<LogsResponse>(endpoint)
    },
    staleTime: 0,
    retry: 0,
  })

  const stop = () => {
    if (es) {
      es.close()
      es = null
    }
    isConnected.value = false
  }

  const startSse = () => {
    stop()
    logs.value = []
    error.value = null

    const url = withSubPath(`${API_BASE_URL}/logs/${namespace}/${podName}?${params.value.toString()}`)
    es = new EventSource(url, { withCredentials: true } as any)

    es.onopen = () => {
      isConnected.value = true
    }
    es.addEventListener('log', (evt: MessageEvent<string>) => {
      logs.value.push(evt.data)
    })
    es.addEventListener('error', (evt: any) => {
      try {
        const payload = JSON.parse(evt?.data || '{}')
        error.value = new Error(payload?.error || 'SSE error')
      } catch {
        error.value = new Error('SSE error')
      }
    })
    es.addEventListener('close', () => stop())
    es.onerror = () => {
      // connection-level errors will end up here; keep state visible
      isConnected.value = false
    }
  }

  watch(
    () => [toValue(options), namespace, podName],
    () => {
      const o = toValue(options)
      if (!(o.enabled ?? true) || !namespace || !podName) {
        stop()
        return
      }
      if (o.follow) {
        startSse()
      } else {
        stop()
      }
    },
    { immediate: true }
  )

  watch(
    () => query.data.value,
    (resp) => {
      if (!resp) return
      logs.value = resp.logs || []
      error.value = null
    }
  )

  onUnmounted(() => stop())

  return {
    logs: computed(() => (toValue(options).follow ? logs.value : query.data.value?.logs || [])),
    isLoading: computed(() => (toValue(options).follow ? false : query.isLoading.value)),
    error: computed(() => (toValue(options).follow ? error.value : (query.error.value as any))),
    isConnected: computed(() => isConnected.value),
    refetch: () => (toValue(options).follow ? startSse() : query.refetch()),
    stop,
  }
}

