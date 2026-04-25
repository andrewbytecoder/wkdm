import { computed } from 'vue'
import { useMutation, useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

export interface VersionInfo {
  version: string
  buildDate: string
  commitId: string
  hasNewVersion: boolean
  releaseUrl: string
}

export interface UpdateCheckInfo {
  currentVersion: string
  latestVersion: string
  comparison: 'update_available' | 'up_to_date' | 'local_newer' | 'uncomparable'
  hasNewVersion: boolean
  releaseUrl: string
  releaseNotes: string
  publishedAt: string
  ignored: boolean
  assetAvailable: boolean
  asset?: {
    name: string
    downloadUrl: string
    contentType?: string
    size?: number
  }
  checkedAt: string
}

async function fetchVersionInfo(): Promise<VersionInfo> {
  return apiClient.get<VersionInfo>('/version')
}

async function checkVersionUpdate(force: boolean): Promise<UpdateCheckInfo> {
  return apiClient.post<UpdateCheckInfo>('/version/check-update', { force })
}

export function useVersionInfo() {
  return useQuery({
    queryKey: ['version-info'],
    queryFn: fetchVersionInfo,
    staleTime: 1000 * 60 * 60,
  })
}

export function useCheckVersionUpdate() {
  const mutation = useMutation({
    mutationFn: (force: boolean) => checkVersionUpdate(force),
  })

  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
    data: computed(() => mutation.data.value),
  }
}

