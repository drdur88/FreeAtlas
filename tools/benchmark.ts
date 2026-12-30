import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cpus, arch, platform, release } from 'node:os'
import { gzipSync } from 'node:zlib'
import { createSearch, parseQuery } from '../src/search.ts'
import type { Catalog, Resource } from '../src/types.ts'
import { project } from './project.ts'

const read = <T>(file: string): T => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'))
const resources = read<Resource[]>('resources.json')
const { categories } = read<Pick<Catalog, 'categories'>>('categories.json')
const guides = read<Catalog['guides']>('workflows.json')
const collections = read<Catalog['collections']>('collections.json')
const published = read<Catalog['published']>('publication.json')

// Keep generated cards in the test process. Production data and build files are
// never written. Reuse real vocabulary but vary IDs and names for every copy.
export function syntheticCatalog(count = 10_000): Catalog {
  assert.ok(count >= resources.length)
  const entries = Array.from({ length: count }, (_, i) => {
    const card = project(resources[i % resources.length])
    return {
      ...card,
      id: i < resources.length ? card.id : 'test-' + i + '-' + card.id,
      name: i < resources.length ? card.name : card.name + ' · ' + i,
    }
  })
  const ids = new Map(resources.map((r, i) => [r.id, entries[i].id]))
  const totals = new Map<string, number>()
  for (const card of entries) {
    for (const key of [card.category, card.subcategory]) totals.set(key, (totals.get(key) ?? 0) + 1)
  }
  return {
    professions: [],
    categories: categories.map(c => ({
      ...c, count: totals.get(c.id)!,
      subcategories: c.subcategories.map(s => ({ ...s, count: totals.get(s.id)! })),
    })),
    entries,
    guides: guides.map(g => ({
      ...g, steps: g.steps.map(step => ({ ...step, resourceId: ids.get(step.resourceId)! })),
    })),
    collections: collections.map(c => ({ ...c, resourceIds: c.resourceIds.map(id => ids.get(id)!) })),
    published: {},
  }
}

function measure(queries: string[], synthetic: boolean) {
  const start = performance.now()
  const data = synthetic ? syntheticCatalog() : { categories, entries: resources.map(project), guides, collections, published }
  const json = JSON.stringify(data)
  const projectionMs = performance.now() - start
  assert.equal(new Set(data.entries.map(c => c.id)).size, data.entries.length)

  const beforeIndex = performance.now()
  const catalog: Catalog = JSON.parse(json)
  const search = createSearch(catalog.entries, catalog.guides, catalog.categories)
  const indexMs = performance.now() - beforeIndex
  const timings: number[] = []
  for (let pass = 0; pass <= Math.ceil(54 / queries.length); pass++) {
    for (const query of queries) {
      const beforeQuery = performance.now()
      const { text, filters } = parseQuery(query)
      search(text, filters)
      if (pass) timings.push(performance.now() - beforeQuery)
    }
  }
  timings.sort((a, b) => a - b)
  const percentile = (fraction: number) => Number(timings[Math.ceil(fraction * timings.length) - 1].toFixed(2))
  return {
    synthetic,
    entries: catalog.entries.length,
    projectAndSerializeMs: Number(projectionMs.toFixed(2)),
    rawBytes: Buffer.byteLength(json),
    gzipBytes: gzipSync(json).length,
    parseAndIndexMs: Number(indexMs.toFixed(2)),
    samples: timings.length,
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
  }
}

if (import.meta.main) {
  const queries = read<{ q: string }[]>('search-tests.json').map(t => t.q)
  assert.ok(queries.length)
  console.log(JSON.stringify({
    cpu: cpus()[0]?.model, platform: [platform(), release(), arch()].join(' '), node: process.version,
    method: 'Node.js, in memory. All queries once to warm up, then complete passes. No UI, browser, network or Vite build.',
    results: [measure(queries, false), measure(queries, true)],
  }, null, 2))
}
