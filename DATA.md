# Redigér og udgiv FreeAtlas

Arbejd i mappen med `package.json`. Brug Node 24, Python 3.13 og et lokalt Python-miljø med `python -m pip install jsonschema==4.26.0`. Installér webprojektet med `npm ci`. Selve websiden kræver kun en statisk webserver.

## Tilføj en ressource og en guide

1. Kontrollér gratisadgangen hos udgiveren. Kopiér et kort af samme type i [resources.json](resources.json), og giv det et nyt, stabilt `id` med små bogstaver, tal og bindestreger. Bevar ID'et ved senere navneskift. Brug `category` og `subcategory` fra [categories.json](categories.json).
2. Skriv opgave, tre forskellige `useCases`, konkret værdi, vigtigste begrænsning, søgeord og relevante ID'er i `related`. Kontrollér `homepage`, den direkte indgang `directUrl` og mindst én kilde i `sources`. Alle adresser skal bruge HTTPS. Første kilde er den primære dokumentation.
3. Opdatér begge kontroldatoer i `verification` i formatet ÅÅÅÅ-MM-DD, metode, dansk sammenfatning og linkstatus. Brug `null` ved ukendt login, kortkrav, rettigheder eller andre uafklarede oplysninger. Koderne A til F er forklaret i [categories.json](categories.json). Et krav om konto har både `login: true` og kode B. Kode F siger kun noget om kildekoden.
4. Lad `editorialRating`, `score` og `scoreBreakdown` være `null`, indtil der foreligger en individuel vurdering. Ved vurdering får de otte delkriterier 1–5 point. Beregn `score` som summen af delpoint ganget med vægtene i `WEIGHTS` i [validate.py](tools/validate.py), divideret med 5. Se alle obligatoriske felter i [schema.json](schema.json). Flyt en godkendt kandidat ud af den lokale kandidatliste.
5. Placér eventuelt kortets ID i en samlings `resourceIds` i [collections.json](collections.json). Rækkefølgen afgør placeringen. Bevar samlingen `start-her` til forsiden.
6. Tilføj en guide i [workflows.json](workflows.json) med eget ID, titel, niveau, forkundskaber, formater, resultat og søgeord. Angiv mindst to trin med fortløbende `step` fra 1, en handling i `action` og en eksisterende `resourceId`. Tilføj en typisk søgning i [search-tests.json](search-tests.json).

## Manuel linkkontrol

I [audit.json](audit.json) indeholder `manual` en særskilt observation for hvert af de 254 direkte links, der blev udtaget den 30. december 2026. Bevar `original` som historik. Ved en ny gennemgang skal `destination` matche kortets `directUrl`. Opdatér dato, metode, resultat, kilde og den konkrete observation. Brug `browser` ved kontrol af den indlæste side og `web` ved læsning af den offentlige sidetekst. Angiv kun HTTP-koder ved en faktisk måling.

| Resultat i manual.outcome | audit.direct | verification.link.status |
|---|---|---|
| readable | web_read | web_read |
| restricted | response | app_shell |
| uncertain | unconfirmed | unconfirmed |

Brug `python tools/test_manual_links.py --dist` efter build. Testen sammenholder de oprindelige links med det gemte aftryk og kontrollerer de aktuelle adresser og statusser i de byggede filer. Den henter ingen eksterne sider. Når en senere kontrol omfatter flere kort, skal de nye observationer valideres særskilt fra den oprindelige gruppe.

## Dokumentation og råd

[extras.json](extras.json) indeholder rettigheder, tips, filtre, profilvalg og kommunelinks. Hvert råd skal have en kilde, en dato i `verifiedAt` og et aktivt `resourceId`. Ved ændringer i en rettighed skal handleplanen i [workflows.json](workflows.json) og eventuelle genbrugte eksempler opdateres i samme arbejdsgang. Profilvalg og kommune behandles kun i browserens hukommelse.

[audit.json](audit.json) supplerer de oprindelige kildedata med den seneste kontrol. Ved en ny gennemgang skal både kortet og den supplerende post opdateres. Angiv, om dokumentationen kommer fra udgiver, register eller en anden fagkilde. Den tekniske status er særskilt. En HTTP-kode dokumenterer ingen pris eller rettighed. Kataloget viser den nye kontrol, mens CSV-eksporten fra `catalog.py` beskriver selve grunddataene.

Brug `method: catalog` og `status: listed`, når en ressource er kontrolleret i udgiverens register uden direkte afprøvning. Brug `status: source` for en særskilt udgiverkilde uden tjek af destinationslinket. Lad en ukendt HTTP-kode være `null`. Brug kildehenvisning på alle tabeller fra Danmarks Statistik. Ved genbrug af lærebøger og simulationer skal den konkrete udgave og eventuelle undtagelser kontrolleres.

## Regenerér og kontrollér

```sh
python tools/catalog.py regenerate
python tools/validate.py --schema
python tools/test_catalog.py
python tools/test_maintenance.py
npm test
npm run build
npx playwright install chromium
npm run e2e
python tools/validate.py --schema --dist
npm run preview
```

Læs resultatet på [den lokale projektsti](http://127.0.0.1:4173/FreeAtlas/). Afslut serveren med Ctrl+C. Kør kun `regenerate` efter ændringer af data. Kommandoen genberegner tællinger og skriver `resources.csv` som UTF-8 med BOM, semikolon og anførselstegn. Den ændrer ingen publiceringsdatoer.

Kontrollen læser den lokale `candidates.json`, hvis den findes. Den kontrollerer bl.a. dubletter efter navn, ID og normaliseret adresse. Parametre, der vælger indhold, bevares. Kildedata angiver kun, om et link har omdirigeret. Når en redaktør har bekræftet slutadressen, kan den gemmes under kortets ID i en valgfri `reviewed-redirects.json` i projektroden. Kontrollen sammenholder også disse HTTPS-adresser med de direkte links. Se [vejledningen til kontroljob](tools/maintenance/README.md).

## Nyheder og første udgivelse

[publication.json](publication.json) er et opslag fra ressource-ID til datoen for første udgivelse. Det er tomt i en ny, lokal prøveversion. Kildekontrol og byggetid giver aldrig en nyhedsdato.

På selve udgivelsesdagen køres `python tools/catalog.py publish-date ÅÅÅÅ-MM-DD` med den faktiske dato. Kommandoen skriver udelukkende til det lokale datoregister. Alle kort uden dato får samme dato. Genbrug kommandoen ved senere tilføjelser. Tidligere datoer bliver stående, også hvis et kort midlertidigt udgår. Ved aflyst eller udskudt publicering fjernes kun de endnu ikke udgivne korts nye datolinjer.

Byg igen, kør `python tools/validate.py --schema --dist --release`, og kontrollér Nyheder. Gem registeret sammen med den godkendte version. Udgivelsesjobbet standser ved manglende eller fremtidige datoer.

## GitHub Pages

Følg [udgivelsesvejledningen](DEPLOYMENT.md). På drdur88/FreeAtlas starter et push til main kontrol og automatisk udgivelse af det testede websted. Gem kun indhold, der må ligge offentligt, i Git. Tjek `git status` før commit. Hold prototyper, arbejdspapirer, lokale testdata, kandidatlisten og hemmeligheder uden for Git.

### Driftsramme

Modellen forudsætter et offentligt, ikke-kommercielt opslagsværk på GitHubs medfølgende domæne. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) har en grænse på 1 GB for det udgivne websted, en vejledende trafikgrænse på 100 GB om måneden og ti minutters tidsgrænse for deployment. Pages er uegnet til webshop og kommerciel SaaS.

Brug standardrunneren på Linux. [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) inkluderer standardrunnere i offentlige projekter. Større runnere kan koste penge. GitHub Free har bl.a. 500 MB inkluderet lager til artefakter, delt med Packages. Pages-pakken gemmes én dag. Hold øje med lagerforbrug og grænser, og undlad betalte tilvalg. Kontrollér vilkårene igen før aktivering.

## Felter i version 2.0

`resources.json` indeholder `usage` med en dansk `scope`, en HTTPS-adresse i `source`, kontroldato i `checkedAt` og `basis` med værdien `license`, `terms` eller `unresolved`. Sidstnævnte skal svare til `commercial: null`. Andre værdier giver aldrig i sig selv ubegrænset brug. `dataset` i linkstatus betyder, at en tilknyttet datafil eller et API-udtræk er prøvet direkte. Det er adskilt fra en test af den grafiske tabelbrugerflade.

I `professions.json` har hver kasse et stabilt id, titel, fagområde, beskrivelse, nøgleord, ressource-id’er og guide-id’er. Alle trin i kassens guides skal pege på medlemmer af samme kasse. Bygning, skemakontrol og browserprøver læser samme data. Se [udgivelsesvejledningen](DEPLOYMENT.md) for kommandoerne.
