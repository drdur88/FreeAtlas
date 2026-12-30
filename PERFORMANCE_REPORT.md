# Ydelse på mobil

> Historisk rapport for den tidligere udgave. [Se kontrollen af version 2.0](research/KONTROL.md).

**Forsiden flytter sig nu markant mindre under indlæsning.** Den lokale median for layoutforskydning faldt fra 0,909 til 0. Den største indholdskomponent blev synlig 566 ms tidligere. Den første udgivelseskandidat fik 82 af 100. Efter justering af fokusrammen fik en ny lokal serie 97 af 100. Målet var 95.

## Målinger den 30. december 2026

Median af tre Lighthouse 13.9.1-kørsler pr. udgave med mobilprofil og standardindstillinger i Chrome på samme Windows-maskine. Begge målinger bruger produktionsbygningen fra en lokal HTTP-server under /FreeAtlas/. Før dækker den oprindelige hjemmeside. Efter indeholder alle 2.649 udgivelsesdatoer, de nye mobilvisninger og det opdaterede søgeindeks.

| Mål | Før | Efter | Ændring |
|---|---:|---:|---:|
| Performance | 50 | 82 | +32 point |
| Tilgængelighed | 100 | 100 | 0 |
| Bedste praksis | 100 | 100 | 0 |
| SEO | 100 | 100 | 0 |
| Første synlige indhold, FCP | 1.775 ms | 909 ms | −866 ms |
| Største indhold, LCP | 1.775 ms | 1.209 ms | −566 ms |
| Layoutforskydning, CLS | 0,909 | 0 | −0,909 |
| Samlet blokeringstid, TBT | 1.368 ms | 714 ms | −654 ms |
| Lokal overførsel i Lighthouse | 3.349.623 B | 3.416.278 B | +66.655 B |
| JavaScript og CSS, rå | 104.208 B | 119.828 B | +15.620 B |
| JavaScript og CSS, gzip 9 | 35.534 B | 40.097 B | +4.563 B |
| SVG, gzip 9 | 13.844 B | 4.673 B | −9.171 B |
| Katalog, gzip 9 | 389.121 B | 407.347 B | +18.226 B |

Tabellen viser den første udgivelseskandidat med alle publiceringsdatoer. Rækkerne for JavaScript og CSS bruger de endelige filer efter de to små CSS-rettelser. Scorerne var 71, 49 og 50 før, 82, 91 og 74 efter. Lighthouse advarede om en langsom testprocessor i dele af måleserien. Den endelige TBT spændte fra 324 til 1.570 ms. Resultaterne beskriver denne maskine med varierende belastning. Før registrering af datoer og de sidste visuelle rettelser gav en mellemliggende version 87 i median. Den lokale server sender ukomprimerede filer. De angivne gzip-størrelser er beregnet på filindholdet med samme indstilling på begge versioner. De er ikke observeret trafik fra GitHub.

## Ny måleserie efter fokusrettelsen

Efter 66 ekstra byte CSS til rullemarginen på mobil blev der kørt tre nye prøver med samme indstillinger. Ydelse var 91, 99 og 97 med median 97, LCP 1.210 ms, CLS 0 og TBT 206 ms. Tilgængelighed, bedste praksis og SEO gav hver 100. Forskellen i TBT kan ikke tilskrives en ændring i rullemarginen. Serierne illustrerer, hvor meget maskinens belastning kan påvirke målingerne. Der blev efterfølgende fjernet 10 byte CSS til kortvarig gennemsigtighed i dialoger. Se også den selvstændige måling af det offentlige websted i afleveringsrapporten.

## Søgehastighed og respons

Ved mobilvisning på 390 × 844 i Chrome blev der indtastet 19 bogstaver fordelt på fem søgninger. Medianen fra tastetryk til to tegnede billeder faldt fra 80,4 til 67,1 ms. 95-percentilen faldt fra 145 til 115,3 ms. Det længste registrerede Event Timing-svar steg fra 80 til 128 ms. Prøven omfatter automatisering, fokus og rydning af søgefeltet. Den er kørt uden kunstig CPU-begrænsning.

**INP hos faktiske brugere er ukendt.** Der er ingen indbygget sporing. Der er derfor ikke belæg for at erklære målet på højst 200 ms opfyldt for den offentlige hjemmeside.

En separat lokal Node-prøve uden DOM målte en søgning uden resultat med seks filtre. Hver prøve omfattede søgningen, en ufiltreret søgning og seks forsøg med ét filter fjernet. Medianen af 15 prøver efter fire opvarmninger gik fra 32,46 til 7,05 ms ved genbrug af de seneste ords træftal. Filtre, relevans og forslag beregnes stadig på ny.

## Tekniske beslutninger

- Den indledende visning har reserveret plads. Den genbruger de første kort efter netværkssvaret og læser skærmstørrelse via en medieforespørgsel. Herved undgås tvunget layout midt i opbygningen.
- Den synlige grafik og de to lokale skrifter er prioriteret. De to SVG-filer fylder samlet 16.929 byte før komprimering.
- Indeksering afgiver løbende tid til browseren, typisk efter 6 ms. Hentning af samme fil genbruges. De 111 detaljefiler hentes efter behov. Yderligere filter- og fejlvisninger har øget klientkoden.
- Udgivelsen måler 39,2 KiB for JavaScript og CSS, 401,5 KiB for kataloget og 527,4 KiB for HTML, aktiver og katalog samlet med almindelig gzip. CI-grænserne er 96, 512 og 864 KiB. Metoden er beskrevet i [udgivelsesvejledningen](DEPLOYMENT.md).

## Gentag prøven

Kør først produktionsbygningen og forhåndsvisningen som beskrevet i [README](README.md). Brug en separat terminal, undgå andre tunge opgaver, og behold samme browser og maskine.

```sh
npm install --prefix reports/redesign/bench --ignore-scripts --no-audit --no-fund lighthouse@13.9.1
node tools/perf-audit.mjs local http://127.0.0.1:4173/FreeAtlas/ 3
node tools/perf-audit.mjs live https://drdur88.github.io/FreeAtlas/ 3
node tools/verify-release.mjs
```

Rådata gemmes lokalt i reports/redesign. Resultaterne for den konkrete test hedder perf-before.json, perf-before-browser.json perf-release.json og perf-published-local.json. Test næste gang deling af søgedata i et mindre første svar og efterfølgende indlæsning af supplerende felter. Sammenhold både ventetid før første søgning og svartid ved filtervalg. En ny opdeling skal bevare hurtig adgang til de lokale søgefunktioner.
