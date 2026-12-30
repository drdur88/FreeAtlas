# Ændringslog

## 30. december 2026 · FreeAtlas 2.0

- Tilføjet 2.351 opslag til 5.000 i alt og bevaret tidligere id’er.
- Tilføjet 50 fagkasser i 10 fagområder og 150 guides med 458 trin.
- Tilføjet vurdering, kilde, dato og filter for erhvervsbrug.
- Udvidet datavalidering og browsertest. En lokal HTML-fil kan bygges med `node tools/standalone.mjs`.
- [Se kontrol og kildegrundlag](research/KONTROL.md).

## 30. december 2026 · første udgivelse

### Søgning og brug

- Søgefeltet er i centrum på forsiden. En indsendt søgning giver et kompakt resultatområde. Direkte links, filtre og sortering efter relevans, A–Å og Å–A kan deles.
- Søgning på dansk håndterer bl.a. både “på” og “paa” samt opgaver med Word, Excel og PowerPoint. Der er tilføjet søgning i samlinger og gendannelse af tekst ved tilbagegang fra en guide.
- De ekstra filtre er opdelt i adgang, brug og kildekontrol. Kort viser adgangskrav med tekst. Genveje til værktøjskasser, rettigheder, tips og personlig adgang er samlet.
- Mappemenuen bevarer fokus ved valg. Tilbagetasten gendanner placering og valgte trin. En delt værktøjskasse har en vej tilbage til de andre kasser.

### Design og tilgængelighed

- Nyt kompas, kystlandskab, typografi, emneikoner og farvepaletter til begge temaer. Illustrationer og skrifter leveres lokalt.
- Ændrede skærmbredder, tastaturfokus, zoom, reduceret bevægelse og mobile tabeller er dækket af lokale browserprøver.
- Dialoger åbner med fuld kontrast gennem hele animationen. Mobilfiltre har plads til fokusrammen efter lukning.

### Data og drift

- 2.649 kort med bevarede ID'er, 152 guides, 29 samlinger, 16 rettigheder og 40 tips. Kildeoplysningerne om de 254 manuelt undersøgte links kontrolleres i den byggede version.
- Søgning opbygges i korte arbejdspas. Startudvalget bevares, mens hele kataloget hentes. Indlæsning har tidsgrænse, datakontrol og genforsøg ved fejl.
- Import af private valg og validering af adresser er strammet. Der er tilføjet test af fejltilstande, browsermotorer, filstørrelser og de publicerede filer.
- GitHub Actions er konfigureret til at teste ændringer og udgive den godkendte bygning fra main via Pages. Udgivelsesdatoer for de enkelte kort føres separat i [publication.json](publication.json).
