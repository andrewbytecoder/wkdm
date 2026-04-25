<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
} from 'naive-ui'

type Container = any

const props = defineProps<{
  show: boolean
  container: Container | null
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'save', container: Container): void
}>()

const { t } = useI18n()

const draft = reactive<any>({})

watch(
  () => props.container,
  (c) => {
    // deep clone to edit safely
    Object.keys(draft).forEach((k) => delete (draft as any)[k])
    if (!c) return
    Object.assign(draft, JSON.parse(JSON.stringify(c)))
    draft.resources = draft.resources || {}
    draft.resources.requests = draft.resources.requests || {}
    draft.resources.limits = draft.resources.limits || {}
    draft.env = Array.isArray(draft.env) ? draft.env : []
  },
  { immediate: true }
)

const title = computed(() =>
  t('containerEditor.title', { name: draft?.name || '' }) || `Edit ${draft?.name || ''}`
)

const envRows = computed(() => draft.env as Array<{ name: string; value?: string }>)

const addEnv = () => {
  draft.env.push({ name: '', value: '' })
}
const removeEnv = (idx: number) => {
  draft.env.splice(idx, 1)
}

const close = () => emit('update:show', false)
const save = () => {
  emit('save', JSON.parse(JSON.stringify(draft)))
  close()
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: min(980px, calc(100vw - 1rem)); max-height: calc(100dvh - 1rem);"
    :mask-closable="true"
    @update:show="emit('update:show', $event)"
  >
    <template #header>
      <div class="text-base font-medium">{{ title }}</div>
    </template>

    <div class="space-y-4">
      <div class="text-sm text-muted-foreground">
        {{ t('containerEditor.description', 'Edit container configuration.') }}
      </div>

      <NTabs type="line" animated default-value="image">
        <NTabPane name="image" :tab="t('containerEditor.tabs.image', 'Image')">
          <NForm label-placement="left" label-width="140">
            <NFormItem :label="t('containerInfo.image', 'Image')">
              <NInput v-model:value="draft.image" placeholder="nginx:latest" />
            </NFormItem>
            <NFormItem :label="t('containerInfo.imagePullPolicy', 'ImagePullPolicy')">
              <NSelect
                v-model:value="draft.imagePullPolicy"
                :options="[
                  { label: 'IfNotPresent', value: 'IfNotPresent' },
                  { label: 'Always', value: 'Always' },
                  { label: 'Never', value: 'Never' },
                ]"
                clearable
              />
            </NFormItem>
          </NForm>
        </NTabPane>

        <NTabPane name="resources" :tab="t('containerEditor.tabs.resources', 'Resources')">
          <NForm label-placement="left" label-width="160">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div class="text-xs font-medium text-muted-foreground uppercase mb-2">
                  {{ t('monitoring.requests', 'Requests') }}
                </div>
                <NFormItem label="CPU">
                  <NInput v-model:value="draft.resources.requests.cpu" placeholder="100m" />
                </NFormItem>
                <NFormItem :label="t('detail.fields.memory', 'Memory')">
                  <NInput v-model:value="draft.resources.requests.memory" placeholder="128Mi" />
                </NFormItem>
              </div>
              <div>
                <div class="text-xs font-medium text-muted-foreground uppercase mb-2">
                  {{ t('monitoring.limits', 'Limits') }}
                </div>
                <NFormItem label="CPU">
                  <NInput v-model:value="draft.resources.limits.cpu" placeholder="500m" />
                </NFormItem>
                <NFormItem :label="t('detail.fields.memory', 'Memory')">
                  <NInput v-model:value="draft.resources.limits.memory" placeholder="512Mi" />
                </NFormItem>
              </div>
            </div>
          </NForm>
        </NTabPane>

        <NTabPane name="environment" :tab="t('containerEditor.tabs.environment', 'Environment')">
          <div class="space-y-3">
            <NSpace justify="end">
              <NButton secondary size="small" @click="addEnv">
                {{ t('containerEditor.addEnv', 'Add variable') }}
              </NButton>
            </NSpace>
            <div class="space-y-2">
              <div v-for="(row, idx) in envRows" :key="idx" class="grid grid-cols-1 md:grid-cols-12 gap-2">
                <div class="md:col-span-5">
                  <NInput v-model:value="row.name" placeholder="NAME" />
                </div>
                <div class="md:col-span-6">
                  <NInput v-model:value="row.value" placeholder="value" />
                </div>
                <div class="md:col-span-1 flex md:justify-end">
                  <NButton quaternary size="small" @click="removeEnv(idx)">
                    {{ t('common.remove', 'Remove') }}
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton secondary @click="close">{{ t('common.cancel', 'Cancel') }}</NButton>
        <NButton type="primary" @click="save">{{ t('containerEditor.saveChanges', 'Save changes') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

