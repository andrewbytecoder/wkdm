<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NTabPane, NTabs, useMessage } from 'naive-ui'
import * as yaml from 'js-yaml'

import type { ResourceType } from '@/types/api'
import { usePageTitle } from '../../composables/use-page-title'
import { useDescribeResource, useResourceDetail, useUpdateResource } from '../../composables/use-k8s-resources'

import EventTable from '../../components/EventTable.vue'
import RelatedResourcesTable from '../../components/RelatedResourcesTable.vue'
import ResourceHistoryTable from '../../components/ResourceHistoryTable.vue'
import SimpleYamlEditor from '../../components/SimpleYamlEditor.vue'
import YamlDiffViewer from '../../components/YamlDiffViewer.vue'

const props = defineProps<{ resource: string; namespace?: string; name: string }>()
const { t } = useI18n()
const message = useMessage()

usePageTitle(props.name ? `${props.name} (${props.resource})` : 'Resource')

const active = ref('overview')
const namespace = computed(() => props.namespace || '_all')

const { data, isLoading, error, refetch } = useResourceDetail<any>(
  props.resource,
  props.name,
  namespace.value
)
const { data: describe, isLoading: isDescribeLoading, refetch: refetchDescribe } = useDescribeResource(
  props.resource,
  props.name,
  namespace.value,
  { enabled: false }
)

const yamlText = ref('')
const yamlOriginal = ref('')
watchEffect(() => {
  if (data.value) {
    const dumped = yaml.dump(data.value, { indent: 2 })
    yamlOriginal.value = dumped
    yamlText.value = dumped
  }
})

const { mutateAsync: saveYaml, isPending: isSaving } = useUpdateResource()
const showDiff = ref(false)

async function handleRefresh() {
  await refetch()
  if (active.value === 'describe') await refetchDescribe()
}

async function openDescribe() {
  active.value = 'describe'
  await refetchDescribe()
}

async function handleSave() {
  try {
    const parsed = yaml.load(yamlText.value) as any
    await saveYaml({ resource: props.resource, name: props.name, namespace: namespace.value, body: parsed })
    message.success(t('detail.status.yamlSaved', 'YAML saved'))
    await refetch()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div class="min-w-0">
        <h1 class="text-lg font-bold">{{ props.name }}</h1>
        <p class="text-muted-foreground">
          {{ t('detail.fields.namespace', 'Namespace') }}:
          <span class="font-medium">{{ namespace }}</span>
        </p>
      </div>
      <div class="flex w-full flex-wrap gap-2 md:w-auto md:justify-end">
        <NButton secondary size="small" :loading="isLoading" @click="handleRefresh">
          {{ t('detail.buttons.refresh', 'Refresh') }}
        </NButton>
        <NButton secondary size="small" @click="openDescribe">
          {{ t('detail.buttons.describe', 'Describe') }}
        </NButton>
      </div>
    </div>

    <NCard size="small">
      <div v-if="isLoading" class="py-6 text-sm text-muted-foreground">
        {{ t('common.loading', 'Loading...') }}
      </div>
      <div v-else-if="error" class="py-6 text-sm text-red-600">
        {{ String(error) }}
      </div>
      <div v-else>
        <NTabs v-model:value="active" type="line" animated>
          <NTabPane name="overview" :tab="t('detail.tabs.overview', 'Overview')">
            <pre class="rounded border bg-background p-3 text-xs overflow-auto">{{ JSON.stringify(data, null, 2) }}</pre>
          </NTabPane>
          <NTabPane name="yaml" :tab="t('detail.tabs.yaml', 'YAML')">
            <div class="space-y-3">
              <SimpleYamlEditor v-model:value="yamlText" height="520px" />
              <div class="flex justify-end gap-2">
                <NButton secondary :disabled="isSaving" @click="showDiff = true">
                  {{ t('yamlEditor.diff', 'Diff') }}
                </NButton>
                <NButton type="primary" :loading="isSaving" :disabled="isSaving" @click="handleSave">
                  {{ t('yamlEditor.save', 'Save') }}
                </NButton>
              </div>
            </div>
          </NTabPane>
          <NTabPane name="describe" :tab="t('detail.tabs.describe', 'Describe')">
            <div v-if="isDescribeLoading" class="py-6 text-sm text-muted-foreground">
              {{ t('common.loading', 'Loading...') }}
            </div>
            <pre v-else class="rounded border bg-background p-3 text-xs overflow-auto">{{ describe?.result || '' }}</pre>
          </NTabPane>
          <NTabPane name="events" :tab="t('detail.tabs.events', 'Events')">
            <EventTable :resource="props.resource" :name="props.name" :namespace="namespace" />
          </NTabPane>
          <NTabPane name="related" :tab="t('detail.tabs.related', 'Related')">
            <RelatedResourcesTable :resource="props.resource as ResourceType" :name="props.name" :namespace="namespace" />
          </NTabPane>
          <NTabPane name="history" :tab="t('detail.tabs.history', 'History')">
            <ResourceHistoryTable
              :resource-type="props.resource as ResourceType"
              :name="props.name"
              :namespace="namespace"
              :current-resource="data"
            />
          </NTabPane>
        </NTabs>
      </div>
    </NCard>
  </div>

  <YamlDiffViewer
    v-model:show="showDiff"
    :title="t('yamlEditor.diffTitle', 'YAML Diff')"
    :original="yamlOriginal"
    :current="yamlText"
    :modified="yamlText"
    @rollback="(v) => (yamlText = v)"
  />
</template>

