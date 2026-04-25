import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'

import { apiClient } from '@/lib/api-client'

type Cluster = { prometheusURL?: string }
type OAuthProviderListResponse = { providers: unknown[] }
type LDAPSetting = { enabled: boolean }
type RoleListResponse = { roles: unknown[] }

async function fetchOAuthProviders(): Promise<unknown[]> {
  const resp = await apiClient.get<OAuthProviderListResponse>('/admin/oauth-providers/')
  return resp.providers || []
}

async function fetchLDAPSetting(): Promise<LDAPSetting> {
  return apiClient.get<LDAPSetting>('/admin/ldap-setting/')
}

async function fetchRoleList(): Promise<unknown[]> {
  const resp = await apiClient.get<RoleListResponse>('/admin/roles/')
  return resp.roles || []
}

export function useSettingsHintSignals() {
  // Reuse the admin cluster list (same shape as management page uses).
  const clusterList = useQuery({
    queryKey: ['cluster-management-list'],
    queryFn: () => apiClient.get<Cluster[]>('/admin/clusters/'),
    staleTime: 30_000,
  })

  const oauthProviders = useQuery({
    queryKey: ['oauth-provider-list'],
    queryFn: fetchOAuthProviders,
    staleTime: 30_000,
  })

  const ldapSetting = useQuery({
    queryKey: ['ldap-setting'],
    queryFn: fetchLDAPSetting,
    staleTime: 30_000,
  })

  const roles = useQuery({
    queryKey: ['role-list'],
    queryFn: fetchRoleList,
    staleTime: 30_000,
  })

  const hasP8S = computed(() => (clusterList.data.value || []).some((c) => !!c.prometheusURL))
  const hasOAuthProviders = computed(() => {
    const oauth = oauthProviders.data.value || []
    const ldap = ldapSetting.data.value
    return oauth.length > 0 || ldap?.enabled === true
  })
  const hasRoles = computed(() => (roles.data.value || []).length > 2)

  return {
    hasP8S,
    hasOAuthProviders,
    hasRoles,
    isLoading: computed(
      () =>
        clusterList.isLoading.value ||
        oauthProviders.isLoading.value ||
        ldapSetting.isLoading.value ||
        roles.isLoading.value
    ),
  }
}

