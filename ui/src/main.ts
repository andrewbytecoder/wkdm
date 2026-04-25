import { createApp } from 'vue'
import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'

import './index.css'

import App from './App.vue'
import { router } from './router'
import { i18n } from './i18n'
import { apiClient } from './lib/api-client'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      staleTime: 1000 * 60 * 5,
      retry(failureCount, error) {
        return (
          failureCount < 3 &&
          (error as unknown as Response).status > 500
        )
      },
    },
  },
})

createApp(App)
  .use(router)
  .use(i18n)
  .use(VueQueryPlugin, { queryClient })
  .mount('#app')

// Keep API cluster header behavior consistent with the legacy React UI.
apiClient.setClusterProvider(() => {
  return window.localStorage.getItem('current-cluster')
})

