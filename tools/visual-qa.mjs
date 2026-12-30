// node tools/visual-qa.mjs before http://127.0.0.1:4180/FreeAtlas/
// node tools/visual-qa.mjs after http://127.0.0.1:4180/FreeAtlas/
// node tools/visual-qa.mjs live https://example.github.io/FreeAtlas/ chromium,firefox,webkit --smoke
import { chromium, firefox, webkit } from '@playwright/test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'

const [stage='after', base='http://127.0.0.1:4180/FreeAtlas/', engines=stage==='before'?'chromium':'chromium,firefox,webkit'] = process.argv.slice(2).filter(arg=>arg!=='--smoke')
if(!['before','after','live'].includes(stage) || !/^https?:$/.test(new URL(base).protocol)) throw Error('Expected before, after or live and site URL')
if(!/^(chromium|firefox|webkit)(,(chromium|firefox|webkit))*$/.test(engines)) throw Error('Unknown browser engine')
const smokeOnly=process.argv.includes('--smoke')
const dest = 'reports/redesign/'+(smokeOnly?'visual-smoke-'+stage:stage)
mkdirSync(dest, {recursive:true})
const routes = [
  ['home','','#filter-category:enabled'],
  ['results','?q=animationsfilm','.guide-hit'],
  ['filters','?q=animationsfilm','.guide-hit','#expand'],
  ['details','?r=blender','#modal .conditions'],
  ['compare','?compare=gimp,photopea,rawgraphs','#modal table'],
  ['sets','?view=sets','.group'],
  ['kits','?view=kits','#heading'],
  ['guides','?view=guides','.group'],
  ['step','?guide=lav-en-animationsfilm-i-3d&step=2','#done'],
  ['rights','?view=rights','#list-search'],
  ['right','?view=rights&right=depositum','article.lesson'],
  ['tips','?view=tips','#list-search'],
  ['access','?view=access','#municipality'],
  ['saved','?view=saved','.empty'],
  ['news','?view=news','#heading'],
  ['empty','?q=ingenfundetxyz9876789','.empty']
]
const log = {stage, base, browsers:{}, cases:[], journeys:[], failures:[]}
function failure(scope, message) {
  log.failures.push({scope,message})
  console.error(scope,message)
}
function record() { writeFileSync(dest+'/summary.json', JSON.stringify(log,null,2)+'\n') }
async function openPage(browser, width, height, engine, touch=false) {
  const page = await browser.newPage({ viewport:{width,height}, hasTouch:touch, locale:'da-DK', colorScheme:'light', reducedMotion:'reduce' })
  page.setDefaultTimeout(15500)
  const tag=engine+' '+width
  page.on('pageerror',err=>failure(tag,err.message))
  page.on('console',m=>{ if(m.type()==='error')failure(tag,m.text()) })
  page.on('response',res=>{if(res.status()>=400)failure(tag,res.status()+' '+res.url())})
  page.on('requestfailed',req=>{
    const reason=req.failure()?.errorText??'failed request'
    if(!/aborted|cancelled|NS_BINDING_ABORTED/i.test(reason))failure(tag,reason+' '+req.url())
  })
  return page
}
async function capture(page, label, screenshot=true) {
  const result = await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const root = document.documentElement
    const excess = root.scrollWidth-root.clientWidth
    const modal = document.querySelector('dialog[open]')
    const dialogExcess = modal ? modal.scrollWidth-modal.clientWidth : 0
    const images = Array.from(document.images).filter(i=>i.complete && !i.naturalWidth).map(i=>i.src)
    return {width:innerWidth,height:innerHeight,excess,dialogExcess,images}
  })
  if(result.excess>0 || result.dialogExcess>0 || result.images.length)failure(label,JSON.stringify(result))
  const viewport=page.viewportSize()
  if(result.width!==viewport.width || result.height!==viewport.height)failure(label,'Unexpected viewport '+result.width+'×'+result.height)
  if(screenshot)await page.screenshot({path:dest+'/'+label+'.png',animations:'disabled'})
  log.cases.push({label,...result,screenshot})
}
async function views(browser,width,height) {
  const page=await openPage(browser,width,height,'chromium',width<600)
  for(const [name,query,ready,open] of routes){
    const label=name+'-'+width
    try {
      await page.goto(base+query)
      await page.locator(ready).first().waitFor({state:'visible'})
      if(open)await page.locator(open).click()
      await capture(page,label)
    } catch (e) { failure(label,e.message) }
    record()
  }
  await page.close()
}
// Resize an already rendered route to model rotating a tablet or dragging the window.
// Capture every requested width on the homepage. On other routes measure the DOM
// at the same widths without transferring another hundred full-size bitmaps.
const sizes = [[320,568],[375,812],[430,932],[768,1024],[1024,768],[1280,800],[1920,1080],[2560,1440],[3840,2160]]
async function matrix(browser) {
  const page=await openPage(browser,320,568,'chromium')
  try {
    for(const [name,query,ready,open] of routes){
      try {
        await page.setViewportSize({width:320,height:568})
        await page.goto(base+query)
        await page.locator(ready).first().waitFor({state:'visible'})
        if(open)await page.locator(open).click()
        for(const [width,height] of sizes){
          await page.setViewportSize({width,height})
          await capture(page,name+'-'+width,name==='home'||(width===320&&['details','compare','filters'].includes(name)))
        }
      } catch(e) { failure(name+' matrix',e.message) }
      record()
    }
  } finally { await page.close() }
}

async function journey(browser,engine,width,height) {
  const touch=width<600
  const label=engine+'-'+width
  const page=await openPage(browser,width,height,engine,touch)
  const activate=async selector=>{
    const button=page.locator(selector).first()
    if(touch)await button.tap()
    else await button.click()
  }
  const visible=selector=>page.locator(selector).first().waitFor({state:'visible'})
  try {
    await page.goto(base)
    await visible('#filter-category:enabled')
    await capture(page,label+'-home')
    // Search, expand filters, open and save an item, restore via browser history.
    await page.locator('#query').fill('Blender')
    await activate('#expand')
    await page.locator('#filter-login').selectOption('no')
    await activate('#cards [data-r="blender"]')
    await visible('#modal .conditions')
    await activate('#modal [data-save="blender"]')
    await visible('#modal [data-save="blender"][aria-pressed=true]')
    await capture(page,label+'-saved-modal')
    await page.goBack()
    await page.locator('#modal').waitFor({state:'hidden'})
    assert.equal(await page.locator('#query').inputValue(),'Blender')
    assert.equal(await page.locator('#filter-login').inputValue(),'no')
    await page.goForward()
    await visible('#modal .conditions')
    await page.reload()
    await visible('#modal [data-save=blender][aria-pressed=true]')
    await activate('#close')
    await page.locator('#modal').waitFor({state:'hidden'})
    await activate('#saved')
    await visible('#cards [data-id="blender"]')
    await page.reload()
    await visible('#cards [data-id="blender"]')
    await capture(page,label+'-saved')
    await page.goto(base+'?view=rights')
    await page.locator('#list-search').fill('reklamationsret')
    await activate('#list-items>a:visible')
    await visible('#letter')
    await page.locator('#letter').fill('Et udkast')
    assert.equal(await page.locator('#letter').inputValue(),'Et udkast')
    await page.goto(base+'?guide=lav-en-animationsfilm-i-3d&step=2')
    await visible('#done')
    await page.locator('#done').check()
    await page.reload()
    assert.equal(await page.locator('#done').isChecked(),true)
    await page.goto(base+'?compare=gimp,photopea')
    await visible('#modal table')
    await capture(page,label+'-compare')
    log.journeys.push({engine,width,height,touch,passed:true})
  } catch(e) {
    failure(label,e.message)
    log.journeys.push({engine,width,height,touch,passed:false})
    await page.screenshot({path:dest+'/'+label+'-failed.png'}).catch(()=>{})
  } finally { await page.close();record() }
}
for(const engine of engines.split(',')){
  const launcher = {chromium,firefox,webkit}[engine]
  let browser
  try {
    browser=await launcher.launch(engine==='chromium' && process.platform==='win32'?{channel:'chrome'}:{})
    log.browsers[engine]=browser.version()
    if(engine==='chromium' && !smokeOnly) {
      await Promise.all([views(browser,1440,960),views(browser,390,844)])
      if(stage!=='before')await matrix(browser)
    }
    if(stage!=='before'||smokeOnly)await Promise.all([journey(browser,engine,1280,800),journey(browser,engine,390,844)])
  } catch(e){failure(engine,e.message)}
  finally {await browser?.close();record()}
}
if(stage!=='before' && !smokeOnly && log.browsers.chromium && existsSync('reports/redesign/before/summary.json')){
  // The comparison report uses relative, local files only. No inline scripts.
  const matching=log.cases.filter(c=>c.screenshot&&existsSync('reports/redesign/before/'+c.label+'.png'))
  const pairs=matching.map(({label})=>`<section><h2>${label}</h2><div>
    <figure><figcaption>Før</figcaption><a href="../before/${label}.png"><img loading="lazy" alt="${label} før" src="../before/${label}.png"></a></figure>
    <figure><figcaption>Efter</figcaption><a href="${label}.png"><img loading="lazy" alt="${label} efter" src="${label}.png"></a></figure>
  </div></section>`)
  writeFileSync(dest+'/comparison.html',`<!doctype html><html lang="da"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>FreeAtlas · Før og efter</title>
    <style>body{font:1rem system-ui;margin:2vw}div{display:flex;gap:2vw;flex-wrap:wrap}figure{margin:0;flex:1;min-width:min(19rem,100%)}img{max-width:100%;margin-block:1rem}</style>
    <h1>FreeAtlas · Før og efter</h1><p>Vælg et billede for at se det i fuld størrelse.</p>${pairs.join('\n')}</html>`)
}
console.log(dest,log.browsers,log.cases.length,'checks,',log.journeys.length,'journeys,',log.failures.length,'errors')
if(log.failures.length)process.exitCode=1
