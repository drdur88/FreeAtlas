import { once } from 'node:events'
import { site } from '../tools/serve.mjs'

// A shared in-process server avoids detached children and shell-specific shutdown.
export default async function setup(config) {
  const url = new URL(config.projects[0].use.baseURL)
  site.listen(Number(url.port), url.hostname)
  await once(site, 'listening')
  return async () => {
    site.close()
    site.closeAllConnections()
    await once(site, 'close')
  }
}
