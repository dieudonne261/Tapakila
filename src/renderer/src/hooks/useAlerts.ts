import { useMemo } from 'react'
import { routerAlerts, type RouterAlert } from '../shell/alerts'
import { useRouters } from './useRouters'
import { useRouterStatuses } from './useRouterStatuses'

export function useAlerts(): RouterAlert[] {
  const { routers } = useRouters()
  const statuses = useRouterStatuses()
  return useMemo(() => routerAlerts(routers, statuses), [routers, statuses])
}
