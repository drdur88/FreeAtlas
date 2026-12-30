# FreeAtlas 2.0 | Katalogkontrol

**30. december 2026** · [Offentligt udgangspunkt på GitHub](https://github.com/drdur88/FreeAtlas/tree/4cf3173260e38b862d10438a32911abffc7a0cec)

Denne udgave indeholder 5.000 ressourcer med forskellige id’er, navne og normaliserede direkte adresser. De er fordelt på 18 emner og 148 underemner. De oprindelige 2.649 navne, id’er og adresser er bevaret. De 50 fagkasser, de oprindelige 29 samlinger og de 302 guides tæller ikke som ressourcer.

## Hvad får du adgang til?

| Indhold | Erhvervsbrug på vilkår | Begrænset | Uafklaret | I alt |
| --- | ---: | ---: | ---: | ---: |
| Værktøj | 907 | 14 | 120 | 1.041 |
| Data | 1.592 | 17 | 103 | 1.712 |
| Læring | 220 | 1.013 | 309 | 1.542 |
| Kodebibliotek | 594 | 0 | 0 | 594 |
| Katalog | 13 | 5 | 93 | 111 |
| Samlet | 3.326 | 1.049 | 625 | 5.000 |

Gratis betyder, at den beskrevne anvendelse har en gratis adgangsvej. Konto, målgruppe, kvoter, hardware, særskilte datakilder og drift kan begrænse den. En selvstændig statistiktabel eller et universitetskursus tæller som ét opslag. Flere rækker i samme tabel, kursuslektioner og filtrerede udtræk er ikke oprettet som selvstændige ressourcer. En fælles udgiver kan levere mange forskellige ressourcer. Kontrollen af unikke URL'er kan ikke i sig selv udelukke fagligt overlap.

## Sådan læses erhvervsvurderingen

I [erhvervsbrug.csv](erhvervsbrug.csv) er der én række pr. opslag. Brug kolonnen Erhvervsbrug og læs Anvendelse, Kilde og Licens samlet. Et ja kan være snævert. Et program kan bruges internt, mens et billede, en model, et varemærke, en ekstern API eller en kundevendt tjeneste kan kræve en anden aftale. Begrænset gælder den beskrevne gratis adgang, også hvis der findes en særskilt aftale. Uklarhed om private tjenester og selvbetjening er medregnet i Uafklaret.

- [3.326 opslag med tilladelse på vilkår](../resources.json) omfatter blandt andet statistiske data med krav om kilde og software under identificerede frie licenser.
- 1.049 opslag har relevante begrænsninger. For en lærebog kan det dreje sig om kommerciel viderebrug af indholdet. Det siger ikke, at man er afskåret fra at anvende sin faglige viden på arbejdet.
- 625 opslag har ingen sikker samlet konklusion. Brugsvilkårene er ikke udfyldt med et gæt. Kontroldatoen gælder klassifikationen. Kildematerialet kan være indhentet tidligere.
- [Gennemgangen af de 2.649 oprindelige id’er](ERHVERV.md) og [kilder til 1.083 nye datasæt](DATASAET.md) viser metoden. Den offentlige side viser også korte begrundelser på hvert enkelt kort.

Oplysningerne kommer fra vilkår, programlicenser og strukturerede udgiverregistre. Et stort antal opslag er vurderet efter et fælles regelsæt pr. kilde eller en individuel licenskode i et register. Det er ikke 5.000 individuelle juridiske gennemgange. Vurderingen gælder ressourcernes beskrevne brug, ikke et samlet tilsagn om at drive FreeAtlas som betalt tjeneste.

## Hvad er tilføjet?

| Kilde | Antal | Kontrol og forbehold |
| --- | ---: | --- |
| [Offentlige data](DATASAET.md) | 1.083 | 931 numeriske udtræk og 152 kontroller af dataside og filstruktur. [Belæg pr. tabel](dataset-evidence.json). 106 svenske links viser JSON-stat direkte. |
| [MIT OpenCourseWare](https://ocw.mit.edu/) | 524 | Unikke kursuskoder og titler fra [MIT Learn](https://api.learn.mit.edu/api/v1/courses/?offered_by=ocw&limit=100). Krav om gratis publicering, oplyst materiale og fungerende kursusside. Se [MITs vilkår](https://ocw.mit.edu/pages/privacy-and-terms-of-use/) og [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). |
| [CRAN](https://cran.r-project.org/) | 419 | Fagligt udvalgte R-pakker. Nye danske handlingsbeskrivelser. Version og licens fra [pakkeregisteret](https://cran.r-project.org/src/contrib/PACKAGES.gz). Kontrol af pakkenavn på siden. [Licensvejledning](https://www.r-project.org/Licenses/). |
| [Flathub](https://flathub.org/) | 298 | Frie Linux-programmer med verificeret udgiver i kataloget. Licensdata fra katalog og [AppStream](https://dl.flathub.org/repo/appstream/x86_64/appstream.xml.gz) stemmer overens. [Open Source Initiative](https://opensource.org/faq) og [SPDX](https://spdx.org/licenses/) forklarer begreberne. |
| Direkte faglige tjenester | 27 | Udvalgt til konkrete opgaver inden for energi, salg, erhverv, IT og hverdagsliv. Kilder og forbehold er knyttet til hvert kort. |
| **Nye opslag i alt** | **2.351** | De øvrige 2.649 er bevaret. |

[Linkkontrol for de nye opslag uden for statistikgruppen](nye-links.csv) viser HTTP-svar og kilde. Et HTTP-svar dokumenterer alene forbindelsen, og en sidetitel er ikke et bevis for at hver funktion virker. Blandt de 27 tjenester var især CVR og Meta begrænset ved automatisk adgang. Google Trends, Ads Transparency Center og TMview gav separate webapp-svar. ForældreTelefonen blev efterprøvet i et supplerende opslag. PVGIS returnerede en midlertidig driftsmeddelelse på selve værktøjsadressen. Kortet henviser derfor til [JRC's officielle indgang](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis_en) og angiver begrænsningen.

Eksempler på rækkevidde findes i [PVGIS-manualen](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/using-pvgis-5/pvgis-5-user-manual_en), [Global Wind Atlas](https://globalwindatlas.info/en/about/TermsOfUse), [Google Trends](https://support.google.com/trends/answer/4365538), [Unsplash](https://unsplash.com/license) og [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md). Kilderne har forskellige betingelser for beregningsresultater, kreditering, videresalg og intern brug.

## Fagkasser og guides

De 50 fagkasser er fordelt på 10 fagområder med tre nye guides pr. fag. De 150 nye guides består af 458 særskilte trin med konkrete handlinger. Sammen med 152 bevarede guides er der 302 guides med 944 trin. [Fagoversigten i CSV](fag.csv) sammenholder opgaver, trin, værktøjer og brugsvilkår. De 50 kasser bruger 164 forskellige ressourcer. 114 har dokumenteret erhvervsbrug på vilkår, 0 er markeret begrænset, og 50 er uafklarede. En fagkasse er en arbejdsvejledning og giver ingen yderligere rettigheder til eksternt materiale.

## Teknisk kontrol

- 44 automatiske søge- og filtertests, 22 Python-tests og 41 browsertests i Chromium bestod. Blandt andet blev alle 5.000 ressourcekort, alle 5.000 detaljevisninger, 29 samlinger, alle 50 fagkasser og 944 guidetrin kontrolleret. Omfanget gælder gengivelse, oplysninger og henvisninger i FreeAtlas.
- I den automatiserede browserkontrol er der prøver af mørkt og lyst tema, skærmbredder ned til 320 px, tastaturnavigation, lokal lagring og netværksfejl. Automatiske tilgængelighedstest er del af prøverne. Der er ikke gennemført en fuld manuel tilgængelighedsrevision eller test på alle enheder.
- Kildedata, CSV, skema, første udgivelsesdato og 254 tidligere manuelle linknoter er sammenholdt med den færdige version. Alle 220 filer i webudgaven stemte med de filer, den lokale webserver leverede. Siden med søgeindeks og aktiver fylder samlet 801,8 KiB med gzip. Detaljer hentes i mindre grupper.
- Den selvstændige HTML-fil er testet i en browser som lokal fil med fagvalg, søgning, guidetrin og detaljevisning. De 210 indbyggede datafiler blev pakket ud og sammenholdt byte for byte med webversionen. Licenstekster for begge skrifttyper og Lucide er med.
- Alle 1.083 udtræk er dokumenteret i [kontrolfilen](dataset-evidence.json). I en supplerende kontrol af de direkte indgange svarede 1.083 ud af 1.083 med HTTP 200, inklusive de 106 direkte JSON-links. [Svar pr. dataside](datasider.csv) viser HTTP-koden, hvor den foreligger. En webapp kan returnere HTTP 200 uden at vise en færdig tabel. Den supplerende kontrol blev færdig efter pakning af katalogdata, så den kan indeholde flere svar end råfeltet i kataloget.
- De eksterne programmer er ikke alle installeret, og konti og betalingsforløb er ikke afprøvet. Der er ikke foretaget en ny fuld manuel genbesøgstest af de 2.649 oprindelige links. Kataloget har fortsat 1.582 adresser med registerkontrol og tre med udgiverhenvisning uden en selvstændig direkte linktest i de pågældende kort.
- Vurderingen af de 5.000 ressourcer omfatter ikke fremtidige pris- eller licensændringer. Tjek den relevante udgave og dato. Rapporten dækker den lokale kontrol før udgivelse. Se [udgivelser på GitHub Pages](https://github.com/drdur88/FreeAtlas/actions/workflows/pages.yml) for den efterfølgende kontrol.

[Samlede maskinelle testresultater](testresultater.txt)
