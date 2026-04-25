<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NDivider, NSpace, NTabPane, NTabs, useMessage } from 'naive-ui'
import * as yaml from 'js-yaml'

import { usePageTitle } from '../../composables/use-page-title'
import { useDescribeResource, useResourceDetail, useUpdateResource } from '../../composables/use-k8s-resources'
import { getPodErrorMessage, getPodStatus } from '@/lib/k8s'
import { formatDate, translatePodStatus } from '@/lib/utils'
import SimpleYamlEditor from '../../components/SimpleYamlEditor.vue'
import YamlDiffViewer from '../../components/YamlDiffViewer.vue'
import EventTable from '../../components/EventTable.vue'
import PodLogsViewer from '../../components/PodLogsViewer.vue'
import PodTerminal from '../../components/PodTerminal.vue'
import PodFileBrowser from '../../components/PodFileBrowser.vue'
import RelatedResourcesTable from '../../components/RelatedResourcesTable.vue'
import PodMonitoring from '../../components/PodMonitoring.vue'
import ResourceHistoryTable from '../../components/ResourceHistoryTable.vue'
import VolumeTable from '../../components/VolumeTable.vue'
import ContainerInfoCard from '../../components/ContainerInfoCard.vue'
import ContainerTable from '../../components/ContainerTable.vue'
import ContainerEditDialog from '../../components/ContainerEditDialog.vue'

type Pod = any

const props = defineProps<{ namespace: string; name: string }>()
const { t } = useI18n()
const message = useMessage()

usePageTitle(`${props.name} (Pod)`)

const active = ref('overview')

const { data: pod, isLoading, error, refetch } = useResourceDetail<Pod>('pods', props.name, props.namespace)
const { data: describe, isLoading: isDescribeLoading, refetch: refetchDescribe } = useDescribeResource(
  'pods',
  props.name,
  props.namespace,
  { enabled: false }
)

const yamlText = ref('')
const yamlOriginal = ref('')
watchEffect(() => {
  if (pod.value) {
    const dumped = yaml.dump(pod.value, { indent: 2 })
    yamlOriginal.value = dumped
    yamlText.value = dumped
  }
})

const { mutateAsync: saveYaml, isPending: isSaving } = useUpdateResource()

const showYamlDiff = ref(false)

const podStatus = computed(() => getPodStatus(pod.value))
const podErrorMessage = computed(() => (pod.value ? getPodErrorMessage(pod.value) : ''))
const containerStatusByName = computed<Record<string, any>>(() => {
  const map: Record<string, any> = {}
  const statuses = pod.value?.status?.containerStatuses || []
  for (const s of statuses) {
    if (s?.name) map[s.name] = s
  }
  const initStatuses = pod.value?.status?.initContainerStatuses || []
  for (const s of initStatuses) {
    if (s?.name) map[s.name] = s
  }
  return map
})

const showContainerEditor = ref(false)
const editingContainerName = ref<string>('')
const editingContainerInit = ref(false)
const editingContainer = computed<any>(() => {
  if (!pod.value) return null
  const list = editingContainerInit.value
    ? pod.value?.spec?.initContainers || []
    : pod.value?.spec?.containers || []
  return list.find((c: any) => c.name === editingContainerName.value) || null
})

function openContainerEditor(container: any, init: boolean) {
  editingContainerName.value = container?.name || ''
  editingContainerInit.value = init
  showContainerEditor.value = true
}

function applyEditedContainer(updated: any) {
  try {
    const parsed = yaml.load(yamlText.value) as any
    if (!parsed?.spec) parsed.spec = {}
    const key = editingContainerInit.value ? 'initContainers' : 'containers'
    const list: any[] = Array.isArray(parsed.spec[key]) ? parsed.spec[key] : []
    const idx = list.findIndex((c) => c?.name === updated?.name)
    if (idx >= 0) list[idx] = updated
    else list.push(updated)
    parsed.spec[key] = list
    yamlText.value = yaml.dump(parsed, { indent: 2 })
    message.success(t('containerEditor.applied', 'Applied to YAML. Click Save to persist.'))
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleRefresh() {
  await refetch()
  if (active.value === 'describe') {
    await refetchDescribe()
  }
}

async function handleSave() {
  try {
    const parsed = yaml.load(yamlText.value) as any
    await saveYaml({ resource: 'pods', name: props.name, namespace: props.namespace, body: parsed })
    message.success(t('detail.status.yamlSaved', 'YAML saved'))
    await refetch()
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function openDescribe() {
  active.value = 'describe'
  await refetchDescribe()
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
                  <div class="text-base font-medium">
                    {{ t('detail.sections.statusOverview', 'Status overview') }}
                  </div>
                </template>
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4 text-sm">
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.phase', 'Phase') }}</div>
                    <div class="font-medium">
                      {{ translatePodStatus(podStatus.reason, (k: any, o?: any) => t(k, o)) }}
                    </div>
                    <div v-if="podErrorMessage" class="text-xs text-red-600 mt-1">
                      {{ podErrorMessage }}
                    </div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">
                      {{ t('detail.fields.readyContainers', 'Ready containers') }}
                    </div>
                    <div class="font-medium">
                      {{ podStatus.readyContainers }} / {{ podStatus.totalContainers }}
                    </div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">
                      {{ t('detail.fields.restartCount', 'Restarts') }}
                    </div>
                    <div class="font-medium">{{ podStatus.restartString }}</div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.node', 'Node') }}</div>
                    <div class="font-medium truncate">
                      {{ pod?.spec?.nodeName || t('detail.fields.notAssigned', 'Not assigned') }}
                    </div>
                  </div>
                </div>
              </NCard>

              <NCard size="small">
                <template #header>
                  <div class="text-base font-medium">
                    {{ t('detail.sections.podInformation', 'Pod information') }}
                  </div>
                </template>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.created', 'Created') }}</div>
                    <div class="font-medium">
                      {{ pod?.metadata?.creationTimestamp ? formatDate(pod.metadata.creationTimestamp, true) : '-' }}
                    </div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.started', 'Started') }}</div>
                    <div class="font-medium">
                      {{ pod?.status?.startTime ? formatDate(pod.status.startTime) : t('detail.fields.notStarted', 'Not started') }}
                    </div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.podIP', 'Pod IP') }}</div>
                    <div class="font-mono">{{ pod?.status?.podIP || t('detail.fields.notAssigned', 'Not assigned') }}</div>
                  </div>
                  <div>
                    <div class="text-xs text-muted-foreground">{{ t('detail.fields.hostIP', 'Host IP') }}</div>
                    <div class="font-mono">{{ pod?.status?.hostIP || t('detail.fields.notAssigned', 'Not assigned') }}</div>
                  </div>
                </div>
              </NCard>

              <div v-if="(pod?.spec?.initContainers?.length || 0) > 0" class="space-y-2">
                <div class="text-sm font-medium">
                  {{ t('detail.sections.initContainers', 'Init containers') }} ({{ pod.spec.initContainers.length }})
                </div>
                <div class="space-y-2">
                  <ContainerInfoCard
                    v-for="c in (pod?.spec?.initContainers || [])"
                    :key="c.name"
                    :container="c"
                    :status="containerStatusByName[c.name]"
                    init
                  />
                </div>
              </div>

              <div class="space-y-2">
                <div class="text-sm font-medium">
                  {{ t('detail.sections.containers', 'Containers') }} ({{ pod?.spec?.containers?.length || 0 }})
                </div>
                <div class="space-y-2">
                  <ContainerInfoCard
                    v-for="c in (pod?.spec?.containers || [])"
                    :key="c.name"
                    :container="c"
                    :status="containerStatusByName[c.name]"
                  />
                </div>
              </div>

              <NCard v-if="(pod?.status?.conditions?.length || 0) > 0" size="small">
                <template #header>
                  <div class="text-base font-medium">{{ t('detail.sections.conditions', 'Conditions') }}</div>
                </template>
                <div class="space-y-2">
                  <div
                    v-for="(cond, idx) in pod.status.conditions"
                    :key="idx"
                    class="flex items-center gap-3 p-2 border rounded"
                  >
                    <NTag size="small" :type="cond.status === 'True' ? 'success' : 'default'">{{ cond.type }}</NTag>
                    <span class="text-sm">{{ cond.message }}</span>
                    <span class="text-xs text-muted-foreground ml-auto">
                      {{ cond.lastTransitionTime ? formatDate(cond.lastTransitionTime) : '' }}
                    </span>
                  </div>
                </div>
              </NCard>
            </div>
          </NTabPane>
          <NTabPane name="containers" :tab="t('detail.sections.containers', 'Containers')">
            <div class="space-y-3">
              <div v-if="(pod?.spec?.initContainers?.length || 0) > 0" class="space-y-2">
                <div class="text-sm font-medium">
                  {{ t('detail.sections.initContainers', 'Init containers') }} ({{ pod.spec.initContainers.length }})
                </div>
                <div class="space-y-2">
                  <ContainerTable
                    v-for="c in (pod?.spec?.initContainers || [])"
                    :key="c.name"
                    :container="c"
                    init
                    editable
                    @edit="(c) => openContainerEditor(c, true)"
                  />
                </div>
              </div>

              <div class="space-y-2">
                <div class="text-sm font-medium">
                  {{ t('detail.sections.containers', 'Containers') }} ({{ pod?.spec?.containers?.length || 0 }})
                </div>
                <div class="space-y-2">
                  <ContainerTable
                    v-for="c in (pod?.spec?.containers || [])"
                    :key="c.name"
                    :container="c"
                    editable
                    @edit="(c) => openContainerEditor(c, false)"
                  />
                </div>
              </div>
            </div>
          </NTabPane>
          <NTabPane name="yaml" :tab="t('detail.tabs.yaml', 'YAML')">
            <div class="space-y-3">
              <SimpleYamlEditor v-model:value="yamlText" height="520px" />
              <div class="flex justify-end gap-2">
                <NButton secondary :disabled="isSaving" @click="showYamlDiff = true">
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
            <EventTable resource="pods" :name="props.name" :namespace="props.namespace" />
          </NTabPane>
          <NTabPane name="logs" :tab="t('detail.tabs.logs', 'Logs')">
            <PodLogsViewer
              :namespace="props.namespace"
              :pod-name="props.name"
              :containers="pod?.spec?.containers || []"
              :init-containers="pod?.spec?.initContainers || []"
            />
          </NTabPane>
          <NTabPane name="terminal" :tab="t('detail.tabs.terminal', 'Terminal')">
            <PodTerminal
              :namespace="props.namespace"
              :pod-name="props.name"
              :containers="pod?.spec?.containers || []"
              :init-containers="pod?.spec?.initContainers || []"
            />
          </NTabPane>
          <NTabPane name="files" :tab="t('detail.tabs.files', 'Files')">
            <PodFileBrowser
              :namespace="props.namespace"
              :pod-name="props.name"
              :containers="pod?.spec?.containers || []"
              :init-containers="pod?.spec?.initContainers || []"
            />
          </NTabPane>
          <NTabPane name="related" :tab="t('detail.tabs.related', 'Related')">
            <RelatedResourcesTable resource="pods" :name="props.name" :namespace="props.namespace" />
          </NTabPane>
          <NTabPane name="monitor" :tab="t('detail.tabs.monitor', 'Monitor')">
            <PodMonitoring
              :namespace="props.namespace"
              :pod-name="props.name"
              :containers="pod?.spec?.containers || []"
              :init-containers="pod?.spec?.initContainers || []"
            />
          </NTabPane>
          <NTabPane name="history" :tab="t('detail.tabs.history', 'History')">
            <ResourceHistoryTable
              resource-type="pods"
              :name="props.name"
              :namespace="props.namespace"
              :current-resource="pod"
            />
          </NTabPane>
          <NTabPane name="volumes" :tab="t('detail.tabs.volumes', 'Volumes')">
            <VolumeTable
              :namespace="props.namespace"
              :volumes="pod?.spec?.volumes || []"
              :containers="pod?.spec?.containers || []"
              :is-loading="isLoading"
            />
          </NTabPane>
        </NTabs>
      </div>
    </NCard>
  </div>

  <YamlDiffViewer
    v-model:show="showYamlDiff"
    :title="t('yamlEditor.diffTitle', 'YAML Diff')"
    :original="yamlOriginal"
    :current="yamlText"
    :modified="yamlText"
    @rollback="(v) => (yamlText = v)"
  />

  <ContainerEditDialog
    v-model:show="showContainerEditor"
    :container="editingContainer"
    @save="applyEditedContainer"
  />
</template>

