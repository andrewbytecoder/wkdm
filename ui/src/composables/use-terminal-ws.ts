import { computed, onUnmounted, ref, watchEffect, type MaybeRefOrGetter, toValue } from 'vue'

import { getWebSocketUrl } from '@/lib/subpath'

export type TerminalWsMessage =
  | { type: 'stdin'; data: string }
  | { type: 'resize'; cols: number; rows: number }
  | { type: 'ping' }

type TerminalWsIncoming =
  | { type: 'stdout' | 'stderr' | 'info' | 'connected' | 'error'; data: string }
  | { type: 'pong' }
  | { type: string; data?: string }

export type TerminalWsState = {
  isConnected: boolean
  isConnecting: boolean
  error: Error | null
  uploadSpeed: number
  downloadSpeed: number
}

export function useTerminalWebSocket(
  path: MaybeRefOrGetter<string>,
  options?: { enabled?: boolean; pingInterval?: number }
) {
  const isConnected = ref(false)
  const isConnecting = ref(false)
  const error = ref<Error | null>(null)
  const uploadSpeed = ref(0)
  const downloadSpeed = ref(0)

  const ws = ref<WebSocket | null>(null)
  const pingTimer = ref<number | null>(null)
  const speedTimer = ref<number | null>(null)
  const stats = ref({ lastReset: Date.now(), up: 0, down: 0 })

  const cleanup = () => {
    if (pingTimer.value) {
      clearInterval(pingTimer.value)
      pingTimer.value = null
    }
    if (speedTimer.value) {
      clearInterval(speedTimer.value)
      speedTimer.value = null
    }
    if (ws.value) {
      try {
        ws.value.close()
      } catch {
        // ignore
      }
      ws.value = null
    }
    isConnected.value = false
    isConnecting.value = false
  }

  const send = (msg: TerminalWsMessage | string) => {
    if (!ws.value || ws.value.readyState !== WebSocket.OPEN) return false
    const data = typeof msg === 'string' ? msg : JSON.stringify(msg)
    ws.value.send(data)
    stats.value.up += new Blob([data]).size
    return true
  }

  const connect = () => {
    cleanup()
    const p = toValue(path)
    if (!p) return
    if (options?.enabled === false) return
    const url = getWebSocketUrl(p)
    isConnecting.value = true
    error.value = null

    const socket = new WebSocket(url)
    ws.value = socket

    socket.onopen = () => {
      isConnected.value = true
      isConnecting.value = false
      stats.value = { lastReset: Date.now(), up: 0, down: 0 }
      uploadSpeed.value = 0
      downloadSpeed.value = 0

      speedTimer.value = window.setInterval(() => {
        const now = Date.now()
        const diff = (now - stats.value.lastReset) / 1000
        if (diff <= 0) return
        uploadSpeed.value = stats.value.up / diff
        downloadSpeed.value = stats.value.down / diff
        if (diff >= 3) {
          stats.value.lastReset = now
          stats.value.up = 0
          stats.value.down = 0
        }
      }, 500)

      const pingInterval = options?.pingInterval ?? 30_000
      pingTimer.value = window.setInterval(() => {
        send({ type: 'ping' })
      }, pingInterval)
    }

    socket.onmessage = (evt) => {
      stats.value.down += new Blob([evt.data]).size
    }

    socket.onerror = () => {
      error.value = new Error('WebSocket connection error')
      isConnecting.value = false
      isConnected.value = false
    }

    socket.onclose = () => {
      isConnected.value = false
      isConnecting.value = false
    }
  }

  watchEffect(() => {
    const p = toValue(path)
    if (options?.enabled === false) {
      cleanup()
      return
    }
    if (!p) {
      cleanup()
      return
    }
    connect()
  })

  onUnmounted(() => cleanup())

  return {
    ws: computed(() => ws.value),
    state: computed<TerminalWsState>(() => ({
      isConnected: isConnected.value,
      isConnecting: isConnecting.value,
      error: error.value,
      uploadSpeed: uploadSpeed.value,
      downloadSpeed: downloadSpeed.value,
    })),
    send,
    reconnect: connect,
    disconnect: cleanup,
    parseIncoming: (evt: MessageEvent<string>): TerminalWsIncoming => {
      try {
        return JSON.parse(evt.data) as TerminalWsIncoming
      } catch {
        return { type: 'stdout', data: evt.data }
      }
    },
  }
}

