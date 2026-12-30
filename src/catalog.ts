import type { Manifest, Catalog, Resource, Card } from './types.ts'
import manifest from './manifest.json'
import { bucket } from './bucket.ts'
import { createSearchAsync, yieldToBrowser } from './search.ts'

export const meta=manifest as Manifest
export let data:Catalog={categories:[],professions:[],collections:[],guides:[],published:{},entries:[]}
export let byId=new Map<string,Card>(meta.start.map(c=>[c.id,c]))
export let search:Awaited<ReturnType<typeof createSearchAsync>>|undefined
export let offline=false
const cache=new Map<number,Promise<Resource[]>>()

// An optional single-file preview stores the same content-addressed chunks.
// Decompress only the requested part. No external request is needed to search.
export const bundled=document.getElementById('atlas-bundle')!==null
let embedded:Record<string,string>|undefined
async function json<T>(file:string):Promise<T>{
  if(bundled){
    const files=embedded??=JSON.parse(document.getElementById('atlas-bundle')!.textContent!) as Record<string,string>
    const bytes=Uint8Array.from(atob(files[file]),c=>c.charCodeAt(0))
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).json()
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)
  try {
    const response = await fetch('./'+file, {signal:controller.signal})
    if(!response.ok) throw Error(String(response.status))
    return await response.json()
  } finally {
    clearTimeout(timeout)
  }
}

// The build validates the full schema. Reject incomplete responses before
// exposing maps, filters and references to the UI on a partial deployment.
function checkCatalog(next:Catalog) {
  const {entries, professions, categories, collections, guides, published, extras} = next
  const id = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
  if (!Array.isArray(entries) || !entries.length || !Array.isArray(categories) || !categories.length ||
      !Array.isArray(professions) || professions.length!==meta.professions || !Array.isArray(collections) || !Array.isArray(guides) || !published || typeof published !== 'object' ||
      (extras && (!Array.isArray(extras.rights) || !Array.isArray(extras.tips) ||
        !Array.isArray(extras.municipalities) || !extras.profiles))) throw Error('Ufuldstændigt katalog')
  const cards = new Map<string, Card>()
  for (const card of entries) {
    if (!card.id || !id.test(card.id) || cards.has(card.id) || !card.name || !card.description ||
        !card.category || !card.subcategory || !card.directUrl?.startsWith('https://') ||
        !card.source?.startsWith('https://') || !Array.isArray(card.access) ||
        !Array.isArray(card.keywords) || !Array.isArray(card.useCases)) throw Error('Ugyldig ressource')
    cards.set(card.id, card)
  }
  const guideIds=new Set(guides.map(g=>g.id))
  if (professions.some(k=>!id.test(k.id)||!k.resourceIds.length||!k.guideIds.length||
      k.resourceIds.some(r=>!cards.has(r))||k.guideIds.some(g=>!guideIds.has(g))) ||
      guides.some(g => !id.test(g.id) || !g.steps.length || g.steps.some(s => !cards.has(s.resourceId))) ||
      collections.some(c => !id.test(c.id) || !c.resourceIds.length || c.resourceIds.some(k => !cards.has(k))) ||
      extras?.rights.some(r => !id.test(r.id) || !cards.has(r.resourceId)) ||
      extras?.tips.some(t => !id.test(t.id) || !cards.has(t.resourceId))) throw Error('Ugyldig henvisning')
  return cards
}

let pending:Promise<void>|undefined
async function loadCatalog(){
  const next=await json<Catalog>(meta.index)
  await yieldToBrowser()
  const cards=checkCatalog(next)
  await yieldToBrowser()
  const find=await createSearchAsync(next.entries,next.guides,next.categories)
  data=next
  byId=cards
  search=find
  offline=false
}
export function initialize(){
  return pending ??= loadCatalog().catch(() => {
    offline=true
  }).finally(() => { pending=undefined })
}
export async function detail(id:string) {
  const part=bucket(id,meta.parts.length)
  if(!cache.has(part)) cache.set(part,json<Resource[]>(meta.parts[part]).then(rows => {
    if (!Array.isArray(rows) || !rows.length || rows.some(r => !r.id || !r.name ||
      !r.directUrl?.startsWith('https://') || !r.verification?.link ||
      !r.usage?.source?.startsWith('https://') || !r.usage.scope || !Array.isArray(r.sources) || !Array.isArray(r.related) || !Array.isArray(r.useCases))) {
      throw Error('Ufuldstændige detaljer')
    }
    return rows
  }).catch(err=>{
    cache.delete(part)
    throw err
  }))
  const value=(await cache.get(part))!.find(r=>r.id===id)
  if(!value) {
    cache.delete(part)
    throw Error('Ukendt ressource')
  }
  return value
}
