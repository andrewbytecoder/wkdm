<script setup lang="ts">
import { computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { NCard, NDataTable, NTag, type DataTableColumns } from 'naive-ui'

import { useResourcesEvents } from '../composables/use-k8s-resources'

type K8sEvent = {
  type?: string
  reason?: string
  message?: string
  reportingComponent?: string
  firstTimestamp?: string
  lastTimestamp?: string
  eventTime?: string
}

const props = defineProps<{ resource: string; name: string; namespace?: string }>()
const { t } = useI18n()

const { data: events = [], isLoading } = useResourcesEvents(props.resource, props.name, props.namespace)

const columns = computed<DataTableColumns<K8sEvent>>(() => [
  {
    title: t('events.type', 'Type'),
    key: 'type',
    render: (row) =>
      h(
        NTag,
        { size: 'small', type: row.type === 'Normal' ? 'success' : 'error' },
        { default: () => row.type || '-' }
      ),
  },
  {
    title: t('events.reason', 'Reason'),
    key: 'reason',
    render: (row) => h('div', { class: 'font-medium' }, row.reason || '-'),
  },
  {
    title: t('events.message', 'Message'),
    key: 'message',
    render: (row) =>
      h('div', { class: 'text-sm whitespace-pre-wrap' }, row.message || ''),
  },
  {
    title: t('events.source', 'Source'),
    key: 'source',
    render: (row) =>
      h(
        'span',
        { class: 'text-muted-foreground text-sm' },
        row.reportingComponent || '-'
      ),
  },
  {
    title: t('events.firstSeen', 'First Seen'),
    key: 'first',
    render: (row) =>
      h(
        'span',
        { class: 'text-muted-foreground text-sm' },
        row.firstTimestamp || row.eventTime || '-'
      ),
  },
  {
    title: t('events.lastSeen', 'Last Seen'),
    key: 'last',
    render: (row) =>
      h(
        'span',
        { class: 'text-muted-foreground text-sm' },
        row.lastTimestamp || row.eventTime || '-'
      ),
  },
])
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="text-base font-medium">{{ t('events.title', 'Events') }}</div>
    </template>

    <NDataTable :columns="columns" :data="events" :bordered="false" :loading="isLoading" />
    <div v-if="!isLoading && events.length === 0" class="py-6 text-sm text-muted-foreground text-center">
      {{ t('events.noEventsFound', 'No events found') }}
    </div>
  </NCard>
</template>

