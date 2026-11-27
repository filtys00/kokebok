import os
from sqlite3 import Connection
from dotenv import load_dotenv
load_dotenv('./data/.env')
from db import IngredientGroup, NewRecipe, Step, database_path, add_recipe, add_user, create_db_connection

def add_default_values(conn: Connection):
    """Add default users and recipes"""

    user_id = add_user(conn, 'brukarnamn', 'passord')
    assert user_id is not None

    add_recipe(conn, user_id, NewRecipe( # Bærpai
        time_created = None,
        time_changed = None,
        name = 'Bærpai',
        note = None,
        tags = {'Dessert', 'Pai'},
        image_file_names = ['baerpai.jpg'],
        ingredient_groups = [
IngredientGroup(None, '''400 g frosne bær
1 ss sukker (hvis rabarbra: 1 dl)
1 ss potetmel
1 pk vaniljekrem'''),
IngredientGroup('Deig', '''4 dl mel
3 dl sukker
1 egg
2 ts bakepulver
Flytende smør''')
        ],
        steps = [
            Step("Fyll bunnen med frosne bær."),
            Step("Strø over sukker og potetmel."),
            Step("Dekk alt med vaniljekrem."),
            Step("Bland sammen deigen. Legg til smør til den blir glatt og smidig."),
            Step("Dekk paien med deigen.", image_file_name = 'baerpai_usteikt.jpg'),
            Step("Stekes i en form på 27 cm diameter i 30 minutter på 200 grader."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Flytende brownies
        time_created = None,
        time_changed = None,
        name = 'Flytende brownies',
        note = None,
        tags = {'Dessert', 'Kake'},
        image_file_names = [],
        ingredient_groups = [
IngredientGroup(None, '''7 dl hvetemel
7,5 dl sukker
2 ts vaniljesukker
6 ss kakao
6 egg
250 g flytende margarin''')
        ],
        steps = [
            Step("Bland sammen alt det tørre."),
            Step("Rør inn eggene ett om gangen."),
            Step("Bland inn smøret."),
            Step("Stekes i 15 minutter på 220 grader."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Dronning Maud
        time_created = None,
        time_changed = None,
        name = 'Dronning Maud',
        note = 'Bør lage 1,4 porsjon for en stor skål.\nHusk tiden! Bland fort.',
        tags = set(),
        image_file_names = ['dronning_maud_1.jpg', 'dronning_maud_2.jpg', 'dronning_maud_3.jpg'],
        ingredient_groups = [
IngredientGroup(None, '''5 dl kremfløte
5 egg
5 ss sukker
5 plater gelatin
1 ts vaniljesukker
1 plate dronningsjokolade, stor''')
        ],
        steps = [
            Step("Start med å raspe sjokoladen, så den er klar når desserten skal anrettes."),
            Step("Legg gelatinplate i en skål med kaldt vann."),
            Step("Visp kremfløten. Kremen skal bli litt mykere enn en softis. Sett kremen i kjøleskapet."),
            Step("Visp egg, sukker og vaniljesukker som har romtemperatur. Poenget med romtemperatur er at det da blir eggedosisen dobbelt så luftig. Visp til eggedosisen er så stiv at du kan skrive Ole i den.", tip = "Ta ut klumpen fra eggene så de ikke legger seg i eggedosisen"),
            Step("Kok opp litt vann i en gryte, rist vannet av gelatinen, og ha den opp i gryten. Rør rundt til gelatinen er oppløst."),
            Step("Hell den oppløste gelatinen i en tynn stråle i eggedosisen mens du visper."),
            Step("Skjær så kremen inn i eggedosisen med en slikkepott. Viktig å skjære kremen inn for å beholde luften."),
            Step("Desserten kan legges opp i porsjonsglass eller i en dessertskål. Start med revet sjokolade og legg så lagvis med eggedosis/krem og sjokolade. Avslutt med revet sjokolade."),
            Step("Hvis desserten skal stå til dagen etter, må ikke sjokoladen legges på toppen før rett før den skal serverdagen", tip = "Kan fryses noen dager."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Karamellisert rabarbrapai med havre
        time_created = None,
        time_changed = None,
        name = 'Karamellisert rabarbrapai med havre',
        note = 'https://www.detsoteliv.no/oppskrift/karamellisert-rabarbrapai-med-havre',
        tags = {'Dessert', 'Pai'},
        image_file_names = [],
        ingredient_groups = [
IngredientGroup(None, '''500 g rabarbra
2 ts sukker'''),
IngredientGroup('Smuldredeig', '''150 g smør
0,5 dl mørk sirup
1 dl kremfløte
2 dl sukker
2 dl hvetemel
1 ts bakepulver
2,5 dl havregryn (små, lettkokte)'''),
        ],
        steps = [
            Step("Rens rabarbra og del i biter. Ha dette i en ildfast form (ca 26 cm i diameter). Strø over sukker."),
            Step("Smelt smøret til smuldredeigen i en kjele."),
            Step("Ta kjelen av platen, og bland inn sirup, kremfløte og sukker."),
            Step("Rør så inn hvetemel, bakepulver og havregryn."),
            Step("Fordel deigen over rabarbraen."),
            Step("Stekes midt i ovnen ved 175°C i 40 min."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Gulrotkake
        time_created = None,
        time_changed = None,
        name = 'Gulrotkake',
        note = '''Kaken er kjempefin å fryse, også med ostekrem. Ostekremen gjør kaken litt klissete med det samme. Jeg pleier å dele kaken forsiktig i biter og så sette kakestykkene i kjøleskapet til ostekremen har stivnet noe. Så har jeg stykkene forsiktig i en fryseboks (ikke oppå hverandre) eller i fryseposer. Når kaken er frossen kan du stable kakestykkene oppå hverandre som du ønsker.
https://www.detsoteliv.no/oppskrift/gulrotkake-i-langpanne''',
        tags = {'Dessert', 'Kake'},
        image_file_names = [],
        ingredient_groups = [
IngredientGroup(None, '''6 dl sukker
4,5 dl matolje
6 egg
7,5 dl hvetemel
3 ts natron
3 ts bakepulver
3 ts kanel
750 g skrelt gulrot'''),
IngredientGroup('Glasur', '''250 g smør
400 g kremost (f.eks. 2 pk Philadelfia)
500 g melis
3 ts vaniljesukker''')
        ],
        steps = [
            Step("Visp sammen sukker og olje i en stor bakebolle. Pisk inn eggene (for hånd eller bruk elektrisk misker) til blandingen blir tykk og lys."),
            Step("Sikt sammen hvetemel, natron, bakepulver og kanel. Bland i til en jevn deig. Riv gulrøttene fint og rør inn i deigen til slutt.", tip = "750 g skrelt og renset gulrot tilsvarer ca 1 kg med urensede gulrøtter."),
            Step("Ha deigen i en stor, bakepapirkledd langpanne (ca 30X40 cm). Stek kaken midt i ovnen ved 175°C i ca 40 min. Avkjøl kaken i formen. Hvelv kaken ut av formen og fjern bakepapiret."),
            Step("Rør sammen smør og litt melis til smørkrem. Tilsett kremost, vaniljesukker og resten av melisen og pisk ostekremen jevn.", tip = "Er du ikke fullt så glad i ostekrem, kan du halvere oppskriften på glasuren."),
            Step("Bre ostekremen i et tykt lag over kaken. Lag gjerne riflete mønster i ostekremen med en gaffel. Del kaken i passe store firkanter."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Eplepai
        time_created = None,
        time_changed = None,
        name = 'Eplepai',
        note = 'https://www.tine.no/oppskrifter/kaker/frukt-og-barkaker/eplesmuldrepai',
        tags = {'Dessert', 'Pai'},
        image_file_names = ['eplepai.jpg'],
        ingredient_groups = [
IngredientGroup(None, '''500+ g epler
0,75 dl sukker
1 ss potetmel'''),
IngredientGroup('Smuldredeig', '''1,5 dl hvetemel
2 dl havregryn
4 ss sukker
100 g smør''')
        ],
        steps = [
            Step("Rens epler og del i biter. Ha dette i en ildfast form (ca 26 cm i diameter)."),
            Step("Bland eplene sammen med sukker og potetmel."),
            Step("Smelt smøret til smuldredeigen i en kjele."),
            Step("Ta kjelen av platen, og bland inn havregryn, sukket og smør."),
            Step("Fordel smuldredeigen over rabarbraen."),
            Step("Stekes midt i ovnen ved 200°C i 45 minutt."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Snickerdoodles
        time_created = None,
        time_changed = None,
        name = 'Snickerdoodles',
        note = 'Husk: Ta ut egget så den vert romtemperert',
        tags = {'Småkaker'},
        image_file_names = [],
        ingredient_groups = [
IngredientGroup(None, '''1 egg
¾+ ts sitronsyre
¾+ kopp sukker (150+ gram)
100 g smør
Vaniljesukker
Salt
½ ts bakepulver
1⅓ kopp hvetemel (160 gram)
Kanel''')
        ],
        steps = [
            Step("Pisk eggekvita og eit lite dryss med sitronsyre til den har mjuke topper (ca. 90 sekund)"),
            Step("Pisk inn ¼ kopp (50 gram) sukker til toppane kjem tilbake att. Toppane treng ikkje væra heilt stive."),
            Step("Pisk smøret og ½ kopp (100 gram) sukker i nokon minutt til den har vorte krema (nokre minutt)."),
            Step("Pisk inn eggeplomma i smørkremen."),
            Step("Pisk inn litt vaniljesukker, litt salt (1 klype til ½ tsp), ¾ tsp sitronsyre og ½ tsp bakepulver"),
            Step("Bland samen marengsen og smørkremen"),
            Step("Bland inn ca. 1 og ⅓ kopp (160 gram) kveitemjøl slik at dei kan formas til ballar."),
            Step("Form til ballar."),
            Step("Dypp i sukker og kanel (ca. ⅓ kanel og ⅔ sukker, smak til)"),
            Step("Legg dei på bakepapir, og press dei litt ned."),
            Step("Steik i varmluft på 400°F (200°C) i 3-4 minutt og 150°F (180°C) heilt til dei sprekk og deigen inni sprekkane såvidt tørkar (ca. 12 minutt)."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Kakemenn
        time_created = None,
        time_changed = None,
        name = 'Kakemenn',
        note = '''1 porsjon gir rundt 45 kakemenn.
Du kan med fordel lage dagen dagen før du skal bake. Den holder seg fint i kjøleskapet i to-tre dager.
https://www.matprat.no/oppskrifter/tradisjon/hvite-kakemenn/''',
        tags = {'Småkaker'},
        image_file_names = [],
        ingredient_groups = [
IngredientGroup(None, '''100 g smelta smør
2 dl melk
3 dl sukker
1 ts hornsalt
1 l kveitemjøl''')
        ],
        steps = [
            Step("Rør saman smelta smør, melk og sukker."),
            Step("Rør inn halvparten av kveitemjølet saman med hornsaltet."),
            Step("Bland inn resten av kveitemjølet til du har ein deig som er lett å jobba med."),
            Step("Pakk deigen godt inn og legg den kaldt i minst ein time, gjerne over natta."),
            Step("Forvarm steikeomnen til 175 °C. Legg bakepapir på 2 steikebrett."),
            Step("Kjevle ut deigen til ½ cm tjukkleik. Bruk pepperkakeformer og stikk ut kaker av deigen. Løft dei over på steikeplatene."),
            Step("Steik kakene i ca. 7 minutt. Dei skal væra sprø utanpå, og litt mjuke inni. Løft kakene over på rist og la dei bli heilt kalde."),
            Step("Bruk konditorfarge og ein tannpirkar, fyrstikk eller tynn, tynn pensel til å dekorera kjeksa.", tip = "Tips: Ønsker du søtare smak på kakemenna kan du tilsetta 1 ts vaniljesukker saman med kveitemjølet til 1 porsjon grunnoppskrift."),
            Step("Oppbevar kakemenna i ein tett boks."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Havreflarn
        time_created = None,
        time_changed = None,
        name = 'Havreflarn',
        note = '1 porsjon gir rundt 24 havreflarn\nhttps://www.matprat.no/oppskrifter/kos/havreflarn/',
        tags = {'Småkaker'},
        image_file_names = [],
        ingredient_groups = [
IngredientGroup(None, '''75 g smør
100 g lettkokte havregryn
1 egg
125 g sukker
1 ts bakepulver''')
        ],
        steps = [
            Step("Forvarm steikeomnen til 200 °C. Legg bakepapir på ein steikeplate."),
            Step("Smelt smør og bland med havregryn."),
            Step("Pisk egg og sukker til eggedosis. Vend inn havregrynblandinga og bakepulver.", tip = "Om du vil ha mer smak på havreflarna kan du for eksempel blanda inn ein teskje vanilje."),
            Step("Sett deigen på steikeplata med to teskjeer. Dei vil flyta utover, så ikke ha mer enn 8-10 havreflarn per brett."),
            Step("Sett steikebrettet midt i omnen og steik i 5 minutt, eller til havreflarna er gylne med mørkare kantar."),
            Step("Avkjøl havreflarna på papiret til dei kan flyttast over på rist. Fortsett med resten av røra til alt er steikt. Avkjøl heilt.", tip = "Tips: Om du vil forma dei, så legg dei over ein kjevle eller liknande mens dei fortsatt er mjuke."),
            Step("Oppbevar havreflarn i ein tett boks."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Ostekake
        time_created = None,
        time_changed = None,
        name = 'Ostekake',
        note = '''Merk: Ostemassa i denne kaka blir litt gul grunna sitrongeléen.
Husk: Ta ut rømmen og kremosten så dei vert romtempererte.
https://www.matprat.no/oppskrifter/gjester/ostekake-med-gelelokk/''',
        tags = {'Dessert', 'Kake'},
        image_file_names = ['ostekake_1.jpg', 'ostekake_2.jpg', 'ostekake_3.jpg', 'ostekake_4.jpg'],
        ingredient_groups = [
IngredientGroup('Kjeksbotn', '''250 g Bixit
100 g smør
1 ss sukker
0,5 ts malt kanel'''),
IngredientGroup('Ostemasse', '''1 pk gelépulver med sitronsmak
2,5 dl vatn
300 g seterrømme
200 g kremost naturell
100 g melis
1 ts vaniljesukker
3 dl kremfløyte'''),
IngredientGroup('Gelélokk', '''1 pk gelépulver med bringebærsmak, eventuelt ein annan smak
2,5 dl vatn''')
        ],
        steps = [
            Step("Ta ut rømme og kremost ein stund før du skal baka. Når ingrediensane er romtemperert, er det lettare å unngå klumpar i ostemassa når du sper inn geléen."),
            Step("Køyr kjeks, sukker og kanel til kakebotnen i ein hakkemaskin til kjeksen er knust. Har du ikkje ein hakkemaskin kan du òg legga kjeksen i ein plastpose, og knusa kjeksen med ein kjevle eller noko anna egna. "),
            Step("Smelt smør og bland det inn i kjeksblandinga."),
            Step("Press kjeksblandinga i ein springform med bakepapir i botnen (rundt 24 cm i diameter)."),
            Step("Sett formen i eit kjøleskap mens du lagar ostemassa."),
            Step("Kok opp vatn i ein liten kjele, trekk kjelen av plata og rør inn sitrongelépulveret til alt pulveret er løyst opp."),
            Step("Rør saman rømme og kremost i ein bolle. Sikt inn melis og vaniljesukker, og rør alt sammen."),
            Step("Visp kremfløyten til ein luftig og mjuk krem. Vend kremen forsiktig inn i ostemassa med ein slikkepott, slik at mest mogleg luft bevarast."),
            Step("Sjekk temperaturen på geléen. Den bør ikkje vera for varm. Ha litt av ostemassa over i kjelen med gelé. Rør det saman, og spe deretter geléblandinga over i ostemassa i ein tynn stråle mens du rører. Du kan òg spe geléen direkte i massa, men på denne måten er det lettare å unngå klumper i ostemassa."),
            Step("Hell ostemassa over kjeksbotnen i springformen. Legg ein tallerken over, eller dekk til med noko anna egna, slik at ostemassa står godt beskytta. Legg kaka i eit kjøleskap i minst 4 timar."),
            Step("Kok opp vatn i ein liten kjele, trekk kjelen av plata og rør inn gelépulveret til gelélokket. Rør til pulveret er heilt oppløyst. Avkjøl geléen noko, men den skal fortsatt vera flytande når du heller den over ostemassa i formen. Hell gjerne blandinga over baksida av ein spiseskje, då unngår du bobler i geléen eller merke av stråla i ostemassa."),
            Step("Legg forma kaldt til geléen har stivna, 1-2 timar."),
            Step("Bruk ein liten, spiss kniv og skjær langs kanten av springforma. Mens kaka er kald, kan du òg enkelt flytta den frå botnen av springforma over på eit kakefat. Bruk gjerne ein kakespade til hjelp."),
        ],
    ))
    add_recipe(conn, user_id, NewRecipe( # Smultringar
        time_created = None,
        time_changed = None,
        name = 'Smultringar',
        note = '''NB NB NB! Dersom smulten tar fyr, må du ALDRI ha på vann! Legg på lokket og slå av platen og la kjelen stå til smulten av avkjølt.
Smultringer smaker aller best helt nystekte. Den beste måten å oppbevare dem på er faktisk å fryse dem ned rett etter at de er avkjølte. De tiner raskt og smaker da nesten som ferske!
https://www.detsoteliv.no/oppskrift/smultringer''',
        tags = {'Småkaker'},
        image_file_names = ['smultringar.jpg'],
        ingredient_groups = [
IngredientGroup(None, '''3 egg
250 g sukker
3 dl seterrømme
2 dl kremfløyte
2 ts kardemomme
2 ts hornsalt
1 ts bakepulver
rundt 600 g kveitemjøl'''),
IngredientGroup('Til utbaking', '''100-150 g kveitemjøl'''),
IngredientGroup('Til steiking', '''Rapsolje, rundt 5 dl''')
        ],
        steps = [
            Step("Pisk egg og sukker til tjukk eggedosis."),
            Step("Pisk inn rømme."),
            Step("Pisk kremfløyten til krem og vend i."),
            Step("Bland kardemomme, hornsalt og bakepulver med 150 g av kveitemjølet. Rør dette inn i deigen. Ha deretter i resten av kveitemjølet."),
            Step("Elt deigen raskt saman. Den skal bli klissete og blaut. Dekk til deigen med plast og la den kvile i kjøleskapet til dagen etter (eller i minst 4 timar)."),
            Step("Ta deigen ut av kjøleskapet litt om gongen."),
            Step("Kjevle ut deigen til den er omtrent 1 cm tjukk."),
            Step("Stikk ut smultringar av deigen, børst av overflødig mjøl og legg dei på eit lett mjøla brett. Du kan stikka ut smultringane med eit lite drikkeglas og den djupe delen av ein tesil. Dypp utstikkarane i mjøl så dei ikkje vert klissete.", tip = "Smultringer skal være tykke og gode, så ikke kjevle ut deigen for tynt. Smultringene blir best om du ikke bruker for mye mel i deigen. Bruk gjerne en kjevlematte av plast til utkjevlingen."),
            Step("Varm opp rapsolja i ei gryte av reint metall"),
            Step("Smelt smulten i en gryte eller bruk frityrkoker dersom du har det. Varm opp til smulten holder ca 180°C.", tip = "Smultbakst er enklest om du har en frityrgryte fordi du da kan holde jevn varme og har tryggheten med det sikre lokket. Du kan også bruke en stor gryte, men pass da på at du har et passende lokk lett tilgjengelig samt gode grytekluter. Smulten er passelig varm når det bruser lett rundt en trepinne som du har i smulten (bruk for eksempel skaftet på en tynn tresleiv)."),
            Step("Stek ca 4 smultringer om gangen. De vil synke til bunns straks du legger dem i smulten, men vil etter hvert flyte opp til overflaten. Vend da på dem med en gang de kommer opp, og deretter av og til, helt til de er jevnt lysebrune (ca 5 min avhengig av tykkelse)."),
            Step("Hent opp smultringene fra smulten med en hullsleiv eller liknende og la smultringene renne godt av seg på fettsugende kjøkkenpapir."),
        ],
    ))

if __name__ == '__main__':
    if os.path.exists(database_path):
        raise FileExistsError(f'Database file already exists: {database_path}')

    conn = create_db_connection()
    with open('./tables.sql', 'r') as file:
        conn.executescript(file.read())
    add_default_values(conn)
    conn.close()
