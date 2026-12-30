# FreeAtlas · designsystem

Brugeren skal kunne beskrive en konkret opgave og se, hvad gratis adgang indebærer. Det første skærmbillede prioriterer søgning. Når en søgning er sendt, overtager resultater, emner og adgangskrav pladsen fra forsideillustrationen. Se [undersøgelsen af 23 produkter](DESIGN_RESEARCH.md) og [den kritiske gennemgang](REVIEW.md).

## Farver og tekst

[Variablerne i style.css](src/style.css) styrer begge temaer. Systemets farvevalg er udgangspunktet. Et aktivt valg af lyst eller mørkt tema huskes i browseren.

| Funktion | Lys | Mørk |
|---|---|---|
| Baggrund | #F7F9F8 | #0E202E |
| Kort og dialoger | #FFFFFF | #182F3E |
| Brødtekst | #122F40 | #F4F8F6 |
| Hjælpetekst | #4E6471 | #B7CDD7 |
| Primær handling | #00695F | #79E2CD |
| Tekst på primær handling | #FFFFFF | #0A2C39 |
| Tastaturfokus | #0D62BE | #FFBD75 |
| Vilkår og advarsler | #7B430E på #FFF0D9 | #FFE4A8 på #513A1A |

Orange #FA8043 markerer solen, kompasnålen og understregningen i overskriften. Brug tekst til krav om login, begrænsninger, fejl og valg. Farve er et supplement. Brug varslingsfarven til et reelt forbehold og grøn til den primære handling.

DM Sans er standardskriften med 16 px grundstørrelse og linjehøjde 1,5. Fraunces i kursiv fremhæver et enkelt ord i forsidens overskrift. Ved langsomme skriftdownloads bruges systemskriften eller Georgia. Begge variable latinske skrifter hentes fra samme websted. Bevar æ, ø og å i alle størrelser og vægte.

## Komposition

- Brug 4 px som grundmål. Typiske mellemrum er 8, 12, 16 og 24 px. Knapper har normalt 12 px hjørner, kort 16 px.
- Standardindhold har højst 1.220 px bredde og på store skærme op til 1.400 px. Kort vises i tre kolonner, i fire fra 1.880 px, i to op til 960 px og i én ved højst 700 px tilgængelig bredde.
- Under 841 px får navigationen sin egen række. På telefoner ligger emne og adgang ved siden af knappen til øvrige filtre. Lange emner får egen plads i underfilteret. Sammenligning har sin egen vandrette rulleflade med rækkeoverskrifter.
- [Kysten](src/coast.svg) og [kompasset](src/compass.svg) er originale SVG-filer. Kysten ligger ved siden af søgefeltet på brede skærme og under forslagene på mobil. Dekorativ grafik har tom alternativ tekst. En ny illustration skal kunne beskæres uden at skjule oplysninger.
- Lucide-ikonerne følger tekstfarven. Knapper med et enkelt ikon skal have tilgængeligt navn. En funktion skal kunne forstås uden lokalkendskab til et ikon.

## Interaktion og tilstande

1. **Søgning** kan aktiveres med skråstreg. Vis en konkret vej videre ved nul resultater. Skrivning skal kunne begynde under indlæsning. Bevar en allerede indtastet forespørgsel ved netværksfejl.
2. **Kort** viser kategori, navn, beskrivelse og vilkår før handlingerne. Detaljer åbner internt. Åbn fører til udgiveren i en ny fane. Ukendte vilkår må aldrig fremstilles som en fordel.
3. **Filtre** viser aktive afgrænsninger, som kan fjernes enkeltvis. Delte søgninger husker rækkefølgen. Gemte mapper og profilvalg har ingen plads i delte søgelinks.
4. **Tastatur** bruger synlig fokusramme på 3 px, springlink, naturlig tabulatorrækkefølge og Escape i dialoger. Hovedhandlinger har mindst 44 px højde. Systemets valg om reduceret bevægelse slår overgange fra.
5. **Ventetid og fejl** har separate beskeder for katalog, detaljefiler og lokal lagring. Startudvalget skal kunne bruges ved fejl i kataloget. Et genforsøg må genbruge en igangværende hentning.

Ved ændringer af komponenter kontrolleres smalle telefoner, tastatur, zoom, begge temaer, lange titler, tomme visninger og netværksfejl. Se [testvejledningen](QA_REPORT.md).
