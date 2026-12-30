# Designresearch for FreeAtlas

30. december 2026 · Udgangspunkt før redesign

FreeAtlas skal hjælpe en person fra en opgave til en gratis mulighed med forståelige vilkår. En besøgende kan kende navnet på et program, stå med en praktisk opgave eller have brug for at forstå sine rettigheder. De tre indgange skal kunne føre til det samme katalog.

## Metode

Undersøgelsen omfatter 23 tjenester. De første 13 er de ønskede referenceprodukter. De øvrige 10 er værktøjskataloger eller tjenester, der løser beslægtede opgaver. Jeg gennemgik offentlige sider, navigation, søgefelter, indholdshierarki og udgivernes beskrivelser af funktioner. For Google Maps og Spotify brugte jeg de officielle vejledninger, da de interaktive sider ikke kunne læses i tekstvisningen. Arc blev vurderet ud fra den nuværende overgangsvejledning. Free for Developers henviser selv til sit åbne katalog på GitHub.

Observationerne om FreeAtlas bygger på kildekoden og skærmbilleder af det oprindelige produkt ved 390 og 1.440 pixels. Forslagene er faglige vurderinger. Der er ikke gennemført interviews, målt konvertering eller afprøvet alle andre produkter på mobil. Referenceprodukternes farver og skrifter er kun vurderet, hvor udgiverne dokumenterer dem. Se [designsystemet](DESIGN_SYSTEM.md) for det valgte udtryk og [testrapporten](QA_REPORT.md) for efterprøvning.

## Hvad står i vejen for brugeren?

| Prioritet | Observation før redesign | Betydning for produktet |
|---|---|---|
| P0 · Kritisk | Gennemgangen fandt ingen dokumenteret fejl, der blokerede alle almindelige opslag. | En udgave, hvor kataloget eller de direkte links konsekvent fejler, skal standses før udgivelse. |
| P1 · Høj | Ved direkte opslag på “animationsfilm” begynder det første værktøjskort omkring 794 px nede på mobil og 876 px nede på stor skærm. Forsidens introduktion og genveje gentages over resultaterne. | Giv resultater mere plads ved aktive søgninger. Bevar søgefelt, fokus og mulighed for at rette teksten. |
| P1 · Høj | På forsiden får “Uden login” forskellig farve på to kort, fordi ét andet adgangsvilkår påvirker alle mærker på kortet. | Giv hvert vilkår en entydig betydning og vis altid ordene sammen med farven. |
| P1 · Høj | I den oprindelige `src/catalog.ts` udløser fejl et nyt forsøg på brugerens opfordring. Et hængende svar har ingen tidsgrænse i appen. | Sæt en tidsgrænse og tilbyd en ny indlæsning. Bevar de lokale startkort og det, brugeren har skrevet. |
| P2 · Mellem | Genveje til fire andre sider indsættes over kataloget, når søgeindekset kommer. Der er risiko for, at indholdet flytter sig under indlæsningen. | Hold navigation stabil og mål layoutskift under langsom indlæsning. |
| P2 · Mellem | De udvidede filtre viser 14 valglister og et afkrydsningsfelt i én gruppe. På en smal skærm vises kun et ikon på knappen til filtre. | Lad brugeren starte med emne og adgang. Gruppér de øvrige valg efter formål. Vis anvendte filtre og en tydelig vej tilbage. |
| P2 · Mellem | Kataloget har en standardrækkefølge uden en synlig sorteringsvælger. Søgning i guidelisten filtrerer kun det aktuelle skærmbillede. | Understøt en forudsigelig alfabetisk visning. Husk søgning og placering, når brugeren går tilbage. |
| P3 · Lav | Eksemplerne ved søgefeltet handler om AI, animation og satellitbilleder. De første kort handler om bibliotek, retshjælp og økonomi. | Gør hverdagsopgaver synlige som en mulighed allerede ved første besøg. |

## Referenceprodukter

| Produkt | Observation hos udgiveren | Konsekvens for FreeAtlas |
|---|---|---|
| [Apple Danmark](https://www.apple.com/dk/) | Et genkendeligt produktnavn følges af en kort sætning, en illustration og få valgmuligheder. | Hold navn, kort anvendelse og handling sammen. Lad illustrationen støtte søgefeltet. |
| [Stripe](https://stripe.com/) | Navigationen skelner mellem produkter, løsninger og udviklerressourcer. | Giv både kendte værktøjer og mere åbne opgaver en naturlig vej ind. |
| [Linear](https://linear.app/) | Handlingsord og eksempler fra produktets arbejdsflade forklarer arbejdsgangen. | Brug opgaveorienterede titler og vis det næste trin i en guide. |
| [Airbnb](https://www.airbnb.com/) | Søgning organiseres efter de valg, den besøgende allerede kender, eksempelvis sted og dato. | Lad den besøgende skrive sin opgave, før der stilles detaljerede spørgsmål om platform eller licens. |
| [Notion](https://www.notion.com/) | Ressourcer er grupperet efter målgrupper, inspiration og læring. | Forklar forskellen mellem et udvalg af ressourcer og et forløb med trin. |
| [Vercel](https://vercel.com/) | Navigationen adskiller produktområder fra læring og dokumentation. [Geist](https://vercel.com/geist/colors) beskriver særskilte farver til flader, rammer og tekst. | Brug et lille sæt farver med faste roller i begge temaer. |
| [Figma](https://www.figma.com/) | Korte beskrivelser af muligheder står ved siden af produktnavnene. | En person uden forkundskaber skal kunne vælge et værktøj ud fra dets anvendelse. |
| [Google Maps](https://support.google.com/maps/answer/3092445?hl=da) | Hjælpen forbinder navn, kategorier, filtrering og deling af resultater. | Et delt søgeresultat skal kunne åbnes med samme offentlige valg. |
| [GitHub Explore](https://github.com/explore) | Projekter, emner og redaktionelt indhold får forskellige overskrifter. | Vis en relevant guide som en guide, så den kan skelnes fra et værktøj. |
| [Arc](https://arc.net/) | Overgangssiden forklarer, hvordan faner, mapper og indstillinger videreføres i Dia. | Fortæl brugeren, hvad der gemmes lokalt, og hvordan en liste flyttes til en anden enhed. |
| [Raycast](https://www.raycast.com/) | Tastaturet bruges til at demonstrere genveje til handlinger. | Gør søgegenvejen synlig på skærme med tastatur og bevar en fuld betjeningsvej med berøring. |
| [Shopify](https://www.shopify.com/) | Produktmenuen opdeler værktøjer efter arbejdsopgaver som at bygge en hjemmeside. | Skriv titler som “Lav et kort” og placer tekniske forudsætninger længere nede. |
| [Spotify](https://support.spotify.com/dk-da/article/search/) | Samme felt understøtter flere typer indhold og mere præcise, kombinerede opslag. | Hold én hovedsøgning og giv adgang til præcisering med synlige filtre. |

## Direkte alternativer og beslægtede kataloger

| Tjeneste | Observation | Anvendelse i FreeAtlas |
|---|---|---|
| [AlternativeTo](https://alternativeto.net/) | Søgefeltet inviterer brugeren til at angive et kendt produkt. | Lad fx “Photoshop” føre til alternativer, også når brugeren ikke kender det faglige emne. |
| [Open Source Alternatives](https://opensourcealternative.to/) | Søgefelt, filtre og antal fund står før de enkelte opslag. | Placér antal resultater og filtre i samme område. |
| [European Alternatives](https://european-alternatives.eu/) | Der er egne indgange til kategorier og alternativer. Formålet med udvalget forklares. | Lad den besøgende vurdere, hvorfor et tilbud indgår, og hvad gratis adgang dækker. |
| [OpenAlternative](https://openalternative.co/) | Licenser, emneord og selvhostede løsninger er særskilte indgange. | Hold brugsret, pris, krav om konto og udgifter til drift adskilt. |
| [SaaSHub](https://www.saashub.com/) | Besøgende kan gå direkte til afgrænsede områder som projektstyring. | Gør emnevalg brugbart uden et søgeord. |
| [Free for Developers](https://github.com/ripienaar/free-for-dev) | Kataloget beskriver optagelseskrav og skelner mellem gratis niveauer og prøveperioder. | Forklar kvoter, tidsgrænser og eventuelt krav om betalingskort konkret. |
| [Product Hunt](https://www.producthunt.com/) | Tidsafgrænsede produktlister og emnekategorier har forskellige formål. | Lad nyheder bero på den faktiske første udgivelse. Undgå at bruge kontroldatoen som nyhedsdato. |
| [borger.dk](https://www.borger.dk/) | Både livssituationer, genveje og myndighedsemner tilbydes. | Giv brugeren mulighed for at tage udgangspunkt i egen situation og gå direkte til en officiel kilde. |
| [National Data Library](https://www.data.gov.uk/search) | Datasøgningen afgrænses bl.a. efter udgiver, emne og format. | Lad den faglige bruger se præcise filtre og kilder uden at fylde hele forsiden med dem. |
| [Open Library](https://openlibrary.org/) | Emner, lister, avanceret søgning og egne bøger har adskilte indgange. | Adskil redaktionelle samlinger fra personlige bogmærker. |

## Designbeslutninger, der kan efterprøves

- **En nordisk kystguide.** Et kompas og en kystillustration knytter kataloget til atlasnavnet. Cremefarver og lys himmel danner baggrunden, mens blågrøn og okker markerer udvalgte detaljer. DM Sans bruges til betjening og læsning, og Fraunces understreger udvalgte ord. Emneikoner og en vandret række genveje hjælper med orienteringen. En kompakt resultatvisning giver plads til selve opslagene.
- **Opmærksomhed og farve.** Brug den tydeligste kontrast til søgning og den aktive handling. Et advarselssignal skal altid ledsages af en konkret forklaring. Antagelsen er, at konsekvent brug gør det lettere at afkode vilkår. Der er ikke grundlag her for at tilskrive bestemte farver en universel psykologisk virkning.
- **Typografi og illustration.** Brug få genkendelige tekstniveauer og plads til lange danske sammensætninger. På brede skærme kan en illustration give forsiden identitet. Ved en konkret søgning har resultatet førsteprioritet. [GitHubs typografivejledning](https://primer.style/product/getting-started/foundations/typography/) og [layoutvejledning](https://primer.style/product/getting-started/foundations/layout/) beskriver læsbarhed og forskellige skærmstørrelser.
- **Færre samtidige valg.** Gruppér relaterede oplysninger visuelt, og fold specialvalg ud efter behov. [Nærhedsprincippet](https://lawsofux.com/law-of-proximity/), [Hicks lov](https://lawsofux.com/hicks-law/) og [kognitiv belastning](https://lawsofux.com/cognitive-load/) giver en begrundelse for at vise mere information gradvist.
- **Betjening og fejl.** Placér hyppige handlinger ensartet og med plads til fingrene. Vis, når en handling lykkes, og tilbyd at fortryde eller prøve igen. Se [Fitts’ lov](https://lawsofux.com/fittss-law/), [Jakobs lov](https://lawsofux.com/jakobs-law/) og [Nielsen Norman Groups principper](https://www.nngroup.com/articles/ten-usability-heuristics/).

## Brugerrejser til næste evaluering

1. **Første besøg.** Søg efter en lydbog. Find bibliotekskravet, inden du forlader FreeAtlas. Tjek, om beskrivelsen er forståelig uden kendskab til adgangskoderne i databasen.
2. **Tidspres.** Søg på en hverdagssituation som en defekt vare. Find hjælp, betingelser og den oprindelige kilde. Gå tilbage uden at miste søgningen.
3. **Erfaren bruger.** Find et program til billedbehandling, afgræns til brug uden login og sammenlign to muligheder. Del resultatet og genåbn linket i en ny fane.
4. **Mobil og forstørrelse.** Åbn en guide, markér et trin og gem en ressource. Gå tilbage. Tjek, at overskrifter, navigation, lukknap og næste trin er tilgængelige på en smal skærm og ved forstørrelse.
5. **Ingen resultater eller svagt net.** Kombinér uforenelige filtre og fjern ét valg. Afbryd derefter indlæsningen. Kontrollér, at der stadig er en brugbar vej videre.
