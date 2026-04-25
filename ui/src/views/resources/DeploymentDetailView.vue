<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NCard,
  NInputNumber,
  NPopover,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage,
} from 'naive-ui'
import * as yaml from 'js-yaml'

import { apiClient } from '@/lib/api-client'
import {
  buildDeploymentOverviewViewModel,
  filterPodsOwnedByDeployment,
  filterReplicaSetsOwnedByDeployment,
} from '@/lib/k8s'

import { usePageTitle } from '../../composables/use-page-title'
import { useDescribeResource, useResourceDetail, useResourcesList, useUpdateResource } from '../../composables/use-k8s-resources'
import ContainerTable from '../../components/ContainerTable.vue'
import PodMonitoring from '../../components/PodMonitoring.vue'
import ResourceHistoryTable from '../../components/ResourceHistoryTable.vue'
import RelatedResourcesTable from '../../components/RelatedResourcesTable.vue'
import SimpleYamlEditor from '../../components/SimpleYamlEditor.vue'
import VolumeTable from '../../components/VolumeTable.vue'
import EventTable from '../../components/EventTable.vue'
import YamlDiffViewer from '../../components/YamlDiffViewer.vue'

type Deployment = any
type Pod = any
type ReplicaSet = any

const props = defineProps<{ namespace: string; name: string }>()
const { t } = useI18n()
const message = useMessage()

usePageTitle(`${props.name} (Deployment)`)

const active = ref('overview')
const refreshInterval = ref<number>(0)

const { data: deployment, isLoading, error, refetch } = useResourceDetail<Deployment>(
  'deployments',
  props.name,
  props.namespace,
  { staleTime: 0 }
)

const labelSelector = computed(() => {
  const labels = deployment.value?.spec?.selector?.matchLabels
  if (!labels) return ''
  return Object.entries(labels)
    .map(([k, v]) => `${k}=${v}`)
    .join(',')
})

const podsQuery = useResourcesList<{ items: Pod[] }>('pods', props.namespace, {
  reduce: false,
  labelSelector: labelSelector.value || undefined,
  enabled: computed(() => !!labelSelector.value).value,
})

const replicaSetsQuery = useResourcesList<{ items: ReplicaSet[] }>('replicasets', props.namespace, {
  reduce: false,
  labelSelector: labelSelector.value || undefined,
  enabled: computed(() => !!labelSelector.value).value,
})

const relatedReplicaSets = computed(() =>
  filterReplicaSetsOwnedByDeployment(replicaSetsQuery.data.value?.items, deployment.value)
)
const relatedPods = computed(() =>
  filterPodsOwnedByDeployment(podsQuery.data.value?.items, deployment.value, relatedReplicaSets.value)
)

const overview = computed(() => (deployment.value ? buildDeploymentOverviewViewModel(deployment.value) : null))

const yamlText = ref('')
const yamlOriginal = ref('')
watchEffect(() => {
  if (deployment.value) {
    const dumped = yaml.dump(deployment.value, { indent: 2 })
    yamlOriginal.value = dumped
    yamlText.value = dumped
  }
})

const showDiff = ref(false)
const scaleOpen = ref(false)
const restartOpen = ref(false)
const scaleReplicas = ref<number>(1)

watchEffect(() => {
  if (deployment.value?.spec?.replicas !== undefined) {
    scaleReplicas.value = deployment.value.spec.replicas
  }
})

const { mutateAsync: saveResource, isPending: isSaving } = useUpdateResource()
const { data: describe, isLoading: isDescribeLoading, refetch: refetchDescribe } = useDescribeResource(
  'deployments',
  props.name,
  props.namespace,
  { enabled: false }
)

async function handleRefresh() {
  await refetch()
  if (active.value === 'describe') await refetchDescribe()
}

async function openDescribe() {
  active.value = 'describe'
  await refetchDescribe()
}

async function handleSaveYaml() {
  try {
    const parsed = yaml.load(yamlText.value) as any
    await saveResource({
      resource: 'deployments',
      name: props.name,
      namespace: props.namespace,
      body: parsed,
    })
    message.success(t('detail.status.yamlSaved', 'YAML saved'))
    refreshInterval.value = 1000
    await refetch()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleScale() {
  try {
    await apiClient.patch(`/deployments/${props.namespace}/${props.name}`, {
      spec: { replicas: scaleReplicas.value },
    })
    message.success(t('detail.dialogs.scaleDeployment.scaleButton', 'Scaled'))
    scaleOpen.value = false
    refreshInterval.value = 1000
    await refetch()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleRestart() {
  try {
    const d = deployment.value
    if (!d) return
    const next = JSON.parse(JSON.stringify(d))
    next.spec = next.spec || {}
    next.spec.template = next.spec.template || {}
    next.spec.template.metadata = next.spec.template.metadata || {}
    next.spec.template.metadata.annotations = next.spec.template.metadata.annotations || {}
    next.spec.template.metadata.annotations['kite.kubernetes.io/restartedAt'] = new Date().toISOString()
    await saveResource({
      resource: 'deployments',
      name: props.name,
      namespace: props.namespace,
      body: next,
    })
    message.success(t('detail.dialogs.restartDeployment.restartButton', 'Restart initiated'))
    restartOpen.value = false
    refreshInterval.value = 1000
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
          <span class="font-medium">{{ props.namespace }}</span>
        </p>
      </div>
      <div class="flex w-full flex-wrap gap-2 md:w-auto md:justify-end">
        <NButton secondary size="small" :loading="isLoading" @click="handleRefresh">
          {{ t('detail.buttons.refresh', 'Refresh') }}
        </NButton>
        <NButton secondary size="small" @click="openDescribe">
          {{ t('detail.buttons.describe', 'Describe') }}
        </NButton>

        <NPopover v-model:show="scaleOpen" trigger="click" placement="bottom-end">
          <template #trigger>
            <NButton secondary size="small">
              {{ t('detail.buttons.scale', 'Scale') }}
            </NButton>
          </template>
          <div class="w-[320px] space-y-3">
            <div class="font-medium">{{ t('detail.dialogs.scaleDeployment.title', 'Scale deployment') }}</div>
            <div class="text-sm text-muted-foreground">
              {{ t('detail.dialogs.scaleDeployment.description', 'Set desired replicas') }}
            </div>
            <NInputNumber v-model:value="scaleReplicas" :min="0" class="w-full" />
            <NButton type="primary" class="w-full" @click="handleScale">
              {{ t('detail.dialogs.scaleDeployment.scaleButton', 'Scale') }}
            </NButton>
          </div>
        </NPopover>

        <NPopover v-model:show="restartOpen" trigger="click" placement="bottom-end">
          <template #trigger>
            <NButton secondary size="small">
              {{ t('detail.buttons.restart', 'Restart') }}
            </NButton>
          </template>
          <div class="w-[320px] space-y-3">
            <div class="font-medium">{{ t('detail.dialogs.restartDeployment.title', 'Restart deployment') }}</div>
            <div class="text-sm text-muted-foreground">
              {{ t('detail.dialogs.restartDeployment.description', 'Trigger rollout restart') }}
            </div>
            <NSpace justify="end">
              <NButton secondary size="small" @click="restartOpen = false">
                {{ t('detail.buttons.cancel', 'Cancel') }}
              </NButton>
              <NButton type="primary" size="small" @click="handleRestart">
                {{ t('detail.dialogs.restartDeployment.restartButton', 'Restart') }}
              </NButton>
            </NSpace>
          </div>
        </NPopover>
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
            <div class="space-y-3">
              <NCard size="small">
                <template #header>
                  <div class="flex items-center gap-2">
                    <div class="text-base font-medium">
                      {{ t('detail.sections.statusOverview', 'Status overview') }}
                    </div>
                    <NTag v-if="overview" size="small" type="info">{{ overview.status }}</NTag>
                  </div>
                </template>
                <div class="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.readyReplicas', 'Ready') }}</div>
                    <div class="font-medium">{{ overview?.readyReplicas ?? '-' }}</div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.specReplicas', 'Desired') }}</div>
                    <div class="font-medium">{{ overview?.specReplicas ?? '-' }}</div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.updatedReplicas', 'Updated') }}</div>
                    <div class="font-medium">{{ overview?.updatedReplicas ?? '-' }}</div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.availableReplicas', 'Available') }}</div>
                    <div class="font-medium">{{ overview?.availableReplicas ?? '-' }}</div>
                  </div>
                </div>
              </NCard>

              <div v-if="(deployment?.spec?.template?.spec?.initContainers?.length || 0) > 0" class="space-y-2">
                <div class="text-sm font-medium">
                  {{ t('detail.sections.initContainers', 'Init containers') }}
                  ({{ deployment.spec.template.spec.initContainers.length }})
                </div>
                <div class="space-y-2">
                  <ContainerTable
                    v-for="c in deployment.spec.template.spec.initContainers"
                    :key="c.name"
                    :container="c"
                    init
                  />
                </div>
              </div>

              <div class="space-y-2">
                <div class="text-sm font-medium">
                  {{ t('detail.sections.containers', 'Containers') }}
                  ({{ deployment?.spec?.template?.spec?.containers?.length || 0 }})
                </div>
                <div class="space-y-2">
                  <ContainerTable
                    v-for="c in (deployment?.spec?.template?.spec?.containers || [])"
                    :key="c.name"
                    :container="c"
                  />
                </div>
              </div>
            </div>
          </NTabPane>

          <NTabPane name="yaml" :tab="t('detail.tabs.yaml', 'YAML')">
            <div class="space-y-3">
              <SimpleYamlEditor v-model:value="yamlText" height="520px" />
              <div class="flex justify-end gap-2">
                <NButton secondary :disabled="isSaving" @click="showDiff = true">
                  {{ t('yamlEditor.diff', 'Diff') }}
                </NButton>
                <NButton type="primary" :loading="isSaving" :disabled="isSaving" @click="handleSaveYaml">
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
            <EventTable resource="deployments" :name="props.name" :namespace="props.namespace" />
          </NTabPane>

          <NTabPane name="related" :tab="t('detail.tabs.related', 'Related')">
            <RelatedResourcesTable resource="deployments" :name="props.name" :namespace="props.namespace" />
          </NTabPane>

          <NTabPane name="history" :tab="t('detail.tabs.history', 'History')">
            <ResourceHistoryTable resource-type="deployments" :name="props.name" :namespace="props.namespace" :current-resource="deployment" />
          </NTabPane>

          <NTabPane name="monitor" :tab="t('detail.tabs.monitor', 'Monitor')">
            <PodMonitoring
              :namespace="props.namespace"
              :pods="relatedPods || []"
              :containers="deployment?.spec?.template?.spec?.containers || []"
              :init-containers="deployment?.spec?.template?.spec?.initContainers || []"
              :label-selector="labelSelector || undefined"
            />
          </NTabPane>

          <NTabPane name="volumes" :tab="t('detail.tabs.volumes', 'Volumes')">
            <VolumeTable
              :namespace="props.namespace"
              :volumes="deployment?.spec?.template?.spec?.volumes || []"
              :containers="deployment?.spec?.template?.spec?.containers || []"
              :is-loading="isLoading"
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

