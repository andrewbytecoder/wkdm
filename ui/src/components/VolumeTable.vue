<script setup lang="ts">
import { computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { NCard, NDataTable, NTag, type DataTableColumns, NButton } from 'naive-ui'
import { RouterLink } from 'vue-router'

type Volume = any
type Container = any

const props = defineProps<{
  namespace: string
  volumes?: Volume[]
  containers?: Container[]
  isLoading?: boolean
}>()

const { t } = useI18n()

type Row = { name: string; type: string; details: any; mounts: string[] }

const getVolumeType = (volume: Volume) => {
  const keys = Object.keys(volume || {}).filter((k) => k !== 'name')
  return keys[0] || t('volumeTable.unknown', 'unknown')
}

const getVolumeDetails = (volume: Volume) => {
  if (volume?.persistentVolumeClaim?.claimName) {
    const claim = volume.persistentVolumeClaim.claimName
    return h(
      RouterLink,
      { to: `/persistentvolumeclaims/${props.namespace}/${claim}`, class: 'app-link' },
      { default: () => claim }
    )
  }
  if (volume?.configMap?.name) {
    const name = volume.configMap.name
    return h(
      RouterLink,
      { to: `/configmaps/${props.namespace}/${name}`, class: 'app-link' },
      { default: () => name }
    )
  }
  if (volume?.secret?.secretName) {
    const name = volume.secret.secretName
    return h(
      RouterLink,
      { to: `/secrets/${props.namespace}/${name}`, class: 'app-link' },
      { default: () => name }
    )
  }
  if (volume?.hostPath?.path) {
    return h('span', { class: 'text-xs text-muted-foreground font-mono break-all' }, volume.hostPath.path)
  }
  if (volume?.emptyDir) {
    const medium = volume.emptyDir.medium || t('volumeTable.defaultMedium', 'default')
    const sizeLimit = volume.emptyDir.sizeLimit
    const text = `${medium}${sizeLimit ? `, ${t('volumeTable.size', 'size')}: ${sizeLimit}` : ''}`
    return h('span', { class: 'text-xs text-muted-foreground' }, text)
  }
  return h('span', { class: 'text-xs text-muted-foreground' }, t('volumeTable.na', 'N/A'))
}

const getVolumeMounts = (volume: Volume): string[] => {
  const mounts: string[] = []
  ;(props.containers || []).forEach((c) => {
    ;(c.volumeMounts || []).forEach((m: any) => {
      if (m.name === volume.name) {
        mounts.push(`${c.name}:${m.mountPath}${m.readOnly ? ' (RO)' : ''}`)
      }
    })
  })
  return mounts
}

const rows = computed<Row[]>(() =>
  (props.volumes || []).map((v: any) => ({
    name: v.name,
    type: getVolumeType(v),
    details: getVolumeDetails(v),
    mounts: getVolumeMounts(v),
  }))
)

const columns = computed<DataTableColumns<Row>>(() => [
  {
    title: t('common.name', 'Name'),
    key: 'name',
    render: (row) => h('span', { class: 'font-medium' }, row.name),
  },
  {
    title: t('common.type', 'Type'),
    key: 'type',
    width: 160,
    render: (row) => h(NTag, { size: 'small', type: 'default' }, { default: () => row.type }),
  },
  {
    title: t('volumeTable.details', 'Details'),
    key: 'details',
    render: (row) => row.details,
  },
  {
    title: t('volumeTable.volumeMounts', 'Mounts'),
    key: 'mounts',
    render: (row) => {
      if (!row.mounts.length) {
        return h('span', { class: 'text-muted-foreground text-xs' }, t('volumeTable.noMounts', 'No mounts'))
      }
      return h(
        'div',
        { class: 'space-y-1' },
        row.mounts.map((m, idx) => {
          const isRO = m.includes(' (RO)')
          const clean = m.replace(' (RO)', '')
          const [container, path] = clean.split(':')
          return h(
            'div',
            { key: idx, class: 'flex items-center gap-2 text-xs' },
            [
              h('span', { class: 'font-mono font-medium' }, container),
              h('span', null, '→'),
              h('span', { class: 'font-mono text-muted-foreground break-all' }, path),
              isRO ? h(NTag, { size: 'small', type: 'warning' }, { default: () => 'RO' }) : null,
            ].filter(Boolean)
          )
        })
      )
    },
  },
])
</script>

<template>
  <NCard size="small">
    <template #header>
      <div class="flex items-center justify-between">
        <div class="text-base font-medium">{{ t('detail.tabs.volumes', 'Volumes') }}</div>
      </div>
    </template>

    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="isLoading"
      size="small"
      :max-height="520"
    />
  </NCard>
</template>

