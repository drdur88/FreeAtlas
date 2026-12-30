import {readFileSync} from 'node:fs'
import {expect, test} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import type {Profession, Resource, Workflow} from '../src/types.ts'
const read=<T>(path:string):T=>JSON.parse(readFileSync(path+'.json','utf8'))
const kits=read<Profession[]>('professions')
const guides=read<Workflow[]>('workflows')
const resources=read<Resource[]>('resources')
const counts=(value:boolean|null)=>resources.filter(x=>x.commercial===value).length
const examples=[['yes',true],['no',false],['unknown',null]] as const

test('Alle fag viser de rigtige guider og værktøjer i mobilvisning',async({page})=>{
  test.setTimeout(120000)
  await page.setViewportSize({width:360,height:770})
  await page.goto('./?view=professions')
  await expect(page.locator('.profession')).toHaveCount(kits.length)
  expect(kits.length).toBeGreaterThanOrEqual(50)
  expect(guides.length).toBeGreaterThanOrEqual(300)
  expect(resources.length).toBeGreaterThanOrEqual(5000)
  for(const k of kits){
    await page.locator('a[href="?profession='+k.id+'"]').click()
    await expect(page.locator('#heading')).toHaveText(k.title)
    expect(await page.locator('.kit-guides .group h2').allTextContents()).toEqual(k.guideIds.map(id=>guides.find(g=>g.id===id)!.title))
    expect(await page.locator('#cards article').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-id')))).toEqual(k.resourceIds)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    await page.locator('.page-title a').click()
  }
})
test('Fagområde, fritekst, præcist trin og retur til faget',async({page})=>{
  await page.goto('./?view=professions')
  const k=kits.find(x=>x.id==='key-account-manager')!
  await page.selectOption('#sector',k.sector)
  await expect(page.locator('.profession:visible')).toHaveCount(kits.filter(x=>x.sector===k.sector).length)
  await page.fill('#list-search','key account manager')
  await expect(page.locator('.profession:visible')).toHaveCount(1)
  await page.locator('.profession:visible').click()
  await page.locator('.kit-guides .group').first().click()
  await page.locator('.step').nth(1).click()
  await page.reload()
  await expect(page.locator('.page-title a')).toHaveText(k.title)
  await expect(page.locator('#done')).toHaveValue(k.guideIds[0]+':2')
  await page.locator('.page-title a').click()
  await expect(page.locator('#heading')).toHaveText(k.title)
  await page.goto('./?q=projektleder')
  await expect(page.locator('.guide-hit[href="?profession=projektleder"]')).toBeVisible()
})
test('Erhvervsbrug sorterer særskilt og viser den konkrete kilde til hvert eksempel',async({page})=>{
  for(const [key,value] of examples){
    await page.goto('./?view=business')
    const link=page.locator('a[href="?commercial='+key+'"]')
    await expect(link).toContainText(counts(value).toLocaleString('da-DK'))
    await link.click()
    await expect(page.locator('#heading')).toHaveText(counts(value)+' resultater')
    const first=page.locator('#cards article').first()
    const id=await first.getAttribute('data-id')
    const r=resources.find(r=>r.id===id)!
    expect(r.commercial).toBe(value)
    await first.locator('h3 button').click()
    await expect(page.locator('.use-scope')).toContainText(r.usage.scope)
    await expect(page.locator('.use-scope a')).toHaveAttribute('href',r.usage.source)
  }
})
test('Nye oversigter på smal mobil i mørkt tema',async({page})=>{
  await page.setViewportSize({width:320,height:760})
  await page.emulateMedia({colorScheme:'dark'})
  for(const path of ['?view=business','?view=professions','?profession=projektleder']){
    await page.goto('./'+path)
    await expect(page.locator('h1')).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
    expect(result.violations.map(v=>[v.id,v.nodes[0].target])).toEqual([])
  }
})
