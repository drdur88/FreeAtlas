# Udgivelse på GitHub Pages

Projektet er konfigureret til [drdur88/FreeAtlas](https://github.com/drdur88/FreeAtlas) på grenen `main`. Den forventede adresse er [drdur88.github.io/FreeAtlas/](https://drdur88.github.io/FreeAtlas/). Se [seneste kørsel](https://github.com/drdur88/FreeAtlas/actions/workflows/pages.yml) for resultatet af den enkelte udgivelse.

## Første opsætning

1. Brug **Settings → Pages → Build and deployment → Source → GitHub Actions**. Aktivér Actions, og lad deployment til miljøet `github-pages` komme fra `main`. Bevar eksisterende krav til anmeldelser og godkendelser. Se [GitHubs vejledning til valg af kilde](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
2. Kontrollér `git remote -v`, `git status --short --branch` og eventuelle ændringer på den eksterne gren. Gennemgå filerne før commit. Kildekoden og medtagne data er offentlige. Lokale rapporter, kandidater, adgangsoplysninger og den oprindelige prototype hører ikke til i udgivelsen.
3. Ved nye kort følges [redaktionsvejledningen](DATA.md). Angiv den reelle udgivelsesdato med `python tools/catalog.py publish-date ÅÅÅÅ-MM-DD`. Ved udsættelse skal de endnu uudgivne kort have korrigeret datoen. Tidligere udgivelsesdatoer bevares.
4. Kør kontrollerne lokalt. Brug den normale proces for push eller godkendt sammenfletning til `main`. En ændring på `main` starter automatisk [Udgiv på GitHub Pages](.github/workflows/pages.yml). Ved behov kan samme workflow startes manuelt på `main`.

## Fra ændring til verificeret udgave

| Job | Hvad der kontrolleres | Tilladelser |
|---|---|---|
| `build` | [Fælles CI](.github/workflows/ci.yml) kontrollerer syntaks, datakontrakter, CSV og referencer, vedligeholdelse, søgning, TypeScript, produktionsbuild og størrelse. Playwright og axe tester funktioner, layout og tilgængelighed. Chromium, Firefox og WebKit gennemfører centrale brugerrejser på mobil og desktop. | Læsning af kode |
| `deploy` | Før upload kontrollerer buildjobbet filerne, de 254 manuelt gennemgåede links, datoer og at committen stadig er på `main`. Herefter publicerer `deploy` det samme testede `dist`-arkiv via GitHub Pages. | Kun `pages: write` og `id-token: write` |
| `verify` | Henter den samme kørsels Pages-arkiv og sammenholder det med webstedet. Tester dernæst brugerrejser i Chromium på desktop og mobil. | Læsning af kode |

CI kan også køres på andre grene, ved pull requests og ved manuel start uden udgivelse. Push til `main` går gennem én arbejdsgang, som genbruger CI. En aktiv udgivelse afbrydes ikke ved et nyt push. Kun den seneste af flere ventende kørsler bevares. Jobbene bruger fastlåste Actions-versioner, en standardrunner på Linux og GitHubs jobtoken. Der skal ikke indsættes en personlig nøgle i kode eller browser. Se [Pages-workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) og [sikker brug af GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use).

## Lokal afprøvning

Følg [installation og udvikling](README.md). Brug Node 24, Python 3.13 og `jsonschema==4.26.0`. På Windows bruger den fulde browsersuite installeret Chrome. [Playwright](https://playwright.dev/docs/ci-intro) kan installere de tre motorer med `npx playwright install chromium firefox webkit`.

```sh
npm ci
python tools/validate.py --schema
python tools/test_catalog.py
python tools/test_maintenance.py
npm test
npm run build
node tools/verify-release.mjs
npm run e2e
python tools/validate.py --dist --release
python tools/test_manual_links.py --dist
npm run preview
```

Kør fra en anden terminal, mens forhåndsvisningen er åben.

```sh
node tools/verify-release.mjs http://127.0.0.1:4173/FreeAtlas/
node tools/visual-qa.mjs after http://127.0.0.1:4173/FreeAtlas/ chromium,firefox,webkit --smoke
```

De tre grænser i [verify-release.mjs](tools/verify-release.mjs) er henholdsvis 96 KiB for JavaScript og CSS, 512 KiB for katalogets søgeindeks og 864 KiB samlet for HTML, alle statiske aktiver og søgeindekset. Det er summen af separat gzip-komprimerede filer. Den medregner bl.a. alle skriftsnit, selv om browseren kun bruger nogle af dem. Detaljefiler hentes efter behov. Grænserne beskytter mod store ændringer i størrelsen. Se [ydelsesrapporten](PERFORMANCE_REPORT.md) for indlæsningstider.

## Efterkontrol og fejlhåndtering

- Tjek at alle tre job er grønne på den forventede commit. Åbn adressen fra `deploy`, afprøv søgning, genindlæs [et direkte link](https://drdur88.github.io/FreeAtlas/?r=qgis), og tjek mobil, navigation og netværksfejl. Den udvidede visuelle test kan køres med `node tools/visual-qa.mjs live https://drdur88.github.io/FreeAtlas/`.
- Den automatiske kontrol kræver de samme bytes for forsiden, hver fil i `dist` og en direkte forespørgsel. Til lokal kontrol af en eksisterende udgivelse pakkes den pågældende kørsels `artifact.tar` ud i en tom `dist`-mappe i en separat kopi. Kør derefter `node tools/verify-release.mjs https://drdur88.github.io/FreeAtlas/`. En ny lokal bygning kan afvige fra Linux-arkivet.
- Ved manglende eller ældre filer forsøger kontrollen igen efter 5, 10, 20, 40 og 60 sekunder. Hver anmodning har 15 sekunders tidsgrænse. HTTP 401, 403 og 429 standser forsøget med det samme. Kontrollér aktivering, adgang eller eventuel ventetid før ny kørsel. Ved 404 kontrolleres sti, store og små bogstaver og at Vite bruger relativ base `./`.
- En fejl i build stopper publicering. En fejl i `verify` betyder, at en ny version allerede kan være offentlig. Kontrollér loggen og ret fejlen. Gentag kun det berørte job ved midlertidige fejl. Hvis artefaktet er udløbet, startes hele Pages-kørslen på seneste `main`. Ved tilbagerulning bruges en ny commit, der tilbagefører den fejlbehæftede ændring, så øvrig historik bevares.

## Drift

Den statiske løsning bruger GitHubs domæne og standardrunnere uden tilkøb. Pages-arkivet gemmes ét døgn. Kontrollér løbende [lager og inkluderet forbrug](https://docs.github.com/en/billing/concepts/product-billing/github-actions) samt [Pages-grænser](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Tredjepartslinks kontrolleres særskilt via [redaktionel vedligeholdelse](tools/maintenance/README.md). Ved flytning til nyt domæne eller projektnavn skal den præcise tilladte adresse i efterkontrollen, stien i testserveren og de direkte testlinks følge med.
