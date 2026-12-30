# Datagrundlag for offentlige datasæt

Denne leverance indeholder 1.083 katalogposter fra seks selvstændige datakilder. Hver post henviser til en identificerbar tabel eller et publiceret datasæt. Kataloget har danske redaktionelle titler. Data, feltnavne og kildesider vises på udgivernes sprog.

| Udgiver | Antal | Licensgrundlag |
| --- | ---: | --- |
| Eurostat | 398 | [Eurostats genbrugsvilkår](https://ec.europa.eu/eurostat/help/copyright-notice) |
| Danmarks Statistik | 214 | [Statistikbankens API og vilkår](https://www.dst.dk/da/Statistik/hjaelp-til-statistikbanken/api) |
| Statistisk sentralbyrå i Norge | 213 | [Statbank Norway og CC BY 4.0](https://www.ssb.no/en/statbank1/hvordan-bruke-statistikkbanken) |
| Open Data DK og danske offentlige udgivere | 111 | [Katalog med licens pr. datasæt](https://portal.opendata.dk/api/3/action/package_search?rows=1000) |
| Statistiska centralbyrån i Sverige | 106 | [Vilkår for SCB’s åbne statistikdata](https://www.scb.se/omscbse) |
| Helsinki Region Infoshare og lokale udgivere | 41 | [Katalog med licens pr. datasæt](https://hri.fi/data/api/3/action/package_search?rows=1000) |

## Genbrug i virksomheder

Feltet `commercial` vedrører genbrug af de omfattede data. Der kan være særlige vilkår for tredjepartsindhold, personoplysninger, billeder og logoer. Et link til en dynamisk tabel peger på udgiverens aktuelle version. Nye udgaver kan have ændrede licensforhold.

- Danmarks Statistik tillader kommerciel anvendelse med kildeangivelse og sammenligner egne datavilkår med CC BY 4.0. Der blev også hentet tabelmetadata og filtreret på mulige særvilkår i fodnoterne.
- SSB angiver CC BY 4.0 for udtræk i Statistikkbanken. Grænsen for en download er 300.000 celler.
- SCB frigiver åbne statistiktabeller under CC0 1.0. Angiv SCB som kilde. Kataloget omfatter alene tabeller hvor SCB selv står som kilde.
- Open Data DK og Helsinki Region Infoshare har andre licenser i de samlede kataloger. Hver udvalgt post havde `license_id=CC-BY-4.0` i udgiverens metadata. Oplys den konkrete udgiver. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) tillader også kommerciel bearbejdning med kreditering, henvisning til licensen og oplysning om ændringer.
- Eurostat tillader kommercielt genbrug af egne statistikker med kreditering. Angiv DOI og dato for opslag, eller link til datakode og dato for tilpassede tabeller. Markér ændringer og oplys, at Eurostat ikke er ansvarlig for bearbejdningen. Indhold med andre rettighedshavere falder uden for den generelle tilladelse. Der er filtreret på `source=ESTAT` og fravalgt kendte eksterne kilder. Et CC BY-mærke for redaktionelt indhold på et EU-websted kan ikke alene afgøre en tabels vilkår.

## Kontrol og reproduktion

I mellemfilen `data.json` er `directUrl` den officielle indgang og `sampleUrl` et konkret udtræk. I `evidence.json` ligger én kontrolpost pr. id med prøvelink, format, resultat og licenshenvisning. Kontrolfilen indeholder ingen rå persondata.

- 931 offentlige tabeller gav HTTP 200 og mindst én talværdi uden login. Heraf kom 214 fra Statistikbankens CSV-felt INDHOLD og 717 fra JSON-stat med kilde-id fra SSB, SCB eller Eurostat. For disse 717 udtræk blev værdiernes numeriske datatype kontrolleret. Ved CSV blev der krævet mindst ét ciffer i en indholdscelle.
- 152 lokale datasæt gav både en identificerbar katalogside og et filudtræk uden login. Prøven omfattede filtype, kolonneoverskrift og rækker for CSV eller strukturkontrol af JSON, geodata og regneark. Kontrollen kan ikke fastslå datasættenes fuldstændighed eller indholdet i hver enkelt række.
- Ud over API-kontrollen blev 10 danske, 10 norske og 10 europæiske tabelindgange stikprøvekontrolleret. Alle 30 returnerede HTTP 200. Der er ikke gennemført en individuel visuel browsertest af disse databaser. SCB-poster linker direkte til den dokumenterede maskinlæsbare prøve med JSON-stat, hvilket står i begrænsningsfeltet.
- Navn, id, direkte URL, prøve-URL og beskrivelse er unikke i leverancen. Direkte URL'er er sammenholdt med det eksisterende katalog. Alle 460 eksisterende DST-koder er udelukket. Serier er udvalgt efter emne, og geografiske, tidsmæssige og sproglige varianter af samme datasæt er fravalgt. Forskellige opgørelser kan belyse samme emne.

## Officielle tabelkataloger

- [Danmarks Statistik](https://api.statbank.dk/v1/subjects?lang=da&format=JSON&includeTables=true&recursive=true)
- [Statistisk sentralbyrå](https://data.ssb.no/api/pxwebapi/v2/tables?lang=no&pagesize=1000)
- [Statistiska centralbyrån](https://statistikdatabasen.scb.se/api/v2/tables?lang=sv&pagesize=1000)
- [Eurostat](https://ec.europa.eu/eurostat/api/dissemination/catalogue/toc/txt?lang=en)
