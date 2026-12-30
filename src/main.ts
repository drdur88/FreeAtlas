import './style.css'
import { initialize, bundled, byId, data, detail, search, offline, meta } from './catalog.ts'
import { choices, read, toggle, persist, download, merge, temporary } from './local.ts'
import { explore, setFilter } from './filters.ts'
import type { Filters } from './search.ts'
import type { Card } from './types.ts'
import { icon, e, card, saveButton, compareButton, compared } from './ui.ts'
import { header, hero, secondary, footer } from './pages.ts'
import { details, comparison, info } from './details.ts'
import { shortcuts, filterList, activeProfiles, accessState } from './needs.ts'
import { folderAction, restoreFolderFocus } from './folders.ts'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const modal=el<HTMLDialogElement>('modal')
const query=()=>el<HTMLInputElement>('query')
const params=()=>new URLSearchParams(bundled&&location.hash.startsWith('#?')?location.hash.slice(2):location.search)
const route=(p:URLSearchParams)=>bundled?'#?'+p:location.pathname+(p.size?'?'+p:'')
const batch=18
const defaultTitle=document.title
let results:Card[]=[]
let start=false
let expanded=false
let limit=batch
let undo:string[]|undefined
let dialogRequest=0
let noticeTimer:number
let catalogReady=false

function tell(text:string){
  const node=el('toast')
  if(modal.open)modal.append(node)
  else document.body.append(node)
  clearTimeout(noticeTimer)
  node.textContent=text
  node.hidden=false
  noticeTimer=window.setTimeout(()=>node.hidden=true,3200)
}
function warn(){
  el('notice').innerHTML=`${temporary?'<p class="warning">Gemmes i denne fane. Lokal lagring er blokeret.</p>':''}
    ${offline?`<div role="alert" class="warning">Kataloget kunne ikke hentes. Du kan stadig åbne udvalgte ressourcer fra Start her.
    <button class="basic" data-action="retry">Prøv igen</button></div>`:''}`
}
function page(p:URLSearchParams){
  return p.has('guide')?'guides':p.has('profession')?'professions':p.has('set')?(p.get('from')==='kits'?'kits':'sets'):p.get('view')??''
}
function remember(){
  const focused=document.activeElement as HTMLElement
  const i=Array.from(document.querySelectorAll('main button,main a,header a,header select')).indexOf(focused)
  history.replaceState({...history.state,limit,expanded,y:window.scrollY,focus:focused?.id,index:i,
    modalY:modal.scrollTop},'')
}
function restore(){
  const s=history.state
  if(!s)return
  const target=s.focus?el(s.focus):document.querySelectorAll<HTMLElement>('main button,main a,header a,header select')[s.index]
  if(!modal.open) target?.focus({preventScroll:true})
  window.scrollTo(0,s.y??0)
}
function push(p:URLSearchParams,overlay=false){
  remember()
  history.pushState({overlay,limit:overlay?limit:batch,expanded:overlay&&expanded},'',route(p))
}
function goto(p:URLSearchParams,focus='heading'){
  push(p)
  expanded=false
  limit=batch
  render()
  if(!page(p))el('hero').classList.remove('compact')
  if(focus==='lesson')el(focus)?.scrollIntoView({block:'center'})
  else window.scrollTo(0,0)
  el(focus)?.focus({preventScroll:true})
}
function refine(p:URLSearchParams,focus='heading'){
  push(p)
  limit=batch
  if(query()){
    query().value=p.get('q')??''
    showPage(p)
    el('hero').classList.toggle('compact',!start)
  }else render()
  const field=el(focus)??el('heading')
  field?.focus({preventScroll:true})
  if(field?.closest('#advanced'))field.scrollIntoView({block:'nearest'})
  else if(el('catalog').getBoundingClientRect().top<0||start)window.scrollTo(0,0)
}
const system=matchMedia('(prefers-color-scheme: dark)')
const smallScreen=matchMedia('(max-width:849px)')
let compactHint=smallScreen.matches
function applyTheme(){
  document.documentElement.dataset.theme=choices.theme==='system'?(system.matches?'dark':'light'):choices.theme
}
system.addEventListener('change',applyTheme)
function drawHeader(){
  applyTheme()
  el('header').innerHTML=header(page(params()))
}
function drawCards(offset=0){
  const node=el('cards')
  if(!node)return
  const news=page(params())==='news'
  if(!offset)node.replaceChildren()
  node.insertAdjacentHTML('beforeend',results.slice(offset,limit).map(r=>card(r,news?data.published[r.id]:undefined)).join(''))
  drawTail()
}
function drawTail(){
  el('tail').innerHTML=results.length>limit?
    `<button id="more" class="basic" data-action="more">Vis flere (${results.length-limit} tilbage) ${icon('ChevronDown')}</button>`:
    start&&search?`<div class="row"><a class="basic" data-go href="?all=1">Vis alle ${meta.total} ressourcer ${icon('ArrowRight')}</a>
      <button class="link" data-action="random">${icon('Shuffle')} Tilfældig ressource</button></div>`:''
}
function background(p:URLSearchParams){
  const base=new URLSearchParams(p)
  base.delete('r')
  return base.toString()
}
function showPage(p:URLSearchParams){
  const catalog=el('catalog')
  catalog.dataset.last=background(p)
  const view=page(p)
  let html=''
  results=[]
  start=false
  if(!view||offline){
    const x=explore(p,expanded)
    results=x.results
    html=x.controls
    start=x.start
    el('live').textContent=x.heading
    if(!search&&!offline&&!start)html='<p role="status">Henter kataloget …</p>'
  }else if(search){
    const x=secondary(p,!!undo)
    results=x.cards
    html=x.html
    if(p.has('guide')){
      const g=data.guides.find(w=>w.id===p.get('guide'))
      if(g){
        const n=Math.max(1,Math.min(Number.parseInt(p.get('step')??'',10)||1,g.steps.length))
        if(choices.steps[g.id]!==n){
          choices.steps[g.id]=n
          persist()
          warn()
        }
      }
    }
  }else html='<p role="status">Henter kataloget …</p>'
  // The initial selection is already available in the small local manifest.
  // Keep its measured DOM when the full index finishes loading.
  if(start&&search&&!expanded&&catalog.dataset.starter==='yes'&&el('cards')&&catalog.querySelector('.toolbar')){
    const toolbar=document.createElement('template')
    toolbar.innerHTML=html
    for(const select of toolbar.content.querySelectorAll('select')){
      el(select.id).replaceWith(select)
    }
    delete catalog.dataset.starter
    drawTail()
    return
  }
  catalog.dataset.starter=start&&!expanded&&!search&&!offline?'yes':'no'
  catalog.innerHTML=((start||view)&&!offline?shortcuts(view):'')+html+(results.length?'<div class="grid" id="cards"></div><div id="tail"></div>':'')
  const list=el<HTMLInputElement>('list-search')
  const sector=el<HTMLSelectElement>('sector')
  if(sector&&history.state?.sector)sector.value=history.state.sector
  if(list&&(sector||history.state?.listQuery)){
    list.value=history.state?.listQuery??''
    filterList()
  }
  drawCards()
  document.title=view&&el('heading')?el('heading').textContent+' · FreeAtlas':defaultTitle
}
function drawCompare(){
  const bar=el('compareBar')
  bar.hidden=!compared.length
  bar.innerHTML=`<div class="wrap row"><div class="chips">
    ${compared.map(id=>`<button class="chip" data-compare="${id}" aria-label="Fjern ${e(byId.get(id)!.name)} fra sammenligning"><span>${e(byId.get(id)!.name)}</span>${icon('X')}</button>`).join('')}</div>
    ${compared.length>1?`<button class="primary" data-action="compare" id="compareNow">Sammenlign (${compared.length}) ${icon('ArrowRight')}</button>`:
      '<span>Vælg én eller to mere</span>'}
    <button class="square" data-action="clearCompare" aria-label="Ryd sammenligning">${icon('X')}</button></div>`
}
function updateButtons(){
  for(const b of document.querySelectorAll<HTMLElement>('[data-save],.compare[data-compare]')){
    const c=byId.get((b.dataset.save??b.dataset.compare)!)
    if(c)b.outerHTML=b.dataset.save?saveButton(c):compareButton(c)
  }
  el('saved').querySelector('span')!.textContent=String(choices.saved.length)
  drawCompare()
  warn()
}
function render(){
  const p=params()
  drawHeader()
  if(!page(p)||offline){
    if(!query())el('hero').innerHTML=hero()
    query().value=p.get('q')??''
    setPlaceholder()
  }else el('hero').replaceChildren()
  warn()
  showPage(p)
  el('hero').classList.toggle('compact',!start&&!page(p))
  drawCompare()
  void drawModal(p)
}

function openModal(key:string,value:string){
  const p=params()
  p.set(key,value)
  push(p,true)
  void drawModal(p)
}
function closeModal(){
  if(history.state?.overlay){history.back();return}
  const p=params()
  if(p.has('r'))p.delete('r')
  else if(p.has('about'))p.delete('about')
  else {p.delete('compare');p.delete('diff')}
  history.replaceState(history.state,'',route(p))
  void drawModal(p)
  if(!modal.open){
    document.title=page(p)&&el('heading')?el('heading').textContent+' · FreeAtlas':defaultTitle
    el('heading')?.focus({preventScroll:true})
  }
}
function modalContent(body:string,label:string,wide=false){
  document.body.append(el('toast'))
  modal.classList.toggle('wide',wide)
  modal.innerHTML=`<div class="modalbar"><span>${e(label)}</span><button class="square" id="close" autofocus data-action="close" aria-label="Luk">${icon('X')}</button></div>
    <div class="modalbody">${body}</div>`
  if(!modal.open)modal.showModal()
  el('close').focus({preventScroll:true})
  modal.scrollTop=history.state?.modalY??0
}
async function drawModal(p:URLSearchParams){
  const request=++dialogRequest
  const id=p.get('r')
  if(!id&&!p.has('compare')&&!p.has('about')){
    if(modal.open){document.body.append(el('toast'));modal.close()}
    return
  }
  if(p.has('about')){modalContent(info(),'Om FreeAtlas');return}
  if(!catalogReady)return
  const ids=[...new Set((p.get('compare')??'').split(','))]
  if(id?!byId.has(id):ids.length<2||ids.length>3||ids.some(i=>!byId.has(i))){
    modalContent(offline?'<h2 id="modalHeading">Kataloget er ikke tilgængeligt</h2><button class="basic" data-action="retry">Prøv igen</button>':
      '<h2 id="modalHeading">Ressourcen blev ikke fundet</h2><p>Tjek adressen, eller prøv at søge efter navnet.</p>','FreeAtlas')
    return
  }
  const timer=setTimeout(()=>{if(request===dialogRequest)modalContent('<h2 id="modalHeading">Henter oplysninger …</h2>','FreeAtlas')},130)
  try{
    if(id){
      const r=await detail(id)
      if(request!==dialogRequest)return
      modalContent(details(r,byId.get(id)!),meta.labels[r.category])
      document.title=r.name+' · FreeAtlas'
    }else{
      const resources=await Promise.all(ids.map(detail))
      if(request!==dialogRequest)return
      compared.splice(0,compared.length,...ids)
      updateButtons()
      modalContent(comparison(resources,p.get('diff')==='1'),'Sammenlign',true)
      document.title='Sammenlign · FreeAtlas'
    }
  }catch(err){
    if(request===dialogRequest)modalContent('<h2 id="modalHeading">Detaljerne kunne ikke hentes</h2><p>Du kan stadig bruge kortene i kataloget.</p><button class="basic" data-action="retryDetail">Prøv igen</button>','FreeAtlas')
  }finally{clearTimeout(timer)}
}
async function copy(text:string){
  try{await navigator.clipboard.writeText(text);tell('Kopieret')}
  catch{
    const box=document.createElement('textarea')
    box.readOnly=true
    box.value=text
    box.setAttribute('aria-label','Tekst til kopiering')
    ;(modal.open?modal:el('notice')).append(box)
    box.select()
    box.onblur=()=>box.remove()
    tell('Kopiér den markerede tekst med Ctrl+C eller via menuen.')
  }
}
function changeSaved(id:string){
  const old=choices.saved.slice()
  toggle(choices.saved,id)
  if(!choices.saved.includes(id))undo=old
  persist()
  updateButtons()
  if(page(params())==='saved')showPage(params())
  const target=(modal.open?modal:document).querySelector<HTMLElement>(`[data-save="${id}"]`)
  ;(target??el('heading'))?.focus({preventScroll:true})
  tell(choices.saved.includes(id)?'Gemt i Gemte':'Fjernet fra Gemte')
}
function changeCompare(id:string){
  if(compared.length>=3&&!compared.includes(id)){tell('Du kan sammenligne op til tre ressourcer. Fjern en, før du vælger en ny.');return}
  toggle(compared,id)
  updateButtons()
  ;(modal.open?modal:document).querySelector<HTMLElement>(`.compare[data-compare="${id}"]`)?.focus({preventScroll:true})
  if(modal.open)tell(compared.includes(id)?'Tilføjet. Luk detaljer for at sammenligne.':'Fjernet fra sammenligning')
}
function action(name:string){
  const p=params()
  switch(name){
    case 'letter':void copy(el<HTMLTextAreaElement>('letter').value);break
    case 'surprise':{
      const pool=data.extras!.tips.filter(x=>x.id!==p.get('tip'))
      goto(new URLSearchParams({view:'tips',tip:pool[Math.floor(Math.random()*pool.length)].id}))
      break
    }
    case 'clearProfile':activeProfiles.clear();accessState.municipality='';showPage(p);el('heading').focus();break
    case 'filters':
      expanded=!expanded
      showPage(p)
      el('expand').focus({preventScroll:true})
      if(!expanded)el('expand').scrollIntoView({block:'nearest'})
      break
    case 'more':{
      const before=limit
      limit+=batch
      drawCards(before)
      el('cards').children[before]?.querySelector('button')?.focus({preventScroll:true})
      break
    }
    case 'random':{
      const pool=start?data.entries:results
      if(pool.length)openModal('r',pool[Math.floor(Math.random()*pool.length)].id)
      break
    }
    case 'compare':openModal('compare',compared.join(','));break
    case 'clearCompare':compared.length=0;updateButtons();break
    case 'close':closeModal();break
    case 'about':case 'reportHelp':openModal('about','1');break
    case 'share':void copy(bundled?'#?'+params():location.href);break
    case 'copyReport':void copy(el<HTMLTextAreaElement>('draft').value);break
    case 'reset':undo=choices.saved.slice();choices.saved=[];persist();render();el('heading').focus();break
    case 'undo':choices.saved=[...new Set([...(undo??[]),...choices.saved])];undo=undefined;persist();render();el('heading').focus();break
    case 'upload':el('import').click();break
    case 'download':download();break
    case 'retry':void load();break
    case 'retryDetail':void drawModal(p);break
  }
}
modal.addEventListener('cancel',event=>{event.preventDefault();closeModal()})
modal.addEventListener('click',event=>{
  if(event.target===modal){
    const r=modal.getBoundingClientRect()
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeModal()
  }
})
document.addEventListener('click',event=>{
  const button=(event.target as Element).closest<HTMLElement>('button,a[data-go]')
  if(!button)return
  const d=button.dataset
  if(d.folder){
    const message=folderAction(d.folder,button)
    if(message){
      persist()
      if(page(params())==='saved'){
        showPage(params())
        if(!modal.open)restoreFolderFocus(button)
      }
      tell(message)
    }
    return
  }
  if(button instanceof HTMLAnchorElement){
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
    event.preventDefault()
    const p=new URL(button.href).searchParams
    if(p.has('all'))refine(p)
    else goto(p,p.has('guide')&&params().has('guide')?'lesson':'heading')
  }else if(d.q)refine(new URLSearchParams({q:button.innerText.trim()||d.q}))
  else if(d.r)openModal('r',d.r)
  else if(d.save)changeSaved(d.save)
  else if(d.compare)changeCompare(d.compare)
  else if(d.remove){
    const p=params()
    setFilter(p,d.remove as keyof Filters,'')
    refine(p)
  }else if(d.action)action(d.action)
})
document.addEventListener('input',event=>{
  if((event.target as HTMLElement).id==='list-search'){
    history.replaceState({...history.state,listQuery:(event.target as HTMLInputElement).value},'')
    filterList()
    return
  }
  if((event.target as HTMLElement).id!=='query')return
  const p=params()
  if(query().value)p.set('q',query().value)
  else p.delete('q')
  p.delete('all')
  limit=batch
  history.replaceState({...history.state,limit},'',route(p))
  showPage(p)
  if(start)el('hero').classList.remove('compact')
})
document.addEventListener('submit',event=>{
  event.preventDefault()
  if((event.target as HTMLElement).id==='new-folder'){el('create-folder').click();return}
  if(!query().value.trim()){
    const p=params()
    p.set('all','1')
    refine(p)
  }
  el('hero').classList.add('compact')
  el('heading')?.focus({preventScroll:true})
  window.scrollTo(0,0)
})
document.addEventListener('change',async event=>{
  const input=event.target as HTMLInputElement
  const p=params()
  if(input.id==='sector'){
    history.replaceState({...history.state,sector:input.value},'')
    filterList()
    return
  }
  if(input.id==='municipality'||input.dataset.profile){
    if(input.id==='municipality') accessState.municipality=input.value
    else if(input.checked)activeProfiles.add(input.value)
    else activeProfiles.delete(input.value)
    limit=batch
    showPage(p)
    el(input.id)?.focus({preventScroll:true})
  }else if(input.dataset.filter){
    setFilter(p,input.dataset.filter as keyof Filters,input.type==='checkbox'?input.checked?'yes':'':input.value)
    refine(p,input.id)
  }else if(input.id==='sort-results'){
    if(input.value)p.set('sort',input.value)
    else p.delete('sort')
    refine(p,'sort-results')
  }else if(input.id==='theme'){
    choices.theme=input.value as typeof choices.theme
    persist()
    drawHeader()
    warn()
    el('theme').focus({preventScroll:true})
  }else if(input.id==='done'){
    toggle(choices.done,input.value)
    persist()
    warn()
    showPage(p)
    el('done').focus({preventScroll:true})
  }else if(input.id==='differences'){
    if(input.checked)p.set('diff','1')
    else p.delete('diff')
    history.replaceState(history.state,'',route(p))
    await drawModal(p)
    el('differences')?.focus()
  }else if(input.id==='import'&&input.files?.length){
    const file=input.files[0]
    input.value=''
    try{
      if(file.size>2_000_000)throw Error()
      merge(await file.text(),data)
      render()
      tell('Dine valg er importeret og lagt til de eksisterende.')
    }catch{tell('Filen kunne ikke importeres. Vælg en gyldig FreeAtlas-fil med kendte ressourcer.')}
  }
})
function setPlaceholder(){
  if(query())query().placeholder=compactHint?'Søg opgave eller værktøj':'Søg efter en opgave eller et værktøj'
}
smallScreen.addEventListener('change',event=>{
  compactHint=event.matches
  setPlaceholder()
})
history.scrollRestoration='manual'
window.addEventListener('popstate',()=>{
  // Keep the existing card grid on screen when moving through a detail stack.
  // Recreating it would replace measured card heights with estimates on return.
  const sameContent=modal.open&&el('catalog').dataset.last===background(params())&&
    (params().has('r')||!!modal.querySelector('[data-save]'))&&
    limit===(history.state?.limit??batch)&&expanded===(history.state?.expanded??false)
  limit=history.state?.limit??batch
  expanded=history.state?.expanded??false
  if(sameContent){
    void drawModal(params())
    if(!modal.open)document.title=page(params())&&el('heading')?el('heading').textContent+' · FreeAtlas':defaultTitle
  }else render()
  restore()
})
document.addEventListener('keydown',event=>{
  if(event.key==='/'&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!modal.open&&
    !(event.target as Element).matches('input,textarea,select')&&query()){event.preventDefault();query().focus()}
})
async function load(){
  await initialize()
  catalogReady=true
  const p=params()
  if(query()&&!page(p)){
    warn()
    showPage(p)
    if(!query().matches(':focus'))el('hero').classList.toggle('compact',!start)
    void drawModal(p)
  }else render()
  if(!modal.open&&history.state?.y&&!query()?.matches(':focus'))restore()
}
read()
el('foot').innerHTML=footer()
render()
void load()
