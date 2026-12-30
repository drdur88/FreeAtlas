import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {createSearch, createSearchAsync, parseQuery} from '../src/search.ts'
import type {Category, Resource, Workflow} from '../src/types.ts'
import {project} from './project.ts'

const read = <T>(file:string):T => JSON.parse(readFileSync(new URL('../'+file,import.meta.url),'utf8'))
const cards = read<Resource[]>('resources.json').map(project)
const guides = read<Workflow[]>('workflows.json')
const {categories} = read<{categories:Category[]}>('categories.json')
const {tags} = read<{tags:Record<string,string[]>}>('extras.json')
const catalogSearch = createSearch(cards.map(c=>({...c,tags:tags[c.id]})),guides,categories)

test('term scores survive filter changes without caching results, guides or hosting rules', () => {
  const warm = createSearch(cards,guides,categories)
  const cold = createSearch(cards,guides,categories)
  const six = {lang:'da',login:'no',category:'tal',platform:'Web',difficulty:'begynder',download:'yes'}
  const less = Object.keys(six).map(key=>Object.fromEntries(Object.entries(six).filter(([k])=>k!==key)))
  assert.equal(warm('blneder',six).results.length,0)
  for (const q of ['blneder','kort over ladestandere','gratis GPU','GPU','gratis GPU','hosting','CSV','blneder']) {
    for (const filters of [six,...less,{}, {hideCode:'yes'}, {kind:'software_package'}]) {
      // Force a cache miss on the separate reference index.
      cold('unrelated',{})
      assert.deepEqual(warm(q,filters),cold(q,filters),q+' '+JSON.stringify(filters))
    }
  }
})

test('local editing works with Danish and transliterated spelling and removable filters', () => {
  for (const word of ['på','paa','PÅ']) {
    const q = 'billedredigering lokalt '+word+' min computer'
    const {text,filters}=parseQuery(q)
    assert.deepEqual(filters,{terms:'lokal'})
    assert.equal(text,'billedredigering')
    assert.equal(catalogSearch(text,filters).results[0]?.id,'gimp')
    assert.equal(parseQuery(q+' uden login','terms').text,'billedredigering uden login')
  }
})

test('office alternatives match complete requests and preserve access and platform filters', () => {
  for (const q of ['gratis Word','Microsoft Word','tekstbehandling','gratis Excel','Microsoft Excel',
    'alternativ til MS Word','gratis Microsoft PowerPoint','gratis PowerPoint','Microsoft Office 365']) {
    const {results}=catalogSearch(q,{})
    assert.equal(results[0]?.id,'libreoffice',q)
    assert.ok(results.some(c=>c.id==='onlyoffice-desktop-editors'),q)
    assert.ok(!results.some(c=>c.id==='1000-word-philosophy'),q)
    assert.ok(catalogSearch(q,{login:'no'}).results.every(c=>c.login===false),q)
    assert.equal(catalogSearch(q,{platform:'no-match'}).results.length,0,q)
  }
  assert.ok(catalogSearch('PowerPoint',{platform:'Web'}).results.some(c=>c.id==='pitch'))
  assert.equal(catalogSearch('1000-Word Philosophy',{}).results[0]?.id,'1000-word-philosophy')
  assert.equal(catalogSearch('Learning How to Use Microsoft Excel 365',{}).results[0]?.id,'otl-1928')
})

test('incremental index matches the synchronous index and yields to other tasks', async t => {
  // Keep the scheduling test independent of the speed of the test machine.
  let time=0
  t.mock.method(performance, 'now', () => ++time)
  let settled=false
  const building=createSearchAsync(cards,guides,categories).then(find=>{
    settled=true
    return find
  })
  await Promise.resolve()
  assert.equal(settled,false)
  const incremental = await building
  const synchronous = createSearch(cards,guides,categories)
  for (const q of ['', 'Bøger', 'apple', 'blneder', 'graf uden kode', 'offline', 'jorden',
    ...read<{q:string}[]>('search-tests.json').map(s=>s.q)]) {
    const {text,filters}=parseQuery(q)
    assert.deepEqual(incremental(text,filters),synchronous(text,filters),q)
  }
})

test('invalid input does not leave a partial index in a subsequent attempt', async () => {
  const malformed = {...cards[0],name:null as unknown as string}
  await assert.rejects(createSearchAsync([...cards.slice(0,20),malformed],[],categories),TypeError)
  const search=await createSearchAsync(cards.slice(0,20),[],categories)
  assert.equal(search('',{}).results.length,20)
})
