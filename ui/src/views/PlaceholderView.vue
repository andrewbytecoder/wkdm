<script setup lang="ts">
import { computed } from 'vue'

type AnyRecord = Record<string, unknown>

const props = defineProps<{
  title?: string
  [key: string]: unknown
}>()

const extra = computed(() => {
  const { title, ...rest } = props as AnyRecord
  return rest
})
</script>

<template>
  <div class="min-h-screen p-6">
    <h1 class="text-xl font-semibold">{{ title || 'Migrating…' }}</h1>
    <p class="mt-2 text-sm opacity-75">
      This route is a placeholder while the React UI is being migrated to Vue 3.
    </p>
    <pre class="mt-4 rounded bg-black/5 p-3 text-xs">{{ extra }}</pre>
    <RouterView class="mt-4" />
  </div>
</template>

