<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NSpace, useMessage } from 'naive-ui'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { Terminal as XTerm } from '@xterm/xterm'

import '@xterm/xterm/css/xterm.css'

import { TERMINAL_THEMES, type TerminalTheme } from '@/types/themes'
import { useTerminalWebSocket } from '../composables/use-terminal-ws'

const props = withDefaults(
  defineProps<{
    nodeName: string
    embedded?: boolean
  }>(),
  { embedded: false }
)

const { t } = useI18n()
const message = useMessage()

const terminalTheme = ref<TerminalTheme>(
  ((window.localStorage.getItem('terminal-theme') as TerminalTheme) || 'classic')
)
watch(terminalTheme, (v) => window.localStorage.setItem('terminal-theme', v))

const fontSize = ref<number>(() => {
  const saved = window.localStorage.getItem('log-viewer-font-size')
  return saved ? parseInt(saved, 10) : 14
})()
watch(fontSize, (v) => window.localStorage.setItem('log-viewer-font-size', String(v)))

const cursorStyle = ref<'block' | 'underline' | 'bar'>(
  ((window.localStorage.getItem('terminal-cursor-style') as any) || 'bar')
)
watch(cursorStyle, (v) => window.localStorage.setItem('terminal-cursor-style', v))

const wsPath = computed(() => {
  const currentCluster = window.localStorage.getItem('current-cluster') || ''
  if (!props.nodeName) return ''
  return `/api/v1/node-terminal/${props.nodeName}/ws?x-cluster-name=${encodeURIComponent(currentCluster)}`
})

const { ws, state: wsState, send, reconnect, disconnect, parseIncoming } = useTerminalWebSocket(wsPath, {
  enabled: true,
  pingInterval: 30_000,
})

const el = ref<HTMLDivElement | null>(null)
let xterm: XTerm | null = null
let fitAddon: FitAddon | null = null

const applyTheme = () => {
  if (!xterm) return
  const th = TERMINAL_THEMES[terminalTheme.value]
  xterm.options.theme = {
    background: th.background,
    foreground: th.foreground,
    cursor: th.cursor,
    selectionBackground: th.selection,
    black: th.black,
    red: th.red,
    green: th.green,
    yellow: th.yellow,
    blue: th.blue,
    magenta: th.magenta,
    cyan: th.cyan,
    white: th.white,
    brightBlack: th.brightBlack,
    brightRed: th.brightRed,
    brightGreen: th.brightGreen,
    brightYellow: th.brightYellow,
    brightBlue: th.brightBlue,
    brightMagenta: th.brightMagenta,
    brightCyan: th.brightCyan,
    brightWhite: th.brightWhite,
  }
  xterm.refresh(0, xterm.rows - 1)
}

const setupTerminal = async () => {
  if (!el.value) return
  xterm?.dispose()
  xterm = null
  fitAddon = null

  const th = TERMINAL_THEMES[terminalTheme.value]
  const term = new XTerm({
    fontFamily: '"Maple Mono", Monaco, Menlo, "Ubuntu Mono", monospace',
    fontSize: fontSize.value,
    cursorBlink: true,
    allowTransparency: true,
    cursorStyle: cursorStyle.value,
    scrollback: 10000,
    theme: {
      background: th.background,
      foreground: th.foreground,
      cursor: th.cursor,
      selectionBackground: th.selection,
      black: th.black,
      red: th.red,
      green: th.green,
      yellow: th.yellow,
      blue: th.blue,
      magenta: th.magenta,
      cyan: th.cyan,
      white: th.white,
      brightBlack: th.brightBlack,
      brightRed: th.brightRed,
      brightGreen: th.brightGreen,
      brightYellow: th.brightYellow,
      brightBlue: th.brightBlue,
      brightMagenta: th.brightMagenta,
      brightCyan: th.brightCyan,
      brightWhite: th.brightWhite,
    },
  })

  const fit = new FitAddon()
  term.loadAddon(fit)
  term.loadAddon(new SearchAddon())
  term.loadAddon(new WebLinksAddon())
  term.open(el.value)
  fit.fit()

  xterm = term
  fitAddon = fit

  term.onData((data) => {
    send({ type: 'stdin', data })
  })

  const ro = new ResizeObserver(() => {
    if (!fitAddon || !xterm) return
    fitAddon.fit()
    send({ type: 'resize', cols: xterm.cols, rows: xterm.rows })
  })
  ro.observe(el.value)
  onUnmounted(() => ro.disconnect())

  await nextTick()
  send({ type: 'resize', cols: term.cols, rows: term.rows })
}

watch([terminalTheme, fontSize, cursorStyle], () => {
  if (!xterm) return
  xterm.options.fontSize = fontSize.value
  xterm.options.cursorStyle = cursorStyle.value
  applyTheme()
  setTimeout(() => fitAddon?.fit(), 100)
})

watch(ws, (socket, prev) => {
  if (prev) prev.onmessage = null
  if (!socket) return
  socket.onmessage = (evt) => {
    if (!xterm) return
    const msg = parseIncoming(evt as any)
    if (msg.type === 'stdout' || msg.type === 'stderr') {
      xterm.write(msg.data || '')
      return
    }
    if (msg.type === 'info' || msg.type === 'connected') {
      xterm.writeln(`\x1b[34m${msg.data || ''}\x1b[0m`)
      return
    }
    if (msg.type === 'error') {
      xterm.writeln(`\x1b[31m${msg.data || ''}\x1b[0m`)
      return
    }
  }
})

watch(wsState, (s) => {
  if (s.error) {
    message.error(s.error.message)
  }
})

onMounted(() => void setupTerminal())
onUnmounted(() => {
  xterm?.dispose()
  xterm = null
  fitAddon = null
})
</script>

<template>
  <NCard v-if="!embedded" size="small">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="text-base font-medium">{{ t('detail.tabs.terminal', 'Terminal') }}</div>
        <NSpace align="center">
          <span class="text-xs text-muted-foreground">
            {{ wsState.isConnected ? t('common.connected', 'Connected') : t('common.disconnected', 'Disconnected') }}
          </span>
          <NButton secondary size="small" @click="reconnect()">{{ t('common.reconnect', 'Reconnect') }}</NButton>
          <NButton secondary size="small" @click="disconnect()">{{ t('common.disconnect', 'Disconnect') }}</NButton>
        </NSpace>
      </div>
    </template>
    <div ref="el" class="h-[520px] w-full overflow-hidden rounded border bg-black" />
  </NCard>
  <div v-else ref="el" class="h-full w-full overflow-hidden" />
</template>

