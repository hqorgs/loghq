import { route } from '@stacksjs/router'
import { analyticsAction } from '../app/Actions/Analytics/AnalyticsAction'

/**
 * Cold-tier archive status/search and hot+cold log volume/level/facet analytics.
 */
route.get('/api/projects/{projectId}/archive/status', analyticsAction('archive.status', 'GET'))
route.get('/api/projects/{projectId}/archive/search', analyticsAction('archive.search', 'GET'))
route.get('/api/projects/{projectId}/analytics/volume', analyticsAction('volume', 'GET'))
route.get('/api/projects/{projectId}/analytics/levels', analyticsAction('levels', 'GET'))
route.get('/api/projects/{projectId}/analytics/facets', analyticsAction('facets', 'GET'))
