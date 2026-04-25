<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<template>
  <div class="min-h-screen p-6">
    <h1 class="text-xl font-semibold">AI Chat Box</h1>
    <p class="mt-2 text-sm opacity-75">该页面尚未完成迁移。</p>
    <pre class="mt-4 rounded bg-black/5 p-3 text-xs">{{ route.query }}</pre>
  </div>
</template>

