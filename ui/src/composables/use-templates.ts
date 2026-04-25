import { computed } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

export interface ResourceTemplate {
  ID: number
  name: string
  description: string
  yaml: string
}

async function fetchTemplates(): Promise<ResourceTemplate[]> {
  return apiClient.get<ResourceTemplate[]>('/templates/')
}

async function createTemplate(data: Omit<ResourceTemplate, 'ID'>): Promise<ResourceTemplate> {
  return apiClient.post<ResourceTemplate>('/admin/templates/', data)
}

async function updateTemplate(id: number, data: Partial<ResourceTemplate>): Promise<ResourceTemplate> {
  return apiClient.put<ResourceTemplate>(`/admin/templates/${id}`, data)
}

async function deleteTemplate(id: number): Promise<void> {
  await apiClient.delete(`/admin/templates/${id}`)
}

export function useTemplates(options?: { staleTime?: number }) {
  return useQuery({
    queryKey: ['templates'],
    queryFn: fetchTemplates,
    staleTime: options?.staleTime ?? 30_000,
  })
}

export function useCreateTemplate() {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: (data: Omit<ResourceTemplate, 'ID'>) => createTemplate(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['templates'] }),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

export function useUpdateTemplate() {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ResourceTemplate> }) =>
      updateTemplate(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['templates'] }),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

export function useDeleteTemplate() {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: (id: number) => deleteTemplate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['templates'] }),
  })
  return {
    mutateAsync: mutation.mutateAsync,
    isPending: computed(() => mutation.isPending.value),
    error: computed(() => mutation.error.value),
  }
}

