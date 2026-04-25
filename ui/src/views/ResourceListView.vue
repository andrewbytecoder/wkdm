<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import PodListView from './resources/PodListView.vue'
import SimpleResourceListView from './resources/SimpleResourceListView.vue'

const props = defineProps<{ resource?: string }>()
const route = useRoute()
const resource = computed(() => String((route.params as any).resource || props.resource || ''))

const component = computed(() => {
  switch (resource.value) {
    case 'pods':
      return PodListView
    default:
      return SimpleResourceListView
  }
})
</script>

<template>
  <component :is="component" v-if="component !== SimpleResourceListView" />
  <SimpleResourceListView v-else :resource="resource" />
</template>

