import type { Card, Workflow } from './types.ts'
import { parseQuery, matches, type Filters } from './search.ts'
import { data, meta, search } from './catalog.ts'
import { access, e, icon, kinds, lang, selected, share, upper } from './ui.ts'
import { choices } from './local.ts'
import { termLabels } from './needs.ts'

type Key=keyof Filters
const labels:Record<Key,string>={
  category:'Emne',subcategory:'Underemne',access:'Adgang',login:'Login',creditCard:'Betalingskort',
  commercial:'Kommerciel brug',lang:'Sprog',difficulty:'Niveau',platform:'Platform',kind:'Type',
  api:'API',offline:'Offline',download:'Download',hideCode:'Kodebiblioteker',
  terms:'Særlige vilkår',proof:'Dokumentation',hideTables:'Statistiktabeller',read:'Direkte link'
}
const keys=Object.keys(labels) as Key[]
const all=(xs:string[],fn:(x:string)=>string=upper)=>Object.fromEntries(
  [...new Set(xs)].map(x=>[x,fn(x)]).sort((a,b)=>a[1].localeCompare(b[1],'da')))
let cached:ReturnType<typeof options> | undefined
let source:Card[] | undefined
function options(filters:Filters):Record<Key,Record<string,string>>{
  if(cached && source===data.entries && !filters.category) return cached
  if(filters.category){
    const subcategory=Object.fromEntries(data.categories.find(c=>c.id===filters.category)?.subcategories.map(s=>[s.id,s.name])??[])
    return {...options({}),subcategory}
  }
  source=data.entries
  const topics=data.categories.filter(c=>!filters.category||filters.category===c.id)
  return cached={
    terms:termLabels,proof:{confirmed:'Udgiver eller register',publisher:'Udgiverkilde gennemgået',registry:'Officielt register',contents:'Offentlig indholdsoversigt',reference:'Supplerende universitetskilde'},
    hideTables:{yes:'Skjul statistiktabeller'},read:{yes:'Kun læsbare direkte links'},
    category: Object.fromEntries(data.categories.map(c=>[c.id,c.name])),
    subcategory:Object.fromEntries(topics.flatMap(c=>c.subcategories).map(s=>[s.id,s.name])),
    access,login:{no:'Uden login',yes:'Kræver konto'},creditCard:{no:'Uden betalingskort'},
    commercial:{yes:'Tilladt på vilkår',no:'Begrænset',unknown:'Uafklaret'},kind:kinds,
    lang:all(data.entries.flatMap(r=>r.languages??[]),v=>upper(lang.of(v)??v)),
    platform:all(data.entries.flatMap(r=>r.platforms??[])),
    difficulty:{begynder:'Begynder',mellem:'Mellem',avanceret:'Avanceret'},
    api:{yes:'Med API'},offline:{yes:'Kan bruges offline'},download:{yes:'Med download'},hideCode:{yes:'Skjul kodebiblioteker'}
  }
}
export function readFilters(p:URLSearchParams){
  const q=p.get('q')??''
  const {text,filters}=parseQuery(q)
  const opts=options({})
  for(const key of keys){
    const value=p.get(key)
    if(!filters[key]&&value&&Object.hasOwn(opts[key],value))filters[key]=value
  }
  return {q,text,filters}
}
export function setFilter(p:URLSearchParams,key:Key,value:string){
  const q=parseQuery(p.get('q')??'',key).text
  if(q)p.set('q',q)
  else p.delete('q')
  if(value)p.set(key,value)
  else p.delete(key)
  if(key==='category')p.delete('subcategory')
  if(key==='category'&&value==='tal')p.delete('hideTables')
  if(key==='hideTables'&&value&&p.get('category')==='tal'){p.delete('category');p.delete('subcategory')}
  if(key==='kind'&&value==='software_package')p.delete('hideCode')
  if(key==='hideCode'&&value&&p.get('kind')==='software_package')p.delete('kind')
}
function guideHit(g:Workflow){
  const step=choices.steps[g.id]??1
  return `<a class="guide-hit" data-go href="?guide=${g.id}&step=${step}">
    ${icon('ListOrdered')}<span><small>Trin for trin · ${g.steps.length} trin</small>${e(g.title)}</span>${icon('ArrowRight')}</a>`
}
export function explore(p:URLSearchParams,expanded:boolean){
  const {q,text,filters}=readFilters(p)
  const active=keys.filter(k=>filters[k])
  const order=p.get('sort')
  const alphabetical=order==='az'||order==='za'
  const start=!q.trim()&&!active.length&&!p.has('all')&&!alphabetical
  const result=!search||start?{results:meta.start,guides:[]}:search(text,filters)
  const words=q.toLocaleLowerCase('da').trim().split(/\s+/)
  const kits=q.trim().length>=3&&!active.length?data.professions.filter(k=>{
    const title=[k.title,...k.keywords].join(' ').toLocaleLowerCase('da')
    return words.every(w=>title.includes(w))
  }).slice(0,2):[]
  const count=result.results.length
  const sorted=alphabetical?result.results.slice().sort((a,b)=>
    (order==='za'?-1:1)*danish.compare(a.name,b.name)):result.results
  const opts=options(filters)
  const entries=q&&search?(active.length?search(text,{}).results:result.results):data.entries
  // Count each option against the other filters, without excluding sibling topics.
  function counts(key:'category'|'subcategory'){
    const rest={...filters}
    delete rest[key]
    if(key==='category')delete rest.subcategory
    const map=new Map<string,number>()
    for(const c of entries) if(matches(c,rest))map.set(c[key],(map.get(c[key])??0)+1)
    return map
  }
  function select(key:Key,placeholder='Alle'){
    const values=key==='category'||key==='subcategory'?counts(key):undefined
    const field=`<span class="select"><select id="filter-${key}" data-filter="${key}" aria-label="${labels[key]}" ${!search?'disabled':''} class="${filters[key]?'used':''}">
      <option value="">${placeholder}</option>${Object.entries(opts[key]).map(([value,label])=>
        `<option value="${e(value)}"${selected(filters[key]===value)}>${e(label)}${values?' ('+(values.get(value)??0)+')':''}</option>`).join('')}</select>${icon('ChevronDown')}</span>`
    return placeholder==='Alle'?`<label>${labels[key]}${field}</label>`:field
  }
  const short=(k:Key)=>{
    const text=opts[k][filters[k]!]??filters[k]!
    return ['lang','platform','difficulty','commercial','kind'].includes(k)?labels[k]+' · '+text:text
  }
  let empty=''
  if(!count){
    // Find the single change that recovers the most matches.
    const best=active.map(key=>{
      const rest={...filters}
      delete rest[key]
      if(key==='category') delete rest.subcategory
      return {key,n:search?.(text,rest).results.length??0}
    }).sort((a,b)=>b.n-a.n)[0]
    empty=`<div class="empty">${icon('Compass')}<h3>Ingen resultater${q?' for “'+e(q)+'”':''}</h3>
      <p>${best?.n?'Du kan få '+best.n+' resultater ved at fjerne et krav.':'Prøv et andet ord eller færre krav. Ukendte vilkår tæller ikke som et match.'}</p>
      ${best?.n?`<button class="basic" data-remove="${best.key}">Fjern ${e(short(best.key))}</button>`:'<a class="basic" data-go href="?">Nulstil søgning</a>'}</div>`
  }
  const extras=active.filter(k=>!['category','access','subcategory'].includes(k))
  const heading=!search&&!start?'Udvalgte ressourcer':start?'Start her':count===1?'1 resultat':count+' resultater'
  const group=(title:string,groupKeys:Key[])=>`<fieldset><legend>${title}</legend><div class="fields">${groupKeys.map(k=>select(k)).join('')}</div></fieldset>`
  const controls=`<div class="toolbar">
    <h2 tabindex="-1" id="heading">${heading}</h2>
    <div class="filters">
      ${select('category','Alle emner')}${select('access','Adgang')}
      <button class="basic" id="expand" data-action="filters" title="Flere filtre" aria-expanded="${expanded}" aria-controls="advanced">${icon('SlidersHorizontal')}<span>Flere filtre${extras.length?' ('+extras.length+')':''}</span></button>
    </div>
    ${!search&&!start?'':start?`<a class="link showall" data-go href="?all=1">Vis alle ${icon('ArrowRight')}</a>`:
      `<span class="select order"><select id="sort-results" aria-label="Sortér resultater">
        <option value="">Relevans</option><option value="az"${selected(order==='az')}>Navn A–Å</option>
        <option value="za"${selected(order==='za')}>Navn Å–A</option></select>${icon('ChevronDown')}</span>`}
  </div>
  ${filters.category||filters.subcategory?`<div class="sub">${select('subcategory','Alle underemner')}</div>`:''}
  <div id="advanced" ${expanded?'':'hidden'}>
    ${expanded?`${group('Adgang og vilkår',['login','creditCard','commercial','terms'])}
    <a class="link" data-go href="?view=business">Sådan vurderer vi erhvervsbrug ${icon('ArrowRight')}</a>
    ${group('Indhold og brug',['lang','difficulty','platform','kind','api','offline','download','hideTables'])}
    ${group('Kilder og kontrol',['proof','read'])}
    <div class="row"><label class="check"><input type="checkbox" id="filter-hideCode" data-filter="hideCode" ${filters.hideCode?'checked':''}> Skjul kodebiblioteker</label>
    <button class="link" data-action="filters">Luk filtre ${icon('X')}</button></div>`:''}
  </div>
  ${!start&&search?`<div class="row refinements"><div class="chips">
    ${active.map(k=>`<button class="chip" data-remove="${k}" aria-label="Fjern filter ${e(short(k))}">${e(short(k))} ${icon('X')}</button>`).join('')}
    <a data-go href="?" class="link">Nulstil</a></div>
    <div class="row">${count?`<button class="link" id="random" data-action="random">${icon('Shuffle')} Tilfældig</button>`:''}${share()}</div>
  </div>`:''}
  ${q.trim()&&data.extras?data.extras.rights.filter(x=>result.results.slice(0,4).some(c=>c.id===x.resourceId)).slice(0,2).map(x=>`<a class="guide-hit" data-go href="?view=rights&amp;right=${x.id}">${icon('Landmark')}<span><small>Kend dine rettigheder</small>${e(x.title)}</span>${icon('ArrowRight')}</a>`).join(''):''}
  ${kits.map(k=>`<a class="guide-hit" data-go href="?profession=${k.id}">${icon('BriefcaseBusiness')}<span><small>Værktøjskasse · ${k.guideIds.length} guides</small>${e(k.title)}</span>${icon('ArrowRight')}</a>`).join('')}
  ${result.guides.map(guideHit).join('')}${kits.length?'':empty}`
  return {heading,controls,results:sorted as Card[],start}
}
const danish=new Intl.Collator('da',{numeric:true,sensitivity:'base'})
