import { computed, ref } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import {
  applyDesktopUpdate,
  cancelDesktopUpdateDownload,
  checkDesktopUpdate,
  clearIgnoredDesktopUpdate,
  getDesktopUpdateState,
  ignoreDesktopUpdate,
  retryDesktopUpdateDownload,
  startDesktopUpdateDownload,
  type DesktopUpdateCheckInfo,
  type DesktopUpdateState,
} from '@/lib/desktop'

export const desktopUpdateStateKey = ['desktop-update-state'] as const

type DesktopUpdateStateData = {
  ignoredVersion: string
  lastCheck?: DesktopUpdateCheckInfo
  download?: DesktopUpdateState['download']
  readyToApply?: DesktopUpdateState['readyToApply']
}

async function readDesktopUpdateState(): Promise<DesktopUpdateStateData> {
  const state = await getDesktopUpdateState()
  return {
    ignoredVersion: state?.ignoredVersion || '',
    lastCheck: state?.lastCheck || undefined,
    download: state?.download,
    readyToApply: state?.readyToApply,
  }
}

export function useDesktopUpdate() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: desktopUpdateStateKey,
    queryFn: readDesktopUpdateState,
    staleTime: 60_000,
  })

  const showUpdateBadge = computed(() => {
    const r = query.data.value?.lastCheck
    return r?.comparison === 'update_available' && !r.ignored
  })

  const isChecking = ref(false)

  const checkMutation = useMutation({
    mutationFn: async (force: boolean) => checkDesktopUpdate(force),
    onSuccess: (result) => {
      if (!result) return
      queryClient.setQueryData(desktopUpdateStateKey, (prev: DesktopUpdateStateData | undefined) => ({
        ignoredVersion: prev?.ignoredVersion || '',
        lastCheck: result,
        download: prev?.download,
        readyToApply: prev?.readyToApply,
      }))
    },
  })

  const ignoreMutation = useMutation({
    mutationFn: async (version: string) => ignoreDesktopUpdate(version),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: desktopUpdateStateKey }),
  })

  const clearIgnoreMutation = useMutation({
    mutationFn: async () => clearIgnoredDesktopUpdate(),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: desktopUpdateStateKey }),
  })

  const startDownloadMutation = useMutation({
    mutationFn: async (version: string) => startDesktopUpdateDownload(version),
    onSuccess: (state) => {
      if (!state) return
      void queryClient.setQueryData(desktopUpdateStateKey, {
        ignoredVersion: state.ignoredVersion || '',
        lastCheck: state.lastCheck,
        download: state.download,
        readyToApply: state.readyToApply,
      })
    },
  })

  const retryDownloadMutation = useMutation({
    mutationFn: async () => retryDesktopUpdateDownload(),
    onSuccess: (state) => {
      if (!state) return
      void queryClient.setQueryData(desktopUpdateStateKey, {
        ignoredVersion: state.ignoredVersion || '',
        lastCheck: state.lastCheck,
        download: state.download,
        readyToApply: state.readyToApply,
      })
    },
  })

  const cancelDownloadMutation = useMutation({
    mutationFn: async () => cancelDesktopUpdateDownload(),
    onSuccess: (state) => {
      if (!state) return
      void queryClient.setQueryData(desktopUpdateStateKey, {
        ignoredVersion: state.ignoredVersion || '',
        lastCheck: state.lastCheck,
        download: state.download,
        readyToApply: state.readyToApply,
      })
    },
  })

  const applyMutation = useMutation({
    mutationFn: async () => applyDesktopUpdate(),
  })

  return {
    state: query.data,
    isLoading: computed(() => query.isLoading.value),
    showUpdateBadge,
    check: async (force = true) => {
      isChecking.value = true
      try {
        await checkMutation.mutateAsync(force)
        await queryClient.invalidateQueries({ queryKey: desktopUpdateStateKey })
      } finally {
        isChecking.value = false
      }
    },
    ignore: (version: string) => ignoreMutation.mutateAsync(version),
    clearIgnore: () => clearIgnoreMutation.mutateAsync(),
    startDownload: (version: string) => startDownloadMutation.mutateAsync(version),
    retryDownload: () => retryDownloadMutation.mutateAsync(),
    cancelDownload: () => cancelDownloadMutation.mutateAsync(),
    applyUpdate: () => applyMutation.mutateAsync(),
    isChecking: computed(() => isChecking.value || checkMutation.isPending.value),
    isIgnoring: computed(() => ignoreMutation.isPending.value),
    isClearingIgnore: computed(() => clearIgnoreMutation.isPending.value),
    isStartingDownload: computed(() => startDownloadMutation.isPending.value),
    isRetryingDownload: computed(() => retryDownloadMutation.isPending.value),
    isCancellingDownload: computed(() => cancelDownloadMutation.isPending.value),
    isApplyingUpdate: computed(() => applyMutation.isPending.value),
  }
}

