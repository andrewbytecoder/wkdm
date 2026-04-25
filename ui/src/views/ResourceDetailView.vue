<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import PodDetailView from './resources/PodDetailView.vue'
import DeploymentDetailView from './resources/DeploymentDetailView.vue'
import NodeDetailView from './resources/NodeDetailView.vue'
import SimpleResourceDetailView from './resources/SimpleResourceDetailView.vue'

const props = defineProps<{ resource?: string; namespace?: string; name?: string }>()
const route = useRoute()

const resource = computed(() => String((route.params as any).resource || props.resource || ''))
const namespace = computed(() => String((route.params as any).namespace || props.namespace || ''))
const name = computed(() => String((route.params as any).name || props.name || ''))

const component = computed(() => {
  switch (resource.value) {
    case 'pods':
      return PodDetailView
    case 'deployments':
      return DeploymentDetailView
    case 'nodes':
      return NodeDetailView
    default:
      return SimpleResourceDetailView
  }
})
</script>

<template>
  <PodDetailView v-if="component === PodDetailView" :namespace="namespace" :name="name" />
  <DeploymentDetailView v-else-if="component === DeploymentDetailView" :namespace="namespace" :name="name" />
  <NodeDetailView v-else-if="component === NodeDetailView" :name="name" />
  <SimpleResourceDetailView v-else :resource="resource" :namespace="namespace" :name="name" />
</template>

