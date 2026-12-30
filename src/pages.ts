import type { Workflow, Card } from './types.ts'
import { meta, data, byId } from './catalog.ts'
import { choices, temporary } from './local.ts'
import { e, usageBadge, icon, external, share, tile, upper, date, warning } from './ui.ts'
import brand from './compass.svg'
import atlas from './coast.svg'
import { morePages, listSearch } from './needs.ts'
import { foldersView } from './folders.ts'

export function header(page:string){
  const nav=(view:string,label:string)=>`<a data-go href="?${view?'view='+view:''}" ${view===page?'aria-current="page"':''}>${label}</a>`
  return `<a class="brand" data-go href="?" aria-label="FreeAtlas, forside"><img src="${brand}" alt="" width="38" height="38">FreeAtlas</a>
    <nav aria-label="Hovedmenu">${nav('','Udforsk')}${nav('professions','Fag')}${nav('sets','Samlinger')}${nav('guides','Trin for trin')}${nav('news','Nyheder')}</nav>
    <div class="tools">
      <label class="theme square" title="Tema">${icon(({light:'Sun',dark:'Moon',system:'Monitor'} as const)[choices.theme])}
        <span aria-hidden="true">Tema</span><select id="theme" aria-label="Tema">
        ${Object.entries({system:'System',light:'Lyst',dark:'Mørkt'}).map(([v,t])=>`<option value="${v}" ${choices.theme===v?'selected':''}>${t}</option>`).join('')}
        </select></label>
      <a data-go href="?view=saved" id="saved" ${page==='saved'?'aria-current="page"':''}>${icon('Bookmark')} Gemte <span>${choices.saved.length}</span></a>
    </div>`
}
export function hero(){
  return `<section class="hero"><img class="atlas" src="${atlas}" alt="" width="900" height="440" fetchpriority="high">
    <div class="wrap">
    <div class="copy">
      <p class="meta">${icon('Compass')} ${meta.total.toLocaleString('da-DK')} ressourcer <span>·</span> ${meta.professions} fag <span>·</span> ${meta.guides} guides</p>
      <h1>Hvad vil du gerne<br>gøre <em>gratis?</em></h1>
      <form role="search" id="searchbar">${icon('Search')}
        <input id="query" type="search" maxlength="240" autocomplete="off" spellcheck="false"
          aria-label="Søg efter en opgave eller et værktøj" placeholder="Søg efter en opgave eller et værktøj">
        <kbd aria-hidden="true">/</kbd>
        <button class="primary" type="submit" aria-label="Søg og vis resultater">Søg ${icon('ArrowRight')}</button>
      </form>
      <div class="suggest"><span>Prøv</span>${['Lån en lydbog','Lav en animationsfilm','Træn en AI-model','Find satellitbilleder'].map((q,i)=>
        `<button data-q="${q}"><span class="long">${q}</span><span class="short">${['Lydbøger','Animationsfilm','AI-model','Satellitbilleder'][i]}</span></button>`).join('')}</div>
    </div></div></section>`
}
export const footer=()=>`<div class="row"><strong>FreeAtlas</strong><a data-go class="link" href="?view=news">Nyheder</a>
  <a data-go class="link" href="?view=business">Erhvervsbrug</a>
  <button class="link" id="about" data-action="about">Kilder og privatliv</button>
  <button class="link" data-action="reportHelp">Rapportér link</button></div>
  <p>FreeAtlas 2.0 · Gratis adgang kan ændre sig. Tjek altid vilkårene hos udbyderen.</p>`

export function pageTitle(title:string,body='',back?:[string,string]){
  return `<div class="page-title">${back?`<a class="link" data-go href="${back[0]}">${icon('ArrowLeft')}${back[1]}</a>`:''}
    <h1 id="heading" tabindex="-1">${e(title)}</h1>${body?`<p>${e(body)}</p>`:''}</div>`
}
const idsToCards=(ids:string[])=>ids.map(id=>byId.get(id)).filter((r):r is Card=>!!r)
const finished=(g:Workflow)=>g.steps.filter(s=>choices.done.includes(g.id+':'+s.step)).length
function guideTile(g:Workflow,profession=''){
  const done=finished(g)
  return `<a data-go class="card group" href="?guide=${g.id}&amp;step=${choices.steps[g.id]??1}${profession?'&amp;profession='+profession:''}" data-keywords="${e(g.keywords.join(' '))}">
    <div class="row">${tile(byId.get(g.steps[0].resourceId)!.category)} ${icon('ArrowRight')}</div>
    <small>${upper(g.level)} · ${g.steps.length} trin${done?' · '+done+' klaret':''}</small>
    <h2>${e(g.title)}</h2><p>${e(g.outcome)}</p>
    <p class="note">Forudsætter ${e(g.skills.join(', '))}</p></a>`
}
function guide(g:Workflow,p:URLSearchParams){
  const index=Math.max(0,Math.min((Number.parseInt(p.get('step')??'',10)||1)-1,g.steps.length-1))
  const step=g.steps[index], c=byId.get(step.resourceId)!
  const right=data.extras?.rights.find(x=>'ret-'+x.id===g.id)
  const done=choices.done.includes(g.id+':'+step.step)
  const kit=data.professions.find(k=>k.id===p.get('profession')&&k.guideIds.includes(g.id))
  const href=(n:number)=>`?guide=${g.id}&amp;step=${n}${kit?'&amp;profession='+kit.id:''}`
  return `${pageTitle(g.title,g.outcome,kit?['?profession='+kit.id,kit.title]:['?view=guides','Alle guides'])}
    ${right?`<a class="guide-hit" data-go href="?view=rights&amp;right=${right.id}">Se frist, betingelser og brevudkast ${icon('ArrowRight')}</a>`:''}
    <div class="guide-summary"><p><b>Niveau</b> ${upper(g.level)}</p>
      <p><b>Forudsætninger</b> ${e(g.skills.join(', '))}</p><p><b>Formater</b> ${e(g.formats.join(', '))}</p>${share()}</div>
    <div class="walk"><div class="steps"><h2>${finished(g)} af ${g.steps.length} trin klaret</h2>
      ${g.steps.map(s=>`<a data-go class="step" href="${href(s.step)}" ${s===step?'aria-current="step"':''}>
        <span>${s.step}</span>${e(byId.get(s.resourceId)!.name)}
        ${choices.done.includes(g.id+':'+s.step)?icon('Check')+'<span class="sr">Klaret</span>':''}</a>`).join('')}</div>
    <article class="card lesson"><small>Trin ${step.step} af ${g.steps.length}</small><h2 tabindex="-1" id="lesson">${e(c.name)}</h2>
      <p>${e(step.action)}</p><p class="muted note">${e(c.limitations)}</p><div class="badges">${usageBadge(c)}</div>${warning(c)}
      <div class="row">${external(c.directUrl,'Åbn '+c.name,'primary')} <button class="link" data-r="${c.id}">Detaljer</button></div>
      <div class="row step-actions"><label class="check"><input type="checkbox" id="done" value="${g.id}:${step.step}" ${done?'checked':''}> Trin klaret</label>
      ${index+1<g.steps.length?`<a data-go href="${href(step.step+1)}" class="basic">Næste trin ${icon('ArrowRight')}</a>`:
      '<a data-go href="?view=guides" class="basic">Alle guides</a>'}</div>
    </article></div>`
}
export function secondary(p:URLSearchParams,undo:boolean){
  let html='',cards:Card[]=[]
  const view=p.get('view')
  if(p.has('guide')){
    const found=data.guides.find(g=>g.id===p.get('guide'))
    if(found) html=guide(found,p)
  }else if(p.has('profession')){
    const k=data.professions.find(k=>k.id===p.get('profession'))
    if(k){
      cards=idsToCards(k.resourceIds)
      const guides=k.guideIds.map(id=>data.guides.find(g=>g.id===id)!)
      html=pageTitle(k.title,k.description,['?view=professions','Alle fag'])+
        `<div class="row section-heading"><strong>${e(k.sector)}</strong>${share()}</div>
        <h2 class="kit-title">Vælg en opgave</h2>
        <div class="grid kit-guides">${guides.map(g=>guideTile(g,k.id)).join('')}</div>
        <h2 class="kit-title">Dine værktøjer <small> · ${cards.length}</small></h2>
        <p class="kit-note">Åbn Detaljer for at se kilden. <a class="link" data-go href="?view=business">Hvad betyder erhvervsbrug? ${icon('ArrowRight')}</a></p>`
    }
  }else if(view==='business'){
    const rows=[
      ['yes',true,'Tilladt på vilkår','Læs hvad tilladelsen dækker. Den kan fx gælde programkoden, et datasæt eller kun brug internt i egen virksomhed.'],
      ['no',false,'Begrænset','Den beskrevne gratis adgang omfatter ikke almindelig kommerciel brug. Kilden kan tilbyde en anden aftale.'],
      ['unknown',null,'Uafklaret','Kilden giver ikke et sikkert svar på erhvervsbrug. Her finder du også personlige tilbud og offentlige selvbetjeningsløsninger.']
    ] as const
    html=pageTitle('Må jeg bruge det på arbejdet?','Gratis adgang og retten til at genbruge indhold er to forskellige ting. Vælg et felt, og åbn Detaljer på et kort for at se kilden og de konkrete vilkår.')+
      `<div class="grid kit-guides">${rows.map(([key,value,label,copy])=>`<a data-go class="card group" href="?commercial=${key}">
        <div class="row"><small>${data.entries.filter(r=>r.commercial===value).length.toLocaleString('da-DK')} ressourcer</small>${icon('ArrowRight')}</div>
        <h2>${label}</h2><p>${copy}</p></a>`).join('')}</div>
        <h2 class="kit-title">Tre spørgsmål før du deler</h2>
        <ol><li>Bruger du programmet selv, eller giver du kunder adgang til det?</li>
        <li>Har diagrammet, fotoet eller datasættet andre vilkår end værktøjet?</li>
        <li>Skal du nævne kilden, markere ændringer eller dele kode med modtageren?</li></ol>
        <a class="basic" data-go href="?view=professions">Find dit fag ${icon('ArrowRight')}</a>`
  }else if(view==='professions'){
    const sectors=[...new Set(data.professions.map(k=>k.sector))].sort((a,b)=>a.localeCompare(b,'da'))
    html=pageTitle('Find dit fag',`Vælg mellem ${data.professions.length} værktøjskasser. Hver kasse samler gratis ressourcer og tre guides, der viser dig, hvordan du løser konkrete arbejdsopgaver.`)+
      `<div class="kit-filters"><label>Søg efter fag eller opgave
        <input class="basic" type="search" id="list-search" placeholder="Fx projektleder, salg eller solceller" maxlength="160" autocomplete="off">
      </label><label>Fagområde<select class="basic" id="sector"><option value="">Alle fagområder</option>
       ${sectors.map(x=>`<option>${e(x)}</option>`).join('')}</select></label><span id="list-total" role="status"></span></div>
       <div class="grid" id="list-items">${[...data.professions].sort((a,b)=>a.title.localeCompare(b.title,'da')).map(k=>{
         const g=k.guideIds.map(id=>data.guides.find(x=>x.id===id)!)
         const words=[...k.keywords,...g.map(x=>x.title),...idsToCards(k.resourceIds).map(r=>r.name)]
         return `<a data-go class="card group profession" href="?profession=${k.id}" data-keywords="${e(words.join(' '))}" data-sector="${e(k.sector)}">
         <div class="row">${tile(byId.get(k.resourceIds[0])!.category)} ${icon('ArrowRight')}</div>
         <small>${e(k.sector)}</small><h2>${e(k.title)}</h2><p>${e(k.description)}</p>
         <div class="note">${k.resourceIds.length} ressourcer · ${g.length} guides</div></a>`
       }).join('')}</div>`
  }else if(p.has('set')){
    const c=data.collections.find(c=>c.id===p.get('set'))
    if(c){
      const kit=c.id.startsWith('kit-')&&p.get('from')==='kits'
      html=pageTitle(c.title,c.summary,kit?['?view=kits','Alle værktøjskasser']:['?view=sets','Alle samlinger'])+`<div class="row section-heading"><strong>${c.resourceIds.length} ressourcer</strong> ${share()}</div>`
      cards=idsToCards(c.resourceIds)
    }
  }else if(view==='sets'){
    const kits=data.collections.filter(c=>c.id.startsWith('kit-')).length
    html=pageTitle('Samlinger',`Her er ${data.collections.length} samlinger, heraf ${kits} værktøjskasser med ressourcer til en bestemt opgave.`)+
      listSearch('Søg i samlinger')+`<div class="grid" id="list-items">${data.collections.map(c=>`<a data-go href="?set=${c.id}" class="card group">
      <div class="row">${tile(byId.get(c.resourceIds[0])!.category)}${icon('ArrowRight')}</div>
      <small>${c.resourceIds.length} ressourcer</small><h2>${e(c.title)}</h2><p>${e(c.summary)}</p></a>`).join('')}</div>`
  }else if(view==='guides'){
    html=pageTitle('Trin for trin','Vælg en opgave. Du kan vende tilbage til dit seneste trin på denne enhed.')+
      listSearch('Søg i guides')+`<div class="grid" id="list-items">${data.guides.map(g=>guideTile(g)).join('')}</div>`
  }else if(view==='saved'){
    cards=idsToCards(choices.saved)
    html=pageTitle('Gemte',temporary?'Gemmes i denne fane. Eksportér dine valg, før du lukker fanen.':'Dine bogmærker og fremskridt gemmes i denne browser. Eksportér dem for at flytte dem til en anden enhed.')+
    `<div class="row saved-actions">
      <button class="basic" data-action="download">${icon('Download')} Eksportér</button>
      <button class="basic" data-action="upload">${icon('Upload')} Importér</button>
      <input type="file" id="import" accept=".json,application/json" hidden>
      ${cards.length?`<button class="link" data-action="reset">${icon('Trash2')} Ryd gemte</button>`:''}
      ${undo?`<button class="link" data-action="undo">${icon('RotateCcw')} Fortryd</button>`:''}
    </div>`
    if(!cards.length)html+=`<div class="empty">${icon('Bookmark')}<h2>Ingen gemte ressourcer endnu</h2><p>Tryk på bogmærket på et kort for at gemme det her.</p><a data-go href="?" class="primary">Udforsk</a></div>`
    html+=foldersView()
    const started=data.guides.filter(g=>choices.steps[g.id])
    if(started.length) html+=`<details class="resume"><summary>Fortsæt med dine guides (${started.length})</summary><div class="grid">${started.map(g=>guideTile(g)).join('')}</div></details>`
  }else if(view==='news'){
    cards=idsToCards(Object.keys(data.published).sort((a,b)=>data.published[b].localeCompare(data.published[a])))
    html=pageTitle('Nyheder',cards.length?'Ressourcer efter første udgivelsesdato. Seneste tilføjelse den '+date(data.published[cards[0].id])+'.':
      'Her kan du se de seneste tilføjelser, når FreeAtlas er udgivet. Kataloget har endnu ingen udgivelsesdato.')
    if(!cards.length)html+='<a data-go class="basic" href="?all=1">Udforsk kataloget</a>'
  }
  if(!html&&view&&data.extras){
    const extra=morePages(p,data.extras,pageTitle)
    if(extra)return extra
  }
  if(!html)html=pageTitle('Siden blev ikke fundet')+'<a class="basic" data-go href="?">Til forsiden</a>'
  return {html,cards}
}
