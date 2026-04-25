<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NCard, NTag } from 'naive-ui'

import { formatDate } from '@/lib/utils'

type Container = any
type ContainerStatus = any

const props = defineProps<{
  container: Container
  status?: ContainerStatus
  init?: boolean
}>()

const { t } = useI18n()
const expanded = ref(false)

const hasMore = computed(() => {
  const c = props.container || {}
  return (
    (c.ports && c.ports.length > 0) ||
    (c.env && c.env.length > 0) ||
    (c.envFrom && c.envFrom.length > 0) ||
    (c.volumeMounts && c.volumeMounts.length > 0) ||
    !!(c.resources?.requests || c.resources?.limits) ||
    !!(c.livenessProbe || c.readinessProbe || c.startupProbe) ||
    !!(props.status?.imageID || props.status?.containerID)
  )
})

const stateView = computed(() => {
  const s = props.status?.state
  if (!s) return null
  if (s.running) {
    return {
      tone: 'success' as const,
      label: t('containerInfo.running', 'Running'),
      hint: s.running.startedAt
        ? t('containerInfo.since', { time: formatDate(s.running.startedAt) })
        : '',
    }
  }
  if (s.waiting) {
    return {
      tone: 'warning' as const,
      label: t('containerInfo.waiting', 'Waiting'),
      hint: s.waiting.reason || s.waiting.message || '',
    }
  }
  if (s.terminated) {
    return {
      tone: s.terminated.exitCode === 0 ? ('default' as const) : ('error' as const),
      label: t('containerInfo.terminatedExit', { code: s.terminated.exitCode }),
      hint: s.terminated.reason || (s.terminated.finishedAt ? formatDate(s.terminated.finishedAt) : ''),
    }
  }
  return null
})

const probeSummary = (probe: any) => {
  if (!probe) return ''
  if (probe.httpGet) return `HTTP ${probe.httpGet.path || '/'} :${probe.httpGet.port}`
  if (probe.tcpSocket) return `TCP :${probe.tcpSocket.port}`
  if (probe.exec) return `Exec: ${(probe.exec.command || []).join(' ')}`
  return t('containerInfo.custom', 'Custom')
}
</script>

<template>
  <div class="border rounded-lg overflow-hidden">
    <div class="bg-muted/30 px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-2 min-w-0">
        <NTag size="small" type="info">{{ container?.name }}</NTag>
        <NTag v-if="init && container?.restartPolicy !== 'Always'" size="small" type="default">
          {{ t('containerInfo.init', 'Init') }}
        </NTag>
        <NTag v-if="init && container?.restartPolicy === 'Always'" size="small" type="warning">
          {{ t('containerInfo.sidecar', 'Sidecar') }}
        </NTag>
      </div>
      <div class="flex items-center gap-2">
        <NTag v-if="status" size="small" :type="status.ready ? 'success' : 'default'">
          {{ status.ready ? t('containerInfo.ready', 'Ready') : t('containerInfo.notReady', 'Not ready') }}
        </NTag>
        <NTag v-if="status && status.restartCount > 0" size="small" type="error">
          {{ t('containerInfo.restarts', { count: status.restartCount }) }}
        </NTag>
      </div>
    </div>

    <div class="p-4 space-y-3">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.image', 'Image') }}</div>
          <div class="text-sm font-mono mt-1 break-all">{{ container?.image }}</div>
        </div>
        <div>
          <div class="text-xs font-medium text-muted-foreground uppercase">
            {{ t('containerInfo.imagePullPolicy', 'ImagePullPolicy') }}
          </div>
          <div class="text-sm mt-1">{{ container?.imagePullPolicy || 'IfNotPresent' }}</div>
        </div>
        <div v-if="container?.workingDir">
          <div class="text-xs font-medium text-muted-foreground uppercase">
            {{ t('containerInfo.workingDirectory', 'Working directory') }}
          </div>
          <div class="text-sm font-mono mt-1">{{ container?.workingDir }}</div>
        </div>
        <div v-if="container?.stdin || container?.tty">
          <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.ttyStdin', 'TTY/Stdin') }}</div>
          <div class="flex gap-2 mt-1">
            <NTag v-if="container?.tty" size="small" type="default">TTY</NTag>
            <NTag v-if="container?.stdin" size="small" type="default">Stdin</NTag>
          </div>
        </div>
      </div>

      <div v-if="container?.command?.length">
        <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.command', 'Command') }}</div>
        <div class="mt-1 bg-muted rounded px-3 py-2">
          <div v-for="(p, i) in container.command" :key="i" class="text-sm font-mono break-all whitespace-pre-wrap">{{ p }}</div>
        </div>
      </div>

      <div v-if="container?.args?.length">
        <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.args', 'Args') }}</div>
        <div class="mt-1 bg-muted rounded px-3 py-2">
          <div v-for="(p, i) in container.args" :key="i" class="text-sm font-mono break-all whitespace-pre-wrap">{{ p }}</div>
        </div>
      </div>

      <div v-if="stateView">
        <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.state', 'State') }}</div>
        <div class="mt-1 flex items-center gap-2">
          <NTag size="small" :type="stateView.tone">{{ stateView.label }}</NTag>
          <span v-if="stateView.hint" class="text-xs text-muted-foreground">{{ stateView.hint }}</span>
        </div>
      </div>

      <NButton v-if="hasMore" quaternary size="small" class="w-full" @click="expanded = !expanded">
        {{ expanded ? t('containerInfo.showLess', 'Show less') : t('containerInfo.showMore', 'Show more') }}
      </NButton>

      <div v-if="expanded" class="space-y-3">
        <div v-if="container?.ports?.length" class="border-t pt-3">
          <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.ports', 'Ports') }}</div>
          <div class="mt-2 flex flex-wrap gap-2">
            <div v-for="(p, i) in container.ports" :key="i" class="flex items-center gap-2 text-xs">
              <NTag size="small" type="default" class="font-mono">{{ p.containerPort }}</NTag>
              <span v-if="p.protocol" class="text-muted-foreground">{{ p.protocol }}</span>
              <span v-if="p.name" class="text-muted-foreground">({{ p.name }})</span>
            </div>
          </div>
        </div>

        <div v-if="(container?.env?.length || 0) > 0 || (container?.envFrom?.length || 0) > 0" class="border-t pt-3">
          <div class="text-xs font-medium text-muted-foreground uppercase">
            {{ t('containerInfo.environmentVariables', 'Environment') }}
            <span v-if="container?.env?.length" class="ml-1 tabular-nums">({{ container.env.length }})</span>
          </div>
          <div class="mt-2 space-y-1">
            <div v-for="(e, i) in (container.env || [])" :key="i" class="text-xs font-mono flex gap-1 flex-wrap">
              <span class="text-blue-600 dark:text-blue-400">{{ e.name }}</span>
              <template v-if="e.value !== undefined">
                <span class="text-muted-foreground">=</span>
                <span class="text-muted-foreground break-all">{{ e.value }}</span>
              </template>
              <span v-else-if="e.valueFrom" class="text-orange-600 dark:text-orange-400">
                = (from {{ e.valueFrom?.secretKeyRef ? `secret:${e.valueFrom.secretKeyRef.name}/${e.valueFrom.secretKeyRef.key}` : e.valueFrom?.configMapKeyRef ? `configmap:${e.valueFrom.configMapKeyRef.name}/${e.valueFrom.configMapKeyRef.key}` : e.valueFrom?.fieldRef ? `field:${e.valueFrom.fieldRef.fieldPath}` : e.valueFrom?.resourceFieldRef ? `resource:${e.valueFrom.resourceFieldRef.resource}` : 'ref' }})
              </span>
            </div>
          </div>
        </div>

        <div v-if="container?.volumeMounts?.length" class="border-t pt-3">
          <div class="text-xs font-medium text-muted-foreground uppercase">
            {{ t('containerInfo.volumeMounts', 'Volume mounts') }} ({{ container.volumeMounts.length }})
          </div>
          <div class="mt-2 space-y-1">
            <div v-for="(m, i) in container.volumeMounts" :key="i" class="flex flex-wrap items-center gap-2 text-xs">
              <NTag size="small" type="default" class="font-mono">{{ m.name }}</NTag>
              <span class="font-mono text-muted-foreground break-all">{{ m.mountPath }}</span>
              <span v-if="m.subPath" class="text-muted-foreground">{{ t('containerInfo.subPath', 'subPath') }}: {{ m.subPath }}</span>
              <NTag v-if="m.readOnly" size="small" type="warning">RO</NTag>
            </div>
          </div>
        </div>

        <div v-if="container?.resources && (container.resources.requests || container.resources.limits)" class="border-t pt-3">
          <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.resources', 'Resources') }}</div>
          <div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div v-if="container.resources.requests">
              <div class="font-medium text-green-600 dark:text-green-400">{{ t('monitoring.requests', 'Requests') }}</div>
              <div v-if="container.resources.requests.cpu" class="flex gap-2"><span class="text-muted-foreground">CPU:</span><span class="font-mono">{{ container.resources.requests.cpu }}</span></div>
              <div v-if="container.resources.requests.memory" class="flex gap-2"><span class="text-muted-foreground">{{ t('detail.fields.memory', 'Memory') }}:</span><span class="font-mono">{{ container.resources.requests.memory }}</span></div>
            </div>
            <div v-if="container.resources.limits">
              <div class="font-medium text-red-600 dark:text-red-400">{{ t('monitoring.limits', 'Limits') }}</div>
              <div v-if="container.resources.limits.cpu" class="flex gap-2"><span class="text-muted-foreground">CPU:</span><span class="font-mono">{{ container.resources.limits.cpu }}</span></div>
              <div v-if="container.resources.limits.memory" class="flex gap-2"><span class="text-muted-foreground">{{ t('detail.fields.memory', 'Memory') }}:</span><span class="font-mono">{{ container.resources.limits.memory }}</span></div>
            </div>
          </div>
        </div>

        <div v-if="container?.livenessProbe || container?.readinessProbe || container?.startupProbe" class="border-t pt-3">
          <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.healthChecks', 'Health checks') }}</div>
          <div class="mt-2 space-y-1 text-xs">
            <div v-if="container.livenessProbe" class="flex items-center gap-2">
              <NTag size="small" type="success">{{ t('containerInfo.liveness', 'Liveness') }}</NTag>
              <span class="text-muted-foreground">{{ probeSummary(container.livenessProbe) }}</span>
            </div>
            <div v-if="container.readinessProbe" class="flex items-center gap-2">
              <NTag size="small" type="info">{{ t('containerInfo.readiness', 'Readiness') }}</NTag>
              <span class="text-muted-foreground">{{ probeSummary(container.readinessProbe) }}</span>
            </div>
            <div v-if="container.startupProbe" class="flex items-center gap-2">
              <NTag size="small" type="warning">{{ t('containerInfo.startup', 'Startup') }}</NTag>
              <span class="text-muted-foreground">{{ probeSummary(container.startupProbe) }}</span>
            </div>
          </div>
        </div>

        <div v-if="status?.imageID || status?.containerID" class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t">
          <div v-if="status.imageID">
            <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.imageId', 'Image ID') }}</div>
            <div class="text-xs font-mono mt-1 text-muted-foreground break-all">{{ status.imageID }}</div>
          </div>
          <div v-if="status.containerID">
            <div class="text-xs font-medium text-muted-foreground uppercase">{{ t('containerInfo.containerId', 'Container ID') }}</div>
            <div class="text-xs font-mono mt-1 text-muted-foreground break-all">{{ status.containerID }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

