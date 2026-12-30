import {test, expect, type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'
import type {Resource} from '../src/types.ts'
const records:Resource[]=JSON.parse(readFileSync('resources.json','utf8'))
const byId=new Map(records.map(r=>[r.id,r]))
const scenarios=JSON.parse(readFileSync('search-tests.json','utf8'))
const idList=(page:Page)=>page.locator('article[data-id]').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('data-id')!))
async function home(page:Page){
  await page.goto('./')
  await expect(page.locator('#filter-category')).toBeEnabled()
}
async function closeDialog(page:Page){
  await page.keyboard.press('Escape')
  await expect(page.locator('#modal')).not.toBeVisible()
}

test('published output at root, project path, deep link, protected external tab',async({page,context,baseURL})=>{
  const origin=new URL(baseURL!).origin
  const outbound:string[]=[]
  await context.route('**/*',route=>{
    const url=route.request().url()
    if(url.startsWith(origin+'/'))return route.continue()
    outbound.push(url)
    return route.fulfill({contentType:'text/html',body:'Destination'})
  })
  for(const path of ['/','/FreeAtlas/']){
    await page.goto(path+'?r=qgis')
    await expect(page.locator('#modalHeading')).toHaveText('QGIS')
    expect(await page.locator('#modal').evaluate(d=>getComputedStyle(d).borderRadius)).toBe('22px')
    expect(outbound).toEqual([])
    for(const file of ['PREVIEW.html','candidates.json','resources.json','tools/validate.py','CODEX_PROMPT.md']){
      expect((await page.request.get(path+file)).status()).toBe(404)
    }
  }
  const [next]=await Promise.all([context.waitForEvent('page'),page.locator('#modal a.primary').click()])
  await next.waitForLoadState()
  expect(next.url()).toBe(new URL(byId.get('qgis')!.directUrl).href)
  expect(await next.evaluate(()=>window.opener===null)).toBe(true)
  expect(await next.evaluate(()=>document.referrer)).toBe('')
  await next.close()
  await closeDialog(page)
  await expect(page.locator('#heading')).toHaveText('Start her')
})

test('all supplied search journeys and suggestion buttons',async({page})=>{
  await home(page)
  for(const s of scenarios){
    await page.locator('#query').fill(s.q)
    const ids=await idList(page)
    if(s.first)expect(ids[0]).toBe(s.first)
    if(s.guide)await expect(page.locator(`.guide-hit[href*="${s.guide}"]`)).toBeVisible()
    if(s.top5Any)expect(ids.slice(0,5).some(id=>s.top5Any.includes(id))).toBe(true)
    if(s.require){
      expect(ids.length).toBeGreaterThan(0)
      for(const id of ids)expect(byId.get(id)).toMatchObject(s.require)
    }
    if(s.count===0)await expect(page.locator('.empty')).toContainText(s.q)
    if(s.minResults)expect(ids.length).toBeGreaterThanOrEqual(s.minResults)
  }
  for(const b of await page.locator('[data-q]').all()){
    await b.click()
    expect((await idList(page)).length).toBeGreaterThan(0)
  }
  await page.locator('#query').fill('CSV uden login')
  await page.locator('[data-remove="login"]').first().click()
  await expect(page.locator('#query')).toHaveValue('CSV')
  await page.locator('#query').fill('<img src=x onerror=alert(1)>xzzzxq123456789')
  await expect(page.locator('#catalog img')).toHaveCount(0)
})

test('intersect filters, remove constraints, random result, share and restore',async({page,context})=>{
  await home(page)
  await page.locator('#expand').click()
  const filters={category:'analyse-og-visualisering',subcategory:'datavisualisering',access:'A',login:'no',
    creditCard:'no',commercial:'yes',lang:'en',difficulty:'begynder',platform:'Web',download:'yes',kind:'tool'}
  for(const [key,value] of Object.entries(filters))await page.locator('#filter-'+key).selectOption(value)
  await page.locator('#filter-hideCode').check()
  const ids=await idList(page)
  expect(ids).toContain('rawgraphs')
  for(const id of ids){
    const r=byId.get(id)!
    expect(r.login).toBe(false)
    expect(r.creditCard).toBe(false)
    expect(r.kind).toBe('tool')
    expect(r.commercial).toBe(true)
  }
  await context.grantPermissions(['clipboard-write','clipboard-read'])
  await page.locator('[data-action=share]').click()
  const url=await page.evaluate(()=>navigator.clipboard.readText())
  expect(url).toBe(page.url())
  const tab=await context.newPage()
  await tab.goto(url)
  await expect(tab.locator('#filter-category')).toBeEnabled()
  expect(await idList(tab)).toEqual(ids)
  await tab.close()
  await page.locator('#random').click()
  await expect(page.locator('#modalHeading')).toBeVisible()
  expect(ids).toContain(new URL(page.url()).searchParams.get('r'))
  await closeDialog(page)
  await expect(page.locator('#random')).toBeFocused()
  await page.locator('#filter-offline').selectOption('yes')
  await expect(page.locator('.empty')).toContainText('fjerne')
  await page.locator('.empty button').click()
  expect((await idList(page)).length).toBeGreaterThan(0)
  await page.locator('.refinements a').click()
  await expect(page.locator('#heading')).toHaveText('Start her')
  await page.locator('#expand').click()
  await page.locator('#filter-api').selectOption('yes')
  for(const id of await idList(page))expect(byId.get(id)?.api).toBe(true)
})

test('keyboard, modal focus, scrolling, report draft and nested back',async({page,context})=>{
  await home(page)
  await page.keyboard.press('/')
  await expect(page.locator('#query')).toBeFocused()
  await page.locator('#query').fill('offline')
  await page.keyboard.press('Enter')
  await page.locator('#more').click()
  const opener=page.locator('#cards .actions [data-r]').nth(20)
  await opener.focus()
  const expected=byId.get((await opener.getAttribute('data-r'))!)!.name
  const y=await page.evaluate(()=>scrollY)
  await page.keyboard.press('Enter')
  await expect(page.locator('#modalHeading')).toHaveText(expected)
  await expect(page.locator('#close')).toBeFocused()
  const name=await page.locator('#modalHeading').textContent()
  for(let n=0;n<20;n++){
    await page.keyboard.press('Tab')
    expect(await page.evaluate(()=>document.activeElement===document.body||document.querySelector('#modal')!.contains(document.activeElement))).toBe(true)
  }
  const related=page.locator('#modal [data-r]').first()
  const relatedName=byId.get((await related.getAttribute('data-r'))!)!.name
  await related.click()
  await expect(page.locator('#modalHeading')).toHaveText(relatedName)
  await expect(page.locator('#modalHeading')).not.toHaveText(name!)
  await page.goBack()
  await expect(page.locator('#modalHeading')).toHaveText(name!)
  await page.locator('#modal .report summary').click()
  await expect(page.locator('#draft')).toHaveValue(new RegExp('Ressource-ID'))
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.locator('[data-action=copyReport]').click()
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toContain(name!)
  await closeDialog(page)
  await expect(opener).toBeFocused()
  expect(Math.abs(await page.evaluate(()=>scrollY)-y)).toBeLessThan(4)
  await expect(page.locator('#query')).toHaveValue('offline')
})

test('compare two and three, differences only and unknowns',async({page})=>{
  await home(page)
  for(const name of ['gimp','photopea']){
    await page.locator('#query').fill(name)
    await page.locator(`.compare[data-compare="${name}"]`).click()
  }
  await page.locator('#compareNow').click()
  await expect(page.locator('table')).toContainText('Ikke oplyst')
  await expect(page.locator('table')).toContainText('Lokalt program')
  await expect(page.locator('table')).toContainText('Webadgang')
  const rows=await page.locator('tbody tr').count()
  await page.locator('#differences').check()
  expect(await page.locator('tbody tr').count()).toBeLessThan(rows)
  await page.reload()
  await expect(page.locator('#differences')).toBeChecked()
  await closeDialog(page)
  await page.locator('#query').fill('QGIS')
  await page.locator('.compare[data-compare=qgis]').click()
  await page.locator('#compareNow').click()
  await expect(page.locator('thead th')).toHaveCount(4)
  await closeDialog(page)
  await page.locator('[data-action=clearCompare]').click()
  await expect(page.locator('#compareBar')).toBeHidden()
})

test('saved, guide progress, export, undo, invalid import, restore choices',async({page})=>{
  await home(page)
  await page.locator('[data-save=openlearn]').click()
  await page.locator('#saved').click()
  await page.reload()
  await expect(page.locator('[data-id=openlearn]')).toBeVisible()
  await page.locator('[data-save=openlearn]').click()
  await expect(page.locator('.empty')).toBeVisible()
  await page.locator('[data-action=undo]').click()
  await page.locator('nav a[href="?view=guides"]').click()
  await page.locator('.group').first().click()
  await page.locator('#done').check()
  await page.locator('.step-actions a').click()
  await expect(page.locator('#lesson')).toHaveText('Overpass Turbo',{ignoreCase:true})
  await page.locator('#saved').click()
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action=download]').click()])
  const contents=readFileSync(await file.path())
  expect(JSON.parse(contents.toString()).done).toHaveLength(1)
  await page.locator('[data-action=reset]').click()
  await page.locator('#import').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":50}')})
  await expect(page.locator('#toast')).toContainText('ikke importeres')
  await expect(page.locator('.empty')).toBeVisible()
  await page.evaluate(()=>localStorage.clear())
  await page.reload()
  await page.locator('#import').setInputFiles({name:'ok.json',mimeType:'application/json',buffer:contents})
  await expect(page.locator('[data-id=openlearn]')).toBeVisible()
  await page.locator('.resume summary').click()
  await page.locator('.resume .group').click()
  await expect(page.locator('#lesson')).toHaveText('Overpass Turbo',{ignoreCase:true})
  await page.locator('.step').first().click()
  await expect(page.locator('#done')).toBeChecked()
})

test('blocked storage, index and detail network retries',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get:()=>{throw Error('disabled')}}))
  await page.route('**/data/index-*.json',r=>r.abort(),{times:1})
  await page.goto('./')
  await expect(page.locator('#notice')).toContainText('Gemmes i denne fane')
  await expect(page.locator('[data-id=openlearn]')).toBeVisible()
  await page.locator('[data-action=retry]').click()
  await expect(page.locator('#filter-category')).toBeEnabled()
  await page.locator('[data-save=openlearn]').click()
  await page.locator('#saved').click()
  await page.route('**/data/details-*.json',r=>r.abort(),{times:1})
  await page.locator('h3 [data-r=openlearn]').click()
  await expect(page.locator('#modalHeading')).toContainText('ikke hentes')
  await page.locator('[data-action=retryDetail]').click()
  await expect(page.locator('#modalHeading')).toHaveText('OpenLearn')
})
test('news only uses real release metadata and handles undated catalogs',async({page})=>{
  await page.route('**/data/index-*.json',async route=>{
    const payload=await (await route.fetch()).json()
    payload.published={}
    return route.fulfill({json:payload})
  },{times:1})
  await page.goto('./?view=news')
  await expect(page.locator('.page-title')).toContainText('endnu ingen udgivelsesdato')
  await page.route('**/data/index-*.json',async route=>{
    const payload=await (await route.fetch()).json()
    payload.published={openlearn:'2025-01-03',qgis:'2025-02-05'}
    return route.fulfill({json:payload})
  },{times:1})
  await page.reload()
  await expect(page.locator('#cards article')).toHaveCount(2)
  expect(await idList(page)).toEqual(['qgis','openlearn'])
})
