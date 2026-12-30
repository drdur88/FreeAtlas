import {test, expect, type Page} from '@playwright/test'
import {AxeBuilder} from '@axe-core/playwright'

async function fits(page:Page){
  const extra=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)
  expect(extra).toBeLessThanOrEqual(0)
}
test('layouts, light + dark, zoom and reduced motion',async({page})=>{
  test.setTimeout(120000)
  const errors:string[]=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('./')
  await expect(page.locator('#filter-category')).toBeEnabled()
  await page.evaluate(()=>document.fonts.ready)
  for(const width of [1440,390,360,768,1280,320]){
    await page.setViewportSize({width,height:1000})
    for(const mode of ['light','dark'] as const){
      await page.emulateMedia({colorScheme:mode})
      await expect(page.locator('html')).toHaveAttribute('data-theme',mode)
      await fits(page)
      await page.screenshot({path:`reports/${mode}-${width}.png`})
    }
  }
  await page.setViewportSize({width:1280,height:960})
  await page.evaluate(()=>document.documentElement.style.zoom='2')
  await fits(page)
  await page.screenshot({path:'reports/zoom.png'})
  await page.evaluate(()=>document.documentElement.style.zoom='1')
  await page.setViewportSize({width:360,height:800})
  await page.locator('#theme').selectOption('light')
  await page.locator('#query').fill('kort over ladestandere')
  await page.locator('#expand').click()
  await fits(page)
  await page.screenshot({path:'reports/filters.png',fullPage:true})
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
  await expect(page.locator('.guide-hit').first()).toBeVisible()
  await page.locator('.guide-hit').first().click()
  await fits(page)
  await page.screenshot({path:'reports/guide.png',fullPage:true})
  await page.goto('./?compare=gimp,photopea,rawgraphs')
  await expect(page.locator('table')).toBeVisible()
  await fits(page)
  expect(await page.locator('#modal').evaluate(d=>d.scrollWidth<=d.clientWidth)).toBe(true)
  await page.screenshot({path:'reports/mobile-table.png'})
  expect(errors).toEqual([])
})

for(const mode of ['light','dark'] as const){
  test(`axe WCAG A/AA ${mode}`,async({page})=>{
    test.setTimeout(180000)
    await page.emulateMedia({colorScheme:mode})
    await page.setViewportSize({width:mode==='dark'?390:1280,height:960})
    const errors:unknown[]=[]
    for(const [route,ready] of [
      ['','#filter-category:enabled'],['?q=animationsfilm','.guide-hit'],['?r=blender','#modal .conditions'],
      ['?view=sets','.group'],['?view=guides','.group'],['?view=saved','.empty'],['?view=news','#heading'],
      ['?guide=lav-en-animationsfilm-i-3d&step=2','#done'],['?compare=gimp,photopea','table']
    ]){
      await page.goto('./'+route)
      await page.locator(ready).first().waitFor()
      // Text and controls must stay legible throughout the entrance animation.
      if(route.startsWith('?r=')||route.startsWith('?compare=')){
        const opaque=await page.locator('dialog[open]').evaluate(dialog=>
          getComputedStyle(dialog).opacity==='1'&&dialog.getAnimations().every(animation=>
            !(animation.effect instanceof KeyframeEffect)||animation.effect.getKeyframes().every(frame=>
              frame.opacity===undefined||Number(frame.opacity)===1)))
        expect(opaque).toBe(true)
      }
      if(route.startsWith('?q'))await page.locator('#expand').click()
      const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
      for(const rule of audit.violations)errors.push([route,rule.id,rule.nodes.slice(0,2).map(n=>[n.target,n.failureSummary])])
    }
    expect(errors).toEqual([])
  })
}
