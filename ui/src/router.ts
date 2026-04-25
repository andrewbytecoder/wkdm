import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import { getSubPath } from '@/lib/subpath'
import { trackPage } from '@/lib/analytics'
import { getAnalyticsPageKey } from '@/lib/analytics-route'

const Layout = () => import('./views/LayoutView.vue')
const Overview = () => import('./views/OverviewView.vue')
const Settings = () => import('./views/SettingsView.vue')
const ResourceList = () => import('./views/ResourceListView.vue')
const ResourceDetail = () => import('./views/ResourceDetailView.vue')
const AIChatBox = () => import('./views/AIChatBoxView.vue')

const routes: RouteRecordRaw[] = [
  {
    path: '/ai-chat-box',
    component: AIChatBox,
  },
  {
    path: '/',
    component: Layout,
    children: [
      { path: '', component: Overview },
      { path: 'dashboard', component: Overview },
      { path: 'settings', component: Settings },
      {
        path: 'networking/advanced',
        component: ResourceList,
        props: { resource: 'advanced-networking' },
      },
      { path: 'crds/:crd', component: ResourceList, props: true },
      { path: 'crds/:resource/:namespace/:name', component: ResourceDetail, props: true },
      { path: 'crds/:resource/:name', component: ResourceDetail, props: true },
      { path: 'favorites', component: ResourceList, props: { resource: 'favorites' } },
      { path: ':resource/:name', component: ResourceDetail, props: true },
      { path: ':resource', component: ResourceList, props: true },
      { path: ':resource/:namespace/:name', component: ResourceDetail, props: true },
    ],
  },
]

export const router = createRouter({
  history: createWebHistory(getSubPath()),
  routes,
})

router.afterEach((to) => {
  trackPage(getAnalyticsPageKey(to.path))
})

