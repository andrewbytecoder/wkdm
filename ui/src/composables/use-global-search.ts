import { computed, onMounted, onUnmounted, ref } from 'vue'

export type GlobalSearchMode = 'all' | 'cluster'

export function useGlobalSearch() {
  const isOpen = ref(false)
  const mode = ref<GlobalSearchMode>('all')

  const openSearch = (nextMode: GlobalSearchMode = 'all') => {
    mode.value = nextMode
    isOpen.value = true
  }

  const closeSearch = () => {
    isOpen.value = false
    mode.value = 'all'
  }

  const toggleSearch = (nextMode: GlobalSearchMode = 'all') => {
    mode.value = nextMode
    isOpen.value = !isOpen.value
  }

  onMounted(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + Shift + K: cluster switcher
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch('cluster')
        return
      }

      // Cmd/Ctrl + K: global search
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch('all')
        return
      }

      // Esc: close
      if (e.key === 'Escape' && isOpen.value) {
        closeSearch()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    onUnmounted(() => document.removeEventListener('keydown', handleKeyDown))
  })

  return {
    isOpen: computed(() => isOpen.value),
    mode: computed(() => mode.value),
    openSearch,
    closeSearch,
    toggleSearch,
  }
}

