import { byId, data } from './catalog.ts'
import { e, external, icon, date, share, selected } from './ui.ts'
import type { Card, Extras, Right, Tip } from './types.ts'
export const termLabels:Record<string,string>={
 'uden-tidsfrist':'Ingen tidsfrist','kvote':'Begrænset kvote','bibliotek':'Via biblioteket','uddannelse':'Via uddannelse',
 'medlemskab':'Via medlemskab','offentligt':'Offentligt tilbud','lokal':'Behandling på egen enhed',
 'kreditering':'Kildeangivelse kræves','uden-vandmaerke':'Uden vandmærke','naer-dig':'Lokale vilkår'
}
export const roles:Record<string,string>={
 studerende:'Studerende',underviser:'Underviser',loenmodtager:'Lønmodtager',ledig:'Ledig',pensionist:'Pensionist',
 selvstaendig:'Selvstændig',foraelder:'Forælder',lejer:'Lejer',ordblind:'Ordblind',bibliotek:'Har bibliotekskort',fagforening:'Medlem af fagforening'
}
export const activeProfiles=new Set<string>()
export const accessState={municipality:''}
const pages={rights:'Kend dine rettigheder',tips:'Vidste du?',access:'Hvad har jeg adgang til?',kits:'Værktøjskasser'}
const quick=[
 ['Scale','Dine rettigheder','Frister og klageveje','violet'],
 ['Lightbulb','Vidste du?','Gode råd til hverdagen','peach'],
 ['KeyRound','Din adgang','Find tilbud til dig','mint'],
 ['BriefcaseBusiness','Værktøjskasser','Efter fag eller opgave','sky']
] as const
export const shortcuts=(current:string)=>`<nav class="shortcuts" aria-label="Genveje">
  ${Object.entries(pages).map(([v,s],i)=>{
    const [image,title,hint,tone]=quick[i]
    return `<a data-go href="?view=${v}" title="${s}" ${v===current?'aria-current="page"':''}>
      <span class="tile ${tone}">${icon(image)}</span><span>${title}<small>${hint}</small></span>${icon('ChevronRight')}</a>`
  }).join('')}</nav>`
export const listSearch=(label:string)=>`<div class="row section-heading"><label>${label}
  <input class="basic" id="list-search" type="search" maxlength="160" autocomplete="off"></label>
  <span id="list-total" role="status"></span></div>`
export function filterList(){
  const q=(document.getElementById('list-search') as HTMLInputElement).value.toLowerCase().trim().split(/\s+/)
  const sector=(document.getElementById('sector') as HTMLSelectElement|null)?.value
  let n=0
  for(const node of document.querySelectorAll<HTMLElement>('#list-items > *')){
    const text=[node.textContent,node.dataset.keywords].join(' ').toLowerCase()
    node.hidden=!!(sector&&node.dataset.sector!==sector)||!q.every(x=>text.includes(x))
    if(!node.hidden)n++
  }
  document.getElementById('list-total')!.textContent=n?n+' fundet':'Ingen fund. Prøv et andet ord.'
}
const surprise=`<button class="basic" data-action="surprise">${icon('Shuffle')} Vis mig noget, jeg ikke vidste</button>`
function evidence(x:Tip|Right){
  const c=byId.get(x.resourceId)!
  return `<p class="note">Kilder gennemgået ${date(x.verifiedAt)}</p>
    <div class="chips">${[x.source,...x.extraSources??[]].map((s,i)=>external(s,(i+1)+' · '+new URL(s).hostname.replace(/^www\./,''))).join('')}</div>
    <div class="row"><button class="basic" data-r="${c.id}">${e(c.name)} ${icon('ArrowRight')}</button>${share()}</div>`
}
function fullRight(x:Right){
  return `<article class="card lesson">
   ${[['Hvem gælder det for?',x.who],['Hvad kan du bede om?',x.what],['Betingelser og undtagelser',x.conditions],['Vigtige frister',x.deadline]].map(([h,t])=>`<div><h2>${h}</h2><p>${e(t)}</p></div>`).join('')}
   <h2>Sådan gør du</h2><ol>${x.steps.map(s=>`<li>${e(s)}</li>`).join('')}</ol>
   <div><h2>Hvor kan du klage?</h2><p>${e(x.complaint)}</p></div>
   ${x.letter?`<h2><label for="letter">Brevudkast</label></h2>
   <textarea id="letter" rows="6" autocomplete="off" spellcheck="false">${e(x.letter)}</textarea>
   <p class="note">Tilpas teksten før brug. Udkastet gemmes og sendes ikke. Undlad følsomme oplysninger.</p>
   <div><button class="basic" data-action="letter">${icon('Copy')} Kopiér brev</button></div>`:''}
   ${evidence(x)}</article>`
}
function localOptions(extra:Extras){
  const place=extra.municipalities.find(x=>x.code===accessState.municipality)
  const ids=new Map<string,number>()
  for(const k of activeProfiles){
    for(const id of extra.profiles[k]??[])ids.set(id,(ids.get(id)??0)+1)
  }
  if(place){
    for(const id of ['kommunefakta','bibliotek-dk','biblo','filmstriben','friplads','huslejenaevn','repair-cafe-danmark'])if(!ids.has(id))ids.set(id,0)
    if(place.code==='101')ids.set('kbh-bytterum',20)
    if(place.code==='751')ids.set('aarhus-bytteboers',20)
  }
  if(place?.code!=='101')ids.delete('kbh-bytterum')
  if(place?.code!=='751')ids.delete('aarhus-bytteboers')
  const cards=[...ids].sort((a,b)=>b[1]-a[1]).map(([id])=>byId.get(id)!).filter(Boolean)
  const html=`<div class="card lesson"><h2>Vælg en eller flere</h2>
    <div class="chips">${Object.entries(roles).map(([id,label])=>`<label class="chip"><input type="checkbox" id="role-${id}" data-profile="${id}" value="${id}" ${activeProfiles.has(id)?'checked':''}>${label}</label>`).join('')}</div>
    <div class="row"><label>Kommune (valgfri)<span class="select"><select id="municipality"><option value="">Alle kommuner</option>
    ${extra.municipalities.map(x=>`<option value="${x.code}"${selected(x===place)}>${e(x.name)}</option>`).join('')}</select>${icon('ChevronDown')}</span></label>
    <button class="link" data-action="clearProfile">Nulstil valg</button></div>
    ${place?`<h2>${e(place.name)} Kommune</h2>
    <p>${place.branches===null?'Kommunen har ikke et særskilt tal i bibliotekstabellen.':`I 2025 var der registreret ${place.branches} ${place.branches===1?'betjeningssted':'betjeningssteder'} for folkebiblioteker i kommunen.`} Tjek tilbud og lånekvoter hos dit bibliotek. På borger.dk skal du selv vælge kommune.</p>
    <div class="chips">${external(place.url,'Se nøgletal for '+place.name)} ${external('https://www.borger.dk/kultur-og-fritid/Folkebiblioteker','Find bibliotek')}
    ${external('https://www.statistikbanken.dk/BIB2B','Danmarks Statistik · BIB2B')}</div>`:''}
    <p role="status">${cards.length?cards.length+' relevante tilbud. Tjek kravene på hvert kort.':'Vælg din situation eller kommune for at se tilbud.'}</p></div>`
  return {html,cards}
}
type Title=(title:string,body?:string,back?:[string,string])=>string
export function morePages(p:URLSearchParams,extra:Extras,title:Title){
  const view=p.get('view')
  let html='',cards:Card[]=[]
  if(view==='rights'){
    const x=extra.rights.find(r=>r.id===p.get('right'))
    const disclaimer='Vejledende information. Tjek de aktuelle betingelser hos kilden og følg klagevejledningen i din egen sag.'
    if(x)html=title(x.title,disclaimer,['?view=rights','Alle rettigheder'])+fullRight(x)
    else html=title(pages.rights,disclaimer)+listSearch('Søg efter din situation')+
      `<div class="grid" id="list-items">${extra.rights.map(r=>`<a data-go href="?view=rights&amp;right=${r.id}" class="card group" data-keywords="${e(r.keywords.join(' '))}">
      <h2>${e(r.title)}</h2><p>${e(r.who)}</p><small>Betingelser, frister og klagevej ${icon('ArrowRight')}</small></a>`).join('')}</div>`
  }else if(view==='tips'){
    const x=extra.tips.find(t=>t.id===p.get('tip'))
    if(x)html=title(x.title,'',['?view=tips','Alle tips'])+`<article class="card lesson"><p>${e(x.text)}</p>${evidence(x)}<div>${surprise}</div></article>`
    else html=title(pages.tips,'Praktiske genveje med kilde, dato og adgangsvilkår.')+surprise+listSearch('Søg i tips')+
      `<div class="grid" id="list-items">${extra.tips.map(t=>`<a data-go class="card group" href="?view=tips&amp;tip=${t.id}">
      <h2>${e(t.title)}</h2><p>${e(t.text)}</p><small>${e(byId.get(t.resourceId)!.name)} · Vis kilde ${icon('ArrowRight')}</small></a>`).join('')}</div>`
  }else if(view==='access'){
    const x=localOptions(extra)
    html=title(pages.access,'Dine valg bruges kun i denne fane og forsvinder ved genindlæsning. Forslagene er en hjælp til at lede videre. Kun udbyderen kan afgøre din adgang.')+x.html
    cards=x.cards
  }else if(view==='kits'){
    html=title(pages.kits,'Her finder du samlinger til bestemte opgaver. Du kan også lave dine egne mapper under Gemte.')+
      `<div class="row section-heading"><a data-go href="?view=professions" class="primary">${data.professions.length} fag og professioner ${icon('ArrowRight')}</a><a data-go class="basic" href="?view=saved">Mine mapper ${icon('ArrowRight')}</a></div>
      <div class="grid">${data.collections.filter(c=>c.id.startsWith('kit-')).map(c=>`<a class="card group" data-go href="?set=${c.id}&amp;from=kits"><h2>${e(c.title)}</h2><p>${e(c.summary)}</p><small>${c.resourceIds.length} ressourcer ${icon('ArrowRight')}</small></a>`).join('')}</div>`
  }else return
  return {html,cards}
}
