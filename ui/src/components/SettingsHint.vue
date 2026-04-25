<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NTag } from 'naive-ui'
import { IconCheck, IconKey, IconServer, IconShieldCheck, IconX } from '@tabler/icons-vue'

import { useSettingsHintSignals } from '../composables/use-settings-hint'

const router = useRouter()
const { t } = useI18n()

const dismissed = ref(window.localStorage.getItem('settings-hint-dismissed') === 'true')
const { hasP8S, hasOAuthProviders, hasRoles } = useSettingsHintSignals()

const items = computed(() => [
  {
    key: 'p8s',
    title: t('settings.tabs.p8s', 'Prometheus'),
    description: t('settingsHint.p8s.description', 'Configure Prometheus'),
    icon: IconServer,
    completed: hasP8S.value,
    tab: 'clusters',
  },
  {
    key: 'oauth',
    title: t('settings.tabs.oauth', 'Authentication'),
    description: t('settingsHint.oauth.description', 'Set up LDAP or OAuth authentication'),
    icon: IconKey,
    completed: hasOAuthProviders.value,
    tab: 'oauth',
  },
  {
    key: 'rbac',
    title: t('settings.tabs.rbac', 'RBAC'),
    description: t('settingsHint.rbac.description', 'Configure roles and permissions'),
    icon: IconShieldCheck,
    completed: hasRoles.value,
    tab: 'rbac',
  },
])

const completedCount = computed(() => items.value.filter((i) => i.completed).length)
const allDone = computed(() => completedCount.value === items.value.length)

function dismiss() {
  dismissed.value = true
  window.localStorage.setItem('settings-hint-dismissed', 'true')
}

async function goToTab(tab: string) {
  await router.push({ path: '/settings', query: { tab } })
}
</script>

<template>
  <NCard v-if="!dismissed && !allDone" size="small" class="border-border bg-muted/30">
    <template #header>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <div class="text-base font-medium">
            {{ t('settingsHint.title', 'Complete Your Setup') }}
          </div>
          <NTag size="small" type="default">
            {{ completedCount }}/{{ items.length }}
          </NTag>
        </div>
        <NButton quaternary circle size="small" @click="dismiss" aria-label="Dismiss">
          <template #icon><IconX :size="16" /></template>
        </NButton>
      </div>
      <div class="mt-1 text-sm text-muted-foreground">
        {{
          t(
            'settingsHint.description',
            'Configure essential settings to get the most out of Kite'
          )
        }}
      </div>
    </template>

    <div class="flex flex-wrap gap-2">
      <button
        v-for="item in items"
        :key="item.key"
        class="group flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 transition-all hover:border-primary/50 hover:bg-muted/40"
        type="button"
        @click="item.completed ? null : goToTab(item.tab)"
      >
        <div
          class="flex h-6 w-6 items-center justify-center rounded-md"
          :class="
            item.completed
              ? 'bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400'
              : 'bg-primary/10 text-primary group-hover:bg-primary/20'
          "
        >
          <component :is="item.completed ? IconCheck : item.icon" :size="14" />
        </div>
        <span
          class="text-sm font-medium"
          :class="item.completed ? 'text-green-900 dark:text-green-100' : 'text-foreground group-hover:text-primary'"
        >
          {{ item.title }}
        </span>
        <span v-if="!item.completed" class="ml-1 text-xs text-muted-foreground group-hover:text-primary">
          →
        </span>
      </button>
    </div>

    <div class="mt-3 flex justify-end">
      <NButton secondary size="small" @click="goToTab('general')">
        {{ t('settingsHint.viewAll', 'View All Settings') }}
      </NButton>
    </div>
  </NCard>
</template>

