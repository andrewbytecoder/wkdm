<script setup lang="ts">
import Icon from '@/assets/icon.png'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { useSidebarConfig } from '../composables/use-sidebar-config'
import { useDesktopUpdate } from '../composables/use-desktop-update'
import { useCurrentCluster, useClusters } from '../composables/use-cluster'
import { useNavigationState } from '../composables/use-navigation'

import { IconLayoutDashboard } from '@tabler/icons-vue'
import { getSidebarIconComponent } from '../lib/tabler-icons'

const router = useRouter()
const route = useRoute()
const { t } = useI18n()

const { config, isLoading, pinnedItems, visibleGroups } = useSidebarConfig()
const { showUpdateBadge } = useDesktopUpdate()

const { data: clusters = [] } = useClusters()
const { currentCluster, setCurrentCluster, isSwitching } = useCurrentCluster()
const { canGoBack, canGoForward, goBack, goForward } = useNavigationState()

const openGroupIds = ref<Record<string, boolean>>({})

const isActive = (url: string) => {
  if (url === '/') return route.path === '/'
  if (url === '/crds') return route.path === '/crds'
  return route.path.startsWith(url)
}

const navigate = async (url: string) => {
  await router.push(url)
}

const groupOpen = (groupId: string, defaultOpen: boolean) =>
  openGroupIds.value[groupId] ?? defaultOpen

const toggleGroup = (groupId: string, next: boolean) => {
  openGroupIds.value[groupId] = next
}

const currentClusterName = computed(() => currentCluster.value || '')
</script>

<template>
  <aside class="flex h-screen w-64 flex-col border-r bg-sidebar text-sidebar-foreground">
    <div class="gap-2 border-b border-sidebar-border/60 px-2 py-2">
      <div class="flex items-center gap-2">
        <a
          href="/"
          class="flex min-w-0 items-center gap-2 overflow-hidden"
          @click.prevent="navigate('/')"
        >
          <img :src="Icon" alt="Kite Logo" class="h-8 w-8 shrink-0" />
          <span
            class="bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-base font-semibold text-transparent"
          >
            Kite
          </span>
        </a>

        <div class="ml-auto flex items-center gap-1">
          <button
            class="size-8 rounded-md text-muted-foreground hover:text-foreground disabled:text-muted-foreground/40"
            type="button"
            :disabled="!canGoBack"
            @click="goBack"
          >
            ‹
          </button>
          <button
            class="size-8 rounded-md text-muted-foreground hover:text-foreground disabled:text-muted-foreground/40"
            type="button"
            :disabled="!canGoForward"
            @click="goForward"
          >
            ›
          </button>
        </div>

        <a
          v-if="showUpdateBadge"
          href="/settings?tab=about"
          class="italic text-[10px] font-semibold text-red-500 transition-colors hover:text-red-600"
          @click.prevent="navigate('/settings?tab=about')"
        >
          new
        </a>
      </div>
    </div>

    <div v-if="isLoading || !config" class="p-4 text-center text-muted-foreground">
      {{ t('common.loading', 'Loading...') }}
    </div>

    <div v-else class="min-h-0 flex-1 overflow-y-auto p-1.5">
      <div class="p-1.5">
        <button
          class="flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm outline-none transition-all duration-200 hover:bg-accent/60 active:scale-95"
          :class="isActive('/') ? 'bg-primary/10 text-primary shadow-sm' : ''"
          type="button"
          @click="navigate('/')"
        >
          <IconLayoutDashboard class="h-4 w-4 text-sidebar-primary" />
          <span class="font-medium">{{ t('nav.overview') }}</span>
        </button>
      </div>

      <div v-if="pinnedItems.length > 0" class="p-1.5">
        <div class="px-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {{ t('sidebar.pinned', 'Pinned') }}
        </div>
        <div class="mt-2 flex flex-col gap-1">
          <button
            v-for="item in pinnedItems"
            :key="item.id"
            class="flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm hover:bg-sidebar-accent"
            :class="isActive(item.url) ? 'bg-primary/10 text-primary' : ''"
            type="button"
            @click="navigate(item.url)"
          >
            <component :is="getSidebarIconComponent(item.icon)" class="h-4 w-4 text-sidebar-primary" />
            <span>{{ item.titleKey ? t(item.titleKey, item.titleKey) : '' }}</span>
          </button>
        </div>
      </div>

      <div v-for="group in visibleGroups" :key="group.id" class="p-1.5">
        <button
          class="flex w-full items-center justify-between rounded-md px-2 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
          type="button"
          @click="toggleGroup(group.id, !groupOpen(group.id, !group.collapsed))"
        >
          <span class="uppercase tracking-wide text-xs font-bold">
            {{ group.nameKey ? t(group.nameKey, group.nameKey) : '' }}
          </span>
          <span
            class="ml-auto transition-transform duration-200"
            :class="groupOpen(group.id, !group.collapsed) ? 'rotate-180' : ''"
            >⌄</span
          >
        </button>

        <div v-show="groupOpen(group.id, !group.collapsed)" class="mt-1 flex flex-col gap-1">
          <button
            v-for="item in group.items"
            :key="item.id"
            class="flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm hover:bg-sidebar-accent"
            :class="isActive(item.url) ? 'bg-primary/10 text-primary' : ''"
            type="button"
            @click="navigate(item.url)"
          >
            <component :is="getSidebarIconComponent(item.icon)" class="h-4 w-4 text-sidebar-primary" />
            <span>{{ item.titleKey ? t(item.titleKey, item.titleKey) : '' }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="border-t border-sidebar-border/60 p-2">
      <div
        class="flex items-center gap-2 rounded-md px-2 py-1.5 bg-gradient-to-r from-muted/40 to-muted/20 border border-border/60 backdrop-blur-sm"
      >
        <div class="text-xs font-medium opacity-70">Cluster</div>
        <select
          class="ml-auto h-8 rounded border bg-background px-2 py-1 text-sm"
          :value="currentClusterName"
          :disabled="isSwitching"
          @change="setCurrentCluster(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="c in clusters" :key="c.name" :value="c.name">
            {{ c.name }}
          </option>
        </select>
      </div>
    </div>
  </aside>
</template>

