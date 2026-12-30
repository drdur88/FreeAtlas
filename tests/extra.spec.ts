import { test,expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { Extras } from '../src/types.ts'
import {AxeBuilder} from '@axe-core/playwright'
const extra:Extras=JSON.parse(readFileSync('extras.json','utf8'))
test.use({viewport:{width:360,height:800},reducedMotion:'reduce'})
test('Licensvisning skelner mellem kommerciel og begrænset brug',async({page})=>{
  for(const [id,copy] of [['otl-2064','tillader kommerciel brug'],['otl-2150','kun adgang til ikke-kommerciel brug']]){
    await page.goto('./?r='+id)
    await page.getByText('Hvad må jeg med materialet?').click()
    await expect(page.locator('#modal')).toContainText(copy)
    await expect(page.locator('#modal')).toContainText('direkte link ikke afprøvet')
  }
})
test('Kilder, frister, breve og alle praktiske råd',async({page,context,baseURL})=>{
  test.setTimeout(155000)
  await context.grantPermissions(['clipboard-write','clipboard-read'],{origin:new URL(baseURL!).origin})
  await page.goto('./?view=rights')
  await expect(page.locator('#list-items>a')).toHaveCount(extra.rights.length)
  await page.locator('#list-search').fill('reklamationsret')
  await expect(page.locator('#list-items>a:visible')).toHaveCount(1)
  await page.locator('#list-items>a:visible').click()
  await page.locator('#letter').fill('Min egen tekst')
  await page.locator('[data-action=letter]').click()
  await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('Min egen tekst')
  for(const [v,items] of [['rights',extra.rights],['tips',extra.tips]] as const){
    const type=v==='rights'?'right':'tip'
    await page.locator(`a[href="?view=${v}"]`).first().click()
    await expect(page.locator('#list-items>a')).toHaveCount(items.length)
    for(const entry of items){
      await page.locator(`#list-items a[href*="${type}=${entry.id}"]`).click()
      await expect(page.locator('#heading')).toHaveText(entry.title)
      const content=page.locator('article.lesson')
      await expect(content.locator('a').first()).toHaveAttribute('href',entry.source)
      if('deadline' in entry){
        await expect(content).toContainText(entry.deadline)
        await expect(content).toContainText(entry.complaint)
        await expect(content.locator('li')).toHaveCount(entry.steps.length)
        if(entry.letter)await expect(page.locator('#letter')).toHaveValue(entry.letter)
      }else await expect(content).toContainText(entry.text)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
      await page.locator('.page-title a').click()
    }
  }
  await page.locator('[data-action=surprise]').click()
  const u=page.url()
  await page.locator('[data-action=surprise]').click()
  expect(page.url()).not.toBe(u)
})
test('11 private valg, alle kommuner, nulstil og genindlæs',async({page,baseURL})=>{
  test.setTimeout(125000)
  const sent:string[]=[]
  page.on('request',req=>{if(!req.url().startsWith(baseURL!))sent.push(req.url())})
  await page.goto('./?view=access')
  await expect(page.locator('[data-profile]')).toHaveCount(11)
  const start=await page.evaluate(()=>JSON.stringify(localStorage))
  for(const p of Object.keys(extra.profiles)){
    await page.locator('#role-'+p).check()
    await expect(page.locator('#cards article').first()).toBeVisible()
    await page.locator('#role-'+p).uncheck()
  }
  await page.locator('#role-ordblind').check()
  await page.locator('#role-lejer').check()
  await expect(page.locator('#role-ordblind')).toBeChecked()
  await expect(page.locator('#municipality option')).toHaveCount(99)
  for(const m of extra.municipalities){
    await page.locator('#municipality').selectOption(m.code)
    await expect(page.locator('.lesson a').first()).toHaveAttribute('href',m.url)
    await expect(page.locator('.lesson')).toContainText(m.name+' Kommune')
    if(m.code==='101')await expect(page.locator('#cards article').first()).toHaveAttribute('data-id','kbh-bytterum')
  }
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(start)
  expect(new URL(page.url()).search).toBe('?view=access')
  expect(sent).toEqual([])
  await page.locator('[data-action=clearProfile]').click()
  await expect(page.locator('#cards')).toHaveCount(0)
  await page.locator('#role-ordblind').check()
  await page.reload()
  await expect(page.locator('#role-ordblind')).not.toBeChecked()
})
test('Opret, gem, flyt, fjern, fortryd, eksportér og importér en liste',async({page})=>{
  await page.goto('./?view=saved')
  await page.locator('#folder-name').fill('Min liste <img>')
  await page.locator('#create-folder').click()
  await expect(page.locator('#catalog img')).toHaveCount(0)
  for(const id of ['gimp','biblo']){
    await page.goto('./?r='+id)
    await page.locator('#folder-picker summary').click()
    await page.locator('#folder-picker button').click()
    await expect(page.locator('#toast')).toContainText('Føjet til mappe')
  }
  await page.goto('./?view=saved')
  await page.locator('.report summary').click()
  await page.locator('[data-folder=up]').click()
  await expect(page.locator('.report [data-r]').first()).toHaveAttribute('data-r','biblo')
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action=download]').click()])
  const contents=readFileSync(await file.path())
  expect(JSON.parse(contents.toString()).folders[0].ids).toEqual(['biblo','gimp'])
  await page.locator('[data-folder=toggle]').first().click()
  await page.locator('[data-folder=delete]').click()
  await page.locator('[data-folder=undo]').click()
  await expect(page.locator('.report [data-r]')).toHaveCount(1)
  await page.locator('#import').setInputFiles({name:'liste.json',mimeType:'application/json',buffer:contents})
  await expect(page.locator('.report [data-r]')).toHaveCount(2)
})
test('Kilde- og adgangsfiltre, guides og små skærme',async({page})=>{
  await page.goto('./')
  await page.locator('#expand').click()
  await page.locator('#filter-terms').selectOption('lokal')
  await expect(page.locator('[data-id=gimp]')).toBeVisible()
  await expect(page.locator('[data-id=advokatvagten]')).toHaveCount(0)
  await page.locator('#filter-proof').selectOption('confirmed')
  await page.locator('#filter-read').selectOption('yes')
  await expect(page.locator('#cards .warning')).toHaveCount(0)
  await page.goto('./?view=guides')
  await page.locator('#list-search').fill('produktbilleder')
  await expect(page.locator('#list-items a:visible').first()).toBeVisible()
  await page.locator('#list-search').clear()
  await expect(page.locator('#list-items a:visible')).toHaveCount(JSON.parse(readFileSync('workflows.json','utf8')).length)
  for(const path of ['rights','tips','access','kits','saved','rights&right=depositum']){
    await page.goto('./?view='+path)
    await expect(page.locator('#heading')).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),path).toBeLessThanOrEqual(360)
    const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
    expect(result.violations.map(v=>v.id),path).toEqual([])
    await page.screenshot({path:'reports/view-'+path.split('&').join('-')+'.png'})
  }
})
