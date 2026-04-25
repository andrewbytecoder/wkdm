<script setup lang="ts">
import { computed, h, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSpace,
  useDialog,
  useMessage,
  type DataTableColumns,
} from 'naive-ui'
import { IconEdit, IconPlus, IconTemplate, IconTrash } from '@tabler/icons-vue'

import SimpleYamlEditor from '../../components/SimpleYamlEditor.vue'
import {
  useCreateTemplate,
  useDeleteTemplate,
  useTemplates,
  useUpdateTemplate,
  type ResourceTemplate,
} from '../../composables/use-templates'

const { t } = useI18n()
const message = useMessage()
const dialog = useDialog()

const { data: templates = [], isLoading } = useTemplates()
const { mutateAsync: createTemplate, isPending: isCreating } = useCreateTemplate()
const { mutateAsync: updateTemplate, isPending: isUpdating } = useUpdateTemplate()
const { mutateAsync: deleteTemplate, isPending: isDeleting } = useDeleteTemplate()

const showDialog = ref(false)
const editing = ref<ResourceTemplate | null>(null)

const form = reactive({
  name: '',
  description: '',
  yaml: '',
})

function openCreate() {
  editing.value = null
  form.name = ''
  form.description = ''
  form.yaml = ''
  showDialog.value = true
}

function openEdit(tpl: ResourceTemplate) {
  editing.value = tpl
  form.name = tpl.name
  form.description = tpl.description
  form.yaml = tpl.yaml
  showDialog.value = true
}

async function handleSave() {
  if (!form.name.trim() || !form.yaml.trim()) {
    message.error(t('templateManagement.errors.required', 'Name and YAML are required'))
    return
  }

  try {
    if (editing.value) {
      await updateTemplate({ id: editing.value.ID, data: { ...form } })
      message.success(t('templateManagement.messages.updated', 'Template updated successfully'))
    } else {
      await createTemplate({ ...form })
      message.success(t('templateManagement.messages.created', 'Template created successfully'))
    }
    showDialog.value = false
    editing.value = null
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}

function confirmDelete(tpl: ResourceTemplate) {
  dialog.warning({
    title: t('common.delete', 'Delete'),
    content: t('templateManagement.confirmDelete', 'Delete this template?'),
    positiveText: t('common.delete', 'Delete'),
    negativeText: t('common.cancel', 'Cancel'),
    onPositiveClick: async () => {
      try {
        await deleteTemplate(tpl.ID)
        message.success(t('templateManagement.messages.deleted', 'Template deleted successfully'))
      } catch (e) {
        message.error(e instanceof Error ? e.message : String(e))
      }
    },
  })
}

const columns = computed<DataTableColumns<ResourceTemplate>>(() => [
  {
    title: t('common.name', 'Name'),
    key: 'name',
    render: (row) => h('div', { class: 'font-medium' }, row.name),
  },
  {
    title: t('common.description', 'Description'),
    key: 'description',
    render: (row) => h('div', { class: 'text-muted-foreground' }, row.description),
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
          { size: 'small', secondary: true, onClick: () => confirmDelete(row) },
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
        <IconTemplate :size="18" />
        <span>{{ t('templateManagement.title', 'Templates') }}</span>
      </div>
    </template>

    <template #header-extra>
      <NButton type="primary" @click="openCreate">
        <template #icon><IconPlus :size="16" /></template>
        {{ t('templateManagement.actions.add', 'Add Template') }}
      </NButton>
    </template>

    <div class="text-sm text-muted-foreground">
      {{
        t(
          'templateManagement.description',
          'Manage resource templates for creating new resources.'
        )
      }}
    </div>

    <div v-if="isLoading && templates.length === 0" class="py-6 text-sm text-muted-foreground">
      {{ t('common.loading', 'Loading...') }}
    </div>
    <div v-else class="mt-4">
      <NDataTable :columns="columns" :data="templates" :bordered="false" />
      <div v-if="templates.length === 0" class="text-center py-8 text-muted-foreground">
        <IconTemplate :size="48" class="mx-auto mb-4 opacity-50" />
        <div>{{ t('templateManagement.empty.description', 'No templates found') }}</div>
      </div>
    </div>

    <NModal
      v-model:show="showDialog"
      preset="card"
      style="width: 980px; max-width: 95vw"
      :title="
        editing
          ? t('templateManagement.dialog.editTitle', 'Edit Template')
          : t('templateManagement.dialog.createTitle', 'Create Template')
      "
    >
      <div class="flex flex-col gap-4">
        <div class="text-sm text-muted-foreground">
          {{
            editing
              ? t('templateManagement.dialog.updateDescription', 'Update existing template')
              : t('templateManagement.dialog.createDescription', 'Add a new resource template')
          }}
        </div>

        <NForm :model="form" label-placement="top">
          <NFormItem :label="t('common.name', 'Name')">
            <NInput v-model:value="form.name" :disabled="!!editing" />
            <div v-if="editing" class="mt-1 text-xs text-muted-foreground">
              {{ t('templateManagement.hints.nameImmutable', 'Name cannot be changed after creation') }}
            </div>
          </NFormItem>

          <NFormItem :label="t('common.description', 'Description')">
            <NInput v-model:value="form.description" />
          </NFormItem>

          <NDivider />

          <NFormItem :label="t('common.yaml', 'YAML Content')">
            <SimpleYamlEditor v-model:value="form.yaml" height="420px" />
          </NFormItem>
        </NForm>

        <div class="flex justify-end gap-2">
          <NButton secondary @click="showDialog = false">{{ t('common.cancel', 'Cancel') }}</NButton>
          <NButton type="primary" :loading="isCreating || isUpdating" @click="handleSave">
            {{ t('common.save', 'Save') }}
          </NButton>
        </div>
      </div>
    </NModal>
  </NCard>
</template>

