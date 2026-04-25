<script setup lang="ts">
import { computed, h, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  useDialog,
  useMessage,
  type DataTableColumns,
} from 'naive-ui'
import { IconEdit, IconPlus, IconServer, IconTrash, IconInfoCircle } from '@tabler/icons-vue'

import { importKubeconfig, openNativeFile } from '@/lib/desktop'
import {
  useClusterList,
  useCreateCluster,
  useDeleteCluster,
  useTestClusterConnection,
  useUpdateCluster,
  type Cluster,
  type ClusterCreateRequest,
} from '../../composables/use-cluster-management'

const { t } = useI18n()
const message = useMessage()
const dialog = useDialog()

const { data: clusters = [], isLoading, error } = useClusterList()
const { mutateAsync: createCluster, isPending: isCreating } = useCreateCluster()
const { mutateAsync: updateCluster, isPending: isUpdating } = useUpdateCluster()
const { mutateAsync: deleteCluster, isPending: isDeleting } = useDeleteCluster()
const { mutateAsync: testConnection, isPending: isTesting } = useTestClusterConnection()

const showDialog = ref(false)
const editingCluster = ref<Cluster | null>(null)

const form = reactive({
  name: '',
  description: '',
  config: '',
  prometheusURL: '',
  enabled: true,
  isDefault: false,
  inCluster: false,
})

const testStatus = ref<'idle' | 'testing' | 'success' | 'error'>('idle')
const testMessage = ref('')
const testedSignature = ref<string | null>(null)

function resetTest() {
  testStatus.value = 'idle'
  testMessage.value = ''
  testedSignature.value = null
}

function openAdd() {
  editingCluster.value = null
  form.name = ''
  form.description = ''
  form.config = ''
  form.prometheusURL = ''
  form.enabled = true
  form.isDefault = false
  form.inCluster = false
  resetTest()
  showDialog.value = true
}

function openEdit(c: Cluster) {
  editingCluster.value = c
  form.name = c.name || ''
  form.description = c.description || ''
  form.config = ''
  form.prometheusURL = c.prometheusURL || ''
  form.enabled = c.enabled ?? true
  form.isDefault = c.isDefault ?? false
  form.inCluster = c.inCluster ?? false
  resetTest()
  showDialog.value = true
}

const isEditMode = computed(() => !!editingCluster.value)

const connectionSignature = computed(() =>
  JSON.stringify({
    inCluster: form.inCluster,
    config: form.config.trim(),
    prometheusURL: form.prometheusURL.trim(),
  })
)

const canTestConnection = computed(() => !isEditMode.value && (form.inCluster || !!form.config.trim()))
const isConnectionVerified = computed(
  () => !isEditMode.value && testStatus.value === 'success' && testedSignature.value === connectionSignature.value
)

async function handleImportKubeconfig() {
  try {
    const ok = await importKubeconfig()
    if (!ok) return
    message.success(t('clusterManagement.messages.imported', 'Kubeconfig imported'))
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleChooseKubeconfigFile() {
  try {
    const selection = await openNativeFile({
      title: t('clusterManagement.actions.chooseKubeconfig', 'Choose kubeconfig'),
      readContent: true,
      filters: [
        { displayName: 'Kubeconfig', pattern: '*.yaml;*.yml;*.conf;*' },
      ],
    })
    if (!selection || selection.canceled) return
    if (selection.content && selection.content.trim()) {
      form.config = selection.content
      resetTest()
      message.success(t('clusterManagement.messages.kubeconfigLoaded', 'Kubeconfig loaded'))
    }
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

async function handleTest() {
  if (!canTestConnection.value) return
  testStatus.value = 'testing'
  testMessage.value = ''
  try {
    const payload: ClusterCreateRequest = {
      name: form.name.trim() || 'temp',
      description: form.description.trim(),
      config: form.config,
      prometheusURL: form.prometheusURL.trim(),
      enabled: form.enabled,
      isDefault: form.isDefault,
      inCluster: form.inCluster,
    }
    const result = await testConnection(payload)
    testedSignature.value = connectionSignature.value
    testStatus.value = 'success'
    testMessage.value = result.version
      ? t('clusterManagement.messages.testSuccessWithVersion', {
          defaultValue: 'Connection successful. Kubernetes version: {{version}}',
          version: result.version,
        })
      : t('clusterManagement.messages.testSuccess', 'Connection successful.')
  } catch (e) {
    testedSignature.value = null
    testStatus.value = 'error'
    testMessage.value = e instanceof Error ? e.message : String(e)
  }
}

async function handleSubmit() {
  if (!form.name.trim()) {
    message.error(t('clusterManagement.form.name.required', 'Cluster name is required'))
    return
  }
  if (!isEditMode.value && !form.inCluster && !form.config.trim()) {
    message.error(t('clusterManagement.form.config.required', 'Kubeconfig is required'))
    return
  }
  if (!isEditMode.value && !isConnectionVerified.value) {
    message.error(t('clusterManagement.messages.testRequired', 'Test the cluster connection before adding it.'))
    return
  }

  const payload: any = {
    name: form.name.trim(),
    description: form.description.trim(),
    prometheusURL: form.prometheusURL.trim(),
    enabled: form.enabled,
    isDefault: form.isDefault,
    inCluster: form.inCluster,
  }
  if (!form.inCluster) {
    // For edit mode: leave empty to keep current
    payload.config = form.config
  }

  try {
    if (editingCluster.value) {
      await updateCluster({ id: editingCluster.value.id, data: payload })
      message.success(t('clusterManagement.messages.updated', 'Cluster updated successfully'))
    } else {
      await createCluster(payload)
      message.success(t('clusterManagement.messages.created', 'Cluster created successfully'))
    }
    showDialog.value = false
    editingCluster.value = null
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

function confirmDelete(c: Cluster) {
  dialog.warning({
    title: t('common.delete', 'Delete'),
    content: t(
      'clusterManagement.deleteConfirmation',
      "This action will only remove the current cluster's configuration in kite and will not delete any cluster resources."
    ),
    positiveText: t('common.delete', 'Delete'),
    negativeText: t('common.cancel', 'Cancel'),
    onPositiveClick: async () => {
      if (c.isDefault) return
      try {
        await deleteCluster(c.id)
        message.success(t('clusterManagement.messages.deleted', 'Cluster deleted successfully'))
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e))
      }
    },
  })
}

const columns = computed<DataTableColumns<Cluster>>(() => [
  {
    title: t('clusterManagement.table.name', 'Name'),
    key: 'name',
    render: (row) =>
      h('div', {}, [
        h('div', { class: 'flex items-center gap-2' }, [
          h('span', { class: 'font-medium' }, row.name),
          row.isDefault
            ? h(NTag, { size: 'small', type: 'default' }, { default: () => t('common.default', 'Default') })
            : null,
        ]),
        row.description ? h('div', { class: 'text-sm text-muted-foreground' }, row.description) : null,
      ]),
  },
  {
    title: t('common.version', 'Version'),
    key: 'version',
    render: (row) => {
      if (row.error) return h(NTag, { size: 'small', type: 'error' }, { default: () => t('common.error', 'Error') })
      return h(NTag, { size: 'small', type: 'default' }, { default: () => row.version || '-' })
    },
  },
  {
    title: t('clusterManagement.table.type', 'Type'),
    key: 'type',
    render: (row) =>
      row.inCluster
        ? h(NTag, { size: 'small', type: 'info' }, { default: () => t('clusterManagement.type.inCluster', 'In-Cluster') })
        : h(NTag, { size: 'small', type: 'default' }, { default: () => t('clusterManagement.type.external', 'External') }),
  },
  {
    title: t('clusterManagement.table.status', 'Status'),
    key: 'enabled',
    render: (row) =>
      row.enabled === false
        ? h(NTag, { size: 'small', type: 'default' }, { default: () => t('clusterManagement.status.disabled', 'Disabled') })
        : h(NTag, { size: 'small', type: 'success' }, { default: () => t('clusterManagement.status.enabled', 'Enabled') }),
  },
  {
    title: t('clusterManagement.table.prometheus', 'Prometheus'),
    key: 'prometheus',
    render: (row) =>
      h('span', { class: 'text-sm text-muted-foreground' }, row.prometheusURL ? t('common.yes', 'Yes') : t('common.no', 'No')),
  },
  {
    title: t('common.actions', 'Actions'),
    key: 'actions',
    render: (row) =>
      h(NSpace, { size: 8 }, () => [
        h(
          NButton,
          { size: 'small', secondary: true, onClick: () => openEdit(row) },
          { icon: () => h(IconEdit, { size: 16 }), default: () => t('common.edit', 'Edit') }
        ),
        h(
          NButton,
          { size: 'small', secondary: true, disabled: row.isDefault, onClick: () => confirmDelete(row) },
          { icon: () => h(IconTrash, { size: 16 }), default: () => t('common.delete', 'Delete') }
        ),
      ]),
  },
])
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="flex items-center gap-2">
        <IconServer :size="18" />
        <span>{{ t('clusterManagement.title', 'Cluster Management') }}</span>
      </div>
    </template>

    <template #header-extra>
      <NSpace>
        <NButton secondary @click="handleImportKubeconfig">
          {{ t('clusterManagement.actions.importKubeconfig', 'Import kubeconfig') }}
        </NButton>
        <NButton type="primary" @click="openAdd">
          <template #icon><IconPlus :size="16" /></template>
          {{ t('clusterManagement.actions.add', 'Add Cluster') }}
        </NButton>
      </NSpace>
    </template>

    <div v-if="isLoading" class="py-6 text-sm text-muted-foreground">
      {{ t('common.loading', 'Loading...') }}
    </div>
    <div v-else-if="error" class="py-6 text-sm text-red-600">
      {{ t('clusterManagement.errors.loadFailed', 'Failed to load clusters') }}
    </div>
    <div v-else>
      <NDataTable :columns="columns" :data="clusters" :bordered="false" />

      <div v-if="clusters.length === 0" class="text-center py-8 text-muted-foreground">
        <IconServer :size="48" class="mx-auto mb-4 opacity-50" />
        <div>{{ t('clusterManagement.empty.title', 'No clusters configured') }}</div>
        <div class="text-sm mt-1">
          {{ t('clusterManagement.empty.description', 'Add your first cluster to get started') }}
        </div>
      </div>
    </div>

    <NModal v-model:show="showDialog" preset="card" style="width: 640px" :title="isEditMode ? t('clusterManagement.dialog.edit.title', 'Edit Cluster') : t('clusterManagement.dialog.add.title', 'Add New Cluster')">
      <NForm :model="form" label-placement="top">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <NFormItem :label="t('clusterManagement.form.name.label', 'Cluster Name') + ' *'">
            <NInput v-model:value="form.name" @update:value="() => (resetTest())" />
          </NFormItem>

          <NFormItem v-if="!isEditMode" :label="t('clusterManagement.form.type.label', 'Cluster Type')">
            <NSelect
              :value="form.inCluster ? 'inCluster' : 'external'"
              :options="[
                { label: t('clusterManagement.form.type.external', 'External Cluster'), value: 'external' },
                { label: t('clusterManagement.form.type.inCluster', 'In-Cluster'), value: 'inCluster' },
              ]"
              @update:value="(v) => { form.inCluster = v === 'inCluster'; resetTest() }"
            />
          </NFormItem>
        </div>

        <NFormItem :label="t('clusterManagement.form.description.label', 'Description')">
          <NInput v-model:value="form.description" type="textarea" :autosize="{ minRows: 2, maxRows: 4 }" />
        </NFormItem>

        <NFormItem
          v-if="!form.inCluster"
          :label="t('clusterManagement.form.config.label', 'Kubeconfig') + (!isEditMode ? ' *' : '')"
        >
          <div class="w-full">
            <div v-if="isEditMode" class="mb-1 text-xs text-muted-foreground">
              {{ t('clusterManagement.form.config.editNote', 'Leave empty to keep current configuration') }}
            </div>
            <div class="mb-2 flex items-center justify-end">
              <NButton size="small" secondary @click="handleChooseKubeconfigFile">
                {{ t('clusterManagement.actions.chooseKubeconfig', 'Choose file') }}
              </NButton>
            </div>
            <NInput
              v-model:value="form.config"
              type="textarea"
              :autosize="{ minRows: 8, maxRows: 14 }"
              @update:value="() => (resetTest())"
              :placeholder="t('clusterManagement.form.kubeconfig.placeholder', 'Paste your kubeconfig content here...')"
            />
          </div>
        </NFormItem>

        <NFormItem :label="t('clusterManagement.form.prometheusURL.label', 'Prometheus URL')">
          <NInput v-model:value="form.prometheusURL" @update:value="() => (resetTest())" />
          <div class="mt-1 text-xs text-muted-foreground flex items-center gap-1">
            <IconInfoCircle :size="14" />
            <span>
              {{
                t(
                  'clusterManagement.form.prometheusURL.help',
                  'Optional. Used to enable Prometheus-based monitoring features such as overview history charts and Pod metrics. If left empty, Kite will try to discover a Prometheus service in the cluster automatically.'
                )
              }}
            </span>
          </div>
        </NFormItem>

        <NDivider />

        <div class="grid gap-3">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-sm font-medium">{{ t('clusterManagement.form.enabled.label', 'Enable Cluster') }}</div>
            </div>
            <NSwitch v-model:value="form.enabled" />
          </div>

          <div class="flex items-center justify-between">
            <div>
              <div class="text-sm font-medium">{{ t('clusterManagement.form.isDefault.label', 'Set as Default') }}</div>
              <div class="text-xs text-muted-foreground">
                {{ t('clusterManagement.form.isDefault.help', 'Use this cluster as the default for new operations') }}
              </div>
            </div>
            <NSwitch v-model:value="form.isDefault" />
          </div>
        </div>

        <div v-if="form.inCluster" class="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <NText type="info">
            {{
              t(
                'clusterManagement.form.inCluster.note',
                'This cluster uses the in-cluster service account configuration. No additional kubeconfig is required.'
              )
            }}
          </NText>
        </div>

        <div v-if="!isEditMode" class="mt-4 border-t pt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="text-sm">
            <div v-if="testStatus === 'success'" class="text-emerald-600">{{ testMessage }}</div>
            <div v-else-if="testStatus === 'error'" class="text-red-600">{{ testMessage }}</div>
            <div v-else-if="testStatus === 'testing'" class="text-muted-foreground">
              {{ t('clusterManagement.messages.testing', 'Testing cluster connection...') }}
            </div>
            <div v-else class="text-muted-foreground">
              {{ t('clusterManagement.messages.testRequired', 'Test the cluster connection before adding it.') }}
            </div>
          </div>

          <NButton secondary :disabled="!canTestConnection || isTesting" :loading="isTesting" @click="handleTest">
            {{
              isTesting
                ? t('clusterManagement.actions.testingConnection', 'Testing...')
                : t('clusterManagement.actions.testConnection', 'Test Connection')
            }}
          </NButton>
        </div>

        <div class="mt-4 flex justify-end gap-2">
          <NButton secondary @click="showDialog = false">{{ t('common.cancel', 'Cancel') }}</NButton>
          <NButton
            type="primary"
            :loading="isCreating || isUpdating"
            :disabled="
              !form.name.trim() ||
              (!isEditMode && !form.inCluster && !form.config.trim()) ||
              (!isEditMode && !isConnectionVerified) ||
              isTesting
            "
            @click="handleSubmit"
          >
            {{ isEditMode ? t('clusterManagement.actions.save', 'Save Changes') : t('clusterManagement.actions.add', 'Add Cluster') }}
          </NButton>
        </div>
      </NForm>
    </NModal>
  </NCard>
</template>

