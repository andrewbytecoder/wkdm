<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

type BreadcrumbSegment = { label: string; href?: string }

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const breadcrumbs = computed<BreadcrumbSegment[]>(() => {
  const pathSegments = route.path.split('/').filter(Boolean)
  const list: BreadcrumbSegment[] = []

  if (pathSegments.length === 0) return list

  if (
    pathSegments.length === 2 &&
    pathSegments[0] === 'networking' &&
    pathSegments[1] === 'advanced'
  ) {
    return [{ label: t('nav.advancedNetworking') }]
  }

  const resourceLabels: Record<string, string> = {
    pods: t('nav.pods'),
    deployments: t('nav.deployments'),
    services: t('nav.services'),
    configmaps: t('nav.configMaps'),
    secrets: t('nav.secrets'),
    ingresses: t('nav.ingresses'),
    networkpolicies: t('nav.networkpolicies'),
    gateways: t('nav.gateways'),
    httproutes: t('nav.httproutes'),
    jobs: t('nav.jobs'),
    cronjobs: t('nav.cronjobs'),
    daemonsets: t('nav.daemonsets'),
    statefulsets: t('nav.statefulsets'),
    namespaces: t('nav.namespaces'),
    nodes: t('nav.nodes'),
    events: t('nav.events'),
    persistentvolumeclaims: t('nav.persistentvolumeclaims'),
    persistentvolumes: t('nav.persistentvolumes'),
    crds: t('nav.crds'),
    crs: t('nav.customResources'),
    serviceaccounts: t('nav.serviceaccounts'),
    roles: t('nav.roles'),
    rolebindings: t('nav.rolebindings'),
    clusterroles: t('nav.clusterroles'),
    clusterrolebindings: t('nav.clusterrolebindings'),
    horizontalpodautoscalers: t('nav.horizontalpodautoscalers'),
  }

  const getSafeLink = (index: number): string | undefined => {
    const isLast = index === pathSegments.length - 1
    if (isLast) return undefined

    if (pathSegments[0] === 'crds') {
      if (index === 0) return '/crds'
      if (index === 1) return `/crds/${pathSegments[1]}`
      if (index === 2) return `/crds/${pathSegments[1]}`
      return undefined
    }

    const isNamespace = pathSegments.length === 3 && index === 1
    if (isNamespace) return `/${pathSegments[0]}`

    return `/${pathSegments.slice(0, index + 1).join('/')}`
  }

  const shouldHideLast =
    pathSegments[0] === 'crds' ? pathSegments.length >= 3 : pathSegments.length >= 2
  const visibleSegments = shouldHideLast ? pathSegments.slice(0, -1) : pathSegments

  visibleSegments.forEach((segment, index) => {
    list.push({
      label: resourceLabels[segment] || segment,
      href: getSafeLink(index),
    })
  })

  return list
})

function navigate(href?: string) {
  if (!href) return
  void router.push(href)
}
</script>

<template>
  <nav class="hidden md:block">
    <ol class="flex items-center gap-2 text-sm text-muted-foreground">
      <li v-for="(c, idx) in breadcrumbs" :key="idx" class="flex items-center gap-2">
        <span v-if="idx > 0" class="opacity-60">/</span>
        <button
          v-if="c.href && idx < breadcrumbs.length - 1"
          class="hover:text-foreground hover:underline"
          type="button"
          @click="navigate(c.href)"
        >
          {{ c.label }}
        </button>
        <span v-else class="text-foreground">{{ c.label }}</span>
      </li>
    </ol>
  </nav>
</template>

