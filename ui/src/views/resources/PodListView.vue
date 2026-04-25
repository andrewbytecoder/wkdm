<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NDataTable, NInput, NSpace, NTag, type DataTableColumns } from 'naive-ui'

import { useResourcesList } from '../../composables/use-k8s-resources'
import { usePageTitle } from '../../composables/use-page-title'

type Pod = {
  metadata?: { name?: string; namespace?: string; creationTimestamp?: string }
  status?: { phase?: string; podIP?: string }
  spec?: { nodeName?: string }
}

const { t } = useI18n()
const router = useRouter()
usePageTitle(t('nav.pods', 'Pods'))

const query = ref('')

const { data, isLoading, error, refetch } = useResourcesList<{ items: Pod[] }>('pods', '_all', {
  reduce: true,
})

const rows = computed(() => {
  const items = data.value?.items || []
  const q = query.value.trim().toLowerCase()
  if (!q) return items
  return items.filter((p) => {
    const name = p.metadata?.name?.toLowerCase() || ''
    const ns = p.metadata?.namespace?.toLowerCase() || ''
    const node = p.spec?.nodeName?.toLowerCase() || ''
    const ip = p.status?.podIP?.toLowerCase() || ''
    return name.includes(q) || ns.includes(q) || node.includes(q) || ip.includes(q)
  })
})

const columns = computed<DataTableColumns<Pod>>(() => [
  {
    title: t('common.name', 'Name'),
    key: 'name',
    render: (row) =>
      h(
        'button',
        {
          class: 'font-medium app-link text-left',
          type: 'button',
          onClick: () => router.push(`/pods/${row.metadata?.namespace || '_all'}/${row.metadata?.name}`),
        },
        row.metadata?.name || '-'
      ),
  },
  {
    title: t('common.namespace', 'Namespace'),
    key: 'namespace',
    render: (row) => h('span', { class: 'text-muted-foreground text-sm' }, row.metadata?.namespace || '-'),
  },
  {
    title: t('common.status', 'Status'),
    key: 'status',
    render: (row) =>
      h(NTag, { size: 'small', type: 'default' }, { default: () => row.status?.phase || '-' }),
  },
  {
    title: 'IP',
    key: 'ip',
    render: (row) =>
      h('span', { class: 'text-muted-foreground text-sm font-mono' }, row.status?.podIP || '-'),
  },
  {
    title: t('pods.node', 'Node'),
    key: 'node',
    render: (row) => h('span', { class: 'text-muted-foreground text-sm' }, row.spec?.nodeName || '-'),
  },
])
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="text-base font-medium">{{ t('nav.pods', 'Pods') }}</div>
        <NSpace>
          <NInput v-model:value="query" clearable :placeholder="t('common.search', 'Search')" style="width: 240px" />
          <NButton secondary :loading="isLoading" @click="refetch()">
            {{ t('detail.buttons.refresh', 'Refresh') }}
          </NButton>
        </NSpace>
      </div>
    </template>

    <div v-if="error" class="py-6 text-sm text-red-600">
      {{ String(error) }}
    </div>
    <NDataTable v-else :columns="columns" :data="rows" :bordered="false" :loading="isLoading" />
  </NCard>
</template>

