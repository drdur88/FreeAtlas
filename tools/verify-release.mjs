// Without a URL, check the size of the build. With a URL, also verify the
// deployed responses against the same artifact that passed CI.
import { readdirSync, readFileSync } from 'node:fs'
import { relative, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { setTimeout as delay } from 'node:timers/promises'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const files = readdirSync(root, {recursive: true, withFileTypes: true})
const content = new Map()
for (const file of files) {
  if (file.isDirectory()) continue
  if (!file.isFile()) throw Error('Unsupported file: ' + file.name)
  const path = join(file.parentPath, file.name)
  const name = relative(root, path).split(sep).join('/')
  if (!/^(?:index\.html|(?:assets|data|licenses)\/[\w.-]+)$/.test(name)) {
    throw Error('Unexpected public path: ' + name)
  }
  content.set(name, readFileSync(path))
}
const sizes = [...content].map(([name, bytes]) => [name, gzipSync(bytes).length])
function limit(label, pattern, maxKiB) {
  const entries = sizes.filter(([name]) => pattern.test(name))
  const kib = entries.reduce((sum, [, size]) => sum + size, 0) / 1024
  console.log(`${label}: ${kib.toFixed(1)} / ${maxKiB} KiB gzip`)
  if (!entries.length || kib > maxKiB) throw Error('Size check failed: ' + label)
}
limit('JavaScript and CSS', /^assets\/.*\.(js|css)$/, 96)
// 5,000 entries at a maximum of 157 compressed bytes per entry, including guides.
limit('Catalog', /^data\/index-/, 768)
limit('HTML, all assets and catalog', /^(index\.html|assets\/|data\/index-)/, 960)
if (!content.has('index.html')) throw Error('Missing index.html')

// Only the public Pages site and the project's loopback preview are valid.
function target(value) {
  const url = new URL(value)
  const isPreview = url.protocol === 'http:' && url.hostname === '127.0.0.1'
  if ((!isPreview && url.origin !== 'https://drdur88.github.io') ||
      url.username || url.password || url.search || url.hash ||
      !/^\/FreeAtlas\/?$/.test(url.pathname)) {
    throw Error('Expected the FreeAtlas Pages URL or a local preview')
  }
  url.pathname = '/FreeAtlas/'
  return url
}

const mime = {
  html: /^text\/html/, js: /^(?:application|text)\/javascript/,
  css: /^text\/css/, svg: /^image\/svg\+xml/, json: /^application\/json/
}
async function check(url, name, path = name) {
  const response = await fetch(new URL(path, url), {
    redirect: 'error', signal: AbortSignal.timeout(15000), cache: 'no-cache'
  })
  if (response.status !== 200) {
    await response.body?.cancel()
    throw Error(`${name} returned HTTP ${response.status}`, {cause: response.status})
  }
  const type = mime[name.split('.').at(-1)]
  if (type && !type.test(response.headers.get('content-type') ?? '')) {
    await response.body?.cancel()
    throw Error('Unexpected MIME type: ' + name)
  }
  const actual = Buffer.from(await response.arrayBuffer())
  if (!content.get(name).equals(actual)) throw Error('Different bytes: ' + name)
}

async function verify(url) {
  const pending = new Set(content.keys())
  const waits = [0, 5, 10, 20, 40, 60]
  for (const wait of waits) {
    if (wait) await delay(wait * 1000)
    try {
      // Check the served homepage first. Avoid redundant traffic on an old CDN
      // response. Keep already matched files across retries.
      await check(url, 'index.html', '')
      for (const name of pending) {
        await check(url, name)
        pending.delete(name)
      }
      await check(url, 'index.html', '?r=qgis')
      console.log(`Matched ${content.size} files, homepage and direct link on ${url.href}`)
      return
    } catch (error) {
      if (wait === waits.at(-1) || [401, 403, 429].includes(error.cause)) throw error
      console.warn('Pages may still be updating.', error.message)
    }
  }
}
if (process.argv[2] !== undefined) await verify(target(process.argv[2]))
