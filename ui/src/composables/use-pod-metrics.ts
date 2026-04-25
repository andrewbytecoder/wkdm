import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'

import type { PodMetrics } from '@/types/api'
import { apiClient } from '@/lib/api-client'

export async function fetchPodMetrics(
  namespace: string,
  podName: string,
  duration: string,
  options?: { container?: string; labelSelector?: string }
): Promise<PodMetrics> {
  let endpoint = `/prometheus/pods/${namespace}/${podName}/metrics?duration=${encodeURIComponent(duration)}`
  if (options?.container) endpoint += `&container=${encodeURIComponent(options.container)}`
  if (options?.labelSelector) endpoint += `&labelSelector=${encodeURIComponent(options.labelSelector)}`
  return apiClient.get<PodMetrics>(endpoint)
}

export function usePodMetrics(
  namespace: string,
  podName: string,
  duration: string,
  options?: {
    container?: string
    refreshInterval?: number
    labelSelector?: string
    enabled?: boolean
  }
) {
  return useQuery({
    queryKey: computed(() => [
      'pod-metrics',
      namespace,
      podName,
      duration,
      options?.container,
      options?.labelSelector,
    ]),
    queryFn: () =>
      fetchPodMetrics(namespace, podName, duration, {
        container: options?.container,
        labelSelector: options?.labelSelector,
      }),
    enabled: (options?.enabled ?? true) && !!namespace && !!podName,
    staleTime: 10_000,
    refetchInterval: options?.refreshInterval ?? 30_000,
    retry: 0,
    placeholderData: (prev) => prev,
  })
}

