<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NModal, NCard, NInput, NDivider } from 'naive-ui'

import type { GlobalSearchMode } from '../composables/use-global-search'

const props = defineProps<{
  open: boolean
  mode: GlobalSearchMode
}>()

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
}>()

const query = ref('')

watch(
  () => props.open,
  (open) => {
    if (!open) query.value = ''
  }
)

const title = computed(() => (props.mode === 'cluster' ? 'Switch Cluster' : 'Search'))
</script>

<template>
  <NModal
    :show="open"
    preset="card"
    :mask-closable="true"
    @update:show="emit('update:open', $event)"
  >
    <NCard :title="title" class="w-[min(56rem,95vw)] p-0" :bordered="false">
      <div class="p-4">
        <NInput
          v-model:value="query"
          size="large"
          placeholder="Type to search…"
          autofocus
        />
        <NDivider class="my-4" />
        <div class="text-sm text-muted-foreground">
          GlobalSearch 正在迁移中；下一步会按 React 逻辑接入导航项/动作/集群/资源搜索与收藏星标。
        </div>
      </div>
    </NCard>
  </NModal>
</template>

