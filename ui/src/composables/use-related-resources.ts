import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'

import type { RelatedResources, ResourceType } from '@/types/api'
import { apiClient } from '@/lib/api-client'

export async function getRelatedResources(
  resource: ResourceType,
  name: string,
  namespace?: string
) {
  return apiClient.get<RelatedResources[]>(
    `/${resource}/${namespace ? namespace : '_all'}/${name}/related`
  )
}

export function useRelatedResources(
  resource: ResourceType,
  name: string,
  namespace?: string
) {
  return useQuery({
    queryKey: computed(() => ['related-resources', resource, name, namespace]),
    queryFn: () => getRelatedResources(resource, name, namespace),
    staleTime: 60 * 1000,
    retry: 0,
    placeholderData: (prev) => prev,
  })
}

