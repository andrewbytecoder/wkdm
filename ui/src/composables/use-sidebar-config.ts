import { computed, onMounted, ref } from 'vue'

import type { SidebarConfig, SidebarGroup, SidebarItem } from '@/types/sidebar'
import { apiClient } from '@/lib/api-client'

const CURRENT_CONFIG_VERSION = 4
const SIDEBAR_CONFIG_STORAGE_KEY = 'desktop-sidebar-config'
const DEFAULT_COLLAPSED_GROUP_IDS = new Set([
  'sidebar-groups-security',
  'sidebar-groups-extension',
])
const SIDEBAR_GROUP_MIGRATION_SOURCES: Record<string, string[]> = {
  'sidebar-groups-cluster': ['sidebar-groups-cluster', 'sidebar-groups-other'],
  'sidebar-groups-workloads': ['sidebar-groups-workloads'],
  'sidebar-groups-network': ['sidebar-groups-network', 'sidebar-groups-traffic'],
  'sidebar-groups-config': ['sidebar-groups-config'],
  'sidebar-groups-storage': ['sidebar-groups-storage'],
  'sidebar-groups-security': ['sidebar-groups-security'],
  'sidebar-groups-extension': ['sidebar-groups-extension', 'sidebar-groups-other'],
}

type SidebarPreferenceResponse = { sidebar_preference: string }

async function getSidebarPreference(): Promise<SidebarPreferenceResponse> {
  return apiClient.get<SidebarPreferenceResponse>('/preferences/sidebar')
}

async function saveSidebarPreference(sidebarPreference: string): Promise<void> {
  await apiClient.put<void>('/preferences/sidebar', { sidebar_preference: sidebarPreference })
}

const isDefaultCollapsedGroup = (groupId: string) => DEFAULT_COLLAPSED_GROUP_IDS.has(groupId)

function defaultConfigs(): SidebarConfig {
  // Copied structure from React defaults (icons will be resolved by name in the UI).
  const menus: Record<string, Array<{ titleKey: string; url: string; icon: string }>> = {
    'sidebar.groups.cluster': [
      { titleKey: 'nav.nodes', url: '/nodes', icon: 'IconServer2' },
      { titleKey: 'nav.namespaces', url: '/namespaces', icon: 'IconBoxMultiple' },
      { titleKey: 'nav.events', url: '/events', icon: 'IconBell' },
      { titleKey: 'nav.favorites', url: '/favorites', icon: 'IconStar' },
    ],
    'sidebar.groups.workloads': [
      { titleKey: 'nav.deployments', url: '/deployments', icon: 'IconRocket' },
      { titleKey: 'nav.statefulsets', url: '/statefulsets', icon: 'IconStack2' },
      { titleKey: 'nav.daemonsets', url: '/daemonsets', icon: 'IconTopologyBus' },
      { titleKey: 'nav.pods', url: '/pods', icon: 'IconBox' },
      { titleKey: 'nav.jobs', url: '/jobs', icon: 'IconPlayerPlay' },
      { titleKey: 'nav.cronjobs', url: '/cronjobs', icon: 'IconClockHour4' },
      {
        titleKey: 'nav.horizontalpodautoscalers',
        url: '/horizontalpodautoscalers',
        icon: 'IconArrowsHorizontal',
      },
    ],
    'sidebar.groups.network': [
      { titleKey: 'nav.services', url: '/services', icon: 'IconNetwork' },
      { titleKey: 'nav.ingresses', url: '/ingresses', icon: 'IconRouter' },
      { titleKey: 'nav.advancedNetworking', url: '/networking/advanced', icon: 'IconRoute' },
    ],
    'sidebar.groups.config': [
      { titleKey: 'nav.configMaps', url: '/configmaps', icon: 'IconMap' },
      { titleKey: 'nav.secrets', url: '/secrets', icon: 'IconLock' },
    ],
    'sidebar.groups.storage': [
      {
        titleKey: 'nav.persistentvolumeclaims',
        url: '/persistentvolumeclaims',
        icon: 'IconFileDatabase',
      },
      { titleKey: 'nav.persistentvolumes', url: '/persistentvolumes', icon: 'IconDatabase' },
      { titleKey: 'nav.storageclasses', url: '/storageclasses', icon: 'IconFileDatabase' },
    ],
    'sidebar.groups.security': [
      { titleKey: 'nav.serviceaccounts', url: '/serviceaccounts', icon: 'IconUser' },
      { titleKey: 'nav.roles', url: '/roles', icon: 'IconShield' },
      { titleKey: 'nav.rolebindings', url: '/rolebindings', icon: 'IconUsers' },
      { titleKey: 'nav.clusterroles', url: '/clusterroles', icon: 'IconShieldCheck' },
      { titleKey: 'nav.clusterrolebindings', url: '/clusterrolebindings', icon: 'IconKey' },
    ],
    'sidebar.groups.extension': [{ titleKey: 'nav.crds', url: '/crds', icon: 'IconCode' }],
  }

  const groups: SidebarGroup[] = []
  let groupOrder = 0
  Object.entries(menus).forEach(([groupKey, items]) => {
    const groupId = groupKey.toLowerCase().replace(/\./g, '-').replace(/\s+/g, '-')
    const sidebarItems: SidebarItem[] = items.map((item, index) => ({
      id: `${groupId}-${item.url.replace(/[^a-zA-Z0-9]/g, '-')}`,
      titleKey: item.titleKey,
      url: item.url,
      icon: item.icon,
      visible: true,
      pinned: false,
      order: index,
    }))

    groups.push({
      id: groupId,
      nameKey: groupKey,
      items: sidebarItems,
      visible: true,
      collapsed: isDefaultCollapsedGroup(groupId),
      order: groupOrder++,
    })
  })

  return {
    version: CURRENT_CONFIG_VERSION,
    groups,
    hiddenItems: [],
    pinnedItems: [],
    groupOrder: groups.map((g) => g.id),
    lastUpdated: Date.now(),
  }
}

function migrateSidebarConfig(config: SidebarConfig): SidebarConfig {
  const nextConfig = defaultConfigs()
  const itemIdMap = new Map<string, string>()
  const existingItemsByUrl = new Map(
    config.groups.flatMap((group) => group.items.map((item) => [item.url, item] as const))
  )

  const groups = nextConfig.groups.map((group) => {
    const sourceGroup = config.groups.find((candidate) =>
      (SIDEBAR_GROUP_MIGRATION_SOURCES[group.id] || []).includes(candidate.id)
    )

    return {
      ...group,
      visible: sourceGroup?.visible ?? group.visible,
      collapsed: isDefaultCollapsedGroup(group.id)
        ? true
        : (sourceGroup?.collapsed ?? group.collapsed),
      items: group.items.map((item, index) => {
        const existingItem = existingItemsByUrl.get(item.url)
        if (existingItem) itemIdMap.set(existingItem.id, item.id)

        return {
          ...item,
          visible: existingItem?.visible ?? item.visible,
          pinned: existingItem?.pinned ?? item.pinned,
          order: index,
        }
      }),
    }
  })

  const customGroups =
    config.groups
      .filter((group) => group.isCustom)
      .sort((a, b) => a.order - b.order)
      .map((group, index) => {
        group.items.forEach((item) => itemIdMap.set(item.id, item.id))
        return {
          ...group,
          order: groups.length + index,
          items: group.items.map((item, itemIndex) => ({ ...item, order: itemIndex })),
        }
      }) ?? []

  const mergedGroups = [...groups, ...customGroups].map((group, index) => ({
    ...group,
    order: index,
  }))

  const validItemIds = new Set(mergedGroups.flatMap((group) => group.items.map((item) => item.id)))
  const remapItemIds = (itemIds: string[]) =>
    Array.from(
      new Set(
        itemIds
          .map((itemId) => itemIdMap.get(itemId))
          .filter((itemId): itemId is string => !!itemId && validItemIds.has(itemId))
      )
    )

  return {
    version: CURRENT_CONFIG_VERSION,
    groups: mergedGroups,
    hiddenItems: remapItemIds(config.hiddenItems),
    pinnedItems: remapItemIds(config.pinnedItems),
    groupOrder: mergedGroups.map((group) => group.id),
    lastUpdated: Date.now(),
  }
}

export function useSidebarConfig() {
  const config = ref<SidebarConfig | null>(null)
  const isLoading = ref(true)

  const pinnedItems = computed(() => {
    const c = config.value
    if (!c) return []
    return c.groups
      .flatMap((g) => g.items)
      .filter((item) => c.pinnedItems.includes(item.id))
      .filter((item) => !c.hiddenItems.includes(item.id))
  })

  const visibleGroups = computed(() => {
    const c = config.value
    if (!c) return []
    return c.groups
      .filter((g) => g.visible)
      .sort((a, b) => a.order - b.order)
      .map((g) => ({
        ...g,
        items: g.items
          .filter((item) => !c.hiddenItems.includes(item.id))
          .filter((item) => !c.pinnedItems.includes(item.id))
          .sort((a, b) => a.order - b.order),
      }))
      .filter((g) => g.items.length > 0)
  })

  const applyConfig = async (nextConfig: SidebarConfig, options: { persistRemote?: boolean } = {}) => {
    const configToStore = {
      ...nextConfig,
      lastUpdated: Date.now(),
      version: CURRENT_CONFIG_VERSION,
    }
    const serialized = JSON.stringify(configToStore)
    window.localStorage.setItem(SIDEBAR_CONFIG_STORAGE_KEY, serialized)
    config.value = configToStore
    if (options.persistRemote) await saveSidebarPreference(serialized)
  }

  const loadConfig = async () => {
    try {
      const response = await getSidebarPreference()
      const remoteConfig = response.sidebar_preference.trim()
      if (remoteConfig) {
        const parsed = JSON.parse(remoteConfig) as SidebarConfig
        const v = parsed.version || 0
        if (v < CURRENT_CONFIG_VERSION) {
          await applyConfig(migrateSidebarConfig(parsed), { persistRemote: true })
          return
        }
        await applyConfig(parsed)
        return
      }

      const stored = window.localStorage.getItem(SIDEBAR_CONFIG_STORAGE_KEY)
      if (!stored) {
        config.value = defaultConfigs()
        return
      }
      const parsed = JSON.parse(stored) as SidebarConfig
      const v = parsed.version || 0
      if (v < CURRENT_CONFIG_VERSION) {
        await applyConfig(migrateSidebarConfig(parsed), { persistRemote: true })
        return
      }
      await applyConfig(parsed)
      return
    } catch (error) {
      console.error('Failed to load sidebar config from storage:', error)
    }
    config.value = defaultConfigs()
  }

  const updateConfig = async (updates: Partial<SidebarConfig>) => {
    if (!config.value) return
    await applyConfig({ ...config.value, ...updates }, { persistRemote: true })
  }

  onMounted(async () => {
    isLoading.value = true
    await loadConfig()
    isLoading.value = false
  })

  return {
    config: computed(() => config.value),
    isLoading: computed(() => isLoading.value),
    pinnedItems,
    visibleGroups,
    updateConfig,
  }
}

