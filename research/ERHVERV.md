# Erhvervsbrug og videreformidling

Gennemgangen dækker 2.649 eksisterende ressource-id’er. 1.520 får et afgrænset ja, 525 et afgrænset nej og 604 en uafklaret status. Af de 1.307 tidligere uafklarede blev 663 ændret til ja og 40 til nej. De 857 tidligere ja og 485 tidligere nej er bevaret efter kontrollen. I flere tilfælde gælder svaret kun for en bestemt del af tilbuddet.

## Sådan læses felterne

- **commercial** handler om den beskrevne gratis anvendelse. For software gælder det typisk at bruge programmet i en virksomhed. For bøger og medier gælder det kommerciel genbrug af indhold. For offentlige tilbud gælder det, om en virksomhed er omfattet af det konkrete tilbud.
- **scope** angiver, hvilken anvendelse der er dokumenteret, og hvilke forbehold der har betydning. Et ja til erhvervsbrug dækker ikke automatisk videredistribution, videresalg, hosting, betalte API’er, tredjepartsfiler eller varemærker. Et nej til kommerciel genudgivelse forhindrer ikke almindelig læsning.
- **source** linker til det bedste fundne belæg, eksempelvis udgiverens vilkår, en licensfil, et officielt katalogopslag eller et pakkeregister. Ved uafklaret status kan linket alene dokumentere adgang, en enkelt del eller behovet for at undersøge den konkrete udgave.
- **basis** er `license` for identificerede licensvilkår og public domain, `terms` for andre udgivervilkår eller udtrykkelige anvendelsesbeskrivelser og `unresolved` når et samlet svar ikke er underbygget. En uafklaret status kan skyldes forskellige licenser, et rent personligt tilbud eller manglende belæg. Den må ikke filtreres som et ja.
- **licenses.json** rummer 1.948 navne eller præcise licensangivelser knyttet til id’er. Er der ingen navngiven licens, er det sikrere at vise de konkrete brugsvilkår. En eventuel ældre, generisk licens bør ikke genindsættes som dokumentation.

## Kontrol af større samlinger

| Samling | Antal | Kontrol og afgrænsning |
|---|---:|---|
| F-Droid | 267 | App-id i katalogets URL blev slået op i det officielle [maskinlæsbare indeks](https://f-droid.org/repo/index-v2.json). Licensfeltet i appens metadata gælder den frie kode. [Optagelsesreglerne](https://f-droid.org/en/docs/Inclusion_Policy/) skelner mellem funktionel kode og bl.a. andre aktiver. |
| KDE | 183 | 181 programkort på [KDE Apps](https://apps.kde.org/) havde et individuelt licensfelt. For [K3b](https://raw.githubusercontent.com/KDE/k3b/master/src/main.cpp) og [Konqueror](https://raw.githubusercontent.com/KDE/konqueror/master/src/konqmain.cpp) blev hovedprogrammets SPDX-angivelse anvendt. |
| Tekniske biblioteker | 175 | Registrenes aktuelle licensfelter, klassifikationer og indlejrede licenstekster blev holdt op mod katalogets normaliserede licensnavne. Se den enkelte post for link til [PyPI](https://pypi.org/) eller [npm](https://www.npmjs.com/). Underkomponenter, afhængigheder, modeller og datasæt kan have egne licenser. |
| Open Textbook Library | 560 | Både bog-id og katalogets bog-URL blev matchet mod [det officielle CSV-udtræk](https://open.umn.edu/opentextbooks/textbooks.csv). CC BY og CC BY-SA gav 209 ja. CC BY-NC og CC BY-NC-SA gav 351 nej. Licensversion er ikke udledt, når eksporten kun angiver familien. |
| PhET | 112 | [PhETs vilkår](https://phet.colorado.edu/en/licensing) angiver CC BY-NC 4.0 for HTML-simuleringer. Der er særskilte regler for kommerciel brug, kildekode og Studio. |
| Statistikbanken | 460 | [Danmarks Statistik](https://www.dst.dk/da/Statistik/hjaelp-til-statistikbanken/api) tillader kommerciel brug med kildeangivelse og beskriver vilkårene som svarende til CC BY 4.0. |
| Borger.dk | 212 | [Rettighedssiden](https://www.borger.dk/om-borger-dk/jura-cookies-og-tilgaengelighed/rettigheder) angiver bl.a. god skik, tydelig kilde og hensyn til andre rettighedshavere. Der er ikke udledt én fælles kommerciel ret til tekst, illustrationer og selvbetjening. |

De resterende 680 poster blev gennemgået som enkeltressourcer med søgning i udgiveroplysninger, licensfiler, brugerbetingelser, prissider og rettighedsmetadata. Ved utilstrækkeligt belæg er der tilføjet et konkret forbehold eller en forklaring ud fra ressourcetypen. Ikke alle links kunne maskinlæses direkte. Nogle vilkår er derfor læst i webindekserede uddrag af officielle sider. Et linktjek alene er ikke en licensverifikation.

## Centrale skel

- [Open Source Initiative](https://opensource.org/faq) og [GNU’s licensvejledning](https://www.gnu.org/licenses/gpl-faq.html) beskriver erhvervsbrug og distribution. [AGPL](https://www.gnu.org/licenses/agpl-3.0.en.html) har særlige krav til brugeres adgang til kildekode ved ændrede versioner, der stilles til rådighed over et netværk. En konkret app kan kræve tredjepartstjenester med andre vilkår.
- [Creative Commons](https://creativecommons.org/cc-licenses/) skelner mellem kreditering, deling på samme vilkår, forbud mod deling af bearbejdelser og begrænsning til ikke-kommercielle formål. NC vedrører formålet med brugen. Den enkelte udgave og undtagelserne i den går forud for et katalogresumé.
- [Open-Meteo](https://open-meteo.com/en/pricing) har frie data og begrænset adgang til den gratis API. [Story Architect](https://starc.app/download/) skelner mellem den frie kerne og lukkede tilvalg. [ShareTextures](https://www.sharetextures.com/p/license) kalder ordningen Custom CC0 og har egne distributionsbegrænsninger. Derfor står den ikke som almindelig CC0.
- [Pencil2D](https://github.com/pencil2d/pencil) angiver GPL-2.0 i projektets kildelager. [Energi Data Service](https://www.energidataservice.dk/terms-and-conditions) og [Project Euler](https://projecteuler.net/copyright) angiver den konkrete CC-licens på deres vilkårssider.

Nye ressourcer uden for den oprindelige pulje på 2.649 id’er er ikke medregnet. Ved opdatering bør man prioritere ændrede planer, nyudgivne bogversioner, samlinger med blandede rettigheder og programmer, der er gået fra lokal installation til en driftet tjeneste.
