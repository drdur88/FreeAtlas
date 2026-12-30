# Sikkerhed og privatliv i FreeAtlas

## Meld et problem

Brug **Rapportér link** på et ressourcekort til en fejl i adresse eller indhold. Udkastet indeholder ressourcens navn, id og webadresse. Gennemlæs det før deling. Hold personoplysninger, adgangskoder og oplysninger om sikkerhedsfejl ude af offentlige sager.

Ved et sikkerhedsproblem bør du kontakte projektets vedligeholder privat. Brug GitHubs **Report a vulnerability**, hvis funktionen er slået til på projektet. Medtag dato, berørt visning, browser, forventet resultat og hvad du observerede. Brug fiktive eksempler og beskær skærmbilleder. Del aldrig din fulde eksportfil som fejlrapport.

## Hvad gemmes hvor?

| Oplysning | Håndtering |
|---|---|
| Søgning og filtre | Søgningen kører lokalt. En adresse kan indeholde søgeord og filtre. De kan fremgå af historik, delte links og værtslog ved åbning eller genindlæsning. |
| Profilvalg og kommune | Valgene bruges i den åbne side og nulstilles ved genindlæsning. |
| Bogmærker, mapper, tema og trin | Vedvarende valg gemmes i browserens `localStorage` under `freeatlas.v1`. Ved blokeret lager gælder nye valg kun, mens siden er åben. |
| Eksport og import | Eksporten er en læsbar JSON-fil, som også indeholder mappenavne. Import læser filen lokalt, kontrollerer formatet og sammenfletter valg. Vælg kun filer, du har tillid til. |
| Brevudkast | Teksten redigeres på siden og kan kopieres til udklipsholderen. FreeAtlas gemmer og sender ikke dit brev. |

På en delt computer bør du undgå private mapper. **Ryd gemte** påvirker bogmærkerne. Vil du fjerne alle lokale valg, kan du rydde webstedsdata i browseren, når du har sikret en eventuel eksport. Denne handling kan også påvirke andre sider på samme værtsnavn. Hentede eksportfiler og browserhistorik fjernes særskilt.

## Før en offentlig udgivelse

1. Kontrollér `git status --short --untracked-files=all` og `git diff --cached --stat`. Gennemse indholdet af ændringerne. Udelad lokale rapporter, kandidater, eksportfiler, private stier og legitimationsoplysninger. Et offentligt repository gør også versionsstyrede filer uden for hjemmesiden synlige.
2. Behandl alle værdier i `VITE_*` som offentlige. `VITE_ISSUE_REPO` må kun indeholde et projektnavn på formen `ejer/projekt`. Hold tokens i det relevante driftsmiljø. Frontend behøver ingen nøgle.
3. Gennemgå ændringer i pakkelåsen og GitHub Actions. Installér med `npm ci` og kontrollér adviseringer med `npm audit`. Fasthold fastlåste Actions-versioner, og giv kun udgivelsesjobbet skriverettighed til Pages.
4. Kør testene i [README](README.md) og `python tools/validate.py --schema --dist` efter build. Kontrollen gennemgår tilladte filtyper, datafilernes fingeraftryk og overensstemmelsen med kataloget. Udgiv kun `dist/`.
5. Hvis en hemmelighed er delt, skal den straks tilbagekaldes hos udstederen. Undersøg også versionshistorik, logfiler og udgivne filer. Erstat berørte nøgler og gennemgå adgangen, før du genudgiver.

## Grænser for kontrollen

Eksterne ressourcer åbnes i en ny fane med `noopener noreferrer`. Tjek destinationen før login eller download. Udbyderens indhold, omdirigeringer og vilkår kan ændre sig efter en kontrol.

De [redaktionelle netværksjob](tools/maintenance/README.md) kører adskilt fra hjemmesiden. De bruger en liste over godkendte værter, HTTPS, begrænsede svarstørrelser og tidsgrænser. Gennemgå rapporterne manuelt før ændringer i kataloget. Behandl rapporter fra offentlige Actions som offentlige, selv om lokale rapportmapper er udeladt fra Git.
