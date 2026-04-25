<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NCard,
  NDataTable,
  NModal,
  NTag,
  type DataTableColumns,
  useMessage,
} from 'naive-ui'
import { IconAlertCircle, IconEye } from '@tabler/icons-vue'
import * as yaml from 'js-yaml'

import type { ResourceHistory, ResourceType, ResourceTypeMap } from '@/types/api'
import { formatDate } from '@/lib/utils'
import { getResourceHistoryOperatorName } from '@/components/resource-history-table-utils'
import { useApplyResource } from '../composables/use-apply-resource'
import { useResourceHistory } from '../composables/use-resource-history'
import YamlDiffViewer from './YamlDiffViewer.vue'

const props = defineProps<{
  resourceType: ResourceType
  name: string
  namespace?: string
  currentResource?: ResourceTypeMap[ResourceType]
}>()

const { t } = useI18n()
const message = useMessage()

const currentPage = ref(1)
const pageSize = 10

const historyQuery = useResourceHistory(
  props.resourceType,
  props.namespace ?? '_all',
  props.name,
  currentPage.value,
  pageSize
)

const history = computed(() => historyQuery.data.value?.data || [])
const pagination = computed(() => historyQuery.data.value?.pagination)

const selected = ref<ResourceHistory | null>(null)
const showDiff = ref(false)
const showError = ref(false)

const currentYaml = computed(() => {
  if (!props.currentResource) return ''
  try {
    return yaml.dump(props.currentResource as any, { indent: 2, sortKeys: true })
  } catch {
    return ''
  }
})

const apply = useApplyResource()
const isRollingBack = computed(() => apply.isPending.value)

const rollback = async (yamlContent: string) => {
  try {
    await apply.mutateAsync(yamlContent)
    message.success(t('resourceHistory.rollback.success', 'Rollback success'))
    showDiff.value = false
    await historyQuery.refetch()
  } catch (e) {
    message.error(
      `${t('resourceHistory.rollback.error', 'Rollback error')}: ${
        e instanceof Error ? e.message : String(e)
      }`
    )
  }
}

const operationTagType = (op: string): 'default' | 'info' | 'success' | 'warning' | 'error' => {
  switch ((op || '').toLowerCase()) {
    case 'create':
      return 'success'
    case 'update':
      return 'info'
    case 'delete':
      return 'error'
    case 'apply':
      return 'warning'
    default:
      return 'default'
  }
}

const columns = computed<DataTableColumns<ResourceHistory>>(() => [
  {
    title: 'ID',
    key: 'id',
    width: 80,
    render: (row) => h('span', { class: 'font-mono text-xs' }, String(row.id)),
  },
  {
    title: t('resourceHistory.operator', 'Operator'),
    key: 'operator',
    render: (row) => {
      const extra =
        row.operator?.provider === 'api_key'
          ? ' apikey'
          : row.operationSource === 'ai'
            ? ' AI'
            : ''
      return h('span', { class: 'font-medium' }, `${getResourceHistoryOperatorName(row)}${extra}`)
    },
  },
  {
    title: t('resourceHistory.operationTime', 'Time'),
    key: 'createdAt',
    width: 200,
    render: (row) => h('span', { class: 'text-xs text-muted-foreground' }, formatDate(row.createdAt)),
  },
  {
    title: t('resourceHistory.operationType', 'Operation'),
    key: 'operationType',
    width: 140,
    render: (row) =>
      h(
        NTag,
        { size: 'small', type: operationTagType(row.operationType), bordered: false },
        { default: () => row.operationType }
      ),
  },
  {
    title: t('resourceHistory.status', 'Status'),
    key: 'success',
    width: 120,
    render: (row) =>
      h(
        NTag,
        { size: 'small', type: row.success ? 'success' : 'error', bordered: false },
        { default: () => (row.success ? t('resourceHistory.success', 'Success') : t('resourceHistory.failed', 'Failed')) }
      ),
  },
  {
    title: t('resourceHistory.actions', 'Actions'),
    key: 'actions',
    width: 160,
    render: (row) => {
      if (!row.success) {
        return h(
          NButton,
          {
            secondary: true,
            size: 'small',
            disabled: !row.errorMessage,
            onClick: () => {
              selected.value = row
              showError.value = true
            },
          },
          {
            default: () => t('resourceHistory.viewError', 'view error'),
            icon: () => h(IconAlertCircle, { size: 16 }),
          }
        )
      }
      return h(
        NButton,
        {
          secondary: true,
          size: 'small',
          disabled: !row.resourceYaml && !row.previousYaml,
          onClick: () => {
            selected.value = row
            showDiff.value = true
          },
        },
        {
          default: () => t('resourceHistory.viewDiff', 'View diff'),
          icon: () => h(IconEye, { size: 16 }),
        }
      )
    },
  },
])
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="text-base font-medium">{{ t('resourceHistory.title', 'History') }}</div>
    </template>

    <NDataTable
      :columns="columns"
      :data="history"
      :loading="historyQuery.isLoading.value"
      size="small"
      :max-height="520"
      :pagination="{
        page: currentPage,
        pageSize,
        pageCount: pagination?.totalPages || 1,
        itemCount: pagination?.total || 0,
        onChange: (p: number) => {
          currentPage = p
          historyQuery.refetch()
        },
      }"
    />
  </NCard>

  <YamlDiffViewer
    v-if="selected"
    v-model:show="showDiff"
    :title="t('resourceHistory.yamlDiff', 'YAML Diff')"
    :original="selected.previousYaml || ''"
    :modified="selected.resourceYaml || ''"
    :current="currentYaml"
    :is-rolling-back="isRollingBack"
    @rollback="rollback"
  />

  <NModal v-model:show="showError" preset="card" style="width: min(900px, calc(100vw - 1rem));">
    <template #header>
      <div class="text-base font-medium">{{ t('resourceHistory.errorDetails', 'error details') }}</div>
    </template>
    <pre class="bg-red-50 text-red-700 p-3 rounded border max-h-[60vh] overflow-auto text-xs">
{{ selected?.errorMessage || t('resourceHistory.noErrorMessage', 'no error message available') }}
    </pre>
  </NModal>
</template>

