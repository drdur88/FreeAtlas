import {
  Compass, Scale, Lightbulb, KeyRound, ChevronRight, BookHeadphones, Wallet, NotebookTabs, GraduationCap, Boxes, Map, PenTool, Table2, ReceiptText,
  Search, Bookmark, ArrowRight, ArrowUpRight, ArrowLeft, ChevronDown, Check, X, Link2,
  Sun, Moon, Monitor, SlidersHorizontal, Shuffle, Columns2, Trash2, Download, Upload,
  BookOpen, ChartColumn, ChartSpline, Globe, Orbit, FileSearch, BrainCircuit, Palette,
  Clapperboard, CodeXml, Landmark, BriefcaseBusiness, Library, Layers, ListOrdered,
  TriangleAlert, Info, Flag, Copy, CheckCircle2, LockKeyhole, RotateCcw
} from 'lucide'
import { meta, bundled } from './catalog.ts'
import { choices } from './local.ts'
import type { Card, LinkStatus, ManualReview } from './types.ts'
const icons={Compass, Scale, Lightbulb, KeyRound, ChevronRight, BookHeadphones, Wallet, NotebookTabs, GraduationCap, Boxes, Map, PenTool, Table2, ReceiptText,
  Search, Bookmark, ArrowRight, ArrowUpRight, ArrowLeft, ChevronDown, Check, X, Link2,
  Sun, Moon, Monitor, SlidersHorizontal, Shuffle, Columns2, Trash2, Download, Upload,
  BookOpen, ChartColumn, ChartSpline, Globe, Orbit, FileSearch, BrainCircuit, Palette,
  Clapperboard, CodeXml, Landmark, BriefcaseBusiness, Library, Layers, ListOrdered,
  TriangleAlert, Info, Flag, Copy, CheckCircle2, LockKeyhole, RotateCcw}
export type Icon=keyof typeof icons
export const e=(s:string|number)=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export function icon(name:Icon){
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name].map(([tag,props])=>
      `<${tag} ${Object.entries(props).map(([k,v])=>`${k}="${e(v??'')}"`).join(' ')}/>`).join('')}</svg>`
}
const topics:Record<string,[Icon,string]>={
  'laering-og-sprog':['BookOpen','leaf'],'aabne-data':['ChartColumn','sky'],
  'analyse-og-visualisering':['ChartSpline','peach'],'jorden-og-klimaet':['Globe','mint'],
  'matematik-og-naturvidenskab':['Orbit','violet'],'forskning-og-ideer':['FileSearch','iris'],
  'boeger-og-kultur':['Library','peach'],'samfund-og-oekonomi':['Landmark','sky'],
  'ai-og-maskinlaering':['BrainCircuit','iris'],'kode-og-web':['CodeXml','leaf'],
  'grafik-og-design':['Palette','violet'],'film-lyd-og-3d':['Clapperboard','peach'],
  'arbejde-og-hverdag':['BriefcaseBusiness','mint'],
  hverdag:['Landmark','sky'],programmer:['Boxes','iris'],'aaben-laering':['GraduationCap','mint'],
  vejledning:['ReceiptText','peach'],tal:['Table2','sky']
}
const featured:Record<string,[Icon,string]>={
  biblo:['BookHeadphones','mint'],advokatvagten:['Scale','violet'],'taenk-gaeld':['Wallet','peach'],
  gimp:['Palette','sky'],kommunefakta:['Landmark','leaf'],zotero:['NotebookTabs','iris'],
  qgis:['Map','mint'],krita:['PenTool','violet'],openstreetmap:['Map','sky'],openlearn:['GraduationCap','leaf']
}
export function tile(category:string,id=''){
  const [name,color]=featured[id]??topics[category]??['Layers','leaf']
  return `<div class="tile ${color}">${icon(name)}</div>`
}
export const selected=(b:boolean)=>b?' selected':''
export const lang=new Intl.DisplayNames(['da'],{type:'language'})
export const upper=(s:string)=>s[0]?.toUpperCase()+s.slice(1)
export const date=(iso:string)=>new Date(iso+'T00:00:00Z').toLocaleDateString('da-DK',{dateStyle:'long',timeZone:'UTC'})
export const share=()=>`<button data-action="share" class="link">${icon('Link2')} ${bundled?'Kopiér sti':'Kopiér link'}</button>`
export function external(url:string,name:string,cls='link'){
  if(!URL.canParse(url))return ''
  const dest=new URL(url)
  if(dest.protocol!=='https:'||dest.username||dest.password) return ''
  return `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${e(url)}" title="${e(url)}">${e(name)} ${icon('ArrowUpRight')}<span class="sr">${e(dest.host)}, ny fane</span></a>`
}
export const access:Record<string,string>={A:'Gratis kernefunktion',B:'Gratis konto',C:'Begrænset adgang',D:'Studiekrav',E:'Begrænset brug',F:'Åben kildekode'}
export const kinds:Record<string,string>={tool:'Værktøj',learning:'Læring',catalog:'Katalog',data:'Data',software_package:'Kodebibliotek'}
export const statusLabel:Record<LinkStatus,string>={
  dataset:'Dataudtræk bekræftet hos udgiveren',
  listed:'Fundet i udgiverens register · direkte link ikke afprøvet',source:'Dokumenteret hos udgiveren · direkte link ikke afprøvet',
  unconfirmed:'Direkte link ikke bekræftet',app_shell:'Begrænset svar ved linkkontrollen',
  readable:'Tekst kunne læses ved kontrollen',web_read:'Tekst fundet ved supplerende opslag'
}
export const manualStatus:Record<ManualReview['outcome'],string>={
  readable:'Sidens indhold kunne læses',
  restricted:'Siden svarede, men adgangen var begrænset',
  uncertain:'Det direkte link kunne ikke bekræftes'
}
export function warning(c:Card){
  if(c.proof==='pending'&&c.status==='readable')return '<p class="muted note">Link læst · ny kontrol af vilkår udestår</p>'
  if(c.status==='unconfirmed') return `<p class="warning">${icon('TriangleAlert')} ${statusLabel[c.status]}. ${external(c.source,'Se kilde')}</p>`
  if(['app_shell','listed','source'].includes(c.status)) return `<p class="muted note">${icon('Info')} ${statusLabel[c.status]}</p>`
  return ''
}
export function saveButton(c:Card){
  const yes=choices.saved.includes(c.id)
  const label=(yes?'Fjern fra gemte, ':'Gem ')+e(c.name)
  return `<button class="square save" title="${label}" aria-label="${label}" data-save="${c.id}" aria-pressed="${yes}">${icon('Bookmark')}</button>`
}
export const compared:string[]=[]
export function compareButton(c:Card){
  const added=compared.includes(c.id)
  return `<button class="compare link" data-compare="${c.id}" aria-pressed="${added}" aria-label="${added?'Valgt til sammenligning, ':'Sammenlign '}${e(c.name)}" title="${added?'Fjern fra sammenligning':'Sammenlign'}">${icon(added?'CheckCircle2':'Columns2')} ${added?'Valgt':'Sammenlign'}</button>`
}
export function usageLabel(c:Pick<Card,'commercial'>){
  return c.commercial===null?'Erhvervsbrug uafklaret':c.commercial?'Erhvervsbrug på vilkår':'Erhvervsbrug begrænset'
}
export function usageBadge(c:Card){
  return `<span class="tag business ${c.commercial===null?'unknown':c.commercial?'allowed':'restricted'}">${usageLabel(c)}</span>`
}
export function card(c:Card,published?:string){
  const tags=c.access.filter(a=>a!=='A'||c.login!==false).map(a=>access[a])
  if(c.login===false) tags.unshift('Uden login')
  const limit=c.access.some(a=>'CDE'.includes(a))
  return `<article class="card" data-id="${c.id}">
    <div class="cardhead">${tile(c.category,c.id)}
      <div><p class="kind">${e(meta.labels[c.category])}</p><h3><button data-r="${c.id}">${e(c.name)}</button></h3></div>
      ${saveButton(c)}
    </div>
    ${published?`<p class="note">Udgivet ${date(published)}</p>`:''}
    <p class="description">${e(c.description)}</p>
    <div class="badges">${tags.map(t=>`<span class="tag${[access.C,access.D,access.E].includes(t)?' restricted':''}">${t==='Uden login'?icon('Check'):''}${e(t)}</span>`).join('')}${usageBadge(c)}</div>
    ${limit?`<p class="terms">${e(c.limitations)}</p>`:''}
    ${warning(c)}
    <div class="actions">
      <button class="link" data-r="${c.id}" aria-label="Detaljer om ${e(c.name)}">Detaljer</button>
      ${compareButton(c)}
      ${external(c.directUrl,'Åbn','link open')}
    </div></article>`
}
