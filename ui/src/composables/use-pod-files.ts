import { computed, type Ref } from 'vue'
import { useMutation, useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'
import { withSubPath } from '@/lib/subpath'
import { downloadNativeFile, openURL } from '@/lib/desktop'

export function usePodFiles(
  namespace: Ref<string>,
  podName: Ref<string>,
  container: Ref<string>,
  path: Ref<string>,
  options?: { enabled?: Ref<boolean> | boolean }
) {
  const enabled = computed(() => {
    const flag = typeof options?.enabled === 'boolean' ? options.enabled : options?.enabled?.value
    return flag !== false && !!namespace.value && !!podName.value && !!container.value
  })

  return useQuery({
    queryKey: computed(() => ['pod-files', namespace.value, podName.value, container.value, path.value]),
    queryFn: async () => {
      const params = new URLSearchParams({
        container: container.value,
        path: path.value || '/',
      })
      return apiClient.get<FileInfo[]>(
        `/pods/${namespace.value}/${podName.value}/files?${params.toString()}`
      )
    },
    enabled,
    staleTime: 10_000,
    retry: 0,
  })
}

export function podPreviewFile(namespace: string, podName: string, container: string, path: string) {
  const params = new URLSearchParams({ container, path })
  const url = withSubPath(`/api/v1/pods/${namespace}/${podName}/files/preview?${params.toString()}`)
  void openURL(url)
}

export function podDownloadFile(namespace: string, podName: string, container: string, path: string) {
  const params = new URLSearchParams({ container, path })
  const url = withSubPath(`/api/v1/pods/${namespace}/${podName}/files/download?${params.toString()}`)
  const suggestedName = path.split('/').filter(Boolean).pop() || 'download'
  void downloadNativeFile({
    title: 'Save File',
    message: 'Choose where to save the downloaded file',
    buttonText: 'Save',
    suggestedName,
    url,
  }).then((result) => {
    if (result === null) {
      void openURL(url)
    }
  })
}

export function usePodUploadFile() {
  return useMutation({
    mutationFn: async (args: {
      namespace: string
      podName: string
      container: string
      path: string
      file: File
    }) => {
      const formData = new FormData()
      formData.append('file', args.file)
      const params = new URLSearchParams({ container: args.container, path: args.path })
      await apiClient.put(
        `/pods/${args.namespace}/${args.podName}/files/upload?${params.toString()}`,
        formData
      )
    },
  })
}

export type FileInfo = {
  name: string
  isDir: boolean
  size: string
  modTime: string
  mode: string
  uid: string
  gid: string
}

