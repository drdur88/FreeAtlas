import type { Card, Category, SearchEntry, Workflow } from './types.ts'

export type Filters = Partial<Record<
  'category' | 'subcategory' | 'access' | 'login' | 'creditCard' | 'commercial' |
  'lang' | 'difficulty' | 'platform' | 'api' | 'offline' | 'download' | 'kind' | 'hideCode' | 'terms' | 'proof' | 'hideTables' | 'read',
  string
>>

const intents: [keyof Filters, string, RegExp][] = [
  ['terms','uden-vandmaerke',/\b(?:uden vandmærke|without watermark)\b/gi],
  ['terms','lokal',/\b(?:lokal behandling|lokalt\s+p(?:å|aa)\s+min\s+computer|uden upload)\b/gi],
  ['commercial','yes',/\b(?:til (?:min )?virksomhed|til erhverv|til kommerciel brug|for commercial use)\b/gi],
  ['login', 'no', /\b(?:(?:uden|ingen|no|without)\s+(?:(?:en|an?|at)\s+)?(?:log[ -]?in|logge ind|sign[ -]?(?:up|in)|konto|account|bruger|registrering|tilmelding|registration))\b/gi],
  ['creditCard', 'no', /\b(?:(?:uden|intet|no|without)\s+(?:(?:et|a)\s+)?(?:betalingskort|kreditkort|credit[ -]?card|payment card))\b/gi],
  ['offline', 'yes', /\b(?:offline|(?:uden|without) internet(?:forbindelse)?)\b/gi],
]

// Keep the original query in the UI and URL. onlyKey removes just one intent
// when the corresponding filter chip is dismissed.
export function parseQuery(q: string, onlyKey?: keyof Filters) {
  const filters: Filters = {}
  let text = q
  // These names contain a search operator as part of the actual title.
  if (/^.+ til erhverv · \S+$/i.test(q.trim()) || /^(offline gpx|osm dashboard \(offline\))$/i.test(q.trim()))return {text:q.trim(),filters}
  for (const [key, value, pattern] of intents) {
    if ((onlyKey && key !== onlyKey)||filters[key]) continue
    text = text.replace(pattern, () => {
      filters[key] = value
      return ' '
    })
  }
  return { text: text.trim().replace(/\s+/g, ' '), filters }
}

const booleanFields = ['login', 'creditCard', 'commercial', 'api', 'offline', 'download'] as const

export function matches(card: Card, filters: Filters): boolean {
  if (filters.category && card.category !== filters.category) return false
  if (filters.subcategory && card.subcategory !== filters.subcategory) return false
  if (filters.kind && card.kind !== filters.kind) return false
  if (filters.hideCode === 'yes' && card.kind === 'software_package') return false
  if (filters.hideTables && card.category === 'tal') return false
  if (filters.read && !['readable','web_read'].includes(card.status)) return false
  if (filters.terms && !card.tags?.includes(filters.terms)) return false
  if (filters.proof && (filters.proof==='confirmed'?!['publisher','registry'].includes(card.proof??''):card.proof!==filters.proof))return false
  if (filters.difficulty && card.difficulty !== filters.difficulty) return false
  if (filters.access && !card.access.some(code => code === filters.access)) return false
  if (filters.platform && !card.platforms?.includes(filters.platform)) return false
  if (filters.lang && !card.languages?.includes(filters.lang)) return false
  for (const key of booleanFields) {
    const value = filters[key]
    if (!value) continue
    if (key==='commercial' && value==='unknown') {
      if(card.commercial!==null)return false
      continue
    }
    if (value !== 'yes' && value !== 'no') return false
    if (card[key] !== (value === 'yes')) return false
  }
  return true
}

function normalize(text: string): string {
  let value = text.toLowerCase()
  // Most package names and tags are already plain words.
  if (/^[a-z0-9+]+$/.test(value)) return value
  value = value.normalize('NFKC').replace(/\bself[- ]hosting\b/g, 'selfhosting')
    .replace(/[åæø]/g, letter => letter === 'å' ? 'aa' : letter === 'æ' ? 'ae' : 'oe')
    .normalize('NFD').replace(/[\p{M}’']/gu, '').replace(/[^\p{L}\d+]+/gu, ' ').trim()
  if (!value.includes(' ')) return value
  return value
    .replace(/\b(?:(?:uden|ingen) (?:kode|at (?:kode|programmere))|(?:no|without) (?:code|coding))\b/g, 'nocode')
    .replace(/\b(?:animated (?:movies?|films?)|animation film)\b/g, 'animationsfilm')
}

const stop = new Set(normalize(`
  jeg vil gerne gøre finde find mig en et i til på at lave lav kan man gratis for
  over af med og om lære lær analysere analyser producere producer min mit egen
  har som der de eller det du din den hvordan et alternativ alternativer erstatning
  skal brug bruge ønsker søger efter værktøj værktøjer
  the free a an with how do i want to my need make create alternative alternatives for of tool tools
`).split(' '))

// Keep expansions local to these concepts. Broad category words have much less
// weight than a real task from a resource's own description or tags.
const aliases = new Map<string, string[]>()
for (const group of [
  'lydbog lydbøger audiobook audiobooks', 'lån låne låner udlån', 'stream streame streaming',
  'bibliotek biblioteket bibliotekskort folkebibliotek','reklamationsret reklamation reklamere',
  'fortrydelsesret fortryde returret','ordblind ordblinde ordblindhed dysleksi',
  'retshjælp advokatvagt advokatvagten','gældsrådgivning gældshjælp gæld',
  'persondata gdpr databeskyttelse','depositum indskud','huslejenævn huslejenævnet',
  'boligstøtte boligsikring','studierabat studierabatter studenterrabat','english engelsk',
  'lydfil lydfiler audiofil','transskribere transskriber transskription',
  'ladestander ladestandere ladestation ladestationer chargingstation chargingstations',
  'kort kortlægning verdenskort map maps mapping', 'stjerner astronomy astronomi',
  'astrofysik astrophysics', 'satellitbillede satellitbilleder satelliteimagery',
  'verdensøkonomi verdensøkonomien worldeconomy', 'økonomi economics',
  'graf grafer diagram diagrammer chart charts graph plot', 'visualisering visualization',
  'regneark spreadsheet spreadsheets excel', 'statistik statistics', 'statistikprogram spss',
  'dataanalyse dataanalysis', 'tegneprogram tegning digitalpainting drawing',
  'træn træne træning train training modeltræning', 'model modeller models',
  'ai kunstigintelligens artificialintelligence', 'ml maskinlæring machinelearning',
  'scikit sklearn', 'tensorflow tf', 'pytorch torch',
  'xai forklarlig explainability explainable', 'kode code programmering programming',
  'videoediting videoredigering filmredigering videoklipning', 'film movie movies',
  'animationsfilm animation animer', 'lyd audio lydredigering audioediting',
  'fotoredigering billedredigering photoediting photoeditor billedprogram',
  'rediger redigere redigering edit editor editing', 'foto fotos photo photos billede billeder image images',
  'bøger bog books book', 'ebøger ebooks', 'historie history', 'oversæt oversættelse translate translation',
  'artikler forskningsartikler articles papers', 'forskning research', 'sprog language languages',
  'hjemmeside webside website webdesign', 'design grafik graphics', 'skrifttype skrifttyper font fonts',
  'klima climate', 'datasæt dataset datasets', 'noter notes', 'job jobs karriere career',
]) {
  const words = normalize(group).split(' ')
  for (const word of words) aliases.set(word, words)
}

// Only expand whole software requests. "Word" in a book title and "Excel"
// in a course search should still be matched as ordinary words.
const officeIntents: [RegExp, string[]][] = [
  [/^(?:word|tekstbehandling|tekstbehandlingsprogram|word processor)$/, ['kde-calligra-words']],
  [/^(?:excel|regnearksprogram)$/, ['kde-calligra-sheets']],
  [/^(?:power ?point|praesentationsprogram)$/, ['marp', 'pitch', 'kde-calligra-stage']],
  [/^(?:office(?: 365)?|microsoft 365|kontorpakke)$/, []],
]

// At most one insertion, deletion, substitution or adjacent transposition.
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false
  let i = 0
  while (a[i] === b[i]) i++
  if (a.length !== b.length) return a.length > b.length
    ? a.slice(i + 1) === b.slice(i)
    : b.slice(i + 1) === a.slice(i)
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

// One implementation serves the synchronous CLI and the interruptible browser
// loader. The unfinished index stays private until all cards and guides exist.
function* buildSearch(entries: SearchEntry[], guides: Workflow[], categories: Category[]) {
  // Document numbers 0..entries.length-1 are cards, followed by guides.
  const index = new Map<string, Map<number, number>>()
  const titles: string[] = []
  const byId = new Map<string, SearchEntry>()
  const exactNames = new Map<string, SearchEntry>()
  const topics = new Map(categories.flatMap(category =>
    category.subcategories.map(sub => [sub.id, [category.name, sub.name]] as const)))
  const tokens = new Map<string, string[]>()
  const add = (doc: number, weight: number, fields: readonly string[], title?: string) => {
    for (const field of fields) {
      let words = tokens.get(field)
      if (!words) {
        words = (title ?? normalize(field)).split(' ')
        if (words.length > 1) {
          const compound = words.join('')
          if (aliases.has(compound)) words.push(compound)
        }
        tokens.set(field, words)
      }
      for (const word of words) {
        if (!word || stop.has(word)) continue
        let hits = index.get(word)
        if (!hits) index.set(word, hits = new Map())
        if ((hits.get(doc) ?? 0) < weight) hits.set(doc, weight)
      }
    }
  }
  for (const [doc, card] of entries.entries()) {
    byId.set(card.id, card)
    exactNames.set(card.name.toLowerCase(), card)
    const title = normalize(card.name)
    titles.push(title)
    add(doc, 10, [card.name], title)
    add(doc, 8, card.paidAlternatives ?? [])
    add(doc, 7, [card.description])
    add(doc, 5, card.keywords)
    add(doc, 3, card.useCases)
    add(doc, 1, topics.get(card.subcategory) ?? [])
    if ((doc + 1) % 8 === 0) yield
  }
  for (const [i, guide] of guides.entries()) {
    const doc = entries.length + i
    const title = normalize(guide.title)
    titles.push(title)
    add(doc, 10, [guide.title], title)
    add(doc, 8, guide.keywords)
    add(doc, 5, [guide.outcome])
    add(doc, 4, guide.steps.map(step => byId.get(step.resourceId)?.name ?? ''))
    if ((i + 1) % 8 === 0) yield
  }
  tokens.clear()

  const priority=(x:Card)=>x.category==='tal'?-10:x.category==='hverdag'?62:x.score??45
  const compareIds = new Intl.Collator('da').compare
  const ordered = [...entries].sort((a, b) => priority(b) - priority(a) || compareIds(a.id,b.id))
  const suites = ordered.filter(card => card.paidAlternatives?.includes('Microsoft 365'))
  // Empty results trigger a second search for each removable filter. Only the
  // raw term scores are independent of filters, literal titles and guide rules.
  let last: { key: string, scores: Float32Array, hits: Uint8Array } | undefined
  function scoreTerms(terms: string[]) {
    const key = terms.join(' ')
    if (last?.key === key) return last
    const scores = new Float32Array(titles.length)
    const hits = new Uint8Array(titles.length)
    const best = new Float32Array(titles.length)
    for (const term of terms) {
      best.fill(0)
      const include = (word: string, scale: number) => {
        index.get(word)?.forEach((weight, doc) => {
          // Favour several corroborating keywords, without turning a long
          // tag list into a stronger signal than a product name.
          const value = weight * scale
          best[doc] = Math.max(best[doc], value) + Math.min(best[doc], value) * 0.12
        })
      }
      include(term, 1)
      for (const alias of aliases.get(term) ?? []) if (alias !== term) include(alias, 0.6)
      if (term.length >= 3 && !index.has(term)) {
        for (const word of index.keys()) {
          if (word !== term && word.startsWith(term)) include(word, 0.63)
        }
      }
      if (term.length >= 5 && (index.get(term)?.size ?? 0) < 3) {
        for (const word of index.keys()) if (near(term, word)) include(word, 0.4)
      }
      best.forEach((points, doc) => {
        if (points) {
          scores[doc] += points
          hits[doc]++
        }
      })
    }
    last = {key, scores, hits}
    return last
  }

  return (text: string, filters: Filters) => {
    const literal=exactNames.get(text.trim().toLowerCase())
    const query = normalize(text).replace(/\b(?:ikke raad til|uden at betale|uden betaling|koster for meget|hvor kan jeg|hjaelp til at)\b/g,' ').replace(/\s+/g,' ').trim()
    const words = query.replace(/\bcharging stations?\b/g, 'ladestandere')
      .replace(/\btegne\b/g, 'tegning')
      .split(' ').filter(t => t && !stop.has(t))
    const terms = [...new Set(words)].slice(0, 24)
    if (!terms.length) return { results: literal&&matches(literal,filters)?[literal]:ordered.filter(card => matches(card, filters)), guides: [] }

    // A package can use a GPU or a hosted service without offering either.
    const needsHosting = terms.includes('hosting') ||
      (terms.includes('gpu') && /\b(?:free|gratis|cloud|regnekraft)\b/.test(query))
    const allowed = (card: Card) => matches(card, filters) &&
      !(card.kind === 'software_package' && (needsHosting || terms.includes('nocode')))

    if (!literal) {
      const request = terms.join(' ').replace(/^(?:microsoft|ms) (?:office )?(?=word|excel|power|office)/, '')
      const office = officeIntents.find(([pattern]) => pattern.test(request))
      if (office) {
        const apps = new Set(suites)
        for (const id of office[1]) {
          const card = byId.get(id)
          if (card) apps.add(card)
        }
        if (apps.size) return {results: [...apps].filter(allowed), guides: []}
      }
    }

    const {scores, hits} = scoreTerms(terms)
    const minHits = Math.ceil(terms.length * 0.65)
    const ranked = new Map<SearchEntry, number>()
    let exact = false
    const demoteTables = !filters.category && !/\b(tal|statistik|data|tabel|dst)\b/.test(query)
    entries.forEach((card, doc) => {
      const name = titles[doc]
      if ((name !== query && hits[doc] < minHits) || !allowed(card)) return
      if (name === query) exact = true
      const bonus = literal===card ? 1200 : name === query ? 1000 : name.startsWith(query) ? 12 : 0
      const specialized=card.category==='tal'&&demoteTables
      const weight=specialized?0.46:card.category==='hverdag'?1.12:1
      ranked.set(card, bonus + weight*(scores[doc] + (hits[doc] === terms.length ? 15 : 0)))
    })
    if(!exact){
      const needs:[RegExp,string][]=[
        [/^tegneprogram$/,'krita'],
        [/\blydbo(?:g|eger)\b/,'biblo'],[/\bfilm\b.*\bbibliotek|\bbibliotek\w*\b.*\bfilm\b/,'filmstriben'],
        [/\breklamationsret\b|vare.*i stykker/,'klagefrister'],[/\bfortrydelsesret\b/,'fortrydelsesret'],
        [/\bretshjaelp\b/,'advokatvagten'],[/\bgaeldsraadgivning\b/,'taenk-gaeld'],[/\bstudierabat\b/,'github-student-developer-pack'],
        [/^(?:je[g] )?(?:vil gerne )?(?:laere? )?engelsk$/,'british-council-learnenglish'],
        [/\bordblind\b/,'ordblindeundervisning'],[/\bboligstoette\b/,'boligstoette'],
        [/\bdepositum\b/,'huslejenaevn'],[/fly.*(?:forsink|aflys)/,'flypassager'],
        [/\b(?:billeder|fotos|foto)\b/,'unsplash']
      ]
      for(const [pattern,id] of needs){
        const c=byId.get(id)
        if(c&&allowed(c)&&pattern.test(query)&&(ranked.has(c)||!ranked.size)&&
           (id!=='unsplash'||filters.commercial==='yes'))ranked.set(c,(ranked.get(c)??0)+38)
      }
    }
    const suggestions = exact ? [] : guides.flatMap((guide, i) => {
      const doc = entries.length + i
      if (hits[doc] < minHits || scores[doc] < 5 * minHits) return []
      const compatible = guide.steps.every(step => {
        const card = byId.get(step.resourceId)
        return card && allowed(card)
      })
      return compatible ? [{ guide, relevance: scores[doc] }] : []
    }).sort((a, b) => b.relevance - a.relevance)
    // A guide can describe an entire task that no single card mentions.
    // Promote matching steps and use the guide as a fallback for such tasks.
    const fallback = !ranked.size
    for (const { guide } of suggestions.slice(0, 2)) {
      for (const id of new Set(guide.steps.map(step => step.resourceId))) {
        const card = byId.get(id)!
        if (fallback || ranked.has(card)) ranked.set(card, (ranked.get(card) ?? 0) + 2)
      }
    }
    // At equal relevance, show ready-to-use tools before programming libraries.
    const results = [...ranked.keys()].sort((a, b) => ranked.get(b)! - ranked.get(a)! ||
      Number(a.kind === 'software_package') - Number(b.kind === 'software_package') ||
      (b.score??0) - (a.score??0) || a.id.localeCompare(b.id))
    return { results, guides: suggestions.slice(0, 2).map(m => m.guide) }
  }
}

export function createSearch(entries: SearchEntry[], guides: Workflow[], categories: Category[]) {
  const build = buildSearch(entries, guides, categories)
  let step = build.next()
  while (!step.done) step = build.next()
  return step.value
}

export function yieldToBrowser(): Promise<void> {
  const scheduler = (globalThis as {scheduler?: {
    postTask?:(task:()=>void, options:{priority:'background'})=>Promise<void>
    yield?: () => Promise<void>
  }}).scheduler
  if (scheduler?.postTask && typeof document !== 'undefined' && !document.hidden)
    return scheduler.postTask(()=>{}, {priority:'background'})
  if (scheduler?.yield) return scheduler.yield()
  // MessageChannel avoids nested timer clamping and works in background tabs.
  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      port2.close()
      resolve()
    }
    port2.postMessage(null)
  })
}

export async function createSearchAsync(entries: SearchEntry[], guides: Workflow[], categories: Category[]) {
  const build = buildSearch(entries, guides, categories)
  let deadline = performance.now() + 6
  for (;;) {
    const step = build.next()
    if (step.done) return step.value
    if (performance.now() >= deadline) {
      await yieldToBrowser()
      deadline = performance.now() + 6
    }
  }
}
