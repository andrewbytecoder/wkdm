import { computed, ref, watchEffect } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'

import { withSubPath } from '@/lib/subpath'

export type Cluster = {
  name: string
  isDefault?: boolean
}

const RECENT_CLUSTERS_STORAGE_KEY = 'recent-clusters'

export function useClusters() {
  return useQuery<Cluster[]>({
    queryKey: ['clusters'],
    queryFn: async () => {
      const response = await fetch(withSubPath('/api/v1/clusters'), {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })

      if (response.status === 403) {
        const redirectUrl = response.headers.get('Location')
        if (redirectUrl) {
          window.location.href = redirectUrl
        }
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(`${(errorData as any).error || response.status}`)
      }

      return response.json() as Promise<Cluster[]>
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useCurrentCluster() {
  const queryClient = useQueryClient()
  const currentCluster = ref<string | null>(window.localStorage.getItem('current-cluster'))
  const isSwitching = ref(false)

  const setCookie = (cluster: string | null) => {
    if (cluster) {
      document.cookie = `x-cluster-name=${cluster}; path=/`
      return
    }
    document.cookie = 'x-cluster-name=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  }

  const saveRecentCluster = (clusterName: string) => {
    const recentClusters = JSON.parse(
      window.localStorage.getItem(RECENT_CLUSTERS_STORAGE_KEY) || '[]'
    ) as string[]
    const nextRecentClusters = [clusterName, ...recentClusters.filter((n) => n !== clusterName)].slice(
      0,
      8
    )
    window.localStorage.setItem(RECENT_CLUSTERS_STORAGE_KEY, JSON.stringify(nextRecentClusters))
  }

  watchEffect(() => {
    setCookie(currentCluster.value)
  })

  const setCurrentCluster = async (clusterName: string) => {
    if (clusterName === currentCluster.value || isSwitching.value) {
      return
    }
    isSwitching.value = true
    currentCluster.value = clusterName
    window.localStorage.setItem('current-cluster', clusterName)
    saveRecentCluster(clusterName)
    setCookie(clusterName)

    await queryClient.invalidateQueries({
      predicate: (query) => {
        const key = query.queryKey[0] as string
        return !['user', 'auth', 'clusters'].includes(key)
      },
    })

    isSwitching.value = false
  }

  return {
    currentCluster: computed(() => currentCluster.value),
    isSwitching: computed(() => isSwitching.value),
    setCurrentCluster,
  }
}

