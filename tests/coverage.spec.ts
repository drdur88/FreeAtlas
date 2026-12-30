import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Audit, Collection, Resource, Workflow } from '../src/types.ts'

// Use editorial inputs as the oracle, independently of the generated search index.
const read = <T>(name: string): T => JSON.parse(readFileSync(name + '.json', 'utf8'))
const resources = read<Resource[]>('resources')
const audit = read<Record<string, Audit>>('audit')
const sets = read<Collection[]>('collections')
const guides = read<Workflow[]>('workflows')
const checks = {
  catalog: resources.length,
  details: resources.length,
  collections: sets.length,
  steps: guides.reduce((n, guide) => n + guide.steps.length, 0)
}

test.use({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block' })

for (const [mode, total] of Object.entries(checks)) {
  test(`360 px · ${mode} · ${total} rendered records`, async ({ page, baseURL }) => {
    test.setTimeout(420_000)
    const errors: string[] = []
    const origin = new URL(baseURL!).origin
    page.on('pageerror', err => errors.push(err.message))
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.context().route('**/*', route => {
      const url = route.request().url()
      if (new URL(url).origin === origin) return route.continue()
      errors.push('Unexpected request: ' + url)
      return route.abort()
    })
    await page.goto('./?all=1')
    await expect(page.locator('#filter-category')).toBeEnabled()
    const result = await page.evaluate(async ({ mode, resources, sets, guides, audit }) => {
      const byId = new Map(resources.map(r => [r.id, r]))
      const problems: string[] = []
      const catalog = document.querySelector<HTMLElement>('#catalog')!
      const modal = document.querySelector<HTMLDialogElement>('#modal')!
      const cards = () => [...catalog.querySelectorAll<HTMLElement>('article[data-id]')]
      const text = (node: Element | null) => node?.textContent?.trim()
      const date = new Intl.DateTimeFormat('da-DK', { dateStyle: 'long', timeZone: 'UTC' })
      const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
      const check = (ok: unknown, field: string) => {
        if (!ok) problems.push(location.search + ' ' + field)
      }
      const link = (a: Element | null, url: string) => {
        check(a instanceof HTMLAnchorElement && a.getAttribute('href') === url &&
              a.protocol === 'https:' && a.target === '_blank' &&
              a.relList.contains('noopener') && a.relList.contains('noreferrer'), url)
      }
      const layout = () => {
        const doc = document.documentElement
        check(doc.scrollWidth <= doc.clientWidth, 'page width ' + doc.scrollWidth)
      }
      async function waitFor(ready: () => boolean) {
        const deadline = performance.now() + 5000
        while (!ready()) {
          if (performance.now() > deadline) throw Error('View pending at ' + location.search)
          await new Promise(requestAnimationFrame)
        }
      }
      // Route in the same tab so the browser uses the normal detail-chunk cache.
      async function visit(query: string, ready: () => boolean) {
        history.replaceState(null, '', query)
        if (location.search !== query) throw Error('Navigation throttled at ' + query)
        window.dispatchEvent(new PopStateEvent('popstate'))
        await waitFor(ready)
        layout()
      }
      async function showAll() {
        let more: HTMLButtonElement | null
        while ((more = catalog.querySelector<HTMLButtonElement>('[data-action="more"]'))) {
          const before = cards().length
          more.click()
          await waitFor(() => cards().length > before)
        }
        layout()
        return cards()
      }
      function verifyCard(node: HTMLElement) {
        const r = byId.get(node.dataset.id!)!
        check(text(node.querySelector('h3')) === r.name, r.id + ' name')
        check(text(node.querySelector('.description')) === r.description, r.id + ' description')
        link(node.querySelector('a.open'), r.directUrl)
        for (const attr of ['data-save', 'data-r', 'data-compare']) {
          check(node.querySelector('[' + attr + '="' + r.id + '"]'), r.id + ' ' + attr)
        }
      }

      await document.fonts.ready
      let visited = 0
      if (mode === 'catalog') {
        const all = await showAll()
        check(new Set(all.map(c => c.dataset.id)).size === resources.length, 'unique resources')
        all.forEach(verifyCard)
        visited = all.length
      }
      if (mode === 'details') {
        for (const r of resources) {
          await visit('?r=' + r.id, () => modal.open && !!modal.querySelector('[data-save="' + r.id + '"]'))
          check(text(modal.querySelector('#modalHeading')) === r.name, 'name')
          check(text(modal.querySelector('.lead')) === r.description, 'description')
          check(modal.querySelector('.conditions')?.textContent?.includes(r.limitations), 'limitations')
          check(modal.textContent?.includes(r.value), 'value')
          check(modal.querySelector('.use-scope')?.textContent?.includes(r.usage.scope), 'commercial scope')
          link(modal.querySelector('.use-scope a'),r.usage.source)
          check(modal.textContent?.includes(date.format(new Date(r.verification.checkedAt))), 'source date')
          check(modal.textContent?.includes(date.format(new Date(r.verification.link.checkedAt))), 'link date')
          check((r.paidAlternatives ?? []).every(name => modal.textContent?.includes(name)), 'alternatives')
          const facts = new Map([...modal.querySelectorAll('dt')].map(dt => [text(dt), text(dt.nextElementSibling)]))
          for (const [label, value] of Object.entries({
            'Kræver login': r.login, 'Kræver betalingskort': r.creditCard,
            'Kommerciel brug': r.commercial, 'API': r.api, 'Offline': r.offline, 'Download': r.download
          })) check(facts.get(label) === (value === null ? 'Ikke oplyst' : value ? 'Ja' : 'Nej'), label)
          check(same([...modal.querySelectorAll('ul li')].map(text), r.useCases), 'three examples')
          link(modal.querySelector('a.primary'), r.directUrl)
          const sources = [...modal.querySelectorAll('ol a')]
          check(sources.length === r.sources.length, 'number of sources')
          r.sources.forEach((url, i) => link(sources[i], url))
          const review = audit[r.id]?.manual
          if (review) {
            check(modal.textContent?.includes('Manuel linkkontrol'), 'manual review heading')
            check(modal.textContent?.includes(review.note), 'review note')
            check(modal.textContent?.includes(date.format(new Date(review.checkedAt))), 'review date')
            link([...modal.querySelectorAll('a')].find(a => text(a)?.startsWith('Kilde til linkkontrollen')) ?? null, review.source)
          }
          const related = [...modal.querySelectorAll<HTMLElement>('[data-r]')].map(b => b.dataset.r)
          check(same(related, r.related), 'related IDs')
          const draft = modal.querySelector<HTMLTextAreaElement>('#draft')?.value ?? ''
          check([r.name, r.id, r.directUrl].every(item => draft.includes(item)), 'report')
          if (['unconfirmed', 'app_shell'].includes(r.verification.link.status)) {
            const warning = modal.querySelectorAll('.warning a')
            link(warning[0], r.directUrl)
            link(warning[1], r.sources[0])
          }
          const rect = modal.getBoundingClientRect()
          check(rect.left >= 0 && rect.right <= innerWidth && modal.clientWidth > 0 &&
                modal.scrollWidth <= modal.clientWidth, 'dialog width ' + modal.scrollWidth + '/' + modal.clientWidth)
          visited++
        }
      }
      if (mode === 'collections') {
        await visit('?view=sets', () => !!catalog.querySelector('a[href^="?set="]'))
        const links = [...catalog.querySelectorAll('a[href^="?set="]')].map(a => a.getAttribute('href'))
        check(same(links, sets.map(s => '?set=' + s.id)), 'editorial order')
        for (const s of sets) {
          await visit('?set=' + s.id, () => text(catalog.querySelector('h1')) === s.title)
          check(catalog.textContent?.includes(s.summary), 'summary')
          const items = await showAll()
          check(same(items.map(c => c.dataset.id), s.resourceIds), 'resource order')
          items.forEach(verifyCard)
          visited++
        }
      }
      if (mode === 'steps') {
        await visit('?view=guides', () => !!catalog.querySelector('a[href^="?guide="]'))
        const titles = [...catalog.querySelectorAll('a[href^="?guide="] h2')].map(text)
        check(same(titles, guides.map(g => g.title)), 'guide order')
        for (const g of guides) {
          for (const step of g.steps) {
            const r = byId.get(step.resourceId)!
            const query = '?guide=' + g.id + '&step=' + step.step
            await visit(query, () => catalog.querySelector<HTMLInputElement>('#done')?.value === g.id + ':' + step.step)
            check(text(catalog.querySelector('h1')) === g.title, 'title')
            check(text(catalog.querySelector('#lesson')) === r.name, 'step title')
            check(catalog.querySelector('[aria-current="step"]')?.getAttribute('href') === query, 'active step')
            check([g.outcome, ...g.skills, ...g.formats, step.action].every(s => catalog.textContent?.includes(s)), 'instructions')
            check(catalog.querySelector('.lesson [data-r="' + r.id + '"]'), 'resource ID')
            link(catalog.querySelector('.lesson a.primary'), r.directUrl)
            visited++
          }
        }
      }
      return { visited, problems }
    }, { mode, resources, sets, guides, audit })
    expect(result.visited).toBe(total)
    expect(errors).toEqual([])
    expect(result.problems).toEqual([])
  })
}
