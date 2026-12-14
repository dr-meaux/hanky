# HANKY — Fase 12: onafhankelijk herbeoordelingsrapport
**14 december 2026 · ontwerpbeoordeling, geen testcertificaat**

## Oordeel
Behoud de creatieve richting en de vier hoofdpersonages. Start met de stille trial, niet met volledige productie. Het sterke concept is de combinatie van fysieke vrijheid, een maker die zijn eigen wereld verkeerd begrijpt, en een kleine persoonlijke ontdekkingsreis. De grootste onzekerheid is niet of de regels mooi geschreven zijn, maar of de shooter in de echte engine een afwisselend verhaal kan dragen. De gebruiker vroeg om grondige controle, niet om kritiekloze bevestiging. Daarom zijn meerdere beslissingen uit de eerdere eigen ontwerpen aangescherpt of teruggedraaid. Geen volledig nieuwe plot gekozen: de zwaktes zijn met beperktere ingrepen testbaar.

## 1. Bronnen en methode
Geopend: oorspronkelijke `HANKY-Story-and-Tutorial.md` (canon/mechanics, tutorial, 36 legacy clips, 16 originele reactiekandidaten en scope); `HANKY-Fase10-Script-Bible.md` (volledig script, hoofdstukcontracten, cuebeoordelingen); `HANKY-Fase10-Cue-Sheet.csv`; `HANKY-Fase10-Opnamelijst.csv`; `HANKY-Fase11-Implementatieplan.md`; `HANKY-Fase11-Cue-Integration.json`. Vergelijking van bronvelden, cue-ID's, opnamegegevens, verwijzingen en sequenties programmatisch; inhoudelijke controle langs de causale keten, fysische voorwaarden, kennisregels, spelersalternatieven, taal, timing en scope. Bronhashes in Data Audit. Geen afzonderlijk volledig onderzoeksarchief van fase 2–5, echte engine, technische briefing, audio of testdata beschikbaar. Fase 1–9 beoordeeld aan de hand van de geconsolideerde besluiten in de latere bronnen en de gesprekshistorie; geen nieuwe systematische literatuurreview en geen claim van onafhankelijk bewijs van plezier. De audit is een nieuwe redactionele controle van eerder eigen werk, niet beoordeling door een afzonderlijke onafhankelijke onderzoeker.

## 2. Integrale kwaliteitscontrole per facet

| Facet | Wat werkt | Sterkste bezwaar | Eindbesluit / bewijs nodig |
|---|---|---|---|
| Creatieve identiteit | Fysieke sandbox + droge geschiedenis | Te veel thema's zou verhaal vertragen | Eén route-avontuur, satire als laag. Success stays success. P1 test vrij experiment. |
| Doelgroep | Concrete actie, korte statusgrappen, herkenbare vriend | 12-jarigen verschillen; Engels, scherm en timing kunnen verhaal maskeren | HUD letterlijk, essentiële recaps, mute/skip, NL test/vertaling indien nodig. Geen leeftijdsnorm bewezen. |
| Lore | Oudere wereld onder GODs oppervlakte | Kist is geen archeologisch bewijs; open mysteries kunnen onbevredigend voelen | Getuigenis duidelijk als zodanig, B maakt geschiedenis bruikbaar. Geen extra uitleg over bedrock/platforms/kistmakers. |
| Humor | Interactie en zelfcorrectie, Gary callback, kroon, top bit | Narrator overneemt alle aandacht, grap zonder zichtbaar feit, teveel intellectuele taal | Minder optionele voice, default OFF voor complexe reacties, P0 onafhankelijk. Test spontaan lachen/retell. |
| Hanky | Speler als stille pionier | Wordt uitsluitend loopjongen | Doelen, geen voorgeschreven route behalve noodzakelijke fysieke B-clearance. Geen gedachten toeschrijven. |
| Gary | Vrijwillige oefenrol, eigen vraag en ontdekking | Slachtoffercliché, speler hecht zich misschien niet | Direct consent/naam, concrete uitwegvraag, eigen onderste aansluiting. Geen emotionele monoloog. Test of speler bijdrage begrijpt en wil helpen. |
| Tready | Een herkenbare organisator | Doet niets behalve bevelen, kroon zonder asset | Praktisch advies T08, daadwerkelijke verdedigingscontext; gag alleen met king-beat. Geen nieuwe kroonpipeline. |
| GOD | Zelfde stem, persoonlijke geschiedenis en oplossing | Alwetendheid, voorspelbare identiteit, informatie kunstmatig achterhouden | Vroege B-melding, reveal aan begin C04, kennis begrensd. Werkelijke twist is de top bit en cap, niet alleen naam. |
| Plot | Cause/effect, concrete terugkeer | Gary kan respawnen; waarom niet zelf terug? | Oefenrespawn niet gelijk aan teleport; A gevaarlijk en B afgedekt, level toont fysieke beperking. Geen doodstimer. Gary helpt zelf. |
| Tutorial | Direct bewegen/schieten, korte resultaatsdoelen | Nog steeds oefentoets, verkeerd event, skip mist Gary | Cumulatief vroege acties, skip, echte KO/credit, vrije bouw; label/recap. P1 meet tempo en frictie. |
| Campaign | Bouwen, ontdekken, platforms, afdaling/opstijgen | Herhaalde waves, lege graafroute, onnodige klim | 2b/Flyers/hazards default OFF en alleen bij meerwaarde aan; klim naar B geografisch nodig; korte routes. P3 merge bij repetitie. |
| Finale | Mechanic weerspiegelt GODs eerdere ingreep | B bereikt zonder opening; Gary's terugkeer enkel verteld | B clearance én shaft reach; actuele recheck bij exit; canonical epilogue. Geen pathfinding, open afwijkingsgrens. P2/P3 blocker als level onbetrouwbaar. |
| Script/cues | Stabiele IDs en gescheiden functies | Vrije tekstvoorwaarden, dangling refs, timingraces | CSV herziene bron, expliciete sequenties, typed guards, tests. Geen runtime eval. |
| Audio | Droog en warm; stilte | Te veel clips vóór pacing bewezen, ontbrekende audio blokkeert | Eerst tekst, minimum trialaudio; default geen extra voices; geen productie disabled cues. |
| Architectuur | Dunne laag boven bestaande engine | Overengineering, dubbele scheduler, ongeverifieerde API's | T00, bestaande hooks, één runner, roster/epochs, geen nieuwe engine. |
| Checkpoints | Reproduceerbaar herstel | Fort verdwijnt onverwacht, verkeerde inventory/loot of facts | Eerlijke resetmelding; transacties; snapshots alleen indien bestaand en getest. |
| Offline/save/HUD | Compacte browserlaag | Autoplay/storage/cacheversies kunnen verschillen | Verificatie op werkelijk ondersteunde devices, text fallback, local save error, derive unlocks, geen belofte first-visit offline. |

## 3. Prioriteiten en definitieve correcties

| ID | Ernst | Bevinding | Afhandeling in 2.0 |
|---|---|---|---|
| R01 | Blocker | Regio B bereikt ≠ cap open, neutrale dialoog lost oorzaak niet op | Master §4, C05_H01/H02/H07/D02/H03, A36–38. Actuele tank-sized clearance incl nieuwe blokken. |
| R02 | Blocker | Exit clear + Hanky boven ≠ Gary terug | Master §4/6, C06_H08, epiloog gate, A24–26/A39–40. Abstractie expliciet; geen verborgen simulatieclaim. |
| R03 | Hoog | Intro/skip/early shoot kan Gary naam, vrijwilligheid en tweede-tank setup missen | C01_N06/G01/G02/M01_H15/H18, A05/A09/A41. Geen fake skillflags. |
| R04 | Hoog | Gary's motivatie te abstract en Tready te passief | C02_G04/T05/T08; toon uitwegvraag en bruikbare voorbereiding; geen extra dialoogmonoloog. |
| R05 | Hoog | GOD zou bruikbare B-kennis kunnen uitstellen en climax vertragen | Behoud melding C02_N05; R1 vóór klim; A43 publieke identiteit vs interne facts. |
| R06 | Hoog | D3 'return' verschijnt vóór benodigde ontdekkingen | C03_H06 samengestelde gate, A42. |
| R07 | Hoog | C04 B bereikt terwijl gestarte groep actief | C04_H08, A20. Optioneel nooit alsnog achter speler spawnen. |
| R08 | Hoog | Herhaalde wave/precision jumps, voice overload | Default tweede aanval/flyers/mole/hot spring OFF tot prototype; shorter if bland. 30 rows optioneel OFF; andere cues context-guarded. |
| R09 | Middel | “Not jump observed” verbergt double jump; stale Gary-reactie en volgordefout | C01_H11/H12, S01/G03/G04, G1, expliciete sequenties. |
| R10 | Middel | Walls slow enemies onvoorwaardelijk terwijl effect onbekend | C02_H05 neutraal advies, C01_H19 alleen bij bewezen bruikbaarheid. |
| R11 | Middel | Cue-referenties C06_N03/C04_N04 bestaan niet | C06_D03/C04_D04, redactionele notes. |
| R12 | Middel | M01_H10 claim opening terwijl speler deze kan veranderen | Neutraliseer actuele claim, maar behoud hard fysieke gate in gameplay. |
| R13 | Hoog | Ontbrekende scene/failed storage kan speler misleiden | M01_H16/H17, A03/A26/A33, validatie. |
| R14 | Hoog | Meerdere facts en cues kunnen voortgang per ongeluk aan clip-end koppelen | Runner commits onafhankelijk, explicit presentation sequencing en epoch. |
| R15 | Hoog | Geen empirisch bewijs van humor/affect, geen code | Alle 45 tests NOT_RUN; P1–P4 beslisgates, geen volledige release. |

## 4. Redactionele selectie
De beste vier ankers blijven de oorspronkelijke opening (in retrospect), echte double-jump zelfcorrectie, “The top bit.” en “Hello again.” bij Gary's hereniging. Ze hebben verschillende functies en kunnen niet allemaal door een losse punchline worden vervangen. De vijfde payoff is Gary die zelf de aansluiting heeft gevonden en GOD die zijn openingsgeschiedenis moet corrigeren. Geen vijf eindes stapelen. Palm-coda alleen als alternatief; oorlog en betekenis-van-het-leven-hoofdstuk niet terugzetten. Geen extended Gary running gag; G04/G05 test-only. Optionele boundary/bedrock/vent/X-grappen produceren pas na core. De volledige historische legacy-redactie uit fase 10 blijft archief; geen afgewezen tekst in runtime terughalen. De huidige 213 rows zijn de leidende set, inclusief 7 nieuwe cues, niet 213 verplichte afspeelmomenten. Exacte gewijzigde fields staan in Cue-Wijzigingen; afgeleide sequence annotaties opnieuw genummerd. 

Toegankelijkheid: behoud enkele moeilijke woorden in komische opening/punchline wanneer visueel gedragen; noodzakelijke doelen kort, concreet en letterlijk. “The top bit” versus een abstracte kosmologische uitleg; “Try it on me” versus dubbelzinnig oefenaanbod. Geen formele leesleeftijd vastgesteld. Test Engels begrip afzonderlijk van verhaalbegrip; vertaal essentiële HUD/recaps wanneer nodig. Geen grappen die speler beschamen bij missers of KO.

## 5. Wat is werkelijk gevalideerd?
Data-integriteit is gecontroleerd, niet uitvoerbaarheid. Zes bestanden gelezen en vergeleken. 206 oorspronkelijke cues en 96 opnamekandidaten matchen, alle oorspronkelijke IDs behouden. 213 revised cues (104 HUD, 55 narrator/GOD, 42 tekst/optionele voice, 12 stilte), 97 opnamekandidaten, 20 sequenties. 30 optioneel OFF. Expliciete cueverwijzingen, IDs, filename en priority/delay gecontroleerd; JSON is afgeleide inventaris met UNBOUND bindings. De CSV bevat vrije tekstvoorwaarden en is geen executable script. Game-, browser-, audio-, physics-, regressie-, playtest- en performance-uitkomsten: onbekend. De oorspronkelijke bronbestanden zijn behouden. Geen garantie dat engine een specifieke passage-volumequery kan uitvoeren, geen urenraming. 

## 6. Open beslisgates, in volgorde
P1: is tutorial werkelijk leuk en duidelijk en Gary herkenbaar? P2: werkt de afbreekbare cap en de zero-stock terugroute op echte apparaten? P3: voelt de finale als een ontsnapping en klopt de visuele geografie? P4: begrijpt de doelgroep het volledige verhaal, zijn de grappen memorabel en is de campaign afwisselend? Als antwoord negatief: eerst kleiner/simpeler, dan desnoods herzien van verhaal. Niet kost wat kost eerdere ideeën implementeren. Alle A-tests in testcatalogus vóór toepasselijke release, optionele N/A met reden. De master is leidend ontwerp, geen vrijstelling van bewijs.
