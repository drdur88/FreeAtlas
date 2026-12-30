// Optional lab dependency, installed separately from the deployed site.
// npm install --prefix reports/redesign/bench --ignore-scripts --no-audit --no-fund lighthouse@13.9.1
// node tools/perf-audit.mjs after http://127.0.0.1:4180/FreeAtlas/ 3
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'

const [label, address = 'http://127.0.0.1:4180/FreeAtlas/', count = '3', ...options] = process.argv.slice(2)
assert(label && /^[a-z0-9][a-z0-9-]*$/.test(label), 'Supply a label such as before, after or live')
const url = new URL(address)
assert(!url.username && !url.password && (url.protocol === 'https:' ||
  (url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))), 'Require HTTPS or local HTTP')
assert(/^[1-9]$/.test(count) && options.every(arg => ['--reuse', '--skip-browser', '--browser-only'].includes(arg)))
const output = fileURLToPath(new URL('../reports/redesign/', import.meta.url))
const prefix = join(output, 'perf-' + label)
const cli = join(output, 'bench/node_modules/lighthouse/cli/index.js')
await mkdir(output, { recursive:true })

function audit(path) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, url.href,
      '--chrome-flags=--headless=new --no-first-run --no-default-browser-check',
      '--quiet', '--output=json', '--output-path=' + path
    ], { windowsHide:true, stdio:'inherit' })
    child.on('error', reject)
    child.on('exit', code => code === 0 ? resolve() : reject(new Error('Lighthouse returned ' + code)))
  })
}

const median = values => {
  const sorted = [...values].sort((a,b) => a-b)
  return (sorted[Math.floor(sorted.length/2)] + sorted[Math.ceil(sorted.length/2)-1])/2
}
const round = value => Math.round(value * 1000) / 1000

async function lighthouse(index) {
  const path = prefix + '-' + index + '.json'
  if (!options.includes('--reuse')) await audit(path)
  const report = JSON.parse(await readFile(path, 'utf8'))
  assert(!report.runtimeError, report.runtimeError?.message)
  assert.equal(report.requestedUrl, url.href, 'Wrong Lighthouse target')
  assert.equal(report.configSettings.formFactor, 'mobile')
  const scores = Object.fromEntries(['performance', 'accessibility', 'best-practices', 'seo'].map(key=>{
    const value = report.categories[key].score
    assert(Number.isFinite(value), 'Missing score for ' + key)
    return [key, Math.round(100*value)]
  }))
  const values = {
    ...scores,
    lcpMs:report.audits['largest-contentful-paint'].numericValue,
    cls:report.audits['cumulative-layout-shift'].numericValue,
    fcpMs:report.audits['first-contentful-paint'].numericValue,
    tbtMs:report.audits['total-blocking-time'].numericValue,
    transferBytes:report.audits['total-byte-weight'].numericValue,
  }
  assert(Object.values(values).every(Number.isFinite), 'Incomplete Lighthouse measurement')
  const warnings = report.runWarnings
  const misses = Object.values(report.audits).filter(a => a.score !== null && a.score < 1).map(a => a.id)
  console.log('Mobile run', index, values, warnings)
  return {version:report.lighthouseVersion, date:report.fetchTime, browser:report.environment.hostUserAgent,
    finalUrl:report.finalDisplayedUrl, warnings, misses, values}
}

async function sample() {
  const browser = await chromium.launch({ channel:process.platform === 'win32' ? 'chrome' : undefined })
  try {
    const page = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true,
      hasTouch:true, deviceScaleFactor:2, locale:'da-DK', colorScheme:'light' })
    const errors = []
    const resources = new Map()
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('response', r => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
      const resource = new URL(r.url())
      if (resource.origin !== url.origin) return
      const type = resource.pathname.split('.').at(-1)
      if (!['js', 'css', 'json', 'svg', 'woff2', 'webp'].includes(type)) return
      resources.set(resource.pathname, r.body().then(body => ({
        file:resource.pathname, type, raw:body.length, gzip:gzipSync(body, {level:9}).length
      })).catch(e => { errors.push(e.message); return null }))
    })
    await page.addInitScript(() => {
      window.sampledEvents = []
      window.observesEvents = PerformanceObserver.supportedEntryTypes.includes('event')
      if (window.observesEvents) new PerformanceObserver(list => {
        for (const e of list.getEntries()) if (e.interactionId) window.sampledEvents.push({
          id:e.interactionId, duration:e.duration, name:e.name
        })
      }).observe({type:'event', durationThreshold:16, buffered:true})
    })
    const response = await page.goto(url.href, { waitUntil:'domcontentloaded', timeout:90000 })
    assert(response?.ok(), 'Could not load FreeAtlas')
    await page.locator('#filter-category:enabled').waitFor({ state:'attached', timeout:60000 })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const readyMs = await page.evaluate(() => performance.now())
    const query = page.locator('#query')
    await query.tap()
    const samples = []
    for (const term of ['kort','foto','lyd','pdf','skole']) {
      await query.fill('')
      for (const letter of term) {
        const start = await page.evaluate(() => performance.now())
        await query.press(letter)
        const end = await page.evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now())))))
        samples.push(round(end-start))
      }
      assert.equal(await query.inputValue(), term)
    }
    const {events, supported} = await page.evaluate(() => ({
      events:window.sampledEvents, supported:window.observesEvents
    }))
    const files = (await Promise.all(resources.values())).filter(Boolean)
    const totals = {}
    for (const {type,raw,gzip} of files) {
      totals[type] ??= {raw:0, gzip:0}
      totals[type].raw += raw
      totals[type].gzip += gzip
    }
    return {
      browser:browser.version(), readyMs:round(readyMs), errors, files, totals,
      note:'Unthrottled mobile viewport. Keyboard plus two animation frames includes Playwright overhead. Event Timing only reports events of at least 16 ms. These are lab diagnostics, not field INP.',
      interactions:{ keys:samples.length, medianTwoFramesMs:round(median(samples)),
        p95TwoFramesMs:[...samples].sort((a,b)=>a-b)[Math.ceil(samples.length*0.95)-1],
        eventTimingSupported:supported, reportedInteractions:new Set(events.map(e=>e.id)).size,
        worstObservedEventMs:events.length ? Math.max(...events.map(e=>e.duration)) : null }
    }
  } finally { await browser.close() }
}

const result = { url:url.href, runs:[] }
if (!options.includes('--browser-only')) {
  for (let i=1;i<=Number(count);i++) result.runs.push(await lighthouse(i))
  result.median = Object.fromEntries(Object.keys(result.runs[0].values).map(key =>
    [key, round(median(result.runs.map(r => r.values[key])))]))
  console.log('Medians', result.median)
}
if (!options.includes('--skip-browser')) {
  result.sample = await sample()
  console.log('Browser', result.sample.totals, result.sample.interactions, result.sample.errors)
  if (result.sample.errors.length) process.exitCode = 1
}
const suffix = options.includes('--browser-only') ? '-browser' : ''
await writeFile(prefix + suffix + '.json', JSON.stringify(result,null,2) + '\n')
