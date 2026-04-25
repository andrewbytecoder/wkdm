import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'

import type { ResourceHistoryResponse } from '@/types/api'
import { apiClient } from '@/lib/api-client'

export async function fetchResourceHistory(
  resourceType: string,
  namespace: string,
  name: string,
  page = 1,
  pageSize = 10
): Promise<ResourceHistoryResponse> {
  const endpoint = `/${resourceType}/${namespace}/${name}/history?page=${page}&pageSize=${pageSize}`
  return apiClient.get<ResourceHistoryResponse>(endpoint)
}

export function useResourceHistory(
  resourceType: string,
  namespace: string,
  name: string,
  page = 1,
  pageSize = 10
) {
  return useQuery({
    queryKey: computed(() => ['resource-history', resourceType, namespace, name, page, pageSize]),
    queryFn: () => fetchResourceHistory(resourceType, namespace, name, page, pageSize),
    staleTime: 30_000,
    retry: 0,
    placeholderData: (prev) => prev,
  })
}

