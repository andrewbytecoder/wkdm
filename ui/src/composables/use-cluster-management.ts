import { computed } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { apiClient, APIError } from '@/lib/api-client'

export interface Cluster {
  id: number
  name: string
  description?: string
  config?: string
  prometheusURL?: string
  inCluster?: boolean
  enabled?: boolean
  isDefault?: boolean
  version?: string
  error?: string
}

export interface ClusterCreateRequest {
  name: string
  description?: string
  config?: string
  prometheusURL?: string
  inCluster?: boolean
  isDefault?: boolean
}

export interface ClusterUpdateRequest extends ClusterCreateRequest {
  enabled?: boolean
}

export interface ClusterConnectionTestResponse {
  message: string
  version?: string
}

const clusterManagementQueryKey = ['cluster-management-list'] as const

const clusterConnectionTestTimeoutMs = 15_000

async function fetchClusterList(): Promise<Cluster[]> {
  return apiClient.get<Cluster[]>('/admin/clusters/')
}

async function createCluster(payload: ClusterCreateRequest): Promise<{ id: number; message: string }> {
  return apiClient.post<{ id: number; message: string }>('/admin/clusters/', payload)
}

async function updateCluster(
  id: number,
  payload: ClusterUpdateRequest
): Promise<{ message: string }> {
  return apiClient.put<{ message: string }>(`/admin/clusters/${id}`, payload)
}

async function deleteCluster(id: number): Promise<{ message: string }> {
  return apiClient.delete<{ message: string }>(`/admin/clusters/${id}`)
}

async function testClusterConnection(
  payload: ClusterCreateRequest
): Promise<ClusterConnectionTestResponse> {
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), clusterConnectionTestTimeoutMs)
  try {
    return await apiClient.post<ClusterConnectionTestResponse>('/admin/clusters/test', payload, {
      signal: controller.signal,
    })
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      (error as any).name === 'AbortError'
    ) {
      throw new APIError(
        `Connection test timed out after ${clusterConnectionTestTimeoutMs / 1000} seconds.`,
        { code: 'CLUSTER_CONNECTION_TIMEOUT' }
      )
    }
    throw error
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}

export function useClusterList() {
  return useQuery({
    queryKey: clusterManagementQueryKey,
    queryFn: fetchClusterList,
    staleTime: 30_000,
  })
}

export function useInvalidateClusterManagement() {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: clusterManagementQueryKey })
    // Also refresh runtime clusters list used for switching.
    await queryClient.invalidateQueries({ queryKey: ['clusters'] })
  }
}

export function useCreateCluster() {
  const invalidate = useInvalidateClusterManagement()
  const mutation = useMutation({
    mutationFn: (payload: ClusterCreateRequest) => createCluster(payload),
    onSuccess: async () => invalidate(),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

export function useUpdateCluster() {
  const invalidate = useInvalidateClusterManagement()
  const mutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: ClusterUpdateRequest }) => updateCluster(id, data),
    onSuccess: async () => invalidate(),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

export function useDeleteCluster() {
  const invalidate = useInvalidateClusterManagement()
  const mutation = useMutation({
    mutationFn: (id: number) => deleteCluster(id),
    onSuccess: async () => invalidate(),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

export function useTestClusterConnection() {
  const mutation = useMutation({
    mutationFn: (payload: ClusterCreateRequest) => testClusterConnection(payload),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
    data: computed(() => mutation.data.value),
  }
}

