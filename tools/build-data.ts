import { readFileSync, mkdirSync, writeFileSync, copyFileSync, readdirSync, unlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { project } from './project.ts'
import { bucket } from '../src/bucket.ts'
import type { Manifest, Catalog, Resource } from '../src/types.ts'

const load = (name:string) => JSON.parse(readFileSync(name+'.json','utf8'))
const resources:Resource[]=load('resources')
const {categories,access}=load('categories')
const catalog:Catalog={categories,professions:load('professions'),entries:resources.map(project),guides:load('workflows'),
  collections:load('collections'),published:load('publication'),extras:load('extras'),audit:load('audit')}
for (const [position,card] of catalog.entries.entries()){
  const {id}=card
  const audit=catalog.audit![id]
  card.tags=catalog.extras!.tags[id]
  card.proof=audit?.evidence??(['listed','dataset'].includes(card.status)||resources[position].verification.method==='catalog'?'registry':card.category==='vejledning'?'contents':'publisher')
  if(audit){
    card.status=audit.direct==='readable'?'readable':audit.direct==='web_read'?'web_read':audit.direct==='response'?'app_shell':'unconfirmed'
  }
}
const path='.generated/data/'
mkdirSync(path,{recursive:true})
mkdirSync('.generated/licenses',{recursive:true})
for (const name of readdirSync(path)) {
  if (/^(index|details)-[a-f0-9]{16}\.json$/.test(name)) unlinkSync(path+name)
}
function emit(name:string, data:unknown){
  const body=JSON.stringify(data)
  const file=name+'-'+createHash('sha256').update(body).digest('hex').slice(0,16)+'.json'
  writeFileSync(path+file,body)
  return 'data/'+file
}
const groups:Resource[][]=Array.from({length:Math.max(1,Math.ceil(resources.length/24))},()=>[])
for (const r of resources) {
  for (const url of [r.directUrl,r.homepage,r.usage.source,...r.sources]){
    const u=new URL(url)
    if(u.protocol!=='https:'||u.username||u.password) throw Error('Ugyldig adresse for '+r.id)
  }
  groups[bucket(r.id,groups.length)].push(r)
}
const byId=new Map(catalog.entries.map(r=>[r.id,r]))
const manifest:Manifest={
  index:emit('index',catalog),parts:groups.map(g=>emit('details',g)),
  start:catalog.collections.find(c=>c.id==='start-her')!.resourceIds.map(id=>byId.get(id)!),
  total:resources.length,professions:catalog.professions.length,topics:categories.length,guides:catalog.guides.length,access,
  labels:Object.fromEntries(catalog.categories.map(c=>[c.id,c.name]))
}
writeFileSync('src/manifest.json', JSON.stringify(manifest))
for (const module of ['@fontsource-variable/dm-sans','@fontsource-variable/fraunces','lucide']){
  copyFileSync('node_modules/'+module+'/LICENSE','.generated/licenses/'+module.split('/').pop()+'.txt')
}
console.log('Katalog:',manifest.total,'ressourcer i',groups.length,'detaljefiler.')
