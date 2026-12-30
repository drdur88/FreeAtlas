import { test, expect, type Page } from '@playwright/test'

const index = '**/data/index-*.json'
const details = '**/data/details-*.json'
const controls = '#filter-category'

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' })
test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([])
})

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
}

test('Dansk sortering bevarer søgning, browserhistorik og delbart link', async ({ page }) => {
  await page.goto('./?all=1')
  await expect(page.locator(controls)).toBeEnabled()
  const sort = page.locator('#sort-results')
  const names = page.locator('#cards h3 [data-r]')
  const compare = new Intl.Collator('da', { numeric: true, sensitivity: 'base' }).compare
  const ordered = async (direction: 1 | -1) => {
    const rows = await names.allTextContents()
    expect(rows.length).toBeGreaterThan(1)
    expect(rows).toEqual([...rows].sort((a,b) => direction * compare(a,b)))
    return rows
  }

  await sort.selectOption('az')
  await expect(sort).toBeFocused()
  const first = await ordered(1)
  await sort.selectOption('za')
  expect(await ordered(-1)).not.toEqual(first)
  await page.goBack()
  await expect(sort).toHaveValue('az')
  expect(await names.allTextContents()).toEqual(first)
  await page.locator('#query').fill('offline')
  await sort.selectOption('za')
  const filtered = await ordered(-1)
  const params = new URL(page.url()).searchParams
  expect(params.get('sort')).toBe('za')
  expect(params.get('q')).toBe('offline')
  await page.reload()
  await expect(sort).toHaveValue('za')
  await expect(page.locator('#query')).toHaveValue('offline')
  expect(await names.allTextContents()).toEqual(filtered)
  await sort.selectOption('')
  expect(new URL(page.url()).searchParams.has('sort')).toBe(false)
})

test('Tilbage fra et guidetrin gendanner søgetekst og synlige guides', async ({ page }) => {
  await page.goto('./?view=guides')
  const input = page.locator('#list-search')
  const links = page.locator('#list-items>a:visible')
  const titles = () => links.locator('h2').allTextContents()
  await input.fill('produktbilleder')
  await expect(links.first()).toBeVisible()
  const before = await titles()
  const count = await page.locator('#list-total').innerText()
  await links.first().click()
  await expect(page.locator('#done')).toBeVisible()
  await page.goBack()
  await expect(input).toHaveValue('produktbilleder')
  await expect(page.locator('#list-total')).toHaveText(count)
  expect(await titles()).toEqual(before)
  await input.clear()
  expect(await links.count()).toBeGreaterThan(before.length)
})

test('Mappevalget forbliver åbent med tastaturfokus og gemmer sidste valg', async ({ page }) => {
  await page.goto('./?view=saved')
  await page.locator('#folder-name').fill('Værktøjer')
  await page.locator('#create-folder').click()
  await expect(page.locator('[data-folder-index] summary')).toContainText('Værktøjer')
  await page.goto('./?r=blender')
  const picker = page.locator('#folder-picker')
  const toggle = picker.getByRole('button', { name: 'Værktøjer' })
  await picker.locator('summary').click()
  await toggle.focus()
  for (const pressed of [true,false,true]) {
    await page.keyboard.press('Space')
    await expect(picker).toHaveJSProperty('open', true)
    await expect(toggle).toHaveAttribute('aria-pressed', String(pressed))
    await expect(toggle).toBeFocused()
  }
  await page.reload()
  await picker.locator('summary').click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
})

test('En søgning skrevet under langsom indlæsning anvendes, når kataloget er klar', async ({ page }) => {
  let resume!: () => void
  const pending = new Promise<void>(resolve => { resume = resolve })
  await page.route(index, async route => {
    await pending
    await route.continue()
  }, { times: 1 })
  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' })
    await expect(page.locator(controls)).toBeDisabled()
    await page.locator('#query').fill('Blender')
    await expect(page.locator('#catalog [role=status]')).toBeVisible()
  } finally { resume() }
  await expect(page.locator(controls)).toBeEnabled()
  await expect(page.locator('#query')).toHaveValue('Blender')
  await expect(page.locator('#cards article').first()).toHaveAttribute('data-id','blender')
})

for (const fault of [404, 429, 500, 'offline', 'empty', 'missing-field'] as const) {
  test('Katalogfejl ' + fault + ' viser reserveudvalg og håndterer gentagne klik på Prøv igen', async ({ page }) => {
    let calls = 0
    await page.route(index, async route => {
      if (++calls > 1) return route.continue()
      if (fault === 'offline') return route.abort('internetdisconnected')
      if (typeof fault === 'number') return route.fulfill({ status: fault, body: '' })
      const data = await (await route.fetch()).json()
      if (fault === 'empty') data.entries = []
      else delete data.entries[0].name
      await route.fulfill({ json: data })
    })
    await page.goto('./')
    const retry = page.locator('#notice [data-action=retry]')
    await expect(retry).toBeVisible()
    await expect(page.locator(controls)).toBeDisabled()
    await expect(page.locator('#cards article .open').first()).toHaveAttribute('href', /^https:\/\//)
    expect(calls).toBe(1)
    // Dispatch in a single task, guaranteeing all clicks precede the network response.
    await retry.evaluate((button: HTMLButtonElement) => {
      for (let i=0; i<5; i++) button.click()
    })
    await expect(page.locator(controls)).toBeEnabled()
    await expect(retry).toHaveCount(0)
    expect(calls).toBe(2)
    await page.locator('#query').fill('Blender')
    await expect(page.locator('#cards article').first()).toHaveAttribute('data-id','blender')
  })
}

test('Et mangelfuldt detaljesvar kan hentes igen fra samme link', async ({ page }) => {
  await page.route(details, async route => {
    const rows = await (await route.fetch()).json()
    for (const row of rows) delete row.verification
    await route.fulfill({ json: rows })
  }, { times: 1 })
  await page.goto('./?r=blender')
  await page.locator('#modal [data-action=retryDetail]').click()
  await expect(page.locator('#modalHeading')).toHaveText('Blender')
  await expect(page.locator('#modal a.primary')).toHaveAttribute('href', /^https:\/\//)
  expect(new URL(page.url()).searchParams.get('r')).toBe('blender')
})

test('Lange og ugyldige links gengives sikkert ved skift mellem smalle og brede skærme', async ({ page }) => {
  const text = '<mark>' + 'qzxv'.repeat(220) + '</mark>'
  await page.goto('./?category=ukendt&sort=ukendt&q=' + encodeURIComponent(text))
  await expect(page.locator('#catalog .empty')).toContainText(text)
  await expect(page.locator('#catalog mark')).toHaveCount(0)
  await expect(page.locator(controls)).toHaveValue('')
  await expect(page.locator('#sort-results')).toHaveValue('')
  for (const width of [320, 1024, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await fits(page)
  }
  await page.goto('./?r=ukendt-ressource-987654')
  await expect(page.locator('#modalHeading')).toContainText('ikke fundet')
  await expect(page.locator('#modal a.primary')).toHaveCount(0)
  await page.locator('#close').click()
  await expect(page.locator('#query')).toBeVisible()
})

test('Reserveudvalget må ikke tælle som fund for en søgning',async({page})=>{
  await page.route(index,r=>r.abort(),{times:1})
  await page.goto('./?q=Blender')
  await expect(page.locator('#heading')).toHaveText('Udvalgte ressourcer')
  await expect(page.locator('#random')).toHaveCount(0)
  await page.locator('[data-action=retry]').click()
  await expect(page.locator('#cards article').first()).toHaveAttribute('data-id','blender')
})

test('Et delt link til en værktøjskasse bevarer vejen tilbage',async({page})=>{
  await page.goto('./?view=kits')
  await page.locator('a.group').first().click()
  await page.reload()
  await page.locator('.page-title a[href="?view=kits"]').click()
  await expect(page.locator('#heading')).toHaveText('Værktøjskasser')
})

test('På en smal skærm bliver det valgte filter i billedet',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await page.goto('./?all=1')
  await page.locator('#expand').click()
  const field=page.locator('#filter-read')
  await field.selectOption('yes')
  await expect(field).toBeFocused()
  await expect(field).toBeInViewport({ratio:1})
  await page.locator('#advanced [data-action=filters]').click()
  await expect(page.locator('#expand')).toBeFocused()
  await expect(page.locator('#expand')).toBeInViewport({ratio:1})
})

test('Loginvilkår for tre værktøjer kan læses uden sidelæns rulning',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await page.goto('./?compare=gimp,photopea,rawgraphs')
  const summary=page.locator('.login-overview')
  await expect(summary).toBeVisible()
  await expect(summary.locator('dt')).toHaveCount(3)
  const expected=await page.locator('tbody tr').filter({hasText:'Kræver login'}).locator('td').allTextContents()
  await expect(summary.locator('dd')).toHaveText(expected)
  await fits(page)
  await page.setViewportSize({width:1280,height:800})
  await expect(summary).toBeHidden()
})

test('Søgning og detaljer virker, selv om forsideillustrationen mangler', async ({ page }) => {
  await page.route('**/assets/*.svg', route => route.fulfill({ status: 404, body: '' }))
  await page.goto('./')
  await expect(page.locator('.atlas')).toHaveJSProperty('naturalWidth', 0)
  await expect(page.locator(controls)).toBeEnabled()
  await page.locator('#query').fill('Blender')
  await page.locator('#cards h3 [data-r=blender]').click()
  await expect(page.locator('#modalHeading')).toHaveText('Blender')
  await fits(page)
})
