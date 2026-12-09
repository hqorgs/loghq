import { route } from '@stacksjs/router'
import { logAction } from '../app/Actions/Logs/LogAction'

/**
 * Log ingest, stream pagination, SSE live tail, entry detail, and health probes.
 */
route.options('/logs', logAction('cors.ingest', 'OPTIONS'))
route.post('/logs', logAction('ingest', 'POST')).skipCsrf()

route.options('/api/projects/{projectId}/logs', logAction('cors.read', 'OPTIONS'))
route.options('/api/projects/{projectId}/logs/tail', logAction('cors.read', 'OPTIONS'))
route.options('/api/logs/{logId}', logAction('cors.read', 'OPTIONS'))
route.get('/api/projects/{projectId}/logs', logAction('list', 'GET'))
route.get('/api/projects/{projectId}/logs/tail', logAction('tail', 'GET'))
route.get('/api/logs/{logId}', logAction('show', 'GET'))

route.get('/health', 'Actions/HealthAction')
route.get('/api/health', 'Actions/HealthAction')
