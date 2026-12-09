import { Action } from '@stacksjs/actions/runtime'
import type { AnalyticsOperation } from '../../Analytics/http'
import { handleAnalytics } from '../../Analytics/http'

export function analyticsAction(operation: AnalyticsOperation, method: 'GET') {
  return new Action({
    name: `Analytics ${operation}`,
    method,
    apiResponse: false,
    handle: request => handleAnalytics(request, operation),
  })
}
