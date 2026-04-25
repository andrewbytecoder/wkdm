<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NTag } from 'naive-ui'
import { IconChevronDown, IconChevronRight, IconEdit } from '@tabler/icons-vue'

type Container = any

const props = defineProps<{
  container: Container
  init?: boolean
  editable?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit', container: Container): void
}>()

const { t } = useI18n()
const expanded = ref(false)

const portsSummary = computed(() => {
  const ports = props.container?.ports || []
  if (!ports.length) return t('containerTable.noPorts', 'No ports')
  return ports
    .map((p: any) => `${p.containerPort}${p.protocol ? `/${p.protocol}` : ''}`)
    .join(', ')
})

const resourcesSummary = computed(() => {
  const r = props.container?.resources || {}
  const reqCpu = r.requests?.cpu
  const reqMem = r.requests?.memory
  const limCpu = r.limits?.cpu
  const limMem = r.limits?.memory
  const parts: string[] = []
  if (reqCpu || reqMem) parts.push(`req ${reqCpu || '-'} ${reqMem || '-'}`)
  if (limCpu || limMem) parts.push(`lim ${limCpu || '-'} ${limMem || '-'}`)
  return parts.length ? parts.join(' · ') : t('containerTable.noResources', 'No resources configured')
})
</script>

<template>
  <div class="border rounded-lg overflow-hidden">
    <div
      class="bg-muted/30 p-4 cursor-pointer hover:bg-muted/50 transition-colors"
      :class="{ 'border-b': expanded }"
      @click="expanded = !expanded"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0 flex items-center gap-2">
          <component :is="expanded ? IconChevronDown : IconChevronRight" class="h-4 w-4 text-muted-foreground shrink-0" />
          <NTag size="small" type="info">{{ container?.name }}</NTag>
          <NTag v-if="init && container?.restartPolicy === 'Always'" size="small" type="warning">
            {{ t('containerInfo.sidecar', 'Sidecar') }}
          </NTag>
          <span class="text-xs text-muted-foreground font-mono truncate">
            {{ container?.image }}
          </span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <NTag v-if="container?.imagePullPolicy" size="small" type="default">
            {{ container.imagePullPolicy }}
          </NTag>
          <NButton
            v-if="editable"
            quaternary
            size="small"
            @click.stop="emit('edit', container)"
            :title="t('containerTable.edit', 'Edit')"
          >
            <template #icon>
              <IconEdit size="16" />
            </template>
          </NButton>
        </div>
      </div>
    </div>

    <div v-if="expanded" class="p-4 space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div>
          <div class="text-xs font-medium text-muted-foreground uppercase">
            {{ t('containerInfo.ports', 'Ports') }}
          </div>
          <div class="mt-1 text-xs font-mono text-muted-foreground break-words">{{ portsSummary }}</div>
        </div>
        <div>
          <div class="text-xs font-medium text-muted-foreground uppercase">
            {{ t('containerInfo.resources', 'Resources') }}
          </div>
          <div class="mt-1 text-xs font-mono text-muted-foreground break-words">{{ resourcesSummary }}</div>
        </div>
      </div>

      <div v-if="(container?.env?.length || 0) > 0 || (container?.envFrom?.length || 0) > 0" class="border-t pt-3">
        <div class="text-xs font-medium text-muted-foreground uppercase">
          {{ t('containerInfo.environmentVariables', 'Environment') }}
        </div>
        <div class="mt-2 space-y-1">
          <div v-for="(e, i) in (container.env || []).slice(0, 5)" :key="i" class="text-xs font-mono">
            <span class="text-blue-600 dark:text-blue-400">{{ e.name }}</span>
            <span v-if="e.value !== undefined" class="text-muted-foreground">={{ e.value }}</span>
            <span v-else-if="e.valueFrom" class="text-orange-600 dark:text-orange-400">
              = (from ref)
            </span>
          </div>
          <div v-if="(container.env || []).length > 5" class="text-xs text-muted-foreground">
            ... {{ (container.env || []).length - 5 }} more
          </div>
        </div>
      </div>

      <div v-if="(container?.volumeMounts?.length || 0) > 0" class="border-t pt-3">
        <div class="text-xs font-medium text-muted-foreground uppercase">
          {{ t('containerInfo.volumeMounts', 'Volume mounts') }}
        </div>
        <div class="mt-2 space-y-1">
          <div v-for="(m, i) in (container.volumeMounts || []).slice(0, 5)" :key="i" class="text-xs">
            <span class="font-mono">{{ m.name }}</span>
            <span class="text-muted-foreground font-mono"> → {{ m.mountPath }}</span>
            <NTag v-if="m.readOnly" size="small" type="warning" class="ml-2">RO</NTag>
          </div>
          <div v-if="(container.volumeMounts || []).length > 5" class="text-xs text-muted-foreground">
            ... {{ (container.volumeMounts || []).length - 5 }} more
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

