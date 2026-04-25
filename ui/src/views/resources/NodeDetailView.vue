<script setup lang="ts">
import { computed, h, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NPopover,
  NSpace,
  NSelect,
  NTabPane,
  NTabs,
  NTag,
  useMessage,
  type DataTableColumns,
} from 'naive-ui'
import * as yaml from 'js-yaml'

import { enrichNodeConditionsWithHealth, formatCPU, formatDate, formatMemory, translateError } from '@/lib/utils'
import { usePageTitle } from '../../composables/use-page-title'
import { useDescribeResource, useResourceDetail, useResourcesList, useUpdateResource } from '../../composables/use-k8s-resources'
import {
  useCordonNode,
  useDrainNode,
  useTaintNode,
  useUncordonNode,
  useUntaintNode,
} from '../../composables/use-node-ops'
import EventTable from '../../components/EventTable.vue'
import NodeMonitoring from '../../components/NodeMonitoring.vue'
import NodeTerminal from '../../components/NodeTerminal.vue'
import RelatedResourcesTable from '../../components/RelatedResourcesTable.vue'
import ResourceHistoryTable from '../../components/ResourceHistoryTable.vue'
import SimpleYamlEditor from '../../components/SimpleYamlEditor.vue'
import YamlDiffViewer from '../../components/YamlDiffViewer.vue'

type Node = any
type Pod = any

const props = defineProps<{ name: string }>()
const { t } = useI18n()
const message = useMessage()

usePageTitle(`${props.name} (Node)`)

const active = ref('overview')

const { data: node, isLoading, error, refetch } = useResourceDetail<Node>('nodes', props.name, '_all', {
  staleTime: 0,
})

const podsQuery = useResourcesList<{ items: Pod[] }>('pods', '_all', {
  reduce: false,
  fieldSelector: computed(() => `spec.nodeName=${props.name}`).value,
})

const relatedPods = computed(() => podsQuery.data.value?.items || [])

const yamlText = ref('')
const yamlOriginal = ref('')
watchEffect(() => {
  if (node.value) {
    const dumped = yaml.dump(node.value, { indent: 2 })
    yamlOriginal.value = dumped
    yamlText.value = dumped
  }
})

const showDiff = ref(false)

const { mutateAsync: saveResource, isPending: isSaving } = useUpdateResource()
const { data: describe, isLoading: isDescribeLoading, refetch: refetchDescribe } = useDescribeResource(
  'nodes',
  props.name,
  '_all',
  { enabled: false }
)

async function handleRefresh() {
  await refetch()
  if (active.value === 'describe') await refetchDescribe()
  await podsQuery.refetch()
}

async function openDescribe() {
  active.value = 'describe'
  await refetchDescribe()
}

const drainOpen = ref(false)
const taintOpen = ref(false)
const cordonOpen = ref(false)

const drainOptions = ref({
  force: false,
  gracePeriod: 30,
  deleteLocalData: false,
  ignoreDaemonsets: true,
})
const taintData = ref({
  key: '',
  value: '',
  effect: 'NoSchedule' as 'NoSchedule' | 'PreferNoSchedule' | 'NoExecute',
})
const untaintKey = ref('')

const taintEffectOptions = [
  { label: 'NoSchedule', value: 'NoSchedule' },
  { label: 'PreferNoSchedule', value: 'PreferNoSchedule' },
  { label: 'NoExecute', value: 'NoExecute' },
]

const cordon = useCordonNode()
const uncordon = useUncordonNode()
const drain = useDrainNode()
const taint = useTaintNode()
const untaint = useUntaintNode()

async function handleDrain() {
  try {
    await drain.mutateAsync({ nodeName: props.name, ...drainOptions.value })
    message.success(t('detail.dialogs.drainNode.success', 'Node drained successfully'))
    drainOpen.value = false
    await handleRefresh()
  } catch (e) {
    message.error(translateError(e, t as any))
  }
}

async function handleCordon() {
  try {
    await cordon.mutateAsync(props.name)
    message.success(t('detail.dialogs.cordonNode.success', 'Node cordoned successfully'))
    cordonOpen.value = false
    await handleRefresh()
  } catch (e) {
    message.error(translateError(e, t as any))
  }
}

async function handleUncordon() {
  try {
    await uncordon.mutateAsync(props.name)
    message.success(t('detail.buttons.uncordon', 'Uncordon') + ' OK')
    await handleRefresh()
  } catch (e) {
    message.error(translateError(e, t as any))
  }
}

async function handleTaint() {
  if (!taintData.value.key.trim()) {
    message.error(t('detail.dialogs.taintNode.keyRequired', 'Taint key is required'))
    return
  }
  try {
    await taint.mutateAsync({ nodeName: props.name, ...taintData.value })
    message.success(t('detail.dialogs.taintNode.success', 'Node tainted successfully'))
    taintOpen.value = false
    taintData.value = { key: '', value: '', effect: 'NoSchedule' }
    await handleRefresh()
  } catch (e) {
    message.error(translateError(e, t as any))
  }
}

async function handleUntaint(key?: string) {
  const k = (key ?? untaintKey.value).trim()
  if (!k) {
    message.error(t('detail.dialogs.taintNode.keyRequired', 'Taint key is required'))
    return
  }
  try {
    await untaint.mutateAsync({ nodeName: props.name, key: k })
    message.success(t('detail.buttons.remove', 'Remove') + ' OK')
    if (!key) untaintKey.value = ''
    await handleRefresh()
  } catch (e) {
    message.error(translateError(e, t as any))
  }
}

const isUnschedulable = computed(() => !!node.value?.spec?.unschedulable)
const isReady = computed(() =>
  !!node.value?.status?.conditions?.find((c: any) => c.type === 'Ready' && c.status === 'True')
)

const nodeRole = computed(() => {
  const labels = node.value?.metadata?.labels || {}
  const roleKey = Object.keys(labels).find((k) => k.startsWith('node-role.kubernetes.io/'))
  return roleKey ? roleKey.replace('node-role.kubernetes.io/', '') : t('detail.fields.na', 'N/A')
})

const internalIP = computed(() => {
  const addrs = node.value?.status?.addresses || []
  return addrs.find((a: any) => a.type === 'InternalIP')?.address || t('detail.fields.na', 'N/A')
})

const podCIDR = computed(() => node.value?.spec?.podCIDR || t('detail.fields.na', 'N/A'))

const podsColumns = computed<DataTableColumns<Pod>>(() => [
  {
    title: t('pod.name', 'Name'),
    key: 'name',
    render: (row: any) => h('span', { class: 'font-mono text-sm' }, row?.metadata?.name || '-'),
  },
  {
    title: t('pod.namespace', 'Namespace'),
    key: 'namespace',
    render: (row: any) => h('span', { class: 'text-sm text-muted-foreground' }, row?.metadata?.namespace || '-'),
  },
  {
    title: t('common.status', 'Status'),
    key: 'status',
    render: (row: any) => {
      const phase = row?.status?.phase || '-'
      return h(NTag, { size: 'small', type: phase === 'Running' ? 'success' : 'default' }, { default: () => phase })
    },
  },
  {
    title: t('detail.fields.created', 'Created'),
    key: 'created',
    render: (row: any) =>
      h('span', { class: 'text-xs text-muted-foreground' }, row?.metadata?.creationTimestamp ? formatDate(row.metadata.creationTimestamp) : '-'),
  },
])

async function handleSaveYaml(nextYaml: string) {
  try {
    const obj = yaml.load(nextYaml) as any
    await saveResource({ resource: 'nodes', name: props.name, namespace: '_all', body: obj })
    message.success(t('yamlEditor.saved', 'Saved'))
    await handleRefresh()
  } catch (e) {
    message.error(translateError(e, t as any))
  }
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <div class="text-lg font-bold truncate">{{ name }}</div>
          <NTag size="small" :type="isReady ? 'success' : 'error'">
            {{ isReady ? t('detail.fields.ready', 'Ready') : t('detail.fields.notReady', 'Not Ready') }}
          </NTag>
          <NTag v-if="isUnschedulable" size="small" type="warning">
            {{ t('detail.fields.schedulingDisabled', 'Scheduling Disabled') }}
          </NTag>
        </div>
      </div>

      <NSpace wrap justify="end">
        <NButton secondary size="small" @click="handleRefresh">{{ t('detail.buttons.refresh', 'Refresh') }}</NButton>
        <NButton secondary size="small" @click="openDescribe">{{ t('detail.buttons.describe', 'Describe') }}</NButton>

        <NPopover v-model:show="drainOpen" trigger="click" placement="bottom-end">
          <template #trigger>
            <NButton secondary size="small">{{ t('detail.buttons.drain', 'Drain') }}</NButton>
          </template>
          <div class="w-[320px] space-y-3">
            <div>
              <div class="font-medium">{{ t('detail.dialogs.drainNode.title', 'Drain node') }}</div>
              <div class="text-xs text-muted-foreground">
                {{ t('detail.dialogs.drainNode.description', 'Evict pods from this node.') }}
              </div>
            </div>
            <NForm size="small" label-placement="left" label-width="140">
              <NFormItem :label="t('detail.dialogs.drainNode.forceDrain', 'Force')">
                <NCheckbox v-model:checked="drainOptions.force" />
              </NFormItem>
              <NFormItem :label="t('detail.dialogs.drainNode.deleteLocalData', 'Delete local data')">
                <NCheckbox v-model:checked="drainOptions.deleteLocalData" />
              </NFormItem>
              <NFormItem :label="t('detail.dialogs.drainNode.ignoreDaemonSets', 'Ignore daemonsets')">
                <NCheckbox v-model:checked="drainOptions.ignoreDaemonsets" />
              </NFormItem>
              <NFormItem :label="t('detail.dialogs.drainNode.gracePeriod', 'Grace period')">
                <NInputNumber v-model:value="drainOptions.gracePeriod" :min="0" class="w-full" />
              </NFormItem>
            </NForm>
            <NSpace justify="end">
              <NButton tertiary size="small" @click="drainOpen = false">{{ t('detail.buttons.cancel', 'Cancel') }}</NButton>
              <NButton type="error" size="small" :loading="drain.isPending.value" @click="handleDrain">
                {{ t('detail.dialogs.drainNode.drainButton', 'Drain') }}
              </NButton>
            </NSpace>
          </div>
        </NPopover>

        <template v-if="isUnschedulable">
          <NButton secondary size="small" :loading="uncordon.isPending.value" @click="handleUncordon">
            {{ t('detail.buttons.uncordon', 'Uncordon') }}
          </NButton>
        </template>
        <template v-else>
          <NPopover v-model:show="cordonOpen" trigger="click" placement="bottom-end">
            <template #trigger>
              <NButton secondary size="small">{{ t('detail.buttons.cordon', 'Cordon') }}</NButton>
            </template>
            <div class="w-[280px] space-y-3">
              <div>
                <div class="font-medium">{{ t('detail.dialogs.cordonNode.title', 'Cordon node') }}</div>
                <div class="text-xs text-muted-foreground">
                  {{ t('detail.dialogs.cordonNode.description', 'Mark this node as unschedulable.') }}
                </div>
              </div>
              <NSpace justify="end">
                <NButton tertiary size="small" @click="cordonOpen = false">{{ t('detail.buttons.cancel', 'Cancel') }}</NButton>
                <NButton type="error" size="small" :loading="cordon.isPending.value" @click="handleCordon">
                  {{ t('detail.dialogs.cordonNode.cordonButton', 'Cordon') }}
                </NButton>
              </NSpace>
            </div>
          </NPopover>
        </template>

        <NPopover v-model:show="taintOpen" trigger="click" placement="bottom-end">
          <template #trigger>
            <NButton secondary size="small">{{ t('detail.buttons.taint', 'Taint') }}</NButton>
          </template>
          <div class="w-[360px] space-y-3">
            <div>
              <div class="font-medium">{{ t('detail.dialogs.taintNode.title', 'Taint node') }}</div>
              <div class="text-xs text-muted-foreground">
                {{ t('detail.dialogs.taintNode.description', 'Add or update a taint on this node.') }}
              </div>
            </div>
            <NForm size="small" label-placement="left" label-width="90">
              <NFormItem :label="t('detail.dialogs.taintNode.key', 'Key')">
                <NInput v-model:value="taintData.key" placeholder="key" />
              </NFormItem>
              <NFormItem :label="t('detail.dialogs.taintNode.value', 'Value')">
                <NInput v-model:value="taintData.value" placeholder="value" />
              </NFormItem>
              <NFormItem :label="t('detail.dialogs.taintNode.effect', 'Effect')">
                <NSelect v-model:value="taintData.effect" :options="taintEffectOptions" />
              </NFormItem>
            </NForm>
            <NSpace justify="end">
              <NButton tertiary size="small" @click="taintOpen = false">{{ t('detail.buttons.cancel', 'Cancel') }}</NButton>
              <NButton type="error" size="small" :loading="taint.isPending.value" @click="handleTaint">
                {{ t('detail.dialogs.taintNode.addTaintButton', 'Add taint') }}
              </NButton>
            </NSpace>
            <NDivider />
            <div class="text-xs text-muted-foreground">
              {{ t('detail.dialogs.taintNode.remove', 'Remove by key') }}
            </div>
            <NSpace>
              <NInput v-model:value="untaintKey" size="small" placeholder="key" />
              <NButton size="small" :loading="untaint.isPending.value" @click="handleUntaint()">
                {{ t('detail.buttons.remove', 'Remove') }}
              </NButton>
            </NSpace>
          </div>
        </NPopover>
      </NSpace>
    </div>

    <NCard v-if="isLoading" size="small">
      <div class="p-4">{{ t('detail.status.loading', 'Loading...') }}</div>
    </NCard>
    <NCard v-else-if="error || !node" size="small">
      <div class="p-4 text-red-500">{{ (error as any)?.message || error }}</div>
    </NCard>

    <NTabs v-else v-model:value="active" type="line" animated>
      <NTabPane name="overview" :tab="t('detail.tabs.overview', 'Overview')">
        <div class="space-y-4">
          <NCard size="small">
            <template #header>{{ t('detail.sections.statusOverview', 'Status Overview') }}</template>
            <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <div class="text-xs text-muted-foreground">{{ t('common.status', 'Status') }}</div>
                <div class="text-sm font-medium">
                  {{ isReady ? t('detail.fields.ready', 'Ready') : t('detail.fields.notReady', 'Not Ready') }}
                  {{ isUnschedulable ? ` ${t('detail.fields.schedulingDisabled', 'Scheduling Disabled')}` : '' }}
                </div>
              </div>
              <div>
                <div class="text-xs text-muted-foreground">{{ t('detail.fields.role', 'Role') }}</div>
                <div class="text-sm">{{ nodeRole }}</div>
              </div>
              <div>
                <div class="text-xs text-muted-foreground">{{ t('detail.fields.internalIP', 'Internal IP') }}</div>
                <div class="text-sm font-mono">{{ internalIP }}</div>
              </div>
              <div>
                <div class="text-xs text-muted-foreground">{{ t('detail.fields.podCIDR', 'Pod CIDR') }}</div>
                <div class="text-sm font-mono">{{ podCIDR }}</div>
              </div>
            </div>
          </NCard>

          <NCard size="small">
            <template #header>{{ t('detail.sections.nodeInformation', 'Node Information') }}</template>
            <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <div class="text-xs text-muted-foreground">{{ t('detail.fields.created', 'Created') }}</div>
                <div class="text-sm">
                  {{ node.metadata?.creationTimestamp ? formatDate(node.metadata.creationTimestamp, true) : '-' }}
                </div>
              </div>
              <div>
                <div class="text-xs text-muted-foreground">{{ t('detail.fields.kubeletVersion', 'Kubelet') }}</div>
                <div class="text-sm">{{ node.status?.nodeInfo?.kubeletVersion || '-' }}</div>
              </div>
              <div>
                <div class="text-xs text-muted-foreground">{{ t('detail.fields.osImage', 'OS Image') }}</div>
                <div class="text-sm">{{ node.status?.nodeInfo?.osImage || '-' }}</div>
              </div>
            </div>
          </NCard>

          <NCard size="small">
            <template #header>{{ t('detail.sections.resourceCapacity', 'Resource Capacity') }}</template>
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <NCard size="small" embedded>
                <template #header>CPU & {{ t('detail.fields.memory', 'Memory') }}</template>
                <div class="space-y-2 text-sm">
                  <div class="flex justify-between">
                    <span>CPU</span>
                    <span class="font-mono">
                      {{ node.status?.allocatable?.cpu ? formatCPU(node.status.allocatable.cpu) : '-' }}
                    </span>
                  </div>
                  <div class="flex justify-between">
                    <span>{{ t('detail.fields.memory', 'Memory') }}</span>
                    <span class="font-mono">
                      {{ node.status?.allocatable?.memory ? formatMemory(node.status.allocatable.memory) : '-' }}
                    </span>
                  </div>
                </div>
              </NCard>
              <NCard size="small" embedded>
                <template #header>{{ t('detail.fields.pods', 'Pods') }} & {{ t('detail.fields.storage', 'Storage') }}</template>
                <div class="space-y-2 text-sm">
                  <div class="flex justify-between">
                    <span>{{ t('detail.fields.pods', 'Pods') }}</span>
                    <span class="font-mono">{{ node.status?.allocatable?.pods || '-' }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span>{{ t('detail.fields.storage', 'Storage') }}</span>
                    <span class="font-mono">
                      {{
                        node.status?.allocatable?.['ephemeral-storage']
                          ? formatMemory(node.status.allocatable['ephemeral-storage'])
                          : '-'
                      }}
                    </span>
                  </div>
                </div>
              </NCard>
            </div>
          </NCard>

          <NCard v-if="node.spec?.taints?.length" size="small">
            <template #header>{{ t('detail.sections.nodeTaints', 'Node Taints') }}</template>
            <div class="space-y-2">
              <div
                v-for="(ta, idx) in node.spec.taints"
                :key="idx"
                class="flex items-center gap-3 rounded border p-3"
              >
                <NTag size="small" type="info">{{ ta.effect }}</NTag>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-medium">{{ ta.key }}</div>
                  <div v-if="ta.value" class="text-xs text-muted-foreground">= {{ ta.value }}</div>
                </div>
                <div v-if="ta.timeAdded" class="text-xs text-muted-foreground">{{ formatDate(ta.timeAdded) }}</div>
                <NButton size="small" tertiary @click="handleUntaint(ta.key)">{{ t('detail.buttons.remove', 'Remove') }}</NButton>
              </div>
            </div>
          </NCard>

          <NCard v-if="node.status?.conditions?.length" size="small">
            <template #header>{{ t('detail.sections.nodeConditions', 'Node Conditions') }}</template>
            <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
              <div
                v-for="(c, idx) in enrichNodeConditionsWithHealth(node.status.conditions)"
                :key="idx"
                class="flex items-center gap-3 rounded border p-3"
              >
                <div class="flex items-center gap-2">
                  <span
                    class="h-2 w-2 rounded-full"
                    :class="c.health === 'True' ? 'bg-green-500' : c.health === 'False' ? 'bg-red-500' : 'bg-yellow-500'"
                  />
                  <NTag size="small" :type="c.health === 'True' ? 'success' : c.health === 'False' ? 'error' : 'warning'">
                    {{ c.type }}
                  </NTag>
                </div>
                <div class="flex-1 min-w-0">
                  <div class="text-xs text-muted-foreground truncate">
                    {{ c.message || c.reason || '—' }}
                  </div>
                </div>
                <NTag size="small" type="default">{{ c.status }}</NTag>
              </div>
            </div>
          </NCard>
        </div>
      </NTabPane>

      <NTabPane name="yaml" :tab="t('detail.tabs.yaml', 'YAML')">
        <div class="space-y-3">
          <NSpace justify="end">
            <NButton secondary size="small" @click="showDiff = true">{{ t('yamlEditor.diff', 'Diff') }}</NButton>
          </NSpace>
          <SimpleYamlEditor v-model="yamlText" :is-saving="isSaving" @save="handleSaveYaml" />
        </div>
        <YamlDiffViewer
          v-model:show="showDiff"
          :original="yamlOriginal"
          :current="yamlOriginal"
          :modified="yamlText"
          @rollback="(next:string) => (yamlText = next)"
        />
      </NTabPane>

      <NTabPane v-if="relatedPods.length" name="pods" :tab="`${t('detail.fields.pods', 'Pods')} (${relatedPods.length})`">
        <NCard size="small">
          <NDataTable :columns="podsColumns" :data="relatedPods" :loading="podsQuery.isLoading.value" />
        </NCard>
      </NTabPane>

      <NTabPane name="monitor" :tab="t('detail.tabs.monitor', 'Monitor')">
        <NodeMonitoring :name="name" />
      </NTabPane>

      <NTabPane name="terminal" :tab="t('detail.tabs.terminal', 'Terminal')">
        <NodeTerminal :node-name="name" />
      </NTabPane>

      <NTabPane name="describe" :tab="t('detail.tabs.describe', 'Describe')">
        <NCard size="small">
          <template #header>
            <NSpace justify="space-between" align="center">
              <span>{{ t('detail.tabs.describe', 'Describe') }}</span>
              <NButton secondary size="small" @click="refetchDescribe">{{ t('detail.buttons.refresh', 'Refresh') }}</NButton>
            </NSpace>
          </template>
          <div v-if="isDescribeLoading" class="text-sm text-muted-foreground">{{ t('detail.status.loading', 'Loading...') }}</div>
          <pre v-else class="text-xs whitespace-pre-wrap">{{ describe?.result || '' }}</pre>
        </NCard>
      </NTabPane>

      <NTabPane name="events" :tab="t('detail.tabs.events', 'Events')">
        <EventTable resource="nodes" :name="name" />
      </NTabPane>

      <NTabPane name="related" :tab="t('detail.tabs.related', 'Related')">
        <RelatedResourcesTable resource-type="nodes" :namespace="'_all'" :name="name" />
      </NTabPane>

      <NTabPane name="history" :tab="t('detail.tabs.history', 'History')">
        <ResourceHistoryTable resource-type="nodes" :namespace="'_all'" :name="name" :current-resource="node" />
      </NTabPane>
    </NTabs>
  </div>
</template>

