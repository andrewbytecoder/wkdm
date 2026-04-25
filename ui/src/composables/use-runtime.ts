import { computed, onMounted, ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'

import {
  checkDesktopUpdate,
  DESKTOP_LOCAL_RUNTIME,
  getDesktopStatus,
  getDesktopUpdateState,
} from '@/lib/desktop'

export function useRuntime() {
  const queryClient = useQueryClient()
  const isDesktop = ref(false)
  const isReady = ref(false)

  onMounted(() => {
    let active = true

    void getDesktopStatus()
      .then((status) => {
        if (!active) return
        const enabled = status.enabled && status.runtime === DESKTOP_LOCAL_RUNTIME
        isDesktop.value = enabled
        isReady.value = true

        if (!enabled) return

        void checkDesktopUpdate(false)
          .then(() => getDesktopUpdateState())
          .then((updateState) => {
            if (!active || !updateState) return
            queryClient.setQueryData(['desktop-update-state'], {
              ignoredVersion: updateState.ignoredVersion || '',
              lastCheck: updateState.lastCheck,
              download: updateState.download,
              readyToApply: updateState.readyToApply,
            })
          })
          .catch(() => undefined)
      })
      .catch(() => {
        if (!active) return
        isDesktop.value = false
        isReady.value = true
      })

    return () => {
      active = false
    }
  })

  return {
    isDesktop: computed(() => isDesktop.value),
    isReady: computed(() => isReady.value),
  }
}

