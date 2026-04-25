import { useMutation } from '@tanstack/vue-query'

import type { ApplyResourceResponse } from './use-k8s-resources'
import { apiClient } from '@/lib/api-client'

export function useApplyResource() {
  return useMutation({
    mutationFn: async (yaml: string) => {
      return apiClient.post<ApplyResourceResponse>('/resources/apply', { yaml })
    },
  })
}

