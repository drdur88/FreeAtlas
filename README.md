# FreeAtlas 2.0

Se [katalogkontrollen](research/KONTROL.md) for kilder, licenser og afprøvning. De ældre rapporter beskriver tidligere versioner.

**Fag** samler 50 fagkasser med hver tre guides. **Erhvervsbrug** nederst på siden forklarer, hvordan du læser vilkårene på alle 5.000 kort.

[Åbn FreeAtlas](https://drdur88.github.io/FreeAtlas/) · [Følg udgivelser](https://github.com/drdur88/FreeAtlas/actions/workflows/pages.yml)

FreeAtlas er et dansk opslagsværk over gratis værktøjer, åbne data og læring. Søg efter en opgave på dansk eller engelsk, et produkt eller et betalt alternativ. Prøv “kort over ladestandere”, “CSV uden login” eller “Photoshop”. Tryk på `/` for at søge og Escape for at lukke detaljer.

[Design](DESIGN_SYSTEM.md) · [Research](DESIGN_RESEARCH.md) · [Test](QA_REPORT.md) · [Ydelse](PERFORMANCE_REPORT.md) · [Udgivelse](DEPLOYMENT.md) · [Sikkerhed](SECURITY.md) · [Ændringer](CHANGELOG.md)

## Hverdagsopgaver

Prøv “lån en lydbog”, “reklamationsret” eller “gratis gældsrådgivning”. Under **Kend dine rettigheder** kan du se betingelser, frister og klageveje og tilpasse et brevudkast. **Vidste du?** viser råd og deres kilder. Under **Hvad har jeg adgang til?** kombinerer du situationer og kommune. Valgene nulstilles ved genindlæsning.

**Værktøjskasser** indeholder færdige lister. Under **Gemte** kan du oprette og flytte egne mapper via eksport og import. Brug **Flere filtre** til at afgrænse adgang, kildegrundlag og linkkontrol. Sortér efter relevans eller navn. Med Kopiér link deler du søgeord, filtre og sortering. Et registeropslag dokumenterer det angivne tilbud. En myndighedsvejledning kan læses gratis, selv om sagen har et gebyr. Se [redaktionsvejledningen](DATA.md) for kildeopdateringer.

## Linkkontrol

Under **Detaljer → Kilder og linkstatus** findes en manuel vurdering af de 254 adresser, som den tidligere kontrol ikke kunne læse fuldt ud. 253 viste relevant indhold ved gennemgangen den 30. december 2026. eBird kræver login før download. Hvert kort i gruppen viser kontroldato, metode og en observation. Kontrollen gælder den direkte indgang og omfatter ikke alle eksterne funktioner.

## Lokal start

Brug Node 24 eller nyere. Hvis du har den færdige mappe `dist` og `tools/serve.mjs`, er `npm run preview` nok. Fra en ny kopi af kildekoden køres følgende i mappen med `package.json`.

```sh
npm ci
npm run build
npm run preview
```

Åbn [FreeAtlas](http://127.0.0.1:4173/FreeAtlas/), [en guide](http://127.0.0.1:4173/FreeAtlas/?guide=lav-et-kort-over-ladestandere-i-danmark&step=2) eller [en sammenligning](http://127.0.0.1:4173/FreeAtlas/?compare=gimp,photopea). Afslut med Ctrl+C. Serveren lytter kun på 127.0.0.1 og viser kun filer fra `dist`. Porten kan vælges med miljøvariablen `PORT`.

Byg en selvstændig offlineudgave med `node tools/standalone.mjs` efter `npm run build`. Åbn derefter `FreeAtlas-2.0.html` i en browser. Eksterne tjenester kræver internet.

Brug `npm run dev` ved ændringer i brugerfladen. Genstart efter ændringer i JSON. Vite er kun beregnet til lokal udvikling. Del aldrig udviklingsserveren eller hele arbejdsmappen.

## Indhold og privatliv

- [resources.json](resources.json) er den primære kilde. [DATA.md](DATA.md) beskriver datakontrakten, tilføjelse af kort og guides, CSV, udgivelsesdatoer, kontrol og GitHub Pages.
- Bygningen genererer en lille startliste, et søgekatalog og separat indlæste detaljefiler. Kort, samlinger, trin og bogmærker bruger stabile ID'er. Kataloget hentes fra samme vært som hjemmesiden.
- Søgning, sammenligning og favoritter kræver ingen serverfunktioner. Gemte ressourcer, tema og trin gemmes lokalt i browseren. Eksportér fra Gemte for at flytte dem til en anden browser eller webadresse. Import sammenfletter bogmærker og gennemførte trin og gendanner tema og seneste trin fra filen.
- Rapportér link laver et udkast, der kan kopieres. Ønskes en frivillig ekstra genvej til GitHub Issues, sættes `VITE_ISSUE_REPO` til `ejer/projekt` før build, når Issues er aktiveret. Genvejen udfylder standardteksten. Kopiér selv eventuelle tilføjelser. Intet bliver indsendt automatisk.
- Eksterne tjenester fastsætter egne vilkår. Ukendte værdier opfylder aldrig krav om adgang uden konto eller betalingskort. Frie licenser dækker ikke nødvendigvis drift eller tredjepartsindhold.

## Test og vedligeholdelse

Kør `npm test` til søgning og filtre. Kør `npm run build` før `npm run e2e`. På Windows bruger browserprøverne installeret Chrome. På Linux anvendes Chromium fra Playwright. Installér den med `npx playwright install --with-deps chromium`. Browserprøverne starter og lukker en lokal testserver på port 4286. Brug `npm run benchmark` og `npm run benchmark:browser` til lokale målinger. Sidstnævnte bruger port 4287. Begge porte kan ændres med `TEST_PORT`.

Se [kontroljob og rapporter](tools/maintenance/README.md) for driftsvejledning. GitHub Actions har særskilte arbejdsgange for kontrol og build, planlagt vedligeholdelse samt automatisk publicering fra main på drdur88/FreeAtlas. Kun `dist` er webindhold. Første reelle udgivelsesdato registreres ved lancering. Der kræves ingen API-nøgle, ekstern database, eget domæne eller betalt tjeneste for at bruge siden.

## Design

Kystlandskabet og kompaslogoet er tegnet til FreeAtlas som vektorgrafik. DM Sans, Fraunces og Lucide leveres lokalt. Deres licenser følger med i `dist/licenses`.

## Arkitektur

Klienten er skrevet i TypeScript med almindelige DOM-komponenter og genereres af Vite. Der er ingen applikationsserver i produktion. `tools/build-data.ts` læser og sammenstiller grunddata. `src/catalog.ts` henter kataloget og genbruger hentede detaljefiler. `src/search.ts` opbygger det lokale søgeindeks i små arbejdspas. `src/filters.ts` kombinerer kriterier og dansk sortering. `src/main.ts` håndterer browserhistorik, tastatur og dialoger. Sider og kort ligger i `src/pages.ts`, `src/needs.ts`, `src/details.ts` og `src/ui.ts`. Import og private valg ligger i `src/local.ts` og `src/folders.ts`.

For en ren opsætning kræves også Python 3.13 og `python -m pip install jsonschema==4.26.0`. Se [QA-rapporten](QA_REPORT.md) for valgfrie lokale målinger og supplerende browsermotorer.
