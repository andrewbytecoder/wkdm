<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import { useGlobalSearch } from '../composables/use-global-search'
import GlobalSearch from '../components/GlobalSearch.vue'
import SiteHeader from '../components/SiteHeader.vue'
import AppSidebar from '../components/AppSidebar.vue'

const route = useRoute()
const { isOpen, mode, closeSearch, openSearch } = useGlobalSearch()

const title = computed(() => {
  if (route.path === '/' || route.path === '/dashboard') return 'Overview'
  if (route.path.startsWith('/settings')) return 'Settings'
  return route.path
})
</script>

<template>
  <div class="min-h-screen">
    <div class="flex h-screen">
      <AppSidebar />

      <main class="flex min-w-0 flex-1 flex-col">
        <SiteHeader />
        <div class="min-h-0 flex-1 overflow-auto p-4">
          <RouterView />
        </div>
      </main>
    </div>
  </div>

  <GlobalSearch :open="isOpen" :mode="mode" @update:open="(v) => (v ? null : closeSearch())" />
</template>

