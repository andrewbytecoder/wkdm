<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { useGlobalSearch } from '../composables/use-global-search'
import { useAppearance } from '../composables/use-appearance'
import { useTerminalState } from '../composables/use-terminal'
import DynamicBreadcrumb from './DynamicBreadcrumb.vue'
import { openConfigDir, openLogsDir } from '@/lib/desktop'
import UserMenu from './UserMenu.vue'

const router = useRouter()
const { t, locale } = useI18n()
const { openSearch } = useGlobalSearch()
const { theme, setTheme, colorTheme, setColorTheme, font, setFont } = useAppearance()
const { toggleTerminal, isOpen: isTerminalOpen } = useTerminalState()

function goSettings() {
  void router.push('/settings')
}

function toggleLang() {
  locale.value = locale.value === 'zh' ? 'en' : 'zh'
  window.localStorage.setItem('i18nextLng', locale.value)
  document.documentElement.lang = locale.value
}
</script>

<template>
  <header
    class="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex h-(--header-height) shrink-0 items-center gap-2 border-b"
  >
    <div class="flex w-full items-center gap-1 pl-2 pr-2 lg:gap-2 lg:pl-2.5 lg:pr-2.5">
      <!-- Sidebar trigger will be added when we port sidebar provider -->
      <div class="text-sm font-semibold">Kite</div>
      <div class="mx-2 h-4 w-px bg-border/60" />

      <DynamicBreadcrumb />

      <div class="ml-auto flex items-center gap-2">
        <button
          class="hidden sm:flex items-center gap-2 px-3 py-2 h-9 w-64 justify-start text-muted-foreground border border-border/50 rounded-md hover:bg-accent/30"
          type="button"
          @click="openSearch('all')"
        >
          <span class="text-left flex-1">{{ t('searchButton.placeholder') }}</span>
          <div class="flex items-center gap-1 text-xs">
            <kbd
              class="bg-background text-muted-foreground pointer-events-none flex h-5 items-center justify-center gap-1 rounded border px-1 font-sans text-[0.7rem] font-medium select-none"
              >⌘</kbd
            >
            <kbd
              class="bg-background text-muted-foreground pointer-events-none flex h-5 items-center justify-center gap-1 rounded border px-1 font-sans text-[0.7rem] font-medium select-none aspect-square"
              >K</kbd
            >
          </div>
        </button>

        <button
          class="flex items-center justify-center rounded-sm p-1 transition-colors"
          :class="
            isTerminalOpen
              ? 'text-green-500 hover:text-green-600'
              : 'text-muted-foreground hover:text-foreground'
          "
          type="button"
          :title="t('siteHeader.kubectlTerminal')"
          :aria-label="t('siteHeader.toggleKubectlTerminal')"
          @click="toggleTerminal('button')"
        >
          <span class="h-5 w-5">⌘</span>
        </button>

        <div class="hidden sm:flex items-center gap-1">
          <button
            class="rounded-md px-2 py-1 text-sm hover:bg-accent/40"
            type="button"
            @click="setTheme(theme === 'dark' ? 'light' : 'dark')"
          >
            {{ theme === 'dark' ? 'Light' : 'Dark' }}
          </button>
          <button
            class="rounded-md px-2 py-1 text-sm hover:bg-accent/40"
            type="button"
            @click="openConfigDir()"
          >
            Config
          </button>
          <button
            class="rounded-md px-2 py-1 text-sm hover:bg-accent/40"
            type="button"
            @click="openLogsDir()"
          >
            Logs
          </button>
        </div>

        <UserMenu />

        <button
          class="hidden sm:flex items-center justify-center rounded-md p-2 hover:bg-accent/40"
          type="button"
          :aria-label="t('siteHeader.settings')"
          @click="goSettings"
        >
          <span class="text-sm">{{ t('siteHeader.settings') }}</span>
        </button>

        <button
          class="hidden sm:flex items-center justify-center rounded-md p-2 hover:bg-accent/40"
          type="button"
          :aria-label="t('common.language')"
          @click="toggleLang"
        >
          <span class="text-sm">{{ locale === 'zh' ? '中文' : 'EN' }}</span>
        </button>
      </div>
    </div>
  </header>
</template>

