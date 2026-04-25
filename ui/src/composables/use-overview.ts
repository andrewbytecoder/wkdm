import { useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

export type OverviewData = {
  totalNodes: number
  readyNodes: number
  totalPods: number
  runningPods: number
  totalNamespaces: number
  totalServices: number
  prometheusEnabled: boolean
  resource: {
    cpu: { allocatable: number; requested: number; limited: number } // millicores
    mem: { allocatable: number; requested: number; limited: number } // milli-bytes
  }
}

export function useOverview() {
  return useQuery({
    queryKey: ['overview'],
    queryFn: () => apiClient.get<OverviewData>('/api/v1/overview'),
    staleTime: 15_000,
    refetchInterval: 30_000,
    placeholderData: (prev) => prev,
  })
}

