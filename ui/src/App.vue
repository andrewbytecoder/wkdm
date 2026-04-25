<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { installDesktopTargetBlankInterceptor } from '@/lib/desktop'
import { NMessageProvider, NDialogProvider } from 'naive-ui'

let cleanup: (() => void) | null = null

onMounted(() => {
  cleanup = installDesktopTargetBlankInterceptor()
})

onUnmounted(() => {
  cleanup?.()
  cleanup = null
})
</script>

<template>
  <NMessageProvider>
    <NDialogProvider>
      <RouterView />
    </NDialogProvider>
  </NMessageProvider>
</template>

