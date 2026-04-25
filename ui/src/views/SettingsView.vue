<script setup lang="ts">
import { computed, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NCard, NTabs, NTab, type TabsProps } from 'naive-ui'

import { usePageTitle } from '../composables/use-page-title'

import SettingsGeneralView from './settings/SettingsGeneralView.vue'
import SettingsClustersView from './settings/SettingsClustersView.vue'
import SettingsTemplatesView from './settings/SettingsTemplatesView.vue'
import SettingsDesktopView from './settings/SettingsDesktopView.vue'
import SettingsAboutView from './settings/SettingsAboutView.vue'
import SettingsHint from '../components/SettingsHint.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

usePageTitle(t('settings.title', 'Settings'))

const tabs = computed(() => [
  { value: 'general', label: t('settings.tabs.general', 'General'), component: SettingsGeneralView },
  { value: 'clusters', label: t('settings.tabs.clusters', 'Cluster'), component: SettingsClustersView },
  { value: 'templates', label: t('settings.tabs.templates', 'Templates'), component: SettingsTemplatesView },
  { value: 'desktop', label: t('settings.tabs.desktop', 'Desktop'), component: SettingsDesktopView },
  { value: 'about', label: t('settings.tabs.about', 'About'), component: SettingsAboutView },
])

const activeTab = computed({
  get() {
    const q = route.query.tab
    const v = typeof q === 'string' ? q : ''
    return tabs.value.some((t) => t.value === v) ? v : 'general'
  },
  async set(next: string) {
    await router.replace({ query: { ...route.query, tab: next } })
  },
})

const activeComponent = computed(() => tabs.value.find((t) => t.value === activeTab.value)?.component)
</script>

<template>
  <div class="space-y-2">
    <div class="mb-4">
      <div class="flex items-center gap-3 mb-2">
        <h1 class="text-3xl">{{ t('settings.title', 'Settings') }}</h1>
      </div>
      <p class="text-muted-foreground">
        {{
          t(
            'settings.descriptionLocal',
            'Manage local preferences, clusters and templates'
          )
        }}
      </p>
    </div>

    <SettingsHint />

    <NCard size="small" class="bg-background/60">
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTab v-for="tab in tabs" :key="tab.value" :name="tab.value">
          {{ tab.label }}
        </NTab>
      </NTabs>
    </NCard>

    <component :is="activeComponent" />
  </div>
</template>

