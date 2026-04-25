import { useMutation } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

export function useCordonNode() {
  return useMutation({
    mutationFn: async (nodeName: string) => apiClient.post(`/nodes/_all/${nodeName}/cordon`),
  })
}

export function useUncordonNode() {
  return useMutation({
    mutationFn: async (nodeName: string) => apiClient.post(`/nodes/_all/${nodeName}/uncordon`),
  })
}

export function useDrainNode() {
  return useMutation({
    mutationFn: async (args: {
      nodeName: string
      force: boolean
      gracePeriod: number
      deleteLocalData: boolean
      ignoreDaemonsets: boolean
    }) =>
      apiClient.post(`/nodes/_all/${args.nodeName}/drain`, {
        force: args.force,
        gracePeriod: args.gracePeriod,
        deleteLocalData: args.deleteLocalData,
        ignoreDaemonsets: args.ignoreDaemonsets,
      }),
  })
}

export function useTaintNode() {
  return useMutation({
    mutationFn: async (args: {
      nodeName: string
      key: string
      value: string
      effect: 'NoSchedule' | 'PreferNoSchedule' | 'NoExecute'
    }) => apiClient.post(`/nodes/_all/${args.nodeName}/taint`, args),
  })
}

export function useUntaintNode() {
  return useMutation({
    mutationFn: async (args: { nodeName: string; key: string }) =>
      apiClient.post(`/nodes/_all/${args.nodeName}/untaint`, { key: args.key }),
  })
}

