<script setup lang="ts">
import { computed, reactive, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch,
  useMessage,
} from 'naive-ui'
import { IconRobot, IconSettings, IconTerminal2 } from '@tabler/icons-vue'

import { useRuntime } from '../../composables/use-runtime'
import { useGeneralSetting, useUpdateGeneralSetting } from '../../composables/use-general-setting'

const { t } = useI18n()
const message = useMessage()
const { isDesktop } = useRuntime()

const DEFAULT_MODEL = 'gpt-4o-mini'
const DEFAULT_ANTHROPIC_MODEL = 'claude-sonnet-4-5'
const DEFAULT_KUBECTL_IMAGE = 'docker.cnb.cool/znb/images/kubectl:latest'
const DEFAULT_NODE_TERMINAL_IMAGE = 'docker.cnb.cool/znb/images/busybox:latest'

const { data, isLoading } = useGeneralSetting()
const { mutateAsync, isPending } = useUpdateGeneralSetting()

const form = reactive({
  aiAgentEnabled: false,
  aiProvider: 'openai' as 'openai' | 'anthropic',
  aiModel: DEFAULT_MODEL,
  aiApiKey: '',
  aiApiKeyConfigured: false,
  aiBaseUrl: '',
  aiMaxTokens: 4096,
  aiChatHistorySessionLimit: 200,
  aiChatOpenMode: 'sidecar' as 'overlay' | 'sidecar',
  kubectlEnabled: true,
  kubectlImage: DEFAULT_KUBECTL_IMAGE,
  nodeTerminalImage: DEFAULT_NODE_TERMINAL_IMAGE,
  enableAnalytics: false,
  enableVersionCheck: true,
})

let previousEnableAnalytics: boolean | undefined = undefined
watchEffect(() => {
  if (!data.value) return
  const d = data.value
  form.aiAgentEnabled = d.aiAgentEnabled
  form.aiProvider = d.aiProvider || 'openai'
  form.aiModel = d.aiModel || DEFAULT_MODEL
  form.aiApiKey = ''
  form.aiApiKeyConfigured = d.aiApiKeyConfigured ?? false
  form.aiBaseUrl = d.aiBaseUrl || ''
  form.aiMaxTokens = d.aiMaxTokens || 4096
  form.aiChatHistorySessionLimit = d.aiChatHistorySessionLimit || 200
  form.aiChatOpenMode = d.aiChatOpenMode || 'sidecar'
  form.kubectlEnabled = d.kubectlEnabled ?? true
  form.kubectlImage = d.kubectlImage || DEFAULT_KUBECTL_IMAGE
  form.nodeTerminalImage = d.nodeTerminalImage || DEFAULT_NODE_TERMINAL_IMAGE
  form.enableAnalytics = d.enableAnalytics ?? false
  form.enableVersionCheck = d.enableVersionCheck ?? true

  previousEnableAnalytics = d.enableAnalytics
})

const providerOptions = computed(() => [
  { label: t('generalManagement.aiAgent.form.providers.openai', 'OpenAI Compatible'), value: 'openai' },
  { label: t('generalManagement.aiAgent.form.providers.anthropic', 'Anthropic Compatible'), value: 'anthropic' },
])

const openModeOptions = computed(() => [
  { label: t('generalManagement.aiAgent.form.openModes.overlay', 'Overlay'), value: 'overlay' },
  { label: t('generalManagement.aiAgent.form.openModes.sidecar', 'Sidecar Window'), value: 'sidecar' },
])

function validate(): string | null {
  const defaultModel = form.aiProvider === 'anthropic' ? DEFAULT_ANTHROPIC_MODEL : DEFAULT_MODEL

  if (form.aiAgentEnabled && !form.aiModel.trim()) {
    return t('generalManagement.errors.modelRequired', 'Model is required')
  }
  if (form.aiAgentEnabled && !form.aiApiKey.trim() && !form.aiApiKeyConfigured) {
    return t(
      'generalManagement.errors.apiKeyRequired',
      'API Key is required when AI Agent is enabled'
    )
  }
  if (form.kubectlEnabled && !form.kubectlImage.trim()) {
    return t(
      'generalManagement.errors.kubectlImageRequired',
      'Kubectl image is required when kubectl is enabled'
    )
  }
  if (!form.nodeTerminalImage.trim()) {
    return t(
      'generalManagement.errors.nodeTerminalImageRequired',
      'Node terminal image is required'
    )
  }
  if (form.aiAgentEnabled && !form.aiModel.trim()) {
    form.aiModel = defaultModel
  }
  return null
}

async function handleSave() {
  const err = validate()
  if (err) {
    message.error(err)
    return
  }

  const defaultModel = form.aiProvider === 'anthropic' ? DEFAULT_ANTHROPIC_MODEL : DEFAULT_MODEL

  const payload: any = {
    aiAgentEnabled: form.aiAgentEnabled,
    aiProvider: form.aiProvider,
    aiModel: (form.aiModel.trim() || defaultModel),
    aiBaseUrl: form.aiBaseUrl.trim(),
    aiMaxTokens: form.aiMaxTokens || 4096,
    aiChatHistorySessionLimit: form.aiChatHistorySessionLimit || 200,
    aiChatOpenMode: form.aiChatOpenMode,
    kubectlEnabled: form.kubectlEnabled,
    kubectlImage: form.kubectlImage.trim() || DEFAULT_KUBECTL_IMAGE,
    nodeTerminalImage: form.nodeTerminalImage.trim() || DEFAULT_NODE_TERMINAL_IMAGE,
    enableAnalytics: form.enableAnalytics,
    enableVersionCheck: form.enableVersionCheck,
  }
  if (form.aiApiKey.trim()) payload.aiApiKey = form.aiApiKey.trim()

  try {
    const updated = await mutateAsync(payload)

    if (typeof previousEnableAnalytics === 'boolean' && previousEnableAnalytics !== updated.enableAnalytics) {
      window.location.reload()
      return
    }

    message.success(t('generalManagement.messages.updated', 'General settings updated'))
  } catch (e) {
    message.error(e instanceof Error ? e.message : String(e))
  }
}
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="flex items-center gap-2">
        <IconSettings :size="18" />
        <span>{{ t('generalManagement.title', 'General') }}</span>
      </div>
    </template>

    <div v-if="isLoading && !data" class="py-6 text-sm text-muted-foreground">
      {{ t('common.loading', 'Loading...') }}
    </div>

    <div v-else class="space-y-4">
      <NForm :model="form" label-placement="top">
        <NCard size="small" class="rounded-lg border">
          <template #header>
            <div class="flex items-center gap-2">
              <IconRobot :size="18" />
              <span>{{ t('generalManagement.aiAgent.title', 'AI Agent') }}</span>
            </div>
          </template>

          <div class="flex items-center justify-between gap-3">
            <div class="text-xs text-muted-foreground">
              {{
                t(
                  'generalManagement.aiAgent.description',
                  'Enable AI assistant and configure model endpoint.'
                )
              }}
            </div>
            <NSwitch v-model:value="form.aiAgentEnabled" />
          </div>

          <div v-if="form.aiAgentEnabled" class="mt-4 grid gap-3">
            <NFormItem :label="t('generalManagement.aiAgent.form.provider', 'Provider')">
              <NSelect
                v-model:value="form.aiProvider"
                :options="providerOptions"
                @update:value="(v) => (form.aiModel = (form.aiModel || (v === 'anthropic' ? DEFAULT_ANTHROPIC_MODEL : DEFAULT_MODEL)))"
              />
            </NFormItem>

            <NFormItem :label="t('generalManagement.aiAgent.form.model', 'Model')">
              <NInput
                v-model:value="form.aiModel"
                :placeholder="form.aiProvider === 'anthropic' ? DEFAULT_ANTHROPIC_MODEL : DEFAULT_MODEL"
              />
            </NFormItem>

            <NFormItem :label="t('generalManagement.aiAgent.form.apiKey', 'API Key')">
              <NInput
                v-model:value="form.aiApiKey"
                type="password"
                :placeholder="
                  form.aiApiKeyConfigured
                    ? t(
                        'generalManagement.aiAgent.form.apiKeyPlaceholder',
                        'Leave empty to keep current API Key'
                      )
                    : 'sk-...'
                "
              />
            </NFormItem>

            <NFormItem :label="t('generalManagement.aiAgent.form.baseUrl', 'Base URL')">
              <NInput
                v-model:value="form.aiBaseUrl"
                :placeholder="form.aiProvider === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1'"
              />
            </NFormItem>

            <NFormItem :label="t('generalManagement.aiAgent.form.maxTokens', 'Max Tokens')">
              <NInputNumber v-model:value="form.aiMaxTokens" :min="1" :max="128000" />
            </NFormItem>

            <NFormItem
              :label="
                t(
                  'generalManagement.aiAgent.form.chatHistorySessionLimit',
                  'Chat History Session Limit'
                )
              "
            >
              <NInputNumber v-model:value="form.aiChatHistorySessionLimit" :min="1" />
              <div class="mt-1 text-xs text-muted-foreground">
                {{
                  t(
                    'generalManagement.aiAgent.form.chatHistorySessionLimitHint',
                    'Maximum number of AI chat sessions to keep per cluster.'
                  )
                }}
              </div>
            </NFormItem>

            <NFormItem
              v-if="isDesktop"
              :label="t('generalManagement.aiAgent.form.openMode', 'AI Chat Open Mode')"
            >
              <NSelect v-model:value="form.aiChatOpenMode" :options="openModeOptions" />
              <div class="mt-1 text-xs text-muted-foreground">
                {{
                  t(
                    'generalManagement.aiAgent.form.openModeHint',
                    'Choose whether AI chat opens as an in-window overlay or a docked sidecar window.'
                  )
                }}
              </div>
            </NFormItem>
          </div>
        </NCard>

        <NCard size="small" class="rounded-lg border">
          <template #header>
            <div class="flex items-center gap-2">
              <IconTerminal2 :size="18" />
              <span>{{ t('generalManagement.kubectl.title', 'Kubectl') }}</span>
            </div>
          </template>

          <div class="flex items-center justify-between gap-3">
            <div class="text-xs text-muted-foreground">
              {{
                t(
                  'generalManagement.kubectl.description',
                  'Enable kubectl terminal and configure runtime image.'
                )
              }}
            </div>
            <NSwitch v-model:value="form.kubectlEnabled" />
          </div>

          <div v-if="form.kubectlEnabled" class="mt-4">
            <NFormItem :label="t('generalManagement.kubectl.form.image', 'Image')">
              <NInput v-model:value="form.kubectlImage" :placeholder="DEFAULT_KUBECTL_IMAGE" />
            </NFormItem>
          </div>
        </NCard>

        <NCard size="small" class="rounded-lg border">
          <template #header>
            <div class="flex items-center gap-2">
              <IconTerminal2 :size="18" />
              <span>{{ t('generalManagement.nodeTerminal.title', 'Node Terminal') }}</span>
            </div>
          </template>

          <div class="text-xs text-muted-foreground">
            {{
              t(
                'generalManagement.nodeTerminal.description',
                'Configure runtime image used for node terminal sessions.'
              )
            }}
          </div>

          <div class="mt-4">
            <NFormItem :label="t('generalManagement.nodeTerminal.form.image', 'Image')">
              <NInput v-model:value="form.nodeTerminalImage" :placeholder="DEFAULT_NODE_TERMINAL_IMAGE" />
            </NFormItem>
          </div>
        </NCard>

        <NCard size="small" class="rounded-lg border">
          <template #header>
            <span>{{ t('generalManagement.runtime.title', 'Runtime') }}</span>
          </template>

          <div class="text-xs text-muted-foreground">
            {{
              t(
                'generalManagement.runtime.description',
                'Configure usage analytics and version checking. Turning off analytics does not disable version checks.'
              )
            }}
          </div>

          <div class="mt-4 grid gap-3">
            <div class="flex items-center justify-between gap-3">
              <div class="text-sm">
                {{
                  t('generalManagement.runtime.form.enableAnalytics', 'Enable analytics')
                }}
              </div>
              <NSwitch v-model:value="form.enableAnalytics" />
            </div>
            <div class="flex items-center justify-between gap-3">
              <div class="text-sm">
                {{
                  t('generalManagement.runtime.form.enableVersionCheck', 'Enable version check')
                }}
              </div>
              <NSwitch v-model:value="form.enableVersionCheck" />
            </div>
          </div>
        </NCard>

        <div class="flex justify-end">
          <NSpace>
            <NButton type="primary" :loading="isPending" :disabled="isPending" @click="handleSave">
              {{ t('common.save', 'Save') }}
            </NButton>
          </NSpace>
        </div>
      </NForm>
    </div>
  </NCard>
</template>

