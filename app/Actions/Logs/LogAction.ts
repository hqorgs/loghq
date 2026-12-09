import { Action } from '@stacksjs/actions/runtime'
import type { LogOperation } from '../../Logs/http'
import { handleLog } from '../../Logs/http'

export function logAction(operation: LogOperation, method: 'GET' | 'POST' | 'OPTIONS') {
  return new Action({
    name: `Log ${operation}`,
    method,
    apiResponse: false,
    handle: request => handleLog(request, operation),
  })
}
