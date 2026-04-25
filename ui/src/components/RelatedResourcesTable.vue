<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NCard,
  NDataTable,
  NModal,
  NSpace,
  NTag,
  type DataTableColumns,
} from 'naive-ui'
import { IconExternalLink } from '@tabler/icons-vue'

import type { RelatedResources, ResourceType } from '@/types/api'
import { getCRDResourcePath, isStandardK8sResource } from '@/lib/k8s'
import { withSubPath } from '@/lib/subpath'
import { useRelatedResources } from '../composables/use-related-resources'

const props = defineProps<{
  resource: ResourceType
  name: string
  namespace?: string
}>()

const { t } = useI18n()

const { data, isLoading } = useRelatedResources(props.resource, props.name, props.namespace)
const rows = computed(() => data.value || [])

const preview = ref<{ open: boolean; rs: RelatedResources | null; path: string }>({
  open: false,
  rs: null,
  path: '',
})

const openPreview = (rs: RelatedResources) => {
  const path = isStandardK8sResource(rs.type)
    ? `/${rs.type}/${rs.namespace ? `${rs.namespace}/` : ''}${rs.name}`
    : getCRDResourcePath(rs.type, rs.apiVersion || '', rs.namespace, rs.name)
  preview.value = { open: true, rs, path }
}

const columns = computed<DataTableColumns<RelatedResources>>(() => [
  {
    title: t('relatedResources.kind', 'Kind'),
    key: 'type',
    width: 140,
    render: (row) =>
      h(
        NTag,
        { size: 'small', type: 'default', class: 'capitalize' },
        { default: () => row.type }
      ),
  },
  {
    title: t('relatedResources.name', 'Name'),
    key: 'name',
    render: (row) =>
      h(
        NButton,
        { text: true, type: 'primary', onClick: () => openPreview(row) },
        { default: () => row.name }
      ),
  },
])
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="text-base font-medium">{{ t('relatedResources.title', 'Related Resources') }}</div>
    </template>

    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="isLoading"
      size="small"
      :max-height="520"
    />
  </NCard>

  <NModal v-model:show="preview.open" :mask-closable="true" preset="card" style="width: min(1200px, calc(100vw - 1rem)); height: min(80vh, calc(100dvh - 1rem));">
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="capitalize">{{ preview.rs?.type || '' }}</div>
        <NSpace>
          <a v-if="preview.path" :href="withSubPath(preview.path)" target="_blank" rel="noopener noreferrer">
            <NButton secondary size="small">
              <template #icon>
                <IconExternalLink size="16" />
              </template>
              {{ t('relatedResources.openInNewTab', 'Open in new tab') }}
            </NButton>
          </a>
        </NSpace>
      </div>
    </template>

    <iframe
      v-if="preview.path"
      :src="`${withSubPath(preview.path)}?iframe=true`"
      class="w-full h-[calc(80vh-4rem)] border-0"
    />
  </NModal>
</template>

