import { computed, type Ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

export type UsageDataPoint = { timestamp: string; value: number }

export type ResourceUsageHistory = {
  cpu: UsageDataPoint[]
  memory: UsageDataPoint[]
  networkIn: UsageDataPoint[]
  networkOut: UsageDataPoint[]
  diskRead: UsageDataPoint[]
  diskWrite: UsageDataPoint[]
  warnings?: string[]
}

export function useResourceUsageHistory(
  duration: Ref<'30m' | '1h' | '24h'>,
  instance: Ref<string>,
  options?: { enabled?: Ref<boolean> | boolean }
) {
  const enabled = computed(() => {
    const e = options?.enabled
    const on = typeof e === 'boolean' ? e : e?.value ?? true
    return on && !!instance.value
  })

  return useQuery({
    queryKey: computed(() => ['resource-usage-history', duration.value, instance.value]),
    queryFn: () =>
      apiClient.get<ResourceUsageHistory>(
        `/api/v1/prometheus/resource-usage-history?` +
          new URLSearchParams({
            duration: duration.value,
            instance: instance.value,
          }).toString()
      ),
    enabled,
    staleTime: 10_000,
    refetchInterval: 15_000,
    placeholderData: (prev) => prev,
  })
}

