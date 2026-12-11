import { createNativeDesktopAgentHandler } from './local-discovery'

export default createNativeDesktopAgentHandler({
  service: 'loghq',
  defaultUrl: 'https://loghq.org',
  defaultName: 'LogHQ',
  urlKeys: ['LOGHQ_URL', 'LOGHQ_BASE_URL', 'LOGHQ_HOST'],
  readKeyKeys: ['LOGHQ_READ_KEY'],
  projectKeys: ['LOGHQ_PROJECT_ID', 'LOGHQ_PROJECT'],
  requireProject: true,
})
