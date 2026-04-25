import { computed } from 'vue'
import { useMutation, useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

export type ResourceType = string

export interface ApplyResourceResponse {
  message: string
  kind: string
  name: string
  namespace?: string
}

export async function fetchResources<T>(
  resource: string,
  namespace?: string,
  opts?: {
    limit?: number
    continueToken?: string
    labelSelector?: string
    fieldSelector?: string
    reduce?: boolean
  }
): Promise<T> {
  let endpoint = namespace ? `/${resource}/${namespace}` : `/${resource}`
  const params = new URLSearchParams()
  if (opts?.limit) params.append('limit', String(opts.limit))
  if (opts?.continueToken) params.append('continue', opts.continueToken)
  if (opts?.labelSelector) params.append('labelSelector', opts.labelSelector)
  if (opts?.fieldSelector) params.append('fieldSelector', opts.fieldSelector)
  if (opts?.reduce) params.append('reduce', 'true')
  if (params.toString()) endpoint += `?${params.toString()}`
  return apiClient.get<T>(endpoint)
}

export async function fetchResource<T>(resource: string, name: string, namespace?: string): Promise<T> {
  const endpoint = namespace ? `/${resource}/${namespace}/${name}` : `/${resource}/${name}`
  return apiClient.get<T>(endpoint)
}

export async function fetchDescribe(resourceType: string, name: string, namespace?: string): Promise<{ result: string }> {
  const endpoint = `/${resourceType}/${namespace ?? '_all'}/${name}/describe`
  return apiClient.get<{ result: string }>(endpoint)
}

export async function updateResource<T>(resource: string, name: string, namespace: string | undefined, body: T): Promise<void> {
  const endpoint = `/${resource}/${namespace || '_all'}/${name}`
  await apiClient.put(endpoint, body)
}

export async function deleteResource(resource: string, name: string, namespace: string | undefined, opts?: { force?: boolean; wait?: boolean }): Promise<void> {
  const params = new URLSearchParams()
  if (opts?.force) params.append('force', 'true')
  if (opts?.wait === false) params.append('wait', 'false')
  const endpoint = `/${resource}/${namespace || '_all'}/${name}?${params.toString()}`
  await apiClient.delete(endpoint)
}

export async function applyResourceYaml(yaml: string): Promise<ApplyResourceResponse> {
  return apiClient.post<ApplyResourceResponse>('/resources/apply', { yaml })
}

export async function fetchResourceHistory(resourceType: string, namespace: string, name: string, page = 1, pageSize = 10) {
  const endpoint = `/${resourceType}/${namespace}/${name}/history?page=${page}&pageSize=${pageSize}`
  return apiClient.get<any>(endpoint)
}

export function useResourcesList<T>(
  resource: string,
  namespace?: string,
  opts?: { reduce?: boolean; labelSelector?: string; fieldSelector?: string; enabled?: boolean }
) {
  return useQuery({
    queryKey: ['resources', resource, namespace || '_all', opts?.reduce ?? true, opts?.labelSelector || '', opts?.fieldSelector || ''],
    queryFn: () => fetchResources<T>(resource, namespace || '_all', { reduce: opts?.reduce ?? true, labelSelector: opts?.labelSelector, fieldSelector: opts?.fieldSelector }),
    enabled: opts?.enabled ?? true,
    staleTime: 1000,
  })
}

export function useResourcesEvents(resource: string, name: string, namespace?: string) {
  return useQuery({
    queryKey: ['resource-events', resource, namespace || '_all', name],
    queryFn: () => {
      const endpoint =
        '/events/resources?' +
        new URLSearchParams({
          resource,
          name,
          namespace: namespace || '',
        }).toString()
      return apiClient.get<{ items: any[] }>(endpoint)
    },
    select: (data) => data.items,
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  })
}

export function useResourceDetail<T>(resource: string, name: string, namespace?: string, options?: { enabled?: boolean; staleTime?: number }) {
  return useQuery({
    queryKey: ['resource', resource, namespace || '_all', name],
    queryFn: () => fetchResource<T>(resource, name, namespace || '_all'),
    enabled: (options?.enabled ?? true) && !!name,
    staleTime: options?.staleTime ?? 1000,
  })
}

export function useDescribeResource(resourceType: string, name: string, namespace?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['describe', resourceType, namespace || '_all', name],
    queryFn: () => fetchDescribe(resourceType, name, namespace),
    enabled: (options?.enabled ?? true) && !!name,
    staleTime: 0,
    retry: 0,
  })
}

export function useUpdateResource() {
  const mutation = useMutation({
    mutationFn: ({ resource, name, namespace, body }: { resource: string; name: string; namespace?: string; body: any }) =>
      updateResource(resource, name, namespace, body),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

export function useDeleteResource() {
  const mutation = useMutation({
    mutationFn: ({ resource, name, namespace }: { resource: string; name: string; namespace?: string }) =>
      deleteResource(resource, name, namespace),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

