<script setup lang="ts">
import { computed, h, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NCard,
  NDataTable,
  NInput,
  NSelect,
  NSpace,
  useMessage,
  type DataTableColumns,
} from 'naive-ui'
import { IconArrowUp, IconDownload, IconEye, IconFile, IconFolder, IconHome, IconUpload } from '@tabler/icons-vue'

import { toSimpleContainer } from '@/lib/k8s'
import { podDownloadFile, podPreviewFile, usePodFiles, usePodUploadFile, type FileInfo } from '../composables/use-pod-files'

type ContainerLike = { name: string; image?: string }

const props = defineProps<{
  namespace: string
  podName: string
  containers?: ContainerLike[]
  initContainers?: ContainerLike[]
}>()

const { t } = useI18n()
const message = useMessage()

const containers = computed(() => toSimpleContainer(props.initContainers as any, props.containers as any))
const selectedContainer = ref<string>(containers.value[0]?.name || '')
watch(
  containers,
  (arr) => {
    if (!arr.length) {
      selectedContainer.value = ''
      return
    }
    if (!selectedContainer.value || !arr.find((c) => c.name === selectedContainer.value)) {
      selectedContainer.value = arr[0].name
    }
  },
  { immediate: true }
)

const currentPath = ref('/')
const containerOptions = computed(() => containers.value.map((c) => ({ label: c.name, value: c.name })))

const { data, isLoading, error, refetch } = usePodFiles(
  computed(() => props.namespace),
  computed(() => props.podName),
  selectedContainer,
  currentPath
)

const files = computed(() => data.value || [])

const navigate = (path: string) => {
  const p = path.startsWith('/') ? path : `/${path}`
  currentPath.value = p || '/'
}
const enterDir = (dirName: string) => {
  const next = currentPath.value === '/' ? `/${dirName}` : `${currentPath.value}/${dirName}`
  navigate(next)
}
const goUp = () => {
  if (currentPath.value === '/') return
  const parts = currentPath.value.split('/')
  parts.pop()
  const next = parts.join('/') || '/'
  navigate(next)
}

const uploader = usePodUploadFile()
const fileInput = ref<HTMLInputElement | null>(null)
const pickFile = () => fileInput.value?.click()

const handleUpload = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    await uploader.mutateAsync({
      namespace: props.namespace,
      podName: props.podName,
      container: selectedContainer.value,
      path: currentPath.value,
      file,
    })
    await refetch()
    message.success(t('podFiles.uploadedSuccess', { name: file.name }))
  } catch (err) {
    message.error(err instanceof Error ? err.message : String(err))
  } finally {
    input.value = ''
  }
}

const columns = computed<DataTableColumns<FileInfo>>(() => [
  {
    title: '',
    key: 'icon',
    width: 44,
    render: (row) =>
      row.isDir
        ? h(IconFolder, { size: 16, class: 'text-blue-500' })
        : h(IconFile, { size: 16, class: 'text-gray-500' }),
  },
  {
    title: t('podFiles.name', 'Name'),
    key: 'name',
    render: (row) =>
      row.isDir
        ? h(
            NButton,
            { text: true, type: 'primary', onClick: () => enterDir(row.name) },
            { default: () => row.name }
          )
        : h('span', null, row.name),
  },
  { title: t('podFiles.uid', 'UID'), key: 'uid', width: 90, className: 'font-mono text-xs' as any },
  { title: t('podFiles.gid', 'GID'), key: 'gid', width: 90, className: 'font-mono text-xs' as any },
  { title: t('podFiles.size', 'Size'), key: 'size', width: 90, className: 'font-mono text-xs' as any },
  { title: t('podFiles.mode', 'Mode'), key: 'mode', width: 140, className: 'font-mono text-xs' as any },
  { title: t('podFiles.modified', 'Modified'), key: 'modTime', width: 190 },
  {
    title: t('podFiles.actions', 'Actions'),
    key: 'actions',
    width: 130,
    render: (row) => {
      const filePath =
        currentPath.value === '/' ? `/${row.name}` : `${currentPath.value}/${row.name}`

      const items = [
        !row.isDir
          ? h(
              NButton,
              {
                quaternary: true,
                size: 'small',
                title: t('podFiles.previewFile', 'Preview'),
                onClick: () =>
                  podPreviewFile(
                    props.namespace,
                    props.podName,
                    selectedContainer.value,
                    filePath
                  ),
              },
              { default: () => h(IconEye, { size: 16 }) }
            )
          : null,
        h(
          NButton,
          {
            quaternary: true,
            size: 'small',
            title: row.isDir
              ? t('podFiles.downloadDirectoryArchive', 'Download (tar)')
              : t('podFiles.downloadFile', 'Download'),
            onClick: () =>
              podDownloadFile(
                props.namespace,
                props.podName,
                selectedContainer.value,
                filePath
              ),
          },
          { default: () => h(IconDownload, { size: 16 }) }
        ),
      ].filter(Boolean)

      return h(NSpace, { size: 6 }, { default: () => items as any })
    },
  },
])
</script>

<template>
  <div class="space-y-3">
    <NCard size="small">
      <NSpace align="center" justify="space-between" wrap>
        <NSpace align="center" wrap>
          <NSelect
            v-model:value="selectedContainer"
            :options="containerOptions"
            style="width: 220px"
          />
          <NButton secondary :disabled="currentPath === '/'" @click="goUp" :title="t('podFiles.goToParentDirectory', 'Up')">
            <template #icon>
              <IconArrowUp size="16" />
            </template>
          </NButton>
          <NButton secondary :disabled="currentPath === '/'" @click="navigate('/')" :title="t('podFiles.goToHomeDirectory', 'Home')">
            <template #icon>
              <IconHome size="16" />
            </template>
          </NButton>
          <NInput
            v-model:value="currentPath"
            class="font-mono"
            style="width: 360px"
            @keydown.enter="navigate(currentPath)"
          />
          <NButton secondary :loading="isLoading" @click="refetch()">{{ t('podFiles.refreshFileList', 'Refresh') }}</NButton>
        </NSpace>

        <div>
          <input ref="fileInput" type="file" class="hidden" @change="handleUpload" />
          <NButton type="primary" :loading="uploader.isPending" @click="pickFile">
            <template #icon>
              <IconUpload size="16" />
            </template>
            {{ t('podFiles.upload', 'Upload') }}
          </NButton>
        </div>
      </NSpace>
    </NCard>

    <div v-if="error" class="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {{ String(error) }}
    </div>

    <NDataTable
      :columns="columns"
      :data="files"
      :loading="isLoading"
      size="small"
      :scroll-x="980"
      :max-height="520"
    />
  </div>
</template>

