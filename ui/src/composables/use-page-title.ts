import { onMounted, onUnmounted, watchEffect } from 'vue'

export function usePageTitle(title: string) {
  let previousTitle = ''

  onMounted(() => {
    previousTitle = document.title
  })

  watchEffect(() => {
    if (title) document.title = `${title} - Kite`
  })

  onUnmounted(() => {
    document.title = previousTitle
  })
}

