<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NDataTable, NInput, NSpace, type DataTableColumns } from 'naive-ui'

import { useResourcesList } from '../../composables/use-k8s-resources'
import { usePageTitle } from '../../composables/use-page-title'

const props = defineProps<{ resource: string }>()
const { t } = useI18n()
const router = useRouter()

usePageTitle(props.resource ? props.resource.charAt(0).toUpperCase() + props.resource.slice(1) : 'Resources')

const query = ref('')

type K8sObject = { metadata?: { name?: string; namespace?: string } }
const { data, isLoading, error, refetch } = useResourcesList<{ items: K8sObject[] }>(props.resource, '_all', {
  reduce: true,
})

const rows = computed(() => {
  const items = data.value?.items || []
  const q = query.value.trim().toLowerCase()
  if (!q) return items
  return items.filter((it) => {
    const name = it.metadata?.name?.toLowerCase() || ''
    const ns = it.metadata?.namespace?.toLowerCase() || ''
    return name.includes(q) || ns.includes(q)
  })
})

const columns = computed<DataTableColumns<K8sObject>>(() => [
  {
    title: t('common.name', 'Name'),
    key: 'name',
    render: (row) =>
      h(
        'button',
        {
          class: 'font-medium app-link text-left',
          type: 'button',
          onClick: () => {
            const ns = row.metadata?.namespace
            const name = row.metadata?.name
            if (!name) return
            router.push(ns ? `/${props.resource}/${ns}/${name}` : `/${props.resource}/${name}`)
          },
        },
        row.metadata?.name || '-'
      ),
  },
  {
    title: t('common.namespace', 'Namespace'),
    key: 'namespace',
    render: (row) => h('span', { class: 'text-muted-foreground text-sm' }, row.metadata?.namespace || '-'),
  },
])
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="text-base font-medium">{{ props.resource }}</div>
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

