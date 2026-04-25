import { computed } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

export interface GeneralSetting {
  aiAgentEnabled: boolean
  aiProvider: 'openai' | 'anthropic'
  aiModel: string
  aiApiKey: string
  aiApiKeyConfigured: boolean
  aiBaseUrl: string
  aiMaxTokens: number
  aiChatHistorySessionLimit: number
  aiChatOpenMode: 'overlay' | 'sidecar'
  kubectlEnabled: boolean
  kubectlImage: string
  nodeTerminalImage: string
  enableAnalytics: boolean
  enableVersionCheck: boolean
}

export interface GeneralSettingUpdateRequest {
  aiAgentEnabled?: boolean
  aiProvider?: 'openai' | 'anthropic'
  aiModel?: string
  aiApiKey?: string
  aiBaseUrl?: string
  aiMaxTokens?: number
  aiChatHistorySessionLimit?: number
  aiChatOpenMode?: 'overlay' | 'sidecar'
  kubectlEnabled?: boolean
  kubectlImage?: string
  nodeTerminalImage?: string
  enableAnalytics?: boolean
  enableVersionCheck?: boolean
}

async function fetchGeneralSetting(): Promise<GeneralSetting> {
  return apiClient.get<GeneralSetting>('/settings/general')
}

async function updateGeneralSetting(payload: GeneralSettingUpdateRequest): Promise<GeneralSetting> {
  return apiClient.put<GeneralSetting>('/settings/general', payload)
}

export function useGeneralSetting(options?: { enabled?: boolean; staleTime?: number }) {
  return useQuery({
    queryKey: ['general-setting'],
    queryFn: fetchGeneralSetting,
    enabled: options?.enabled ?? true,
    staleTime: options?.staleTime ?? 30_000,
  })
}

export function useUpdateGeneralSetting() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (payload: GeneralSettingUpdateRequest) => updateGeneralSetting(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(['general-setting'], data)
      void queryClient.invalidateQueries({ queryKey: ['ai-status'] })
    },
  })

  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

