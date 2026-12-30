# Redaktionelle kontroller

Kør fra projektroden med Python 3.13 og standardbiblioteket. Jobbene læser kataloget og skriver alene i `reports/`. Webappen har ingen forbindelse til kontrollerne. Der bruges ingen betalte tjenester eller private nøgler.

## Prøv lokalt

```powershell
python tools/test_maintenance.py
python tools/maintenance.py links
python tools/maintenance.py terms
python tools/maintenance.py discover
python tools/maintenance.py review
python tools/maintenance.py status
```

Disse kommandoer bruger ingen netværksadgang. De tre netværksjob viser blot planen. `review` skriver redaktionskøen, og `status` beregner aktualitet fra den lokale historik. Efter gennemgang af værtslisten og udgivernes vilkår kan en redaktør starte et rigtigt opslag.

```powershell
python tools/maintenance.py links --live --limit 8
python tools/maintenance.py terms --live
python tools/maintenance.py discover --live
```

Kør ét job ad gangen i samme mappe. Behold `reports/state.json` mellem kørsler. Genbrug en tidligere rapport fra den samme betroede arbejdsgang ved at udpakke den i `reports/`.

## Rapporterne

| Job | Plan i UTC | Hvad redaktøren får |
|---|---|---|
| `links` | Tirsdag 04.17 | `links.json` med op til 64 forskellige adresser pr. kørsel. Direkte indgange og kilder deles om samme opslag, når adressen er ens. Ældste forsøg står først. `skippedRefs` viser felter uden tilladelse. |
| `discover` | Den 2. hver måned 05.27 | `discover.json` med forslag fra [PyPI RSS](https://docs.pypi.org/api/feeds/), [GitHub Search](https://docs.github.com/en/rest/search/search#search-repositories) og [data.gov.uk](https://guidance.data.gov.uk/get_data/api_documentation/). Tidspunkt og kilde følger hvert forslag. |
| `terms` | Den 3. hver måned 05.37 | `terms.json` sammenholder den valgte primære kilde med sidste læsbare observation. Se efter `changed` og gennemgå de fundne tal og ord i sammenhæng på kildesiden. |
| `review` | Den 4. i januar, april, juli og oktober 05.47 | `review.json` prioriterer gentagne fejl, ændret domæne, uafklarede links og JS-sider. Inden for grupperne står de ældste kilder og de største oplysningshuller først. |

Et netværksjob får en ny `lastSuccess`, hvis mindst ét opslag kunne vurderes. Se altid enkeltfejl i rapporten. `status.json` er et øjebliksbillede ved sidste kørsel. `status` genberegner `stale` for manglende observationer eller efter henholdsvis 10 dage for links, 40 dage for månedlige job og 105 dage for redaktion. Et job kan være gennemført, selv om nogle udgivere kræver manuel kontrol.

- **Links.** Opslag identificeres med ressource-ID og felt, også når en kilde er identisk med den direkte indgang. Historikken bruger et fingeraftryk af URL'en. En ny adresse begynder forfra. Tjek `domainChange` med det samme. Kontrollér gentagne 404/410, blokeringer og andre fejl i en almindelig browser. Et svar på 200 siger intet om adgangskrav. `browser-check` er et signal om manuel kontrol, og JS-detektion er vejledende.
- **Vilkår.** Første læsbare side bliver `baseline`. Jobbet ser efter tekst om gratis adgang, priser, licens og kvoter. Det gemmer et fingeraftryk af normaliserede tekstudsnit samt udvalgte tal og nøgleord. Layoutændringer kan give falske alarmer. Manglende tekst, dynamiske sider og afviste opslag ændrer intet i det tidligere sammenligningsgrundlag.
- **Opdagelse.** Dubletkontrollen sammenligner navn, værtsnavn, sti og parametre med kataloget, andre forslag og en lokal `candidates.json`, hvis den findes. Indhold og projektnavne kan være utroværdige. Ingen forslag besøges eller installeres af scriptet. Tjek identitet, adgang, licens og praktisk nytte manuelt, før der oprettes et kort.
- **Redaktion.** Sammenhold køen med eventuelle brugerhenvendelser. Gennemgå kilder, dato og rettigheder. Foreslå godkendte ændringer i en særskilt pull request. Ændr kun kontroldatoen efter reel gennemgang.

## Trafik og dækningsgrad

[sources.json](sources.json) er et udvalgt startpunkt. `hosts` indeholder præcise værtsnavne. Tilføj kun en vært efter kontrol af ejer, trafikregler og vilkår. Underdomæner og omdirigeringer kræver selvstændig tilladelse. `terms` vælger ressource-ID'er og bruger `sources[0]`. `feeds` angiver de tre indgange til opdagelse. En ny type kilde kræver også en parser, et godkendt mål for forslag og test.

Listen over godkendte værter omfatter også de nye åbne kataloger og udvalgte danske myndigheder. En ugentlig kontrol er en stikprøve i rotation. `--limit` kan sættes mellem 1 og 100. Kommandoen uden `--live` viser den aktuelle dækning. Antal udeladte felter er referenceantal, hvor samme adresse kan optræde flere gange. Kontrollér særskilt indholdet af råd, rettigheder og licenser hos udgiveren, når vilkår eller lovgivning ændres.

Klienten `FreeAtlasBot` bruger én forbindelse ad gangen, mindst to sekunders pause pr. vært, otte sekunders timeout på netværksoperationer, højst tre omdirigeringer og højst 32 KiB til links eller 512 KiB til en fuld tekstkontrol. Kun HTTPS uden loginoplysninger og med almindelig port tillades. Alle DNS-svar skal være offentlige. Klienten forbinder til en kontrolleret IP med certifikatkontrol for værtsnavnet. Den tjekker [robots.txt](https://www.rfc-editor.org/rfc/rfc9309.html), undlader opslag ved uklare tilladelser og udskyder nye opslag efter `Retry-After`. Afvisning, stor svarstørrelse og lang ventetid kan derfor kræve manuel opfølgning. Operatøren skal desuden respektere hver enkelt udgivers øvrige vilkår og fjerne kilder, der ikke må kontrolleres automatisk.

## GitHub Actions

[maintenance.yml](../../.github/workflows/maintenance.yml) kan køre, når arbejdsgangen er på standardgrenen, og GitHub Actions er aktiveret. Vælg **Actions → Redaktionelle kontroller → Run workflow** på standardgrenen for at vælge ét job manuelt. Jobbet anvender en standardrunner med læseadgang til kode og tidligere Actions-resultater. Det henter den seneste vellykkede kørsels rapportarkiv og gemmer en ny udgave som `maintenance` i op til 60 dage, afhængigt af lagerpolitikken. Hvis arkivet er udløbet, starter sammenligningerne forfra.

Rapporter indgår aldrig i `dist`. Personer med læseadgang til et offentligt repository kan muligvis hente Actions-arkiverne. Hold private notater, kandidatlister og eventuelle følsomme oplysninger uden for arbejdsgangen. Ved krav om fortrolighed køres kontrollerne lokalt.

[GitHubs tidsplaner](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) kan blive forsinket eller deaktiveret efter 60 dages inaktivitet i offentlige repositories. Kontrollér kørselslisten og genaktivér arbejdsgangen ved behov. Ingen automatiske ændringer, beskeder eller udgivelser følger af en rapport.
