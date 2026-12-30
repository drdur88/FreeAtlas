import type { Resource, Card } from './types.ts'
import { byId, meta, data } from './catalog.ts'
import { termLabels } from './needs.ts'
import { folderPicker } from './folders.ts'
import { e, usageLabel, icon, external, date, kinds, lang, upper, statusLabel, manualStatus, share, saveButton, compareButton } from './ui.ts'
const unknown='Ikke oplyst'
function show(value:string|boolean|string[]|null|undefined){
  if(value==null)return unknown
  if(typeof value==='boolean') return value?'Ja':'Nej'
  return Array.isArray(value)?value.join(', '):value
}
function facts(r:Resource){
  const web=r.platforms?.includes('Web')
  const desktop=r.platforms?.some(p=>['Linux','Windows','macOS'].includes(p))
  return {
    'Adgang':r.access.map(a=>meta.access[a]).join(' · '),
    'Kræver login':r.login,'Kræver betalingskort':r.creditCard,
    'Offline':r.offline,'Platform':r.platforms,
    'Browser':web?'Web angivet':web===false?'Web ikke angivet':null,
    'Installation':web?'Webadgang':desktop&&r.download?'Lokalt program til download':null,
    'Kommerciel brug':r.commercial,'Vilkår for erhverv':r.usage.scope,'Licens':r.license,'Begrænsning':r.limitations,
    'Sprog':r.languages?.map(code=>upper(lang.of(code)??code)),'Niveau':upper(r.difficulty),
    'Download':r.download,'API':r.api,'Type':kinds[r.kind],
    'Betalte alternativer':r.paidAlternatives
  }
}
function reuse(r:Resource){
  if(!r.license?.startsWith('CC BY')||r.commercial===null)return ''
  const nc=r.license.includes('-NC'),nd=r.license.includes('-ND'),sa=r.license.includes('-SA')
  return `<details><summary>Hvad må jeg med materialet?</summary>
    <p>For materiale omfattet af ${e(r.license)} skal du angive ophaver, linke til licensen og oplyse om ændringer.</p>
    <p>${nc?'Licensen giver kun adgang til ikke-kommerciel brug. Indhent tilladelse til kommerciel brug.':'Licensen tillader kommerciel brug.'}
    ${nd?'Du må ikke dele bearbejdede versioner under denne licens.':sa?'Deler du en bearbejdelse, skal licensen være den samme eller en godkendt kompatibel licens.':'Du må dele bearbejdede versioner under de gældende vilkår.'}</p>
    <p>Tjek den konkrete udgave, billeder og tredjepartsmateriale særskilt. Andre rettigheder kan gælde.</p>
    ${external('https://creativecommons.org/share-your-work/cclicenses/','Se Creative Commons’ vilkår')}</details>`
}
function report(r:Resource){
  const title='Fejl i link til '+r.name
  const body=`Ressource-ID · ${r.id}\nURL · ${r.directUrl}\n\nHvad skete der?\n`
  const repo=import.meta.env.VITE_ISSUE_REPO
  const link=repo&&/^[\w-]+\/[\w.-]+$/.test(repo)?
    external('https://github.com/'+repo+'/issues/new?'+new URLSearchParams({title,body}),'Åbn udkast på GitHub'):''
  return `<details class="report"><summary>${icon('Flag')} Rapportér link</summary>
    <p>Beskriv fejlen i udkastet. Du vælger selv, om du vil dele det.</p>
    <textarea id="draft" aria-label="Udkast til fejlrapport" rows="7">${e(title+'\n'+body)}</textarea>
    <div class="row"><button class="basic" data-action="copyReport">${icon('Copy')} Kopiér udkast</button>${link}</div></details>`
}
export function info(){
  return `<h2 id="modalHeading">Kilder og privatliv</h2>
    <p>FreeAtlas samler værktøjer, data og viden med mindst én dokumenteret gratis anvendelse. Se kilder og kontroldato under Detaljer på hvert kort.</p>
    <h3>Hvad er gratis?</h3>
    <p>Et opslag svarer til et værktøj, en tjeneste, et selvstændigt datasæt, et materiale eller et kodebibliotek. Fagkasser og guides er ikke talt med.</p>
    <p>Gratis læsning giver ikke automatisk ret til at genbruge materialet. Et åbent program kan kræve betalt drift. Tjek altid den aktuelle pris, kvote og licens hos udbyderen.</p>
    <p>Søgning vægter navn og opgave. Ved samme relevans indgår eventuelle redaktionelle vurderinger. Nye opslag har ingen tildelt karakter.</p>
    <h3>Sådan er kilderne kontrolleret</h3><p>Vi skelner mellem udgiverens oplysninger, registre, offentlige indholdsoversigter og supplerende universitetskilder. Et læsbart link siger alene noget om adgangen til siden. Programmer og kontokrav hos eksterne tjenester er ikke alle afprøvet. Afgræns med Flere filtre for at se bestemte kildetyper eller læsbare links.</p>
    <h3>Dine valg</h3>
    <p>Søgning foregår i browseren. Gemte ressourcer, mapper, tema og trin ligger på din enhed. Profilvalg gemmes ikke. Værten kan føre adgangslog, og eksterne sider har deres egne vilkår. Delte links kan indeholde din søgetekst.</p>
    <h3>Rapportér link</h3><p>Vælg Detaljer på det relevante kort og åbn Rapportér link nederst. Du kan kopiere et udkast med titel, ID og adresse.</p>`
}
export function details(r:Resource,c:Card){
  const v=r.verification
  const related=r.related.map(id=>byId.get(id)).filter((x):x is Card=>!!x)
  const guides=data.guides.filter(g=>g.steps.some(s=>s.resourceId===r.id))
  const status=c.status
  const a=data.audit?.[c.id]
  const manual=a?.manual
  const rights=data.extras?.rights.filter(x=>x.resourceId===r.id)??[]
  const tips=data.extras?.tips.filter(x=>x.resourceId===r.id)??[]
  const factList=Object.entries(facts(r)).filter(([k])=>!['Begrænsning','Adgang','Betalte alternativer','Vilkår for erhverv'].includes(k))
  return `<h2 id="modalHeading">${e(r.name)}</h2><p class="lead">${e(r.description)}</p>
    <div class="row primary-row">${external(r.directUrl,'Åbn '+r.name,'primary')}${saveButton(c)}${compareButton(c)}${share()}</div>
    ${folderPicker(c.id)}
    <section class="conditions"><h3>Gratis adgang og vilkår</h3>
      <p>${e(facts(r).Adgang)}.</p><p>${e(r.limitations)}</p>
      ${c.tags?.length?`<p>${e(c.tags.map(k=>termLabels[k]??k).join(' · '))}</p>`:''}</section>
    <section class="use-scope" data-usage="${r.usage.basis}">
      <h3>${icon('BriefcaseBusiness')} ${usageLabel(r)}</h3>
      <p>${e(r.usage.scope)}</p>
      <p class="note">${external(r.usage.source,r.usage.basis==='unresolved'?'Se kilden':r.usage.basis==='terms'?'Se vilkårene':'Se licensgrundlaget')} · ${date(r.usage.checkedAt)}</p>
    </section>
    ${reuse(r)}
    ${rights.map(x=>`<a data-go class="link guide-link" href="?view=rights&amp;right=${x.id}">Kend dine rettigheder · ${e(x.title)}</a>`).join('')}
    ${tips.map(x=>`<a data-go class="link guide-link" href="?view=tips&amp;tip=${x.id}">Vidste du? · ${e(x.title)}</a>`).join('')}
    ${status==='unconfirmed'||status==='app_shell'?`<div class="warning"><b>${statusLabel[status]}</b>
      <p>${manual?'Se den manuelle kontrol under Kilder og linkstatus.':status==='unconfirmed'?'Kilden beskriver tilbuddet, men den direkte adresse kunne ikke bekræftes.':'Siden svarede, men funktionerne skal kontrolleres i en browser.'}</p>
      ${external(r.directUrl,r.directUrl)}<br>${external(c.source,'Kilde hos '+new URL(c.source).hostname)}</div>`:''}
    <h3>Tre ting du kan gøre</h3><ul>${r.useCases.map(t=>`<li>${e(t)}</li>`).join('')}</ul>
    <h3>Hvad får du ud af det?</h3><p>${e(r.value)}</p>
    ${guides.length?`<h3>Trin for trin</h3>${guides.map(g=>`<a class="link guide-link" data-go href="?guide=${g.id}&step=${g.steps.find(s=>s.resourceId===r.id)!.step}">${e(g.title)} ${icon('ArrowRight')}</a>`).join('')}`:''}
    <h3>Adgang og brug</h3><dl>${factList.map(([k,t])=>`<div><dt>${e(k)}</dt><dd>${e(show(t))}</dd></div>`).join('')}</dl>
    ${r.package?`<p>${e(r.package.registry)} · ${e(r.package.package)} · version ${e(r.package.version)} · ${r.package.artifactCount} filer</p>`:''}
    <h3>Beslægtede betalingsprodukter</h3><p>${e(show(r.paidAlternatives))}</p>
    ${related.length?`<h3>Relaterede ressourcer</h3><div class="chips">${related.map(x=>`<button class="chip" data-r="${x.id}">${e(x.name)} ${icon('ArrowRight')}</button>`).join('')}</div>`:''}
    <h3>Kilder og linkstatus</h3><p>${c.proof==='registry'?'Registeroplysninger':c.proof==='reference'?'Supplerende universitetskilde':c.proof==='contents'?'Offentlig indholdsoversigt':c.proof==='pending'?'Tidligere dokumentation · ny kontrol af vilkår udestår':'Udgiverens dokumentation'} · ${date(v.checkedAt)}</p>
    ${a?`<p>${manual?'':`Kildekontrol ${date(a.checkedAt)} · ${a.sourcesRead} af ${a.sourcesTotal} kilder kunne læses automatisk. `}${e(a.note===manual?.note?'':a.note??'')}</p>${a.source&&!r.sources.includes(a.source)?external(a.source,'Supplerende kilde'):''}`:''}
    ${status==='dataset'?'<p>Den underliggende datafil eller et udsnit er kontrolleret. Visningen på udgiverens hjemmeside kan kræve JavaScript.</p>':''}
    ${status==='listed'?'<p>Kontrolleret mod udgiverens register. Funktioner og installation er ikke afprøvet.</p>':''}
    ${v.evidence!==r.limitations?`<p>${e(v.evidence)}</p>`:''}
    <ol>${r.sources.map(url=>`<li>${external(url,url)}</li>`).join('')}</ol>
    ${manual?`<p><b>Manuel linkkontrol</b> · ${date(manual.checkedAt)} · ${manual.mode==='browser'?'I browser':'Ved webopslag'}</p>
      <p>${manualStatus[manual.outcome]}. ${e(manual.note)}</p>
      ${external(manual.source,'Kilde til linkkontrollen')}`:`<p>${statusLabel[status]} · ${date(a?.checkedAt??v.link.checkedAt)}</p>`}
    ${report(r)}`
}
export function comparison(resources:Resource[],diff:boolean){
  const columns=resources.map(r=>Object.entries(facts(r)))
  const rows=columns[0].map(([label],i)=>({label,values:columns.map(c=>show(c[i][1]))}))
    .filter(row=>!diff||new Set(row.values).size>1)
  const login=rows.find(row=>row.label==='Kræver login')
  const summary=login?`<div class="login-overview"><strong>Kræver det login?</strong>
    <dl>${resources.map((r,i)=>`<div><dt>${e(r.name)}</dt><dd>${e(login.values[i])}</dd></div>`).join('')}</dl></div>`:''
  return `<h2 id="modalHeading">Sammenlign ressourcer</h2>
    <div class="row"><label class="check"><input type="checkbox" id="differences" ${diff?'checked':''}> Vis kun forskelle</label>${share()}</div>
    ${summary}<p class="tablehint muted note">Rul til siden i tabellen for at se alle kolonner.</p>
    <div class="scrolltable" role="region" aria-label="Sammenligningstabel" tabindex="0">
      <table><thead><tr><th scope="col">Vilkår</th>${resources.map(c=>`<th scope="col">${external(c.directUrl,c.name)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row=>`<tr><th scope="row">${e(row.label)}</th>${row.values.map(v=>`<td>${e(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      ${!rows.length?'<p>Ingen forskelle i de viste vilkår.</p>':''}</div>
    <p class="muted note">“Ikke oplyst” betyder, at oplysninger mangler eller ikke er relevante. Platforme er dem, der er registreret i kataloget.</p>`
}
