import type { Catalog } from './types.ts'
type Theme='light'|'dark'|'system'
type Choices = {
  version:1
  folders:{name:string,ids:string[]}[]
  saved:string[]
  done:string[]
  steps:Record<string,number>
  theme:Theme
}
const key='freeatlas.v1'
export let temporary=false
export function empty():Choices{return {version:1,folders:[],saved:[],done:[],steps:{},theme:'system'}}
export let choices=empty()
function invalid():never{throw Error('Ugyldig FreeAtlas-fil')}
export function decode(raw:string,catalog?:Catalog):Choices{
  const c=JSON.parse(raw)
  if(!c||c.version!==1||!['light','dark','system'].includes(c.theme)||
    !c.steps||typeof c.steps!=='object'||Array.isArray(c.steps)) invalid()
  const resources=catalog && new Set(catalog.entries.map(r=>r.id))
  const guides=catalog && new Map(catalog.guides.map(w=>[w.id,w.steps.length]))
  const stepOK=(g:string,n:number)=>/^[a-z0-9-]+$/.test(g)&&Number.isSafeInteger(n)&&n>=1&&n<=(guides?(guides.get(g)??0):10000)
  function list(input:unknown, valid:(id:string)=>boolean):string[]{
    if(!Array.isArray(input)||input.some(id=>typeof id!=='string'||!valid(id))) invalid()
    return [...new Set<string>(input)]
  }
  const current=(xs:unknown)=>list(xs,id=>/^[a-z0-9-]+$/.test(id)&&(!resources||resources.has(id)||id==='open-government-data-india')).filter(id=>id!=='open-government-data-india')
  const saved=current(c.saved)
  const done=list(c.done,id=>{
    const [g,n,...rest]=id.split(':')
    return !rest.length&&String(Number(n))===n&&stepOK(g,Number(n))
  })
  const steps=Object.entries<number>(c.steps)
  if(steps.some(([id,n])=>!stepOK(id,n))) invalid()
  const folders:Choices['folders']=[]
  if(c.folders!==undefined){
    if(!Array.isArray(c.folders))invalid()
    const names=new Set<string>()
    for(const f of c.folders){
      if(typeof f?.name!=='string'||f.name.length>60)invalid()
      const name=f.name.trim()
      if(!name||names.has(name))invalid()
      names.add(name)
      folders.push({name,ids:current(f.ids)})
    }
  }
  return {version:1,saved,folders,done,steps:Object.fromEntries(steps),theme:c.theme}
}
export function read(){
  try{
    const raw=localStorage.getItem(key)
    if(raw) choices=decode(raw)
    localStorage.setItem(key,JSON.stringify(choices))
  }catch{temporary=true}
}
export function persist(next=choices){
  choices=next
  if(!temporary){
    try{localStorage.setItem(key,JSON.stringify(choices))}
    catch{temporary=true}
  }
}
export function merge(raw:string,catalog:Catalog){
  const c=decode(raw,catalog)
  const folders=structuredClone(choices.folders)
  const existing=new Map(folders.map(f=>[f.name,f]))
  for(const f of c.folders){
    const same=existing.get(f.name)
    if(!same)folders.push(f)
    else same.ids=[...new Set([...same.ids,...f.ids])]
  }
  persist({...c,folders,saved:[...new Set([...choices.saved,...c.saved])],
    done:[...new Set([...choices.done,...c.done])],steps:{...choices.steps,...c.steps}})
}
export function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(choices,null,2)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url
  a.download='FreeAtlas.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
export function toggle(list:string[],id:string){
  const index=list.indexOf(id)
  if(index===-1) list.push(id)
  else list.splice(index,1)
}
