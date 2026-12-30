import { choices, toggle } from './local.ts'
import { byId } from './catalog.ts'
import { e, icon } from './ui.ts'
let deleted:{name:string,ids:string[]}|undefined
let opened=-1
function folderContents(i:number){
  const f=choices.folders[i]
  const included=new Set(f.ids)
  const possible=choices.saved.filter(id=>!included.has(id)&&byId.has(id))
  const add=possible.length?`<div class="row"><label>Tilføj fra Gemte<span class="select"><select id="bookmark-${i}">
    ${possible.map(id=>`<option value="${id}">${e(byId.get(id)!.name)}</option>`).join('')}</select>${icon('ChevronDown')}</span></label>
    <button class="basic" data-folder="saved" data-index="${i}">Tilføj</button></div>`:''
  const items=f.ids.map((id,k)=>{
    const name=e(byId.get(id)?.name??id)
    return `<div class="row"><button class="link" data-r="${id}">${name}</button><div class="chips">
      ${k?`<button class="link" data-folder="up" data-index="${i}" data-id="${id}" aria-label="Flyt op, ${name}">Flyt op</button>`:''}
      <button class="link" data-folder="toggle" data-index="${i}" data-id="${id}" aria-label="Fjern fra liste, ${name}">Fjern fra liste</button>
    </div></div>`
  }).join('')
  return `${add}${items}<button class="link" data-folder="delete" data-index="${i}" aria-label="Slet mappe, ${e(f.name)}">${icon('Trash2')} Slet mappe</button>`
}
// Only populate a saved-resource selector when its folder is opened.
document.addEventListener('toggle',event=>{
  const node=event.target
  if(!(node instanceof HTMLDetailsElement)||!node.isConnected||!node.open||!node.hasAttribute('data-folder-index'))return
  const i=Number(node.dataset.folderIndex)
  if(choices.folders[i]&&node.childElementCount===1)node.insertAdjacentHTML('beforeend',folderContents(i))
},true)

export function restoreFolderFocus(previous:HTMLElement){
  const section=document.querySelector<HTMLElement>(`[data-folder-index="${opened}"]`)
  const {folder,id}=previous.dataset
  let next:HTMLElement|null|undefined
  if(folder==='delete')next=document.querySelector('[data-folder="undo"]')
  if(folder==='saved')next=document.getElementById('bookmark-'+opened)
  if(folder==='up'&&id)next=section?.querySelector(`[data-folder="up"][data-id="${id}"]`)??section?.querySelector(`[data-r="${id}"]`)
  ;(next??section?.querySelector('summary')??document.getElementById('folder-name'))?.focus()
}
export function folderPicker(id:string){
  return `<details id="folder-picker"><summary>Føj til mappe</summary>
    <div class="chips">${choices.folders.map((f,i)=>`<button class="basic" data-folder="toggle" data-index="${i}" data-id="${id}" aria-pressed="${f.ids.includes(id)}">${f.ids.includes(id)?icon('Check'):''}${e(f.name)}</button>`).join('')||
    '<a class="link" data-go href="?view=saved">Opret en mappe under Gemte</a>'}</div></details>`
}
export function foldersView(){
  return `<section class="card lesson" aria-label="Mine mapper"><h2>Mine mapper</h2>
    <p>Lav en liste ved at vælge blandt dine bogmærker eller bruge “Føj til mappe” under Detaljer. Mapper holdes adskilt fra bogmærker og følger med i eksporten.</p>
    <form class="row" id="new-folder"><label>Mappenavn <input class="basic" id="folder-name" required maxlength="60" autocomplete="off"></label>
    <button class="basic" type="button" id="create-folder" data-folder="add">Opret mappe</button></form>
    ${deleted&&!choices.folders.some(f=>f.name===deleted?.name)?'<button class="link" data-folder="undo">Fortryd sletning</button>':''}
    ${choices.folders.map((f,i)=>`<details class="report" data-folder-index="${i}" ${opened===i?'open':''}>
      <summary>${e(f.name)} (${f.ids.length})</summary>${opened===i?folderContents(i):''}</details>`).join('')}</section>`
}
export function folderAction(action:string,b:HTMLElement){
  const list=choices.folders
  const i=Number(b.dataset.index)
  const f=list[i]
  opened=i
  if(action==='add'||action==='undo'){
    const name=action==='undo'?deleted?.name:(document.getElementById('folder-name') as HTMLInputElement).value.trim()
    if(!name||name.length>60||list.some(x=>x.name===name)){
      const field=document.getElementById('folder-name') as HTMLInputElement
      field.setCustomValidity('Vælg et nyt mappenavn på op til 60 tegn.')
      field.reportValidity()
      field.oninput=()=>field.setCustomValidity('')
      return ''
    }
    opened=list.push({name,ids:action==='undo'?deleted!.ids:[]})-1
    if(action==='undo')deleted=undefined
    return 'Mappe oprettet'
  }
  if(!f)return ''
  if(action==='delete'){
    deleted=list.splice(i,1)[0]
    opened=-1
    return 'Mappe slettet. Du kan fortryde.'
  }
  const id=b.dataset.id??(document.getElementById('bookmark-'+i) as HTMLSelectElement)?.value
  if(!id)return ''
  const k=f.ids.indexOf(id)
  if(k<0&&!byId.has(id))return ''
  if(action==='up'){
    if(k<=0)return ''
    f.ids.splice(k,1)
    f.ids.splice(k-1,0,id)
    return 'Flyttet op'
  }
  toggle(f.ids,id)
  if(b.closest('#folder-picker')){
    b.setAttribute('aria-pressed',String(k<0))
    b.innerHTML=(k<0?icon('Check'):'')+e(f.name)
  }
  return k<0?'Føjet til mappe':'Fjernet fra mappe'
}
