import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { arch, cpus, platform, release } from 'node:os'
import { gzipSync } from 'node:zlib'
import { chromium, type Browser } from '@playwright/test'
import { syntheticCatalog } from './benchmark.ts'
import { site } from './serve.mjs'
import { once } from 'node:events'

// Use the same preview process as manual review so the test always measures dist.
const port = Number(process.env.TEST_PORT ?? 4287)
const url = new URL('http://127.0.0.1:' + port + '/FreeAtlas/')
const viewport = { width: 1280, height: 800 }
const tests: { q: string, count?: number, first?: string, top5Any?: string[] }[] =
  JSON.parse(readFileSync(new URL('../search-tests.json', import.meta.url), 'utf8'))
assert.ok(tests.length)

async function measure(browser: Browser, synthetic: boolean) {
  const page = await browser.newPage({ viewport, locale: 'da-DK', reducedMotion: 'reduce' })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const scripts = new Map<string, Promise<Buffer>>()
  page.on('response', r => {
    if (r.request().resourceType() === 'script') scripts.set(r.url(), r.body())
  })
  const injected = synthetic ? syntheticCatalog() : null
  await page.route('**/*', route => {
    const request = new URL(route.request().url())
    if (request.origin !== url.origin) {
      errors.push('Unexpected request to ' + request.origin)
      return route.abort()
    }
    if (injected && /\/data\/index-[a-f0-9]+\.json$/.test(request.pathname)) {
      return route.fulfill({ json: injected })
    }
    return route.continue()
  })
  const [indexResponse, response] = await Promise.all([
    page.waitForResponse(r => /\/data\/index-[a-f0-9]+\.json$/.test(r.url())),
    page.goto(url.href),
  ])
  assert.ok(response?.ok(), 'Preview unavailable. Build, then run npm run preview in a second terminal.')
  const index = await indexResponse.body()
  const { entries } = JSON.parse(index.toString())
  if (injected) assert.equal(entries.length, injected.entries.length)
  await page.locator('#filter-category:enabled').waitFor({ state: 'attached' })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const js = await Promise.all(scripts.values())
  assert.ok(js.length, 'Expected at least one built script')
  const timings = await page.evaluate(async ({ scenarios, synthetic }) => {
    const values: number[] = []
    for (let pass = 0; pass <= Math.ceil(54 / scenarios.length); pass++) {
      for (const test of scenarios) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
        const input = document.querySelector<HTMLInputElement>('#query')!
        const before = performance.now()
        input.value = test.q
        input.dispatchEvent(new Event('input', { bubbles: true }))
        document.querySelector('#catalog')!.getBoundingClientRect()
        const elapsed = performance.now() - before
        const ids = [...document.querySelectorAll<HTMLElement>('#catalog [data-id]')].map(e => e.dataset.id!)
        if (test.count === 0 ? ids.length : !ids.length) throw Error('Unexpected results for ' + test.q)
        // The baseline keeps its stable IDs so natural-language ranking can
        // use the same catalog references. Verify the extra records separately.
        if (test.first && test.first !== (synthetic ? ids[0].replace(/^test-\d+-/, '') : ids[0])) {
          throw Error('Unexpected first result for ' + test.q)
        }
        if (test.top5Any && !synthetic && !ids.slice(0, 5).some(id => test.top5Any!.includes(id))) {
          throw Error('Unexpected top five for ' + test.q)
        }
        if (pass) values.push(elapsed)
      }
    }
    if(synthetic){
      const input=document.querySelector<HTMLInputElement>('#query')!
      input.value=''
      input.dispatchEvent(new Event('input',{bubbles:true}))
      const category=document.querySelector<HTMLSelectElement>('#filter-category')!
      const count=[...category.options].slice(1).reduce((sum,o)=>sum+Number(o.text.match(/\((\d+)\)$/)?.[1]),0)
      if(count!==10000)throw Error('Synthetic catalog size '+count)
    }
    return values.sort((a, b) => a - b)
  }, { scenarios: tests, synthetic })
  assert.deepEqual(errors, [])
  await page.close()
  const percentile = (fraction: number) => Number(timings[Math.ceil(fraction * timings.length) - 1].toFixed(2))
  return {
    synthetic,
    entries: entries.length,
    initialJsBytes: js.reduce((n, file) => n + file.length, 0),
    initialJsGzipBytes: js.reduce((n, file) => n + gzipSync(file).length, 0),
    catalogBytes: index.length,
    catalogGzipBytes: gzipSync(index).length,
    samples: timings.length,
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
  }
}

const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'chrome' : undefined })
try {
  site.listen(port, '127.0.0.1')
  await once(site, 'listening')
  console.log(JSON.stringify({
    cpu: cpus()[0]?.model, platform: [platform(), release(), arch()].join(' '),
    browser: browser.version(), viewport,
    method: 'Headless. One warm-up pass, then complete passes. Synchronous input event through DOM update and forced layout, excluding paint, network and initial indexing.',
    results: [await measure(browser, false), await measure(browser, true)],
  }, null, 2))
} finally {
  await browser.close()
  site.close()
}
