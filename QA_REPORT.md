# Kvalitetssikring af FreeAtlas

> Historisk rapport for den tidligere udgave. [Se kontrollen af version 2.0](research/KONTROL.md).

## Produktionsbygning, 30. december 2026

Disse kontroller er udført på den lokale udgivelseskandidat til [FreeAtlas](https://drdur88.github.io/FreeAtlas/). Se [Pages-kørslerne](https://github.com/drdur88/FreeAtlas/actions/workflows/pages.yml) for Linux-bygning og udfald af hver offentlig udgivelse. Jobbet verify sammenligner site og arkiv byte for byte og kører centrale brugerrejser på den offentlige adresse.

| Område | Resultat | Dækning |
|---|---|---|
| Datagrundlag | Godkendt | Skema, CSV, referencer, 2.649 kort, 18 emner, 93 underemner, 29 samlinger, 152 guides, 16 rettigheder, 40 tips og 2.649 datoer |
| Katalog og vedligeholdelse | 22 af 22 | 8 katalogprøver og 14 vedligeholdelsesprøver i Python |
| Søgning og filtre | 44 af 44 | Trinvis indeksering, danske staveformer, kontorprogrammer, upræcise ord, filtrering, relevans og uafhængige genberegninger |
| Playwright i Chrome | 37 af 37 | Hele kataloget, navigation, tastatur, privatliv, import, eksport, tilgængelighed, fejl og mobile skærme |
| Visuel kontrol | 176 af 176 | 16 visninger i 11 bredder. Der er desuden 24 observationer af browserrejser. |
| Browsermotorer | 6 af 6 | Chrome 159, Firefox 162 og WebKit 27.2 ved 390 × 844 samt 1.280 × 800 |
| Statisk server | 124 af 124 | 122 filer under projektstien samt forsiden og et direkte link til QGIS |
| Ydelse | 6 af 6 i seneste lokale serie | Tre størrelsesgrænser, LCP og CLS bestået. Performance varierede fra 82 til 97 i median. Feltmåling af INP mangler. |

Ved første gennemløb bestod 36 af 37 browserprøver. På den smalleste skærm var den fokuserede knap 99,75 % synlig efter lukning af filtrene. En CSS-rullemargin på 12 px gjorde også fokusrammen synlig. Samme prøve kræver stadig 100 % og bestod ved gentagelse. Den lokale optælling kombinerer de uændrede prøver med gentagelsen af de berørte prøver. Den offentlige arbejdsgang kræver hele suiten i én kørsel.

[Den første kørsel i GitHub Actions](https://github.com/drdur88/FreeAtlas/actions/runs/52752051222) stoppede før publicering. Under åbning af detaljer og sammenligning gav delvist gennemsigtige dialoger for lav tekstkontrast. Bevægelsen er bevaret med fuld opacitet, og layouttesten kontrollerer også animationens mellemtrin. Den normale axe-kontrol kører fortsat.

Den fulde Chrome-suite består af fire gennemløb af indhold, fem prøver af funktionerne til hverdagsopgaver, otte brugerrejser, tre layout- og axe-prøver samt 17 prøver af bl.a. fejltilstande. Hvert ressourcekort og alle detaljer gennemgås ved 360 px med kontrol af ID, tekst, linkmål og layout. Der gennemløbes også 29 samlinger og 486 guidetrin. De automatiske prøvegrupper overlapper og bør ikke summeres til et antal unikke brugeropgaver.

## Layout og tilgængelighed

Ved 320, 375, 390, 430, 768, 1.024, 1.280, 1.440, 1.920, 2.560 og 3.840 px testes forside, søgeresultater, filtre, detaljer, sammenligning, samlinger, værktøjskasser, guideoversigt, guidetrin, rettighedsoversigt, konkret rettighed, tips, personlig adgang, gemte, nyheder og en tom søgning. Hovedsiden må ikke få vandret rulning. Tabellens egen rulleflade er bevidst. Loginoplysninger står over tabellen på mobil.

axe-core kørte i ni visninger i både lyst og mørkt tema med regler for WCAG A og AA. Derudover blev der kontrolleret fokus, genveje, Escape, tilbagegang fra dialoger, reduceret bevægelse og 200 % CSS-zoom. Et godkendt automatisk resultat er begrænset til de kontrollerede regler og tilstande. Fysisk telefon, ren tekstforstørrelse og en fuld session med skærmlæser er ikke afprøvet. WebKit er en test af browsermotoren og dækker ikke alle iOS-funktioner.

Se [vurderingen og opfølgningen](REVIEW.md). Sammenligningsrapporten ligger efter lokal kørsel i `reports/redesign/after/comparison.html` med 32 billedpar ved 390 og 1.440 px. De lokale billeder og logfiler følger ikke med udgivelsen.

## Fejl, sikkerhed og eksterne tjenester

Siden har ingen ekstern drifts-API. Der testes hentning af statiske JSON-filer, bl.a. efter forsinkelse, 404, 429, 500, offline, mangelfulde data og gentagne genforsøg. Det kontrolleres også, at manglende illustration, blokeret lager, import af ugyldig fil og ukendte ressource-ID'er bliver håndteret. Det lokale startudvalg kan fortsat bruges, hvis selve siden er hentet, og indekset svigter. Se [sikkerhedsbeskrivelsen](SECURITY.md) og [målingerne](PERFORMANCE_REPORT.md).

- 12.611 henvisninger fordelt på 4.317 adressetekster blev formatkontrolleret. Normalisering gav 4.167 forskellige mål fordelt på 900 værtsnavne.
- En separat stikprøve af 124 mål gav 106 HTTP 200, fem adgangsafvisninger og 13 uden status. Ingen mål svarede 404 eller 410. Tre af de 106 sider krævede supplerende visning. De 21 tvivlstilfælde blev gennemgået særskilt via udgiversider, websøgning eller browser. Unsplash og Statistikbankens BIB2B kunne åbnes direkte i browseren. Blenders nye kontrol viste en venteside. Den tidligere gennemgang havde vist downloadknappen.
- De oprindelige 201 ubekræftede og 53 begrænsede svar er bevaret med manuelle observationer. 253 viste relevant indhold og eBird krævede login. Testen sammenholder alle 254 observationer med udgivelsens kort. Der er ikke foretaget nye besøg ved alle katalogets adresser. Teknisk tilgængelighed bekræfter ikke alle vilkår eller løbende drift.
- Brug [redaktionsvejledningen](DATA.md) ved ændrede rettigheder, adgangskrav og priser. Tjek altid den primære kilde.

## Sådan gentages kontrollen

Følg [installation og samlet tjekliste](DEPLOYMENT.md). Brug en ny kopi til den tidligere version, hvis der skal laves en ny førmåling. Kør mod hver sin aktive forhåndsvisning. Standardporten her er 4173.

```sh
npx playwright install chromium firefox webkit
npm test
npm run build
npm run e2e
python tools/validate.py --schema --dist --release
python tools/test_manual_links.py --dist
npm run preview
```

I en separat terminal kan du kontrollere den aktive version. Brug den samme udgave af dist som på webserveren ved sammenligning af filindhold.

```sh
node tools/verify-release.mjs http://127.0.0.1:4173/FreeAtlas/
node tools/visual-qa.mjs after http://127.0.0.1:4173/FreeAtlas/
node tools/visual-qa.mjs live https://drdur88.github.io/FreeAtlas/
```

Brug `before` i stedet for `after` til den tidligere udgave før optagelse af den nye. Start en ny måling i en separat mappe, hvis tidligere lokale rapporter skal bevares. CI kører de korte tværbrowserrejser og de fulde Chrome-scenarier med Chromium. Se [arbejdsgangen](.github/workflows/ci.yml) for de nøjagtige kommandoer.
