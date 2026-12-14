# HANKY — Masterbriefing
## A Brief History of Everything Going Wrong · The Way Back
**Design lock 2.0 | fase 12 | 14 december 2026 | leidend ontwerp voor de codingassistent**

Status: geconsolideerd en inhoudelijk geredigeerd ontwerp; data-audit uitgevoerd. **Niet geïmplementeerd, geen gamebuild getest, geen audio geproduceerd, geen doelgroepvalidatie.** Geen opdracht om de hele bestaande game opnieuw te schrijven.

## 0. Lees dit eerst — bronhiërarchie en opdracht

1. Inspecteer de actuele repository en eventueel `HANKY-for-AI.md` vóór codewijzigingen. Verifieer alle beschreven bestaande mechanics, controls, builds en technische beperkingen. De echte code bepaalt hoe integratie gebeurt; zij bepaalt niet stilzwijgend nieuwe verhaalcanon. Meld conflicten met deze briefing en kies eerst een eenvoudiger level/contentoplossing.
2. Deze masterbriefing vervangt alle creatieve en technische voorstellen uit fase 1–11 voor de eerste STORY-campaign. Eerdere bestanden zijn archief, geen aanvullende requirements. Geen oude 2D-canon, oorlogscampaign, Henk-plot of verplichte bouwvormoefeningen herstellen.
3. `HANKY-Cues.csv` is de enige authoringbron voor spelersteksten en stabiele cue-ID's. `HANKY-Cue-Manifest.json` is de afgeleide inventaris met sequenties, feature gates en voorgestelde verantwoordelijkheden; alle bindings zijn UNBOUND. `HANKY-Opnamelijst.csv` is een afgeleid opnameoverzicht, geen bestaande MP3-collectie. Appendix A is een leesbare weergave van dezelfde cue-data. Bij wijzigingen: wijzig CSV, regenereer afgeleide bestanden, controleer gelijkheid. Master beslist over canon, missievoorwaarden en scope; machineguards worden expliciet geïmplementeerd, nooit uit vrije tekst geëvalueerd.
4. Begin alleen met nulmeting en beperkte prototypes. STORY blijft achter feature flag tot releasegate. Trial is chapter 1; complete campaign pas daarna. Maak niet op basis van deze briefing alle zes levels in één oncontroleerbare wijziging. Rapporteer per taak codepaden, werkelijke APIs, diff, tests en blockers. Geen fictieve tests of verzonnen bestaande modules.
5. `HANKY-Eindcontrole.md` bevat redactionele afwegingen en risico's. `HANKY-Acceptatietests.csv` bevat nog uit te voeren tests; `HANKY-Data-Audit.json` bevat daadwerkelijk gecontroleerde data-invarianten en bronhashes. `HANKY-Cue-Wijzigingen.json` is een wijzigingslog (volgorden/afgeleide metadata daarnaast opnieuw opgebouwd). Deze drie zijn geen runtime-assets. ZIP bevat alleen nieuwe leidende bestanden, geen oude tegenstrijdige specificaties.

## 1. Productidentiteit

HANKY is een snelle third-person action-sandbox/browser-shooter met rechtopstaande tanks in een minimalistische, afbreekbare blokwereld. De speler schiet, slamt, springt, graaft en bouwt. Iedere ontdekking geeft nieuwe mogelijkheden; sommige veranderen de wereld onverwacht. Succes blijft succes. De kern is niet dat iedere oplossing mislukt, maar dat de speler een vreemde wereld fysiek leert kennen.

Campagnenaam: **A Brief History of Everything Going Wrong**. Arc: **The Way Back**. Tagline: *It all went wrong when one of them stood up.* Korte productbelofte: *Shoot. Dig. Build. Find your way back.* Speelbaar en grappig zonder geluid, story begrijpelijk zonder iedere Engelse grap te begrijpen. Doelgroep ongeveer twaalf jaar, maar niet kinderachtig; ook ervaren gamers. Leeftijd is doelgroep, geen formele leeftijdsclassificatie. Ontwerptaal Nederlands, alle in-game tekst en narrator Brits Engels. Nederlandse lokalisatie is gewenst voor Nederlandstalige tests; geen stilzwijgende belofte dat alle kinderen Engels begrijpen.

Humor: een krankzinnige wereld die zichzelf serieus neemt; oprechte verbazing, fysieke slapstick, statusverschil, understatement, verwachtingsbreuk, terugkerende details met nieuwe betekenis. Invloed van Micha Wertheim (herinterpretatie), Rundfunk (escalatie en ernstig absurd gedrag), The Stanley Parable (reactie op echte spelersactie, niet gevecht om verhaalcontrole), Wilde (taal/gezag), Game of Thrones (begrijpelijke belangen), Remarque (klein persoonlijk perspectief), Fallout/Metro (ontdekking en geografische inzet). Geen imitatie, geen letterlijk overgenomen grappen of stemmen, geen politieke les. Geen verplicht pacifisme in een shooter. Schrijf voor blokken, echte gebeurtenissen en herkenbare personages, niet voor cinematics.

## 2. Canon en wereldregels

- Vóór de tanks bestond een oudere fysieke wereld. GOD heeft daarop een nieuwe oppervlakte aangelegd en tanks gemaakt. Zijn documentaire begint met een selectieve geschiedenis van zijn eigen werk, niet met objectieve kosmologie. Hij weet dat oudere grond en een specifieke kist en doorgang er al waren. Hij kent hun maker en volledige ouderdom niet. Geen extra eindtwist of tijdreis.
- Tanks waren horizontaal. Hanky was de eerste die opstond, Gary de tweede. Het waarom is bewust open. Tready verschijnt later. Geen voorgeschiedenis die de speler moet kennen. Geen verplichte horizontale modellen/animaties.
- Grond kan worden veranderd met bestaande mechanics. Verwijdering door schieten/slam en materiaalcredit door DIG zijn niet hetzelfde; volg feitelijke enginegedrag. Bouwen is geen creatie uit niets. Bedrock en wereldgrens blijven bestaande fysieke limieten; geen fictieve uitleg vereist. Zwevende platforms zijn bestaande wereldkenmerken, oorsprong open. Niet beweren dat GOD ieder platform gemaakt heeft.
- Gouden kisten: eerste verhaalkist in C02 is een gameplaybeloning en aanleiding voor een vraag. Alleen de aangewezen oude kist in C03 wordt door GOD herkend als van vóór zijn oppervlakte. Een kist die begraven ligt bewijst zelf geen ouderdom. Geen sluitend antwoord over maker; dat blijft toekomstig mysterie. Geef de speler wél een concreet payoff: bestaande oudere doorgang B.
- Ondergrondse leefwereld bevat bestaande verschillende levensvormen. Sommige zijn gevaarlijk; niet iedere aanval is wraak voor een specifieke spelersactie. Geen universeel kwaadaardig volk. Gedrag volgt werkelijke AI; geen nieuwe diplomatie, facties of sprekende vijand. Hot spring/mole/vent optioneel, geen canon afhankelijk van willekeur. Palmboom optioneel; geen verklaring voor kosmos of route.
- KO is knock-out, geen bewezen definitieve dood. Gary's oefenrespawn toont een lokale bestaande mechaniek, geen magische teleportatie naar eender welke locatie. Story-retry herstelt een situatie; dat is geen diegetisch bewijs dat een afgesneden tank automatisch thuis verschijnt. Geen valse stervensdeadline voor Gary.
- GOD is hoorbare stem voor aanwezige tanks in actuele scènes. Gary beantwoordt hem vroeg (ook zonder volledig intro via naam/recap). GOD kan observeren wat de actuele scène aanbiedt, kent oorspronkelijke aanleg, geen gedachten, geen toekomst, geen radar en geen universele kennis van iedere verplaatste voxel. Geen onbeperkte teleportatie, reset of reddingsmagie. Hij geeft bruikbare informatie zodra relevant. Zijn fout is selectieve trots/interpretatie, niet opzettelijk Gary in gevaar laten. Geen witte fysieke GOD nodig.
- NARRATOR en GOD dezelfde stem. Tot C04 publiek label NARRATOR; feiten worden bij routebriefing vastgelegd onafhankelijk van audio. In actieve R1-sequentie pas label GOD bij D01; bij skip/cancel/scene exit onmiddellijk correcte recap en label. Onderdruk optionele reacties tussen factcommit en publieke onthulling. Geen spoilers via menus of HUD voor het bedoelde moment.

## 3. Ensemble en dramatische functies

| Personage | Drijfveer / kwaliteit | Tekortkoming / humor | Technische vorm |
|---|---|---|---|
| Hanky | Nieuwsgierigheid, zelf oplossingen bedenken | De speler kan onvoorziene gevolgen veroorzaken, maar geen intenties toeschrijven | Bestaande speler, rood, geen stem |
| Gary | Zelf iets ontdekken en serieus genomen worden; opmerkzaam, praktisch | Bescheiden, geen eeuwig slachtoffer of jaloerse rivaal | Oefendummy in C01; later vaste grijze verhaalrepresentatie |
| Tready | Veiligheid en organisatie, echte bruikbare bijdrage | Overschat belang van gezag; kroon/taalhumor | Vaste blauwe representatie; kroon indien bestaand |
| GOD | Schepping documenteren en begrijpen; nieuwsgierig | Eigen perspectief verwarren met geheel; zelfcorrectie | Eén voice-over/tekst, NARRATOR vóór reveal |

Henk's nuchtere kwaliteiten zitten in Gary; Bolt/Stanky/Henk niet nodig in campaign 1, bestaande cosmetica/modi onaangetast. Gary levert eerst vrijwillig hulp met oefenen, stelt concreet de uitwegvraag in C02 en ontdekt later de onderste aansluiting van B. Tready biedt praktisch advies en de eerste werkbare organisatie, geen slechterik. GOD geeft kennis en erkent zijn fout. Geen extra ruzie om een nette levensles. De speler krijgt erkenning via overwinning; Gary krijgt eigen erkenning zonder die te hoeven stelen.

## 4. Het verhaal in één causale keten

C01: Hanky ontmoet tweede tank Gary, oefent en wint eerste aanval. C02: Tready organiseert bescherming, Hanky vindt wapen in kist en verdedigt. Gary vraagt hoe ze eruit komen als gevaar binnenkomt. Tready geeft hem de opdracht een tweede uitweg te zoeken; NARRATOR meldt oude, afgedekte opening hogerop. Eerst onderzoeken ze de zichtbare open route A (redelijke keuze vóór gevaar). C03: Hanky vindt oude kist, GOD herkent deze; Hanky keert terug. Gary gaat zelfstandig het vervolg van A verkennen, vindt aansluiting op B maar kan via de afgedekte top en gevaarlijke A niet veilig terug. Tready heeft gevaar bij A gezien. C04: narrator onthult dat hij B zelf afdekte en alleen bovenlaag maakte. Hanky bereikt hoger gelegen B via eigen route. C05: speler opent B daadwerkelijk, bereikt interieur, verslaat aanwezige vijanden en ontmoet Gary. Gary heeft onderste aansluiting ontdekt. C06: speler maakt uitgangsgebied veilig, klimt terug, bevestigt bruikbare opening en bereikt oppervlak. Gary keert zelfstandig terug in aansluitende veilige scène, geen escort-simulatie. Gary krijgt erkenning; GOD herbegint onvolledige openingszin en Gary corrigeert hem. Rustig, definitief einde; geen verrassingswave.

### Ruimtelijk contract A/B (verplicht voor P2/P3)

A = bekende open toegang vanuit camp naar oudere kamer; B = hoger gelegen, oorspronkelijk afgedekte opening naar dezelfde oudere ruimte. Gary bevindt zich bij de onderste aansluiting van B, na veilige scripted vertrek- en scheidingsscène. Laat in de levelgeografie zien dat B een bruikbare alternatieve route kan zijn, en waarom de top vóór Hanky's ingreep geblokkeerd is. Laat gevaar bij A zien of ondubbelzinnig beschrijven in de geautoriseerde verhaalovergang; maak geen onverklaarbare onzichtbare muur. Afzonderlijke levelzones mogen delen van dezelfde geografie representeren, geen verplichte naadloze open wereld. Verplaats NPC's alleen bij begrijpelijke scèneovergang, niet midden in de actie zonder verklaring.

**Nieuw hard contract:** `shaftReached` en `openingClearNow` zijn verschillende feiten. C05 vereist beide vóór voltooien van de openingstaak. Een alternatieve tunnel telt als benadering, niet als bewijs dat het bekende B vrij is. Gebruik bestaande voxel/terrain- of collisionquery voor een klein vooraf gedefinieerd doorgangsvolume (tankbreedte, -hoogte en bruikbare instap; exacte maat afleiden uit engine). Controleer actuele obstructie, inclusief nieuw geplaatste blokken; alleen oude cap-ID's vernietigd zien is onvoldoende. Geen full-world scan, dynamische routeanalyse of navmesh. Cache/mark dirty op lokale terreinwijzigingen indien al mogelijk; check opnieuw bij de gate en vóór exitcommit. Markeer de opening duidelijk; HUD C05_H01/H02, C05_H07 na open indien interieur nog niet bezocht. Indien de speler B tijdens/na combat weer dichtbouwt: C06_H08; herstel of reset. Geen overwinning als vereist volume nog geblokkeerd is. Als simpele betrouwbare check ontbreekt: P2 blokkeren, andere korte bestaande doorgang/levelconfiguratie prototypen en verhaal expliciet herzien vóór productie. Niet vervangen door een neutrale tekst terwijl feitelijk probleem blijft bestaan.

Geen claim dat de game Gary's exacte route door willekeurig veranderde geometrie simuleert. De basisroute (vanaf Gary-anker tot oppervlak) moet zelfstandig begaanbaar zijn bij nul bouwvoorraad en standaardwapen; houd combat weg van fragiele noodzakelijke richels, beperk lengte, maak alternatief of reset mogelijk. Een bewust totaal gesaboteerde route kan buiten de abstractie vallen; basischeck op B is wél hard. Bij onbetrouwbare overige route door destructie: deterministische herstelroute/sectie met eerlijke resetmelding; indien dat niet prettig of geloofwaardig is, verkort of herontwerp de finale. Geen stille teleport als oplossing. `A little later...` verbeeldt tijdsverloop naar een canonical veilige epiloog met Gary en Tready; niet een engineclaim dat Gary de spelersconstructie heeft gebruikt. Pas succes na gevalideerde epiloogready (of expliciet goedgekeurde tekstuele fallback). Geen volledige companion-AI bouwen om sabotage te ondersteunen.

## 5. Chapter 01 — trial: complete contract

Startmenu STORY alleen indien geïnstalleerd; geen wijziging aan bestaande modes. Init via user gesture, load arena, spawn Hanky en Gary, verifieer gereed, controle beschikbaar, audio onafhankelijk. Voorlopig ca. 36×36, Y40, HP100, 30 blocks, FIGHT/pea-shooter onbeperkte ammo, Gary 10–12 blokken vooruit. Test echte schaal; open veilige baan, optionele lage richel, toegankelijke grond en vrije bouwzone. Optionele oefenkuil 3×3×1 uitsluitend indien FLOOR snap werkt. Automatische waves, random moles/vents en storende random loot tijdelijk uit in STORY, niet globaal. Alle controls en vier bouwvormen beschikbaar; test ook optionele vormen.

| State | Resultaat en overgang | Cuegroep |
|---|---|---|
| INIT | Geldige spawn; besturing direct; geen cutscene. Intro mag worden overgeslagen en wijkt voor praktijk. | M00_H01..04, I1 |
| MEET | Gary vicinity of geldige hit op Gary. Naamlabel + zichtbaar oefenaanbod beschikbaar vanaf interactable, geen inputslot. | C01_H01..03, G1, G02, M01_H18 |
| SHOOT | Werkelijke Gary KO door shot van Hanky. Geen shot-fired, andere target of slam KO als succes. | C01_H04..06 |
| SLAM | Werkelijke slam-hit op Gary; geen extra KO nodig. Live bereikbare dummy of RESET PRACTICE TARGET. | C01_H07..09, G-respawn, N08 |
| TERRAIN | Open grond bereikt én minimaal 1 daadwerkelijk door DIG gecrediteerd materiaalblok. Ieder order telt. | C01_H10..15, DJ optioneel, N11 |
| PREPARE | Vrij bouwen (ook niets), READY. Geen verplichte plaatsing/architectuurbeoordeling. | C01_H16..22, optionele stairs/rumble |
| COUNTDOWN | READY éénmalig; veilig Gary verwijderen; HP100 eenmaal; geldige pre-wave checkpoint; pas dan 10s max, START NOW verkort. | C01_H23..24 |
| WAVE_1 | Exact vier geregistreerde Walkers, alle geldig verslagen, speler levend bij commit. Geen andere willekeurige encounter. | C01_H25..26 |
| RESULT | Stop scheduler, veilige Gary-resultaatscène, commit éénmalig, voortgang bewaren indien mogelijk. | C01_H27..29, trial_result, M00_H13/H14 |

Kernflags metGary, shotKoGary, slamHitGary, reachedClearing, digCollected, jumpSeen, doubleJumpSeen, skipped. Observeer vroege legitieme acties cumulatief; bij slam vóór shot blijft slam-hit behouden. Alleen actieve, geregistreerde practice-Gary telt, niet unrelated target. Reset practice target alleen dummy, geen loot of nieuw materiaal. Skip Practice na bevestiging rechtstreeks naar PREPARE, geen fictieve skillflags. M01_H15 recap identiteit, ook bij gemiste intro; geen bewering dat de speler oefende. Gary-consent “Try it on me.” + naamlabel zo snel mogelijk zichtbaar; geen wachttijd om te kunnen schieten. Gary's “Hello again.” alleen na echte zichtbare respawn en minstens 650 ms na eerste shot KO; annuleer bij nieuwe KO of scene exit. Optionele extra reactie pas na begroeting. NARRATOR zegt niet dat hij de gedachten van Hanky kent.

Desktop volgens oorspronkelijke beschrijving WASD, muis/pijlen, Space, 1–5/scroll/Q, hold LMB/F voor shoot/dig, RMB/R voor slam/build. Touch stick, drag rechts, JUMP, slotkeuze, hold SHOOT/DIG, tap SLAM/BUILD. Verifieer dit tegen echte bindings en eventuele remap; pas CSV/control strings aan bij conflict. Jump/double jump optioneel, eigen route mag; tweede sprong-hint niet al verwijderen na eerste gewone sprong. Hint bij ca. 8 s zonder relevante voortgang, specifiek na 15 s, FIGHT-hint na 6 s zonder offensief succes als bouwslot geselecteerd. Niet automatisch afleiden dat speler vastloopt; geen straf voor experiment. Actieve speeltijd, niet pause/background. Bij build-fail alleen concrete reden indien werkelijk bekend. Gary reset en SKIP beschikbaar. Eerste schot streef <20 s nadat wereld bestuurbaar is, eerste echte gevecht liefst binnen 90–150 s bij nieuwe speler; 3–5 min hele trial excl retries, geen timer. Ervaren spelers sneller via skip. Test echte pacing; geen claim optimale tijd.

READY en START NOW idempotent. Pre-wave checkpoint geldig vóór countdown; eerste implementatie reproduceerbare authored baseline, duidelijk melden dat wijzigingen bij retry resetten; voorkeur daadwerkelijk spelersfort behouden indien bestaande snapshot dat al kan. Bij falend checkpoint niet starten. Gary is geen combat ally/health objective. Gebruik heart pickup alleen indien bestaande ondersteunde functie; geen nieuwe healing mechanic. Waveclear en speler KO in dezelfde simulation step => retry (geen dubbele uitkomst). Resultaat safe scene, “Is that all of them?” / “That's all of those.” zonder audio-gate. CONTINUE STORY alleen wanneer C02 geïnstalleerd/geldig. CONTINUE SURVIVING alleen wanneer exact wave 2 kan starten (zelfde arena als betrouwbaar; anders expliciete fresh wave2 bevestiging). Anders normale WAVES aanbieden zonder onterechte wave2-belofte. Bij overdracht gewone hazards/waves herstellen, geen dubbele scheduler. MAIN MENU altijd mogelijk.

## 6. Chapters 02–06 — missiecontracten

Elke afzonderlijk geladen chapter initieel HP100, stock30, standaardwapen; test hoeveel nodig en maak geen verplichte special ammo. Duidelijke scenario-reset; niet stilzwijgend inventory belonen. Alle vijandaantallen zijn eerste testwaarden, geen balansmetingen. Iedere chapter heeft een eigen kernactiviteit. Geen dwingende route als het doel anders haalbaar is, behalve feitelijk vereiste doorgangsopening.

### 02 The King of Somewhere — verdediging (4–6 min indicatief)

1. Safe camp Tready en Gary, K1 incl T08 bruikbaar advies “Leave some space to move.” C02_H01: specifieke ondiepe kist opgraven/openen; zowel juiste kist als daadwerkelijk toegekend bestaand special weapon bevestigen. Scattergun alleen als bestaand en geschikt; limited ammo en werkelijke fallback tonen. Als vaste loot niet te configureren is, eerst prototype/kleine adapter; geen mission afhankelijk van random drop. W1 en chest_question optioneel, alleen veilige scène.
2. Vrije bouwfase C02_H04–06, geen verplicht fort. Laat minstens één werkzame verdedigingsstrategie zien in leveldesign; “Leave yourself a way out.” blijft waar zonder muur. 4 Walkers als startwaarde, open arena, hoofdzakelijk één aanvalsrichting. Checkpoint vóór READY/encounter.
3. Na geldige clear Tready's kroon-/king-beat K2; alleen als bestaand model/icon/duidelijk king-label beschikbaar. Geen nieuwe cosmetic pipeline. Default 2b OFF; als prototype aantoonbaar andere tactiek geeft, optioneel tweede aanval 3 Walkers + 1 Hopper van verschillende kanten en eigen pre-wave checkpoint. Wanneer OFF, C02_H08..10 niet tonen, plan direct na 2a.
4. K3: Gary vraagt “If they get in, how do we get out?” Tready “Good point. Find us another way out.” GOD noemt B nu al. A onderzoeken eerst, C02_H11 en M01_H08 recap; commit exitPlanKnown en oldOpeningKnown onafhankelijk van playback. Ontgrendel C03.

### 03 A Hole New World — exploratie (5–7 min indicatief)

1. Gary begint met “You found the box. I'll find the way out.” Safe anchor bij A. Hanky daalt korte voorbereide route af, verwijder enkele blokken, niet tientallen identieke opdrachten. C03_H01–03: lower region + aangewezen oude kist geopend (order-free) + safe next region. Laat niet willekeurige kist de lore triggeren. Loot bestaande beloning; GOD herinnert zich specifieke oude kist.
2. Mole en hot spring default OFF, vroeg testkandidaten. Als gerichte bestaande spawn en zichtbaarheid betrouwbaar, mole als ontwijkingsontmoeting (kill niet verplicht) en veilige optionele hot spring als contrast. Als geen hazard: route en ontdekking moeten zelfstandig leuk zijn; geen lege filler. Verminder lengte of gebruik bestaande eenvoudige encounter indien nodig; geen nieuwe hazard. C03_H04/05 alleen mole aan; nooit aan vent koppelen. C03_H06 alleen nadat alle drie exploratiefeiten kloppen.
3. Keer naar oppervlak met veilige bestaande route, geen portal verplicht. O1: Gary vraagt naar kist, NARRATOR: “Yes. I remember it.” / “Before the surface.” Commit olderWorldRevealed (getuigenis) en recap M01_H09. Gary kondigt eigen vervolgonderzoek aan, overgang “A little later...” (geen vertrek-AI). In scripted separation scene Gary afwezig, A gevaarlijk herkenbaar (toon waar mogelijk, anders heldere tekst). Tready “No. Those things are in the way.” Geen grap na scheiding. Commit Gary separated en directe B-doeltekst C03_H07; scènepresentatie niet noodzakelijk voor gameplayvoortgang. Geen bewering dat Hanky eigenhandig oorzaak was.

### 04 Upper Management — route naar B (4–6 min indicatief)

1. Tready bij basis; R1 onthulling vóór klim. GOD heeft oppervlak gemaakt, “The top bit.” Rest bestond al. Commit route, identiteit, HUD B-marker vanaf start, recap pas bij juiste public reveal/skip. Geen 'I'm everywhere' of kunstmatig uitkijkpunt, Tready niet ineens op top.
2. Bereik hoger gelegen B via brede platforms of andere geldige route. Meet bestaande springhoogtes, -afstanden, camera, collision, touch en alternatieve approach. Begin met één goede dubbele sprong, daarna één routekeuze; geen frustrerende precision ladder. Vloer/trap aanbieden indien echt nuttig, nooit vereist. 2 Flyers optioneel OFF; alleen activeren op breed platform, niet tegelijk met precieze sprong; als gestart moet groep clear vóór resultaat, als omzeild vóór spawn geen late spawn. C04_H08 vereist huidige aanwezigheid bij B en eventuele clear. D05/D06 na bereik veilig: “There was an opening here.” / “I should have looked underneath.” Korte scène. Als klim in engine onleuk is, inkorten tot werkelijk nuttige reis.

### 05 The Way In — open B en vind Gary (5–7 min indicatief)

1. Begin nabij B. C05_D01/H01–02. Open B volgens §4, verifieer passage volume en shaft interior reached (volgorde vrij). C05_H07 toont interior reach na open. D02 alleen na beide bevestigd. Aparte checkpoint na opening; baseline al vrij indien reconstructie. Geen bewering dat alleen regio bereiken openen is.
2. Korte afdaling met begaanbare terugweg, brede kamer i.p.v. complexe tunnelnavigatie. C05_H03/04, 3 Walkers + 1 Hopper voorlopige mix, pre-encounter checkpoint. Vijanden registreren; geen speciale loot nodig. Gary-anker pas veilig en zichtbaar na clear, huidige reach check na clear (geen oud region-enter als speler vertrokken is). Geen gezondheidstaak van Gary. C05_H05.
3. Reunion: stilte, “Hello again.” Zelfde tekst als trial, nu warme opluchting. “I found the bottom of the other passage.” / “It was blocked at the top.” GOD “That's the passage I covered.” Gary “Shall we go up, then?” Commit found alleen na clear, open eerder bevestigd en daadwerkelijk veilige Gary-scène. M01_H10/C05_H06; huidige blokkade blijft in C06 te herstellen. Geen nieuwe voice-only informatie.

### 06 The Way Out — terugkeer (5–8 min indicatief)

1. Gebruik dezelfde actieve wereld alleen indien bestaande engine dit betrouwbaar kan; default reproduceerbare aansluitende sectie met B open, consistente loadout en herkenbare geografie. Toon expliciet resetmelding wanneer edits verloren gaan, geen claim exacte persistence. Bij live continuïteit geen verborgen HP/stock bonus; herstelbaseline expliciet. Gary wacht op veilige locatie, C06_G01. Ga naar exit junction. Geen timer, geen escort.
2. Laatste encounter 2 Walkers + 1 Hopper + 1 Brute als eerste testwaarde, Brute schrappen/vervangen als verplichte richel vernietigd raakt. Anders dan C05 door ascentrichting, open junction en routekeuze; geen gewone extra wave op dezelfde vloer. Pre-encounter checkpoint. C06_H02; geen optionele voice in combat. Na clear C06_H03, D01 indien veilig. Als B dicht is, H08 neemt primair doel over. Reach surface AND actuele opening clear AND exit encounter clear AND Gary found => player exit commit. Geen willekeurige vijand meer.
3. Veilige epiloog laden, “A little later...”; verifieer Gary/Tready anchors of expliciet goedgekeurde tekstuele fallback. Gary returned en campaign success eenmaal vastleggen, M01_H11/C06_H05, E1 erkenning en E2 callback. Skip/afgebroken dialoog geeft recap en resultaat, geen audio-afhankelijkheid. KEEP EXPLORING alleen veilige bestaande free roam, REPLAY CHAPTERS alleen als ondersteund; anders MAIN MENU. Geen automatische nieuwe wave. Palm variant OFF; indien reeds beschikbare surfacevent en rust eenvoudig, test als alternatief voor E2 (nooit stapelen), geen extra doel of asset.

**Beslisgate P3:** indien C05 en C06 repetitief zijn, samenvoegen tot één finale met twee duidelijke beats en dezelfde herkenbare chapter-/recap-inhoud. Eerst ontwerp/IDs/acceptatietests expliciet bijwerken; niet stilzwijgend nieuwe campaign indeling. Tot die gate zijn zes hoofdstukken het leidende ontwerp. Totale 26–39 min is oorspronkelijke ontwerpbudget, waarschijnlijk korter met optionele encounters uit; geen minimumduur door filler.

## 7. Architectuur — kleinste werkende toevoeging

Gebruik bestaande game loop, physics, input, camera, combat, terrain, building, enemies, loot, audio, storage, renderer. STORY als geïsoleerde singleplayer mode. Logische verantwoordelijkheden (namen voorstellen, geen vereiste classes of bestanden): StorySession (start/stop/cleanup), EngineAdapter (bestaande callbacks/hooks), StoryRunner (data-driven reducer/kleine state machine), EncounterController, CheckpointProvider, PresentationController, StoryHUD, ProgressStore. Geen extra game loop, nieuwe eventbus of framework tenzij huidige architectuur dat echt vraagt. Geen algemene quest DSL, AI, netwerkprotocol of nieuw physics/camera/level-editor. Technische nulmeting bepaalt kleinste API.

Eventfamilies: player.spawned/ko/jump (1/2), target.hit (source/target/attackKind), entity.ko/respawned, region.enter/current, terrain.materialCollected (echte credit door DIG), build.placed/failed, loot.claimed, weapon.changed, encounter.spawned, enemy.resolved, ui.command, lokale opening clearance check. Namen contractueel. Scope ieder event/callback met runId, chapterId, attemptId, worldEpoch; negeer oude epoch. Legitieme acties vóór prompt mogen cumulatief meetellen; doelen die huidige veiligheid/positie vereisen opnieuw controleren. Eén transitioncommit per objective; reducer/command idempotency, geen audio als progress event. Factflags voor exitplan, oldOpeningKnown, oldChestOpened, olderWorldRevealed, godIdentityKnown/publicReveal, shaftReached, openingEverConfirmed, openingClearNow (derived current), exitCleared, garyStatus present/investigating/separated/found/returned. Houd presentationHistory apart van feiten. Rollback facts naar geldige checkpoint, niet aan audio-einde koppelen. Alleen story runner zet narrative commits, scene-ready bevestigd door echte load/anchors.

Doelen: reach_region, action_confirmed, open_chest (plus bevestigde loot), clear_encounter, ready_pressed, complete_chapter; B opening als expliciete compositie van een kleine actuele geometry predicate en reach, geen complexe nieuwe questtaal. Check side effects, scope en relevante facts. Levelconfig bevat chapterId, arena seed/authoring, spawn/HP/stock/wapen, vaste regions, anchors, chests, encounters, checkpointbaselines, hazardPolicy, cue references en feature gates. Regio niet aan vernietigbaar markerobject koppelen. Alle exacte coördinaten later uit echte physicsmetingen; geen fake map. Onderdruk random storyhazards alleen per storysession en herstel normaal gedrag bij exit. 

Encounters: IDLE→SPAWNING→ACTIVE→CLEARED/FAILED; roster en ticket per groep. Spawn ack met exacte expected IDs; partial fail cleanup en retry, geen fake kill. Buffer vroege defeat voor ack of lees consistente state. Geregistreerd enemy.resolved alleen via geldige defeat (combat/environment volgens echte engine); cull/despawn/reset is geen defeat. Dubbele events negeren. Geen globale '0 enemies' check zonder bekende roster. Bij stuck: open arena, bestaande AI eerst, reset aanbieden; geen willekeurig verwijderen en kill toekennen. Checkpoint herstel altijd actieve timers/handles cancel, epoch bump, reconstruct, wait ack, resubscribe. Tie KO/last kill => retry. 

NPC's: practice Gary bestaande damageable dummy, geen storyloot; label, reset alleen dummy. Later Gary/Tready vaste veilige anchors (bestaand decor/visual indien beschikbaar), niet targetable of expliciet betrouwbare KO/reconstructie; geen nieuwe hitbox/collider als niet nodig. Plaats niet op vernietigbaar onbetrouwbaar support tijdens gevecht. Verhaalfacts alleen na geldige veilige scène; indien model niet beschikbaar expliciete tekstuele scène met identiteit, niet doen alsof model zichtbaar was. Geen buddy AI, remote telepathie, rivaliserende tanks, health escort objective. GOD voice only. 

## 8. Presentatie, cues en productieaudio

Alle 213 cues in CSV + manifest zijn design-only. 104 HUD, 55 narrator/GOD voice kandidaten, 42 Gary/Tready tekst/optionele voice, 12 SILENCE/stage. 30 cue rows expliciet OPTIONAL_OFF via feature gates; overige CONTEXT_GUARDED zijn niet gegarandeerd allemaal nodig. Features standaard false: extra_reactions, palm, second_attack, flyers, mole, hot_spring, wall_breach, rumble. Andere optionele P2/P3 cues alleen bij bewezen context; crown, stairs, alternative route praise en free-roam afhankelijk van bestaande feature/context. Disable whole sequence als setup onbruikbaar (uitzondering G1 naam onafhankelijk en G_respawn stage optioneel). Geen grappen die extra complexe detectie vragen. Vermijd sarcasme over falen; X-reacties niet produceren voordat core werkt. Wall-breach grap alleen echte vijanddoorbraak in door speler gebouwde muur, niet willekeurig terrein. Extra's nooit gate voor hoofdplot.

P0 HUD direct onafhankelijk, één primair doel + één bruikbare hint; P1 essentiële info altijd als recap beschikbaar, P2 karakterhumor, P3 optioneel. Prioriteiten tussen sequenties, nooit binnen uitwisseling. Eén actieve gesproken clip/uitwisseling, max één wachtende optionele sequentie; optionele TTL 3s vanaf event, 8s cooldown na hele sequentie; DJ uitzondering max 6s vanaf eerste regel, ca. 1.1s pauze; annuleer hele rest wanneer setup niet gepresenteerd of context veranderd. Pauses/stage aanwijzingen geen inputstop. `*_presented` na leesduur of bewust next (niet eerste frame), `*_end` audio-einde of equivalente text dwell. Explicit sequence order in manifest leidend boven oude triggerlabels; follow-up triggers niet als nieuwe engine-events bouwen. Elke regel check enqueue én playback. Geen P1-wachtrij over scene exit: recap en annuleer. Recaps toegankelijk ook voice/subtitles off. P1 tekst leesduur startwaarde max(1.6s, words/2.8) plus interpunctie; daadwerkelijke audio duur gebruiken, niet raden; skip/next beschikbaar zonder gameplay-gate. In combat HUD voorrang, geen optionele in moeilijke sprong of finale; reunion stilte, korte pauze. Geen faux stilte als timer voor story commit. Rumble uitsluitend bij echte audio/waarneming; anders geen “Was that you?”/“Something's moving...” en gewone prepare HUD.

History: per chapter attempt history once, checkpoint retry herhaalt geen oude grappen; volledige replay reset chapter history, gedeelde doors/upstairs/campaign X alleen nieuw campaign. Alleen daadwerkelijk getoonde/gehoorde setup telt voor callback, nooit queued. C01_N13 mag ook C02 eenmaal; C04_D04 alleen werkelijk ontvangen stairs-setup. C01_G03 vs C05_G01 is callback, maar tweede begroeting werkt zelfstandig bij skip. E1/E2 default; palm alternatief. Commit facts vanuit runner, public label afzonderlijk; skip cancelt resterende lines, toont relevante recap. Pause/background stopt actieve tijd en annuleert optionele cues, geen late spawn/audio bij terugkomst. Missing media, autoplay denial, mute, codec failure => tekst en correcte progress; geen infinite wait. 

Stem: originele volwassen warme Britse documentairestem; rustige autoriteit, natuurlijke articulatie, oprechte nieuwsgierigheid en droge ernst. Geen imitatie van bekende stemmen. Zelfde stem GOD/NARRATOR, geen galm bij reveal. Hanky stil; Gary/Tready eerst tekst. Auditie met openingszin, double jump, heuvel/terrain, bezorgdheid, “I should have looked underneath.”, “Well done, Gary.” Vergelijk feitelijk, warm nieuwsgierig en persoonlijk. Hayden uit oorspronkelijk document niet goedgekeurd of hier beluisterd; geen stem/provider/model-ID definitief. Eerst tekstprototypes, dan geselecteerde trialvoice; geen 97 clips automatisch opnemen. Clip-ID.mp3 is voorstel, format/codec verifiëren per browser, ondertitels exact dezelfde Engelse tekst; per-revision hash of manifest voor audio. Geen live TTS. Geen onnodige productie van disabled features.

## 9. Checkpoints, offline, save, HUD en performance

Checkpoints default reproduceerbare authored secties (seed alleen als echt deterministisch bewezen); bestaande serializer/snapshot alleen benutten indien betrouwbaar. Herstel spawn, loadout, loot/claim, enemy roster, noodzakelijke actors, relevante terrain en facts als één consistente transactie. Geen resourcefarming door voorraad herstellen maar kistclaims vergeten. Duidelijke bevestiging bij verlies van terrain-edits. Retry indien gebruiker zich insluit/vernietigt, niet automatisch kill. Houd reeds afgespeelde narratormomenten op passende scope. Pre-wave C01, pre elke 02 attack, vóór C03 lower encounter, C04 vóór optioneel combat/na eerste klim, C05 B open en pre encounter, C06 pre encounter en pre ascent. Minimal trial eerst één betrouwbaar checkpoint. Einde safe epiloog onafhankelijk retrybaar.

Persistent progress klein, afzonderlijk van checkpoint/world: schemaVersion, campaignRevision, completedChapterIds; unlocks afleiden uit completion+geïnstalleerde content, geen tweede tegenstrijdige bron. Gebruik bestaande save of afzonderlijke key, validatie bij corrupt/blocked, in-session fallback + M01_H16. Nooit unrelated saves wissen. Chapter replay behoudt unlocks; juiste initfacts voor hoofdstuk, geen premature GOD-label in C01. Geen persistent midmission save verplicht. Lokale bounded debug trace van IDs/events/state/result zonder persoonsgegevens; geen online kindanalytics. 

Browser/offline: hergebruik bestaande PWA/cache indien aanwezig. Offline pas na succesvolle eerste installatie/download en verificatie benodigde shell/engine/content/assets voor chapter. Versiegebonden cache, pin actieve sessie aan revision, stage update tot compleet, geen mismatched cue/audio. Audio optioneel bij ontbrekend bestand, leveldata vereist. Geen belofte permanente browseropslag of cloud sync. STORY klik probeert audio te activeren conform browserbeleid; handle rejection; geen intro-loading die controle blokkeert. Test warme offline hard reload, onderbroken installatie, update, opslagverlies, denied storage. Alleen geïnstalleerde hoofdstukken aanbieden. Normale modes (WAVES, FREE PLAY, VERSUS/online) niet wijzigen of afhankelijk maken van storyassets.

HUD: gebruik huidige UI en daadwerkelijke bindings, geen nieuwe volledige HUD. P0 boven narrative tekst, veilig leesbare subtitles en doelen op touch/desktop, portrait/landscape voor ondersteunde apparaten, geen overlap. Geen nieuw menu met inactieve knoppen. CONTROLS/VOICE VOLUME/SUBTITLES/SKIP/RETRY alleen werkend. Geen kleur-only signalen voor voortgang, geen Engels begrip als gameplayvereiste. NL vertaling testen bij doelgroep indien Engels begrip tekortschiet; cue-ID's lokaliseren, niet code-string dupliceren. 

Performance baseline T00 op ondersteunde apparaten en identieke seeds/scenario's. Vergelijk frametime median/p95, load, resourcegroei na mode cycles, werkelijke asset sizes. Indicatief doel <5% mediane frametime overhead, geen onbewezen 60fps belofte; vooraf acceptabele tolerantie en meetprotocol afspreken. Geen per-frame whole-world scan voor humor. Geen nieuwe network dependencies. 

## 10. Scopebesluit en implementatievolgorde

| Scope | Inhoud |
|---|---|
| Bestaand volgens documentatie (te bevestigen) | 3D browsergame, movement/camera, shot/slam/dig/build 4 vormen, HP/KO, ammo/loot, waves, Walkers/Hoppers/Brutes/Flyers, moles/vents, modes |
| Nodig indien nog niet aanwezig | STORY isolation, confirmed result hooks, small runner, authored regions/loot/encounters, local B clearance predicate, fixed character anchors, HUD/recaps, checkpoints, cue presentation, save chapter unlock, offline asset verification |
| Optioneel, standaard beperkt | extra second attack, mole/hot spring, Flyers, Brute indien veilig, crown/visual, wall detection, extra jokes, palm, Gary/Tready VO, exact persistence, chapter select/free roam, extra localization after test |
| Niet bouwen | new physics, camera rewrite, general quest engine, world map, escort, NPC pathfinding, dynamic terrain route solver, boss, rival tank armies, moral/reputation/economy/crafting, cutscenes, live AI, multiplayer changes, analytics stack |

T00: lees repo, technische briefing, daadwerkelijke framework/build/API, inventory source paths, modes, combat/KO, terrain geometry+occupancy, building cost/snap, enemy roster/spawn, loot, audio, persistence, offline, supported devices, baseline tests. Noem concrete bevinding en kleinste wijziging, geen urenraming zonder audit. 
T01: feature-flag STORY session start/cleanup, regressie normale modes.
T02: adapter confirmed events/epoch + runner/facts, unit tests tie/reentry.
T03: P1 practice Gary, early/skip/target reset, echte controls/hints.
T04: P1 READY/checkpoint/encounter/result/wave2 handoff; silent playable trial. Gate P1.
T05: P2 korte echte schacht/afdeklaag, opening query inclusief newly placed blocks, camera, safe return zero stock, retry. Kan deels parallel na T00. Gate P2 vóór alle ondergrondse productie; zo nodig redesign.
T06: P3 platform route B, Gary reunion, exit encounter, clearance recheck, reach surface, safe epilogue; vergelijk live vs authored baseline; merge/shorten finale indien repetitief. Gate P3.
T07: bind trial cues (typed guards), sequence player, recaps, mute/skip; compile/validate manifest. Trial text playtest; herzien Gary indien alleen schietschijf.
T08: geselecteerde trialaudio auditie/opname, in-game timing, offline, regressie, doelgroepobservatie. Trial-releasegate na bewezen plezier/techniek; geen full campaign promise.
T09: C02 fixed loot + defence + Gary plan; 2b alleen bewezen ander spelplezier.
T10: C03 old chest, veilige route, separation; optionele hazards alleen bewezen.
T11: C04 reveal + hoge route; optional flyers alleen bewezen.
T12: C05/06 geverifieerde B-route/finale, veilige terugkeer, geen escort.
T13: P4 volledige stille campaign, end-to-end mute/skip/replay, echte regressie en doelgroepvalidatie; pas daarna resterende finaleaudio en content freeze. Alle A-tests voor enabled features.

**Prototype stopregels:** P1 faalt bij oefenfrustratie, softlock, dubbele wave of geen merkbaar plezier → verbeteren vóór audio. P2 faalt bij camera/terrain/cap/zero-stock → breedte, korte route, open combatkamer, bestaande API eerst; indien niet betrouwbaar herontwerp plot/level, geen onzichtbare deus ex machina. P3 faalt bij saaie dubbele missies, onduidelijke Gary terugkeer of sabotage-softlock → samenvoegen/verkorten en contract wijzigen. P4 faalt bij geen begrip van Gary/GOD of geen vrijwillige voortzetting → test oorzaak, verbeter vroege bijdrage/tempo; als Gary-emotie onvoldoende, verschuif nadruk naar gezamenlijk concrete routezoektocht i.p.v. extra sentimentele tekst. 

## 11. Acceptatie en bewijs (niet uitvoeren op papier)

`HANKY-Acceptatietests.csv` is de volledige technische testcatalogus met A01–A45. Status NOT_RUN tenzij werkelijk uitgevoerd; N/A uitsluitend bij expliciet disabled optionele feature met reden. Per run datum/build/commit/device/browser/seed, stappen, verwacht/werkelijk resultaat, log/repro, PASS/FAIL. Unit/mock test bewijst alleen reducer/guard, niet physics, audio, browser of doelgroep. Geen checkmark door de bestanden te genereren. Releaseblockers: progress/softlock, misleidende facts, dubbele encounter, loss unrelated save, mode regression, noodzakelijke route onhaalbaar, ongeldige epiloog, offline claim onwaar, essentiële info bij mute/skip weg. Fail → fix/retest of scope terugbrengen en contract bijwerken.

Playtest: kwalitatieve rondes met nieuwe en ervaren spelers rond 11–13 jaar (passende toestemming, kind kan stoppen, minimaal persoonlijke gegevens). Desktop/touch apart waar mogelijk; taalervaring niet aannemen. Eerst ongeholpen taakobservatie, daarna neutrale open vragen. Noteer tijd vanaf bestuurbaar tot eerste geldige shot/KO, eerste wave, vrijwillige continue; echte fouten/stalls, spontaan experiment, zichtbare lach, welke regels/scènes ze navertellen, herkenning van Gary en diens eigen bijdrage, waarom A gevaarlijk/B afgedekt, wat GOD gemaakt heeft, waarom terugkeer lukt. Let op verwarring door bediening vs spanning. Vergelijk één factor tegelijk (stem warm/plechtig, Gary vrijwillige helper, minder/meer optionele audio, C05+06 apart/samen). Niet alleen 'vond je het leuk?' en geen wetenschappelijk effect uit kleine convenience sample afleiden. 

Voorgestelde pragmatische gates per ronde (niet statistische normen): geen onopgeloste blockers of terugkerende onbegrijpelijke control; meeste deelnemers kunnen zonder hint van begeleider de primaire doelen uitleggen en Gary's bijdrage en GODs top-layer herkennen; voldoende nieuwe spelers halen tutorial in orde van 3–5 min excl retries (geen harde timeout); ervaren spelers kunnen skippen en vrij spelen; observeer daadwerkelijk vrijwillig vervolg en terugvertelde humor, niet alleen beleefd ja. Stel concreet sample en acceptatiedrempels vóór test vast, rapporteer teller/noemer en afwijkingen; bij onvoldoende gegevens geen algemene doelgroepclaim. Herhaal na fixes. 

## 12. Validatiestatus, beperkingen en definitieve keuzes

Gecontroleerd: zes bronbestanden toegankelijk; 206 broncues uniek; 96 oorspronkelijke opnameregels gelijk aan cue-sheet; JSON bronrecords gelijk in oorspronkelijke velden; herziene 213 unieke cues, 97 voice kandidaten, 20 sequenties met geldige ID's, geen dangling expliciete cue-referenties in gecontroleerde velden, unieke filenames, geldige delay/priority; bronbestanden niet gewijzigd. Zie Data Audit. Dit bewijst structurele data-integriteit, geen bindbare enginecode of semantische volledigheid van alle contextguards. Alle bindings UNBOUND. 

Fase 12 wijzigingen: B daadwerkelijk vrijmaken + bij eindcommit opnieuw checken (geen neutralisatie alleen); Gary's identiteit/consent direct beschikbaar, extra recap zonder fake practice; concrete Gary-vraag en nuttig Tready-advies; duidelijker scheiding/recap; return/encounter/epiloog gates en DJ/respawn/sequence fixes; optionele features default OFF en geen lege filler; save/error hints; authored section reset eerst; defaults P1→P2→P3→P4; unlocks afgeleid; palm OFF. Deze zijn redactionele/architectuurkeuzes van de assistent, niet gevalideerd door ontwikkelaar of doelgroep. Herzie bij echte code of playtestbewijs; documenteer expliciet. Geen historische fase opnieuw als opdracht gebruiken.

Ontbrekend: actuele broncode, `HANKY-for-AI.md`, werkende build, echte audio, daadwerkelijke apparaten/tests, afzonderlijke oorspronkelijke onderzoekdossiers fase 2–5. Geen enginecompatibiliteit of uren vastgesteld. Eerdere literatuur over incongruity, autonomie/competentie, narratief begrip en onbetrouwbare verteller ondersteunt ontwerpmechanismen; geen nieuwe onafhankelijke literatuurreview uitgevoerd in fase 12, geen bewijs voor specifieke grappen of doelgroep. 

**Opdracht voor codingassistent bij start:** T00 uitvoeren, opleveren als audit van echte code met concrete locaties en bestaande testbaseline; daarna alleen P1/kleinste noodzakelijke storyhooks in kleine toetsbare commits. Geen volledige campaign implementeren voordat P2/P3 de haalbaarheid aantonen. Vraag alleen om essentiële ontbrekende input; maak geen technische aannames stilzwijgend canon. 

## Appendix A — Volledig Engels script (gegenereerd uit HANKY-Cues.csv)

Elke ID hieronder verwijst naar de exacte tekst in de canonical CSV. Volledige trigger, guard, direction, delay, status en review staan in CSV/manifest. Volg expliciete sequence orders; tabellen zijn leesbare cue-inventaris, geen automatische chronologische scheduler. `[ ... ]` = regie, niet inspreken. OPTIONAL_OFF mag niet worden geladen/afgespeeld zonder goedgekeurde feature.

### M | Menu en algemene interface

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| M00_H01 | HUD | STORY | P0 | context |
| M00_H02 | HUD | THE FIRST DAY | P0 | context |
| M00_H03 | HUD | The first upright tank. His name was Hanky. | P0 | context |
| M00_H04 | HUD | SKIP INTRO | P0 | context |
| M00_H05 | HUD | SKIP PRACTICE | P0 | context |
| M00_H06 | HUD | CONTROLS | P0 | context |
| M00_H07 | HUD | SUBTITLES | P0 | context |
| M00_H08 | HUD | VOICE VOLUME | P0 | context |
| M00_H09 | HUD | RESTART CHECKPOINT | P0 | context |
| M00_H10 | HUD | This restores the checkpoint and resets changes made since then. | P0 | context |
| M00_H11 | HUD | KNOCKED OUT | P0 | context |
| M00_H12 | HUD | RETRY | P0 | context |
| M00_H13 | HUD | CONTINUE STORY | P0 | context |
| M00_H14 | HUD | MAIN MENU | P0 | context |
| M00_H15 | HUD | REPLAY CHAPTER | P0 | context |

### M.1 | Functionele recaps en algemene hints

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| M01_H01 | HUD | SKIP DIALOGUE | P0 | context |
| M01_H02 | HUD | Need help? Open CONTROLS or skip practice. | P0 | context |
| M01_H03 | HUD | 1–5 or scroll to select · Q switches fight/build | P0 | context |
| M01_H04 | HUD | Tap FIGHT or a build piece. | P0 | context |
| M01_H05 | HUD | Not enough blocks. Dig for more. | P0 | context |
| M01_H06 | HUD | Try an empty space. | P0 | context |
| M01_H07 | HUD | RESET PRACTICE TARGET | P0 | context |
| M01_H08 | HUD | Gary will look for a second way out. Start with the open passage. | P0 | context |
| M01_H09 | HUD | The narrator says this chest was here before the surface. | P0 | context |
| M01_H10 | HUD | Gary found the other end of the passage. Clear the way back. | P0 | context |
| M01_H11 | HUD | Hanky and Gary made it back to the surface. | P0 | context |
| M01_H12 | HUD | Skip the practice and prepare for the first attack? | P0 | context |
| M01_H13 | HUD | Restart checkpoint if an enemy is stuck. | P0 | context |
| M01_H14 | HUD | More chapters are not available yet. | P0 | context |
| M01_H15 | HUD | Hanky was the first tank to stand up. Gary was the second. | P0 | context |
| M01_H16 | HUD | Progress could not be saved. You can keep playing. | P0 | context |
| M01_H17 | HUD | This scene could not load. Retry or return to the menu. | P0 | context |
| M01_H18 | HUD | GARY · PRACTICE PARTNER | P0 | context |

### 01.0 | Opening: speler heeft onmiddellijk controle

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C01_N01 | NARRATOR | In the beginning, there was nothing. | P2 | context |
| C01_N02 | NARRATOR | Which, in retrospect, was going rather well. | P2 | context |
| C01_N03 | NARRATOR | Then came the tanks. | P2 | context |
| C01_N04 | NARRATOR | Tanks had always been horizontal. | P2 | context |
| C01_N05 | NARRATOR | Until one of them stood up. His name was Hanky. | P2 | context |
| C01_H01 | HUD | MEET GARY | P0 | context |
| C01_H02 | HUD | WASD to move · Mouse or arrow keys to look | P0 | context |
| C01_H03 | HUD | Left stick to move · Drag the right side to look | P0 | context |

### 01.1 | Gary: ontmoeting en schieten

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C01_N06 | NARRATOR | And here is the second. | P2 | context |
| C01_G01 | GARY | Gary. | P1 | context |
| C01_N07 | NARRATOR | Yes. | P2 | context |
| C01_G02 | GARY | Try it on me. | P1 | context |
| C01_H04 | HUD | KNOCK OUT GARY | P0 | context |
| C01_H05 | HUD | Select FIGHT · Hold left mouse button or F | P0 | context |
| C01_H06 | HUD | Select FIGHT · Hold SHOOT | P0 | context |
| C01_S01 | STAGE | [Silence] | P2 | context |
| C01_G03 | GARY | Hello again. | P2 | context |
| C01_G04 | GARY | It works. | P3 | extra_reactions |

### 01.2 | Slam

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C01_H07 | HUD | GET CLOSE · SLAM GARY | P0 | context |
| C01_H08 | HUD | Select FIGHT · Right mouse button or R | P0 | context |
| C01_H09 | HUD | Select FIGHT · Tap SLAM | P0 | context |
| C01_N08 | NARRATOR | And there we have it. Personal space. | P3 | context |
| C01_G05 | GARY | Hello in advance. | P3 | extra_reactions |

### 01.3 | Terrein, springen, verzamelen

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C01_H10 | HUD | REACH THE OPEN GROUND | P0 | context |
| C01_H11 | HUD | Space to jump · Press again in the air | P0 | context |
| C01_H12 | HUD | Tap JUMP · Tap again in the air | P0 | context |
| C01_N09 | NARRATOR | That's not how that works. | P3 | context |
| C01_S02 | STAGE | [Silence] | P3 | context |
| C01_N10 | NARRATOR | Apparently it is. | P3 | context |
| C01_H13 | HUD | DIG TO COLLECT GROUND | P0 | context |
| C01_H14 | HUD | Select BLOCK · Hold left mouse button or F | P0 | context |
| C01_H15 | HUD | Select BLOCK · Hold DIG | P0 | context |
| C01_N11 | NARRATOR | Hanky is collecting the landscape. | P3 | context |

### 01.4 | Rumble en vrije voorbereiding

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C01_S03 | STAGE | [Rumble, then silence] | P1 | rumble |
| C01_G06 | GARY | Was that you? | P1 | rumble |
| C01_N12 | NARRATOR | Something's moving down there. | P1 | rumble |
| C01_H16 | HUD | PREPARE YOUR DEFENCE | P0 | context |
| C01_H17 | HUD | Choose a build piece · Right mouse button or R to build | P0 | context |
| C01_H18 | HUD | Choose a build piece · Tap BUILD | P0 | context |
| C01_H19 | HUD | WALL is a good start. Build more if you like. | P0 | context |
| C01_H20 | HUD | Dig for more blocks. | P0 | context |
| C01_N13 | NARRATOR | The invention of upstairs. | P3 | context |
| C01_H21 | HUD | READY | P0 | context |
| C01_H22 | HUD | You can fight without building. | P0 | context |
| C01_H23 | HUD | WAVE 1 IN {seconds} | P0 | context |
| C01_H24 | HUD | START NOW | P0 | context |

### 01.5 | Eerste aanval en einde

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C01_H25 | HUD | SURVIVE WAVE 1 | P0 | context |
| C01_H26 | HUD | Select FIGHT to shoot or slam. | P0 | context |
| C01_N14 | NARRATOR | They've invented doors. | P3 | wall_breach |
| C01_N15 | NARRATOR | Horizontal again. | P3 | extra_reactions |
| C01_S04 | STAGE | [Silence] | P1 | context |
| C01_G07 | GARY | Is that all of them? | P1 | context |
| C01_N16 | NARRATOR | That's all of those. | P2 | context |
| C01_H27 | HUD | CHAPTER 01 COMPLETE · STILL STANDING | P0 | context |
| C01_H28 | HUD | CONTINUE SURVIVING | P0 | context |
| C01_H29 | HUD | Continue from wave 2 in this arena. Your fort stays. | P0 | context |

### 02.1 | Tready en de kist

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C02_T01 | TREADY | Right. We need a plan. | P1 | context |
| C02_G01 | GARY | We've got Hanky. | P2 | context |
| C02_T02 | TREADY | Good. That's most of a plan. | P2 | context |
| C02_T08 | TREADY | Leave some space to move. | P2 | context |
| C02_H01 | HUD | DIG UP THE CHEST | P0 | context |
| C02_N01 | NARRATOR | A creature with a gun has found another gun. | P3 | context |
| C02_N02 | NARRATOR | Clearly, there was a shortage. | P3 | context |
| C02_H02 | HUD | SPECIAL AMMO IS LIMITED | P0 | context |
| C02_H03 | HUD | STANDARD WEAPON READY | P0 | context |
| C02_G02 | GARY | Who buried that? | P1 | context |
| C02_N03 | NARRATOR | I don't know. | P1 | context |

### 02.2 | Verdediging en regering

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C02_H04 | HUD | PREPARE YOUR DEFENCE | P0 | context |
| C02_H05 | HUD | Leave yourself a way out. | P0 | context |
| C02_H06 | HUD | START ATTACK | P0 | context |
| C02_H07 | HUD | DEFEAT THE ATTACKERS | P0 | context |
| C02_N04 | NARRATOR | Well done. | P2 | context |
| C02_T03 | TREADY | Good news. We've discovered a system of government. | P1 | context |
| C02_G03 | GARY | What kind? | P2 | context |
| C02_T04 | TREADY | Me. | P2 | context |
| C02_H08 | HUD | PREPARE FOR ANOTHER ATTACK | P0 | second_attack |
| C02_H09 | HUD | START ATTACK | P0 | second_attack |
| C02_H10 | HUD | DEFEAT THE ATTACKERS | P0 | second_attack |

### 02.3 | Gary's idee

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C02_G04 | GARY | If they get in, how do we get out? | P1 | context |
| C02_T05 | TREADY | Good point. Find us another way out. | P1 | context |
| C02_G05 | GARY | Me? | P2 | context |
| C02_T06 | TREADY | Yes, Gary. | P1 | context |
| C02_N05 | NARRATOR | There was another opening higher up. It's covered now. | P1 | context |
| C02_T07 | TREADY | Let's check the open one first. | P1 | context |
| C02_H11 | HUD | CHAPTER 02 COMPLETE · FIND A SECOND WAY OUT | P0 | context |

### 03.1 | Afdaling en vondst

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C03_G01 | GARY | You found the box. I'll find the way out. | P1 | context |
| C03_H01 | HUD | EXPLORE BELOW THE SURFACE | P0 | context |
| C03_H02 | HUD | OPEN THE BURIED CHEST | P0 | context |
| C03_N01 | NARRATOR | An excellent view of the inside of the ground. | P3 | context |
| C03_H03 | HUD | EXPLORE THE LOWER AREA | P0 | context |

### 03.2 | Mole en vent

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C03_N02 | NARRATOR | That part of the ground appears to have an opinion. | P3 | mole |
| C03_H04 | HUD | WATCH OUT FOR THE MOLE | P0 | mole |
| C03_H05 | HUD | REACH THE NEXT OPEN AREA | P0 | mole |
| C03_N03 | NARRATOR | Oh. That's rather nice. | P3 | hot_spring |
| C03_H06 | HUD | RETURN TO THE SURFACE | P0 | context |

### 03.3 | De oudere wereld en Gary's vertrek

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C03_G02 | GARY | Was that box there before us? | P1 | context |
| C03_N04 | NARRATOR | Yes. I remember it. | P1 | context |
| C03_G03 | GARY | Before the world? | P1 | context |
| C03_N05 | NARRATOR | Before the surface. | P1 | context |
| C03_G04 | GARY | I'll check the passage beyond that chamber. Meet you back here. | P1 | context |
| C03_S01 | STAGE | [A little later...] | P1 | context |
| C03_T01 | TREADY | Gary went down there. | P1 | context |
| C03_N06 | NARRATOR | Has he come back? | P1 | context |
| C03_T02 | TREADY | No. Those things are in the way. | P1 | context |
| C03_S02 | STAGE | [Silence] | P1 | context |
| C03_N07 | NARRATOR | We can try the old opening higher up. | P1 | context |
| C03_H07 | HUD | Gary can't get back through the open passage. Reach the old entrance higher up. | P0 | context |
| C03_H08 | HUD | CHAPTER 03 COMPLETE | P0 | context |

### 04.1 | GODs onthulling bij de start van de klim

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C04_T01 | TREADY | Where's the other entrance? | P1 | context |
| C04_N01 | NARRATOR | Higher up. I covered it. | P1 | context |
| C04_T02 | TREADY | You covered it? | P1 | context |
| C04_N02 | NARRATOR | When I put the ground in. | P1 | context |
| C04_T03 | TREADY | You made the world? | P1 | context |
| C04_N03 | NARRATOR | The top bit. | P1 | context |
| C04_T04 | TREADY | You're GOD? | P1 | context |
| C04_D01 | GOD | Yes. | P1 | context |
| C04_T05 | TREADY | Who made the rest? | P1 | context |
| C04_D02 | GOD | I don't know. It was already there. | P1 | context |
| C04_H01 | HUD | GOD made the surface. The old entrance is higher up. | P0 | context |
| C04_H02 | HUD | REACH THE OLD ENTRANCE | P0 | context |

### 04.2 | Platforms en route

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C04_H03 | HUD | Space · Press again in the air | P0 | context |
| C04_H04 | HUD | Tap JUMP again in the air. | P0 | context |
| C04_H05 | HUD | Try STAIRS or FLOOR, or find another route. | P0 | context |
| C04_D03 | GOD | Oh. That works too. | P3 | extra_reactions |
| C04_D04 | GOD | Upstairs. | P3 | context |
| C04_H06 | HUD | CLEAR THE PLATFORM | P0 | flyers |
| C04_H07 | HUD | REACH THE OLD ENTRANCE | P0 | flyers |
| C04_D05 | GOD | There was an opening here. | P1 | context |
| C04_D06 | GOD | I should have looked underneath. | P2 | context |
| C04_H08 | HUD | CHAPTER 04 COMPLETE · THE OLD ENTRANCE | P0 | context |

### 05.1 | Oude toegang openen

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C05_D01 | GOD | Try underneath that. | P1 | context |
| C05_H01 | HUD | OPEN THE OLD ENTRANCE | P0 | context |
| C05_H02 | HUD | Remove the ground covering the old entrance. | P0 | context |
| C05_H07 | HUD | ENTER THE OLD PASSAGE | P0 | context |
| C05_D02 | GOD | Yes. That's the one. | P1 | context |
| C05_H03 | HUD | FOLLOW THE OLD PASSAGE | P0 | context |
| C05_H04 | HUD | CLEAR THE AREA | P0 | context |
| C05_H05 | HUD | FIND GARY | P0 | context |

### 05.2 | Hereniging

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C05_S01 | STAGE | [Silence] | P1 | context |
| C05_G01 | GARY | Hello again. | P1 | context |
| C05_S02 | STAGE | [Silence] | P1 | context |
| C05_G02 | GARY | I found the bottom of the other passage. | P1 | context |
| C05_G03 | GARY | It was blocked at the top. | P1 | context |
| C05_D03 | GOD | That's the passage I covered. | P1 | context |
| C05_G04 | GARY | Shall we go up, then? | P1 | context |
| C05_H06 | HUD | GARY FOUND · RETURN TO THE SURFACE | P0 | context |

### 06.1 | Laatste gevecht en terugweg

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C06_G01 | GARY | I'll head up when it's clear. | P1 | context |
| C06_H01 | HUD | REACH THE EXIT PASSAGE | P0 | context |
| C06_H02 | HUD | CLEAR THE EXIT AREA | P0 | context |
| C06_S01 | STAGE | [Combat: no optional narration] | P1 | context |
| C06_H03 | HUD | REACH THE SURFACE | P0 | context |
| C06_D01 | GOD | You know the way now. | P2 | context |
| C06_H04 | HUD | Use the ledges, double jump or build a way up. | P0 | context |
| C06_H08 | HUD | CLEAR THE EXIT OPENING | P0 | context |
| C06_S02 | STAGE | [A little later...] | P1 | context |

### 06.2 | Erkenning en einde

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C06_T01 | TREADY | Who found the way out? | P1 | context |
| C06_G02 | GARY | I did. | P1 | context |
| C06_G03 | GARY | Hanky helped. | P1 | context |
| C06_D02 | GOD | Well done, Gary. | P1 | context |
| C06_S03 | STAGE | [Silence] | P1 | context |
| C06_D03 | GOD | In the beginning, there was nothing. | P2 | context |
| C06_G04 | GARY | There was. | P2 | context |
| C06_D04 | GOD | Yes. | P2 | context |
| C06_D05 | GOD | In the beginning of this particular bit... | P2 | context |
| C06_H05 | HUD | CAMPAIGN COMPLETE · STILL STANDING | P0 | context |
| C06_H06 | HUD | KEEP EXPLORING | P0 | context |
| C06_H07 | HUD | REPLAY CHAPTERS | P0 | context |

### 06.3 | Optionele palmboom-coda — alternatief voor E2 (niet stapelen)

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| C06_G05 | GARY | What's it for? | P3 | palm |
| C06_D06 | GOD | It's a tree. | P3 | palm |
| C06_G06 | GARY | Yes, but what's it for? | P3 | palm |
| C06_D07 | GOD | It's doing it. | P3 | palm |
| C06_S04 | STAGE | [Silence; pigeons if available] | P3 | palm |

### X | Extra reacties, alleen na verificatie en playtest

| ID | Spreker | Engelse tekst / regie | Prioriteit | Gate |
|---|---|---|---|---|
| X_N01 | NARRATOR | That concludes the geography. | P3 | extra_reactions |
| X_N02 | NARRATOR | That's the bottom. | P3 | extra_reactions |
| X_N03 | NARRATOR | Still the bottom. | P3 | extra_reactions |
| X_N04 | NARRATOR | The age of architecture has been postponed. | P3 | extra_reactions |
| X_N05 | NARRATOR | The planet appears to have developed a leak. | P3 | extra_reactions |
| X_N06 | NARRATOR | It would be premature to describe this as a handshake. | P3 | extra_reactions |
| X_N07 | NARRATOR | That's a very complicated way of getting somewhere else. | P3 | extra_reactions |
| X_N08 | NARRATOR | Something without a gun. Please don't give it one. | P3 | extra_reactions |
