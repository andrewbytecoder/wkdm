import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  DESKTOP_NAVIGATE_BACK_EVENT,
  DESKTOP_NAVIGATE_FORWARD_EVENT,
  DESKTOP_WINDOW_NAME_CHANGE_EVENT,
  getDesktopWindowName,
  syncDesktopNavigationState,
} from '@/lib/desktop'
import { useRuntime } from './use-runtime'

type NavigationEntry = {
  key: string
  pathname: string
  search: string
  hash: string
}

type NavigationState = {
  entries: NavigationEntry[]
  index: number
}

function isShortcutTargetExcluded(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], .monaco-editor, [data-page-find-ignore="true"]'
    )
  )
}

function isMainDesktopWindowName(windowName: string) {
  return windowName === 'main'
}

function canHandleDesktopNavigation(windowName: string) {
  return windowName === '' || isMainDesktopWindowName(windowName)
}

function toEntry(route: ReturnType<typeof useRoute>): NavigationEntry {
  return {
    key: String(route.fullPath),
    pathname: route.path,
    search: route.fullPath.includes('?') ? `?${route.fullPath.split('?')[1]}` : '',
    hash: route.hash || '',
  }
}

function sameEntry(left: NavigationEntry, right: NavigationEntry) {
  return (
    left.key === right.key &&
    left.pathname === right.pathname &&
    left.search === right.search &&
    left.hash === right.hash
  )
}

export function useNavigationState() {
  const router = useRouter()
  const route = useRoute()
  const { isDesktop } = useRuntime()

  const windowName = ref(getDesktopWindowName())
  const state = ref<NavigationState>({
    entries: [toEntry(route)],
    index: 0,
  })

  const canGoBack = computed(() => state.value.index > 0)
  const canGoForward = computed(
    () => state.value.index < state.value.entries.length - 1
  )
  const isMainDesktopWindow = computed(
    () => isDesktop.value && isMainDesktopWindowName(windowName.value)
  )

  const updateOnRoute = () => {
    const nextEntry = toEntry(route)
    const previous = state.value

    const existingIndex = previous.entries.findIndex((e) => e.key === nextEntry.key)
    if (existingIndex >= 0) {
      if (sameEntry(previous.entries[existingIndex], nextEntry)) {
        state.value = { entries: previous.entries, index: existingIndex }
      } else {
        const nextEntries = [...previous.entries]
        nextEntries[existingIndex] = nextEntry
        state.value = { entries: nextEntries, index: existingIndex }
      }
      return
    }

    // treat as PUSH
    const nextEntries = previous.entries
      .slice(0, previous.index + 1)
      .filter((e) => e.key !== nextEntry.key)
    nextEntries.push(nextEntry)
    state.value = { entries: nextEntries, index: nextEntries.length - 1 }
  }

  watch(
    () => route.fullPath,
    () => updateOnRoute(),
    { immediate: true }
  )

  const goBack = () => {
    if (!canGoBack.value) return
    router.go(-1)
  }

  const goForward = () => {
    if (!canGoForward.value) return
    router.go(1)
  }

  onMounted(() => {
    const syncWindowName = () => {
      windowName.value = getDesktopWindowName()
    }

    if (isDesktop.value) {
      syncWindowName()
      window.addEventListener(DESKTOP_WINDOW_NAME_CHANGE_EVENT, syncWindowName)
    }

    const handleBack = () => {
      if (!canHandleDesktopNavigation(getDesktopWindowName())) return
      goBack()
    }
    const handleForward = () => {
      if (!canHandleDesktopNavigation(getDesktopWindowName())) return
      goForward()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isShortcutTargetExcluded(event.target)) return
      if (!canHandleDesktopNavigation(getDesktopWindowName())) return

      const isMacBack =
        event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        (event.key === '[' || event.code === 'BracketLeft')
      if (isMacBack) {
        event.preventDefault()
        goBack()
        return
      }

      const isMacForward =
        event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        (event.key === ']' || event.code === 'BracketRight')
      if (isMacForward) {
        event.preventDefault()
        goForward()
        return
      }

      const isNonMacBack =
        event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        (event.key === 'ArrowLeft' || event.code === 'ArrowLeft')
      if (isNonMacBack) {
        event.preventDefault()
        goBack()
        return
      }

      const isNonMacForward =
        event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        (event.key === 'ArrowRight' || event.code === 'ArrowRight')
      if (isNonMacForward) {
        event.preventDefault()
        goForward()
      }
    }

    if (isDesktop.value) {
      window.addEventListener(DESKTOP_NAVIGATE_BACK_EVENT, handleBack)
      window.addEventListener(DESKTOP_NAVIGATE_FORWARD_EVENT, handleForward)
      document.addEventListener('keydown', handleKeyDown)
    }

    const stop = watch(
      () => [canGoBack.value, canGoForward.value, isMainDesktopWindow.value] as const,
      ([back, forward, main]) => {
        if (!main) return
        void syncDesktopNavigationState({
          windowName: 'main',
          canGoBack: back,
          canGoForward: forward,
        }).catch((error) => {
          console.error('Failed to sync desktop navigation state:', error)
        })
      }
    )

    onUnmounted(() => {
      stop()
      window.removeEventListener(DESKTOP_WINDOW_NAME_CHANGE_EVENT, syncWindowName)
      window.removeEventListener(DESKTOP_NAVIGATE_BACK_EVENT, handleBack)
      window.removeEventListener(DESKTOP_NAVIGATE_FORWARD_EVENT, handleForward)
      document.removeEventListener('keydown', handleKeyDown)
    })
  })

  return {
    canGoBack,
    canGoForward,
    goBack,
    goForward,
  }
}

