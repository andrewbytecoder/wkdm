import { computed, ref } from 'vue'

import { trackEvent } from '@/lib/analytics'
import { getCurrentAnalyticsPageKey } from '@/lib/analytics-route'

export function useTerminalState() {
  const isOpen = ref(false)
  const isMinimized = ref(false)

  const openTerminal = (entry: string = 'button') => {
    if (!isOpen.value) {
      trackEvent('kubectl_terminal_open', {
        runtime: 'desktop',
        entry,
        page: getCurrentAnalyticsPageKey(),
      })
    }
    isOpen.value = true
    isMinimized.value = false
  }

  const closeTerminal = () => {
    isOpen.value = false
    isMinimized.value = false
  }

  const minimizeTerminal = () => {
    isMinimized.value = true
  }

  const toggleTerminal = (entry: string = 'button') => {
    if (!isOpen.value) {
      openTerminal(entry)
      return
    }
    if (isMinimized.value) {
      isMinimized.value = false
      return
    }
    minimizeTerminal()
  }

  return {
    isOpen: computed(() => isOpen.value),
    isMinimized: computed(() => isMinimized.value),
    openTerminal,
    closeTerminal,
    minimizeTerminal,
    toggleTerminal,
  }
}

