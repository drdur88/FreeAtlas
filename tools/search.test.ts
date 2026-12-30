import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import type { Category, Resource, Workflow } from '../src/types.ts'
import { createSearch, matches, parseQuery, type Filters } from '../src/search.ts'
import { project } from './project.ts'

const read = <T>(file: string): T => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'))
const entries = read<Resource[]>('resources.json').map(project)
const guides = read<Workflow[]>('workflows.json')
const { categories } = read<{ categories: Category[] }>('categories.json')
const search = createSearch(entries, guides, categories)
const run = (query: string) => {
  const { text, filters } = parseQuery(query)
  return search(text, filters)
}

interface Scenario {
  q: string
  first?: string
  top5Any?: string[]
  count?: number
  minResults?: number
  guide?: string
  require?: Partial<Resource>
}

for (const scenario of read<Scenario[]>('search-tests.json')) {
  test(scenario.q, () => {
    const { results, guides } = run(scenario.q)
    if (scenario.count !== undefined) assert.equal(results.length, scenario.count)
    assert.ok(results.length >= (scenario.minResults ?? 0))
    if (scenario.first) assert.equal(results[0]?.id, scenario.first)
    if (scenario.top5Any) assert.ok(results.slice(0, 5).some(card => scenario.top5Any?.includes(card.id)))
    if (scenario.guide) assert.ok(guides.some(guide => guide.id === scenario.guide))
    for (const [field, expected] of Object.entries(scenario.require ?? {})) {
      assert.ok(results.length)
      for (const card of results) assert.equal(card[field as keyof typeof card], expected, card.id)
    }
  })
}

test('every exact catalog name comes before any other match or workflow', () => {
  for (const entry of entries) {
    const { results, guides } = run(entry.name)
    assert.equal(results[0]?.id, entry.id, entry.name)
    assert.equal(guides.length, 0)
  }
})

test('case, accents, punctuation, transliteration, prefixes and minor spelling errors', () => {
  assert.equal(run('  blEnDeR ').results[0]?.id, 'blender')
  assert.equal(run('sklearn').results.some(x => x.id === 'scikit-learn'), true)
  assert.equal(run('blneder').results[0]?.id, 'blender')
  assert.equal(run('rawgra').results[0]?.id, 'rawgraphs')
  assert.equal(run('Scikit Learn').results[0]?.id, 'scikit-learn')
  for (const [term, plain] of [['Bøger', 'boeger'], ['Åbne data', 'aabne data'], ['Lærebøger', 'laereboeger'], ['café', 'cafe']]) {
    assert.ok(run(term).results.length)
    assert.deepEqual(run(term), run(plain))
  }
})

test('one detected filter can be removed without deleting other requirements', () => {
  const query = 'CSV uden login offline uden betalingskort'
  assert.deepEqual(parseQuery(query), { text: 'CSV', filters: { login: 'no', offline: 'yes', creditCard: 'no' } })
  assert.equal(parseQuery(query, 'login').text, 'CSV offline uden betalingskort')
  assert.deepEqual(parseQuery('no sign-up without a credit card').filters, { login: 'no', creditCard: 'no' })
  assert.deepEqual(parseQuery('uden konto').filters, { login: 'no' })
  assert.deepEqual(parseQuery('Offline').filters, { offline: 'yes' })
  assert.deepEqual(parseQuery('kreditkortbetaling').filters, {})
})

test('English and Danish tasks, paid alternatives, and limits on code packages', () => {
  assert.equal(run('an animated movie').guides[0]?.id, 'lav-en-animationsfilm-i-3d')
  assert.equal(run('graf uden kode').results[0]?.id, 'rawgraphs')
  assert.equal(run('free alternative to Adobe Photoshop').results[0]?.id, 'photopea')
  assert.ok(run('tegneprogram').results.slice(0, 5).some(c => c.id === 'krita'))
  for (const q of ['gratis GPU', 'hosting', 'no code']) {
    const { results } = run(q)
    assert.ok(results.length > 0)
    assert.ok(results.every(c => c.kind !== 'software_package'))
  }
})

test('a missing field never meets a positive or negative condition', () => {
  const card = entries[0]
  for (const key of ['login', 'creditCard', 'commercial', 'api', 'offline', 'download'] as const) {
    for (const value of [true, false, null]) {
      assert.equal(matches({ ...card, [key]: value }, { [key]: 'no' }), value === false)
      assert.equal(matches({ ...card, [key]: value }, { [key]: 'yes' }), value === true)
    }
  }
  assert.equal(matches({ ...card, platforms: null }, { platform: 'Web' }), false)
  assert.equal(matches({ ...card, languages: null }, { lang: 'da' }), false)
})

test('facets combine by intersection and preserve editorial category totals', () => {
  for (const category of categories) {
    assert.equal(search('', { category: category.id }).results.length, category.count)
    for (const sub of category.subcategories) {
      assert.equal(search('', { category: category.id, subcategory: sub.id }).results.length, sub.count)
    }
  }
  const sample = entries.find(c => c.kind === 'tool' && c.languages?.length && c.platforms?.includes('Web') && c.login === false)
  assert.ok(sample?.languages?.length)
  const filters: Filters = {
    lang: sample.languages[0], platform: 'Web', access: sample.access[0], difficulty: sample.difficulty,
    category: sample.category, subcategory: sample.subcategory, kind: 'tool', login: 'no',
  }
  assert.ok(search('', filters).results.includes(sample))
  for (const key of Object.keys(filters)) assert.equal(matches(sample, { ...filters, [key]: 'no-match' }), false, key)
  assert.ok(search('', { hideCode: 'yes' }).results.every(c => c.kind !== 'software_package'))
  assert.ok(run('gratis hosting').results.every(c => c.kind !== 'software_package' && !c.keywords.includes('self-hosting')))
})

test('multistep tasks always respect active filters', () => {
  const guide = guides.find(g => g.id === 'lav-et-kort-over-ladestandere-i-danmark')!
  assert.equal(run('map of charging stations').guides[0]?.id, guide.id)
  assert.equal(run('Find forskningsartikler til et speciale').results.some(c => c.id === 'openalex'), true)
  assert.equal(search(guide.title, { platform: 'Web' }).guides.some(g => g.id === guide.id), false)
  const byId = new Map(entries.map(c => [c.id, c]))
  for (const selection of [{ login: 'no' }, { hideCode: 'yes' }, { platform: 'Web' }, { offline: 'yes' }]) {
    for (const task of guides) {
      const { text } = parseQuery(task.title)
      const matchesQuery = search(text, selection)
      assert.ok(matchesQuery.guides.length <= 2)
      for (const suggested of matchesQuery.guides) {
        assert.ok(suggested.steps.every(s => matches(byId.get(s.resourceId)!, selection)))
      }
    }
  }
})
