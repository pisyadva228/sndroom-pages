// Shared by the upload form, work editor and catalog. Only display names are persisted.
const genresUI=(()=>{
  const groups={
    'Хип-хоп':["Hip-Hop","Rap","Trap","Modern Trap","Classic Trap","Supertrap","Rage","Rage Trap","Hypertrap","Pluggnb","Plugg","Plug Trap","Plug","Dark Plugg","Cloud Rap","SoundCloud Rap","Experimental Hip-Hop","Underground Hip-Hop","Alternative Hip-Hop","Abstract Hip-Hop","Conscious Hip-Hop","Boom Bap","Jazz Rap","Lo-Fi Hip-Hop","East Coast Hip-Hop","West Coast Hip-Hop","Southern Hip-Hop","Memphis Rap","Atlanta Trap","Detroit Rap","Flint Rap","Bay Area Rap","Hyphy","G-Funk","Chopped and Screwed","Dirty South","Crunk","Snap","Gangsta Rap","Horrorcore","Mafioso Rap","Backpack Rap","Battle Rap","Trap Soul","Melodic Rap","Emo Rap","Pop Rap","Drill","UK Drill","NY Drill","Brooklyn Drill","Chicago Drill","Jersey Drill","Sample Drill","Brazilian Drill","Grime","UK Rap","Road Rap","Trap Metal","Rap Rock","Rap Metal","Industrial Hip-Hop","Glitch Hop","Jazz Hop","Instrumental Hip-Hop","Phonk","Classic Phonk","Drift Phonk","Brazilian Phonk","House Phonk","Memphis Phonk","Phonk Trap","Funk Phonk","Horror Phonk","Rapcore","Mumble Rap","New Jazz","Jerk","Hoodtrap","Hood Jerk","Hoodtrap Drill","Bounce Rap","Milwaukee Rap","St. Louis Rap","Florida Rap","DMV Rap","Club Rap","Surf Trap","Lo-Fi"],
    'Трэп':["Trap","Modern Trap","Classic Trap","Supertrap","Rage","Opium","Dark Trap","Vampjerk","Rage Trap","Hypertrap","Pluggnb","Plugg","Plug Trap","Plug","Dark Plugg","Atlanta Trap","Trap Soul","Melodic Rap","Emo Rap","Drill","UK Drill","NY Drill","Brooklyn Drill","Chicago Drill","Jersey Drill","Sample Drill","Brazilian Drill","Trap Metal","Phonk","Classic Phonk","Drift Phonk","Brazilian Phonk","House Phonk","Memphis Phonk","Phonk Trap","Funk Phonk","Horror Phonk","New Jazz","Jerk","Hoodtrap","Hood Jerk","Hoodtrap Drill","Surf Trap","Emo Trap","Ambient Trap","Witch Trap","Experimental Trap","Cyber Trap","Latin Trap","Afro Trap"],
    'Андеграунд / Интернет':["Digicore","Hyperpop","Glitchcore","Dariacore","Breakcore","Drain","Internet Rap","Hyperdrill","Hyperpunk","Hyperrock","Emo Trap","Glitch Trap","Ambient Trap","Alternative Trap","Experimental Trap","Cyber Trap","Space Trap","Dark Trap","Witch House","Wave","Hardwave","Trapwave","Vaportrap","Vaporwave","Mallsoft","Future Funk","Synthwave","Darksynth","Chillwave","Dreamwave","Retrowave","Nightcore","Chiptune","Bitpop","Nintendocore","Deconstructed Club","Electroclash","Digital Hardcore","Noise Rap","Sigilkore","HexD","Krushclub","Scene","Scenecore","Emocore"],
    'R&B':["R&B","Contemporary R&B","Alternative R&B","Neo Soul","Soul","Classic Soul","Northern Soul","Philly Soul","Motown","Quiet Storm","PBR&B","Trap Soul","Smooth Soul","Blue-Eyed Soul","Psychedelic Soul","Funk","P-Funk","Electro Funk","Boogie","Disco Funk","Soul Jazz","New Jack Swing","Gospel","Contemporary Gospel","Shoegaze R&B"],
    'Поп':["Pop","Dance Pop","Electropop","Synthpop","Indie Pop","Alternative Pop","Art Pop","Dream Pop","Bedroom Pop","Power Pop","Dark Pop","Pop Rock","Teen Pop","Bubblegum Pop","K-Pop","J-Pop","C-Pop","Latin Pop","Europop","Disco Pop","City Pop","Chamber Pop","Baroque Pop","Acoustic Pop","Folk Pop","Experimental Pop","Progressive Pop","Slacker Pop"],
    'House':["House","Deep House","Tech House","Minimal House","Progressive House","Melodic House","Organic House","Afro House","Tribal House","Latin House","Tropical House","Future House","Bass House","G-House","Electro House","Acid House","Chicago House","French House","Funky House","Jackin House","Soulful House","Garage House","Lo-Fi House","Piano House","Vocal House","Microhouse","Lo-Fi Dance","UK Garage","2-Step Garage","Speed Garage","Bassline","Jersey Club","Baltimore Club","Philly Club","Ballroom","Vogue Beats","Footwork","Juke","Ghetto House","Ghetto Tech","Kuduro","Amapiano","Afro Tech","Dance","EDM","Big Room","Complextro","Moombahton","UK House"],
    'Техно / Транс':["Techno","Minimal Techno","Deep Techno","Detroit Techno","Acid Techno","Industrial Techno","Hard Techno","Peak Time Techno","Hypnotic Techno","Dub Techno","Melodic Techno","Schranz","Hardgroove","Trance","Progressive Trance","Uplifting Trance","Vocal Trance","Psytrance","Goa Trance","Hard Trance","Acid Trance","Tech Trance","Eurodance","Hands Up","Hardstyle","Rawstyle","Euphoric Hardstyle","Hardcore Techno","Gabber","Happy Hardcore","Frenchcore","Uptempo Hardcore","Speedcore","Tekno","Free Tekno","Hard Bounce","Jumpstyle","Donk","Hard Dance"],
    'Электроника':["Electronic","Electro","Electronica","Future Bass","Dubstep","Brostep","Riddim","Melodic Dubstep","Deep Dubstep","Drumstep","Color Bass","UK Bass","Breakbeat","Big Beat","Nu Skool Breaks","Breaks","Drum & Bass","Liquid DnB","Neurofunk","Jump Up","Dancefloor DnB","Jungle","Ragga Jungle","Darkstep","Techstep","Minimal DnB","Atmospheric DnB","Intelligent DnB","Half-Time","IDM","Glitch","Wonky","Downtempo","Trip-Hop","Chillstep","Chillout","Ambient","Dark Ambient","Drone","Space Ambient","Berlin School","Experimental Electronic","Electroacoustic","Musique Concrète"],
    'Рок / Метал':["Rock","Alternative Rock","Indie Rock","Garage Rock","Psychedelic Rock","Hard Rock","Classic Rock","Progressive Rock","Art Rock","Post-Rock","Math Rock","Noise Rock","Shoegaze","Grunge","Post-Grunge","Britpop","Glam Rock","Stoner Rock","Surf Rock","Punk Rock","Pop Punk","Skate Punk","Hardcore Punk","Post-Punk","New Wave","Darkwave","Coldwave","Gothic Rock","Emo","Midwest Emo","Screamo","Post-Hardcore","Metal","Heavy Metal","Nu Metal","Alternative Metal","Metalcore","Deathcore","Thrash Metal","Death Metal","Black Metal","Doom Metal","Sludge Metal","Power Metal","Symphonic Metal","Industrial Metal","Progressive Metal","Djent","Grindcore"],
    'Джаз / Блюз':["Jazz","Smooth Jazz","Acid Jazz","Jazz Fusion","Bebop","Hard Bop","Cool Jazz","Modal Jazz","Free Jazz","Avant-Garde Jazz","Contemporary Jazz","Latin Jazz","Afro-Cuban Jazz","Swing","Big Band","Gypsy Jazz","Bossa Nova","Blues","Delta Blues","Chicago Blues","Electric Blues","Blues Rock","Rhythm & Blues","Neo Jazz","Nu Jazz"],
    'Латина / Бразилия':["Reggaeton","Latin Trap","Dembow","Perreo","Latin Urban","Salsa","Bachata","Merengue","Cumbia","Electro Cumbia","Latin House","Regional Mexican","Corridos","Corridos Tumbados","Banda","Norteño","Mariachi","Samba","Bossa Nova","MPB","Baile Funk","Funk Carioca","Funk Mandelão","Brazilian Funk","Brazilian Bass","Pagode","Forró","Axé","Tecnobrega","Guaracha","Brazilian Phonk","Latin Drill"],
    'Афро / Карибы / Мир':["Afrobeats","Afrobeat","Afropop","Afro Fusion","Afro Trap","Afro Swing","Afro R&B","Alte","Amapiano","Gqom","Bacardi House","Kwaito","Soukous","Highlife","Hiplife","Bongo Flava","Gengetone","Ndombolo","Dancehall","Reggae","Roots Reggae","Dub","Dub Poetry","Ragga","Ska","Rocksteady","Soca","Calypso","Zouk","Kompa","Bouyon","Chutney","Shatta","Arabic Pop","Arabic Trap","Mahraganat","Dabke","Turkish Pop","Anatolian Rock","Rai","Desi Hip-Hop","Bhangra","Bollywood","Qawwali","Global Bass","World Fusion","Balkans","Slavic Folk"],
    'Акустика / Фолк / Кантри':["Acoustic","Singer-Songwriter","Folk","Indie Folk","Contemporary Folk","Folk Rock","Americana","Country","Country Pop","Country Rock","Alt-Country","Outlaw Country","Bluegrass","Gospel Blues","Roots Music","Flamenco","Flamenco Fusion","Celtic Folk","Instrumental Folk","New Acoustic"],
    'Классика / Кино':["Classical","Neo-Classical","Contemporary Classical","Chamber Music","Orchestral","Solo Piano","String Ensemble","Cinematic","Film Score","Trailer Music","Soundtrack","Game Music","Anime Score","Epic Orchestral","Hybrid Orchestral","Minimalism","Modern Classical","Ambient Soundscape","Lounge","Easy Listening","New Age","Meditation","Experimental Instrumental","Industrial","Noise","Sound Collage"],
    'Другое':[],
  };
  const families={
  "Хип-хоп": [
    "hip hop",
    "рэп",
    "rap"
  ],
  "Трэп": [
    "trap",
    "треп"
  ],
  "Андеграунд / Интернет": [
    "underground",
    "experimental",
    "internet"
  ],
  "Поп": [
    "pop"
  ],
  "Техно / Транс": [
    "techno",
    "trance"
  ],
  "Электроника": [
    "electronic",
    "электро"
  ],
  "Рок / Метал": [
    "rock",
    "metal",
    "punk",
    "панк"
  ],
  "Джаз / Блюз": [
    "jazz",
    "blues"
  ],
  "Латина / Бразилия": [
    "latin",
    "brazilian",
    "brazil",
    "латино"
  ],
  "Афро / Карибы / Мир": [
    "afro",
    "african",
    "global",
    "caribbean",
    "world"
  ],
  "Акустика / Фолк / Кантри": [
    "folk",
    "country",
    "acoustic"
  ],
  "Классика / Кино": [
    "classical",
    "cinematic",
    "instrumental",
    "cinema",
    "soundtrack"
  ],
  "Другое": [
    "other"
  ]
};
  const aliases={
    'Hip-Hop':["хип хоп","хипхоп","хип-хоп"],
    'Rap':["рэп","реп"],
    'Trap':["трэп","треп","трап"],
    'Modern Trap':["модерн трэп","современный трэп"],
    'Classic Trap':["классик трэп","классический трэп"],
    'Supertrap':["супертрэп","супертреп"],
    'Rage':["рейдж","рэйдж"],
    'Rage Trap':["рейдж трэп"],
    'Hypertrap':["хайпертрэп","гипертрэп"],
    'Pluggnb':["плагнб","плаг эн би","плаг энд би","Plugg'n'B","plugnb","плаггнб","плагг энд би"],
    'Plugg':["плагг","плаг музыка"],
    'Plug Trap':["плаг трэп"],
    'Plug':["плаг"],
    'Dark Plugg':["дарк плагг"],
    'Cloud Rap':["клауд рэп","облачный рэп"],
    'SoundCloud Rap':["саундклауд рэп"],
    'Experimental Hip-Hop':["экспериментал хип хоп"],
    'Underground Hip-Hop':["андеграунд хип хоп"],
    'Alternative Hip-Hop':["альтернатив хип хоп","альтернативный хип хоп"],
    'Abstract Hip-Hop':["абстракт хип хоп"],
    'Conscious Hip-Hop':["консшес хип хоп"],
    'Boom Bap':["бум бэп","бум беп","бум бап"],
    'Jazz Rap':["джаз рэп"],
    'Lo-Fi Hip-Hop':["ло фай хип хоп","ло фи хип хоп","лофай хип-хоп","лофи хип-хоп"],
    'East Coast Hip-Hop':["ист кост хип хоп"],
    'West Coast Hip-Hop':["вест кост хип хоп"],
    'Southern Hip-Hop':["южный хип хоп"],
    'Memphis Rap':["мемфис рэп"],
    'Atlanta Trap':["атланта трэп"],
    'Detroit Rap':["детройт рэп"],
    'Flint Rap':["флинт рэп"],
    'Bay Area Rap':["бэй эриа рэп"],
    'Hyphy':["хайфи"],
    'G-Funk':["джи фанк"],
    'Chopped and Screwed':["чоппед энд скрюд"],
    'Dirty South':["дёрти саут"],
    'Crunk':["кранк"],
    'Snap':["снэп"],
    'Gangsta Rap':["гангста рэп"],
    'Horrorcore':["хорроркор"],
    'Mafioso Rap':["мафиозо рэп"],
    'Backpack Rap':["бэкпэк рэп"],
    'Battle Rap':["баттл рэп"],
    'Trap Soul':["трэп соул"],
    'Melodic Rap':["мелодик рэп","мелодичный рэп"],
    'Emo Rap':["эмо рэп"],
    'Pop Rap':["поп рэп"],
    'Drill':["дрилл","дрил"],
    'UK Drill':["юкей дрилл","юкей дрил","британский дрилл","юк дрилл","британский дрил"],
    'NY Drill':["нью-йорк дрилл","нью-йорк дрил","new york drill","нью йорк дрилл"],
    'Brooklyn Drill':["бруклин дрилл","бруклин дрил","бруклинский дрилл"],
    'Chicago Drill':["чикаго дрилл","чикаго дрил","чикагский дрилл"],
    'Jersey Drill':["джерси дрилл","джерси дрил"],
    'Sample Drill':["сэмпл дрилл","сэмпл дрил"],
    'Brazilian Drill':["бразильский дрилл","бразильский дрил"],
    'Grime':["грайм"],
    'UK Rap':["юкей рэп"],
    'Road Rap':["роуд рэп"],
    'Trap Metal':["трэп метал","трэп металл","трап метал"],
    'Rap Rock':["рэп рок"],
    'Rap Metal':["рэп метал","рэп металл"],
    'Industrial Hip-Hop':["индастриал хип хоп"],
    'Glitch Hop':["глитч хоп"],
    'Jazz Hop':["джаз хоп"],
    'Instrumental Hip-Hop':["инструментал хип хоп"],
    'Phonk':["фонк"],
    'Classic Phonk':["классик фонк"],
    'Drift Phonk':["дрифт фонк"],
    'Brazilian Phonk':["бразильский фонк","бразилиан фонк"],
    'House Phonk':["хаус фонк"],
    'Memphis Phonk':["мемфис фонк"],
    'Phonk Trap':["фонк трэп"],
    'Funk Phonk':["фанк фонк"],
    'Horror Phonk':["хоррор фонк"],
    'Rapcore':["рэпкор"],
    'Mumble Rap':["мамбл рэп"],
    'New Jazz':["нью джаз","ньюджаз"],
    'Jerk':["джерк"],
    'Hoodtrap':["худтрэп","худтреп"],
    'Hood Jerk':["худ джерк"],
    'Hoodtrap Drill':["худтрэп дрилл","худтрэп дрил"],
    'Bounce Rap':["баунс рэп"],
    'Milwaukee Rap':["милуоки рэп"],
    'St. Louis Rap':["сент луис рэп"],
    'Florida Rap':["флорида рэп"],
    'DMV Rap':["дмв рэп"],
    'Club Rap':["клаб рэп","клуб рэп"],
    'Surf Trap':["сёрф трэп"],
    'Lo-Fi':["ло фай","ло фи","лофай","лофи","лоу фай","лоу фи"],
    'Opium':["опиум"],
    'Dark Trap':["дарк трэп","дарк треп"],
    'Vampjerk':["вампджерк","vamp jerk","вэмпджерк"],
    'Emo Trap':["эмо трэп","эмо треп"],
    'Ambient Trap':["эмбиент трэп","амбиент трэп"],
    'Witch Trap':["витч трэп","вич трэп"],
    'Experimental Trap':["экспериментал трэп","экспериментальный трэп"],
    'Cyber Trap':["кибер трэп","сайбер трэп"],
    'Latin Trap':["латин трэп","латинский трэп","trap latino","латино трэп"],
    'Afro Trap':["афро трэп"],
    'Digicore':["дигикор"],
    'Hyperpop':["хайперпоп","гиперпоп"],
    'Glitchcore':["глитчкор"],
    'Dariacore':["дариакор"],
    'Breakcore':["брейккор"],
    'Drain':["дрейн","drain inspired"],
    'Internet Rap':["интернет рэп"],
    'Hyperdrill':["хайпердрилл","гипердрил"],
    'Hyperpunk':["хайперпанк","гиперпанк"],
    'Hyperrock':["хайперрок","гиперрок"],
    'Glitch Trap':["глитч трэп"],
    'Alternative Trap':["альтернатив трэп"],
    'Space Trap':["спейс трэп"],
    'Witch House':["витч хаус","вич хаус"],
    'Wave':["вейв"],
    'Hardwave':["хардвейв","хардвэйв"],
    'Trapwave':["трэпвейв","трэп вейв"],
    'Vaportrap':["вейпортрэп"],
    'Vaporwave':["вейпорвейв","вейпервейв"],
    'Mallsoft':["моллсофт"],
    'Future Funk':["фьючер фанк"],
    'Synthwave':["синтвейв","синтвэйв"],
    'Darksynth':["дарксинт"],
    'Chillwave':["чиллвейв"],
    'Dreamwave':["дримвейв"],
    'Retrowave':["ретровейв"],
    'Nightcore':["найткор"],
    'Chiptune':["чиптюн"],
    'Bitpop':["битпоп"],
    'Nintendocore':["нинтендокор"],
    'Deconstructed Club':["деконстрактед клаб","деконстрактед клуб"],
    'Electroclash':["электроклэш"],
    'Digital Hardcore':["диджитал хардкор"],
    'Noise Rap':["нойз рэп"],
    'Sigilkore':["сигилкор","сигилкоре","sigilcore"],
    'HexD':["хексд"],
    'Krushclub':["крашклаб","крашклуб","крушклаб"],
    'Scene':["син"],
    'Scenecore':["синкор"],
    'Emocore':["эмокор"],
    'R&B':["рнб","арэнби","р энд б","ар н би","rnb","rhythm and blues","ар энд би","ритм энд блюз"],
    'Contemporary R&B':["контемпорари рнб"],
    'Alternative R&B':["альтернатив рнб","альтернативный рнб"],
    'Neo Soul':["нео соул"],
    'Soul':["соул"],
    'Classic Soul':["классик соул"],
    'Northern Soul':["северный соул"],
    'Philly Soul':["филли соул"],
    'Motown':["мотаун"],
    'Quiet Storm':["квайет шторм"],
    'PBR&B':["пбрнб"],
    'Smooth Soul':["смус соул"],
    'Blue-Eyed Soul':["блю айд соул"],
    'Psychedelic Soul':["психоделик соул"],
    'Funk':["фанк"],
    'P-Funk':["пи фанк"],
    'Electro Funk':["электро фанк"],
    'Boogie':["буги"],
    'Disco Funk':["диско фанк"],
    'Soul Jazz':["соул джаз"],
    'New Jack Swing':["нью джек свинг"],
    'Gospel':["госпел"],
    'Contemporary Gospel':["контемпорари госпел"],
    'Shoegaze R&B':["шугейз рнб"],
    'Pop':["поп"],
    'Dance Pop':["дэнс поп","данс поп","танцевальный поп"],
    'Electropop':["электропоп"],
    'Synthpop':["синтпоп"],
    'Indie Pop':["инди поп"],
    'Alternative Pop':["альтернатив поп"],
    'Art Pop':["арт поп"],
    'Dream Pop':["дрим поп"],
    'Bedroom Pop':["бедрум поп"],
    'Power Pop':["пауэр поп"],
    'Dark Pop':["дарк поп"],
    'Pop Rock':["поп рок"],
    'Teen Pop':["тин поп"],
    'Bubblegum Pop':["баблгам поп"],
    'K-Pop':["кей поп","к поп"],
    'J-Pop':["джей поп"],
    'C-Pop':["си поп"],
    'Latin Pop':["латин поп"],
    'Europop':["европоп"],
    'Disco Pop':["диско поп"],
    'City Pop':["сити поп"],
    'Chamber Pop':["камерный поп"],
    'Baroque Pop':["барокко поп"],
    'Acoustic Pop':["акустик поп"],
    'Folk Pop':["фолк поп"],
    'Experimental Pop':["экспериментал поп"],
    'Progressive Pop':["прогрессив поп"],
    'Slacker Pop':["слэкер поп"],
    'House':["хаус","хауз"],
    'Deep House':["дип хаус"],
    'Tech House':["тек хаус","тех хаус"],
    'Minimal House':["минимал хаус"],
    'Progressive House':["прогрессив хаус"],
    'Melodic House':["мелодик хаус"],
    'Organic House':["органик хаус"],
    'Afro House':["афро хаус"],
    'Tribal House':["трайбл хаус"],
    'Latin House':["латин хаус"],
    'Tropical House':["тропикал хаус"],
    'Future House':["фьючер хаус"],
    'Bass House':["бейс хаус","бас хаус"],
    'G-House':["джи хаус"],
    'Electro House':["электро хаус"],
    'Acid House':["эйсид хаус","эсид хаус"],
    'Chicago House':["чикаго хаус"],
    'French House':["френч хаус"],
    'Funky House':["фанки хаус"],
    'Jackin House':["джекин хаус"],
    'Soulful House':["соулфул хаус"],
    'Garage House':["гэридж хаус","гараж хаус"],
    'Lo-Fi House':["ло фай хаус","ло фи хаус"],
    'Piano House':["пиано хаус"],
    'Vocal House':["вокал хаус"],
    'Microhouse':["микрохаус"],
    'Lo-Fi Dance':["ло фай дэнс","ло фи данс"],
    'UK Garage':["юкей гэридж","юк гараж","юкей гараж","ukg","британский гэридж"],
    '2-Step Garage':["2 степ гэридж","ту степ гэридж","2 степ гараж"],
    'Speed Garage':["спид гэридж","спид гараж"],
    'Bassline':["бейслайн","баслайн"],
    'Jersey Club':["джерси клаб","джерси клуб"],
    'Baltimore Club':["балтимор клаб","балтимор клуб"],
    'Philly Club':["филли клаб","филли клуб"],
    'Ballroom':["болрум"],
    'Vogue Beats':["вог битс"],
    'Footwork':["футворк"],
    'Juke':["джук"],
    'Ghetto House':["гетто хаус"],
    'Ghetto Tech':["гетто тек"],
    'Kuduro':["кудуро"],
    'Amapiano':["амапиано"],
    'Afro Tech':["афро тек"],
    'Dance':["дэнс","данс"],
    'EDM':["едм"],
    'Big Room':["биг рум"],
    'Complextro':["комплекстро"],
    'Moombahton':["мумбатон"],
    'UK House':["юкей хаус"],
    'Techno':["техно"],
    'Minimal Techno':["минимал техно"],
    'Deep Techno':["дип техно"],
    'Detroit Techno':["детройт техно"],
    'Acid Techno':["эйсид техно","эсид техно"],
    'Industrial Techno':["индастриал техно"],
    'Hard Techno':["хард техно"],
    'Peak Time Techno':["пик тайм техно"],
    'Hypnotic Techno':["гипнотик техно"],
    'Dub Techno':["даб техно"],
    'Melodic Techno':["мелодик техно"],
    'Schranz':["шранц"],
    'Hardgroove':["хардгрув"],
    'Trance':["транс"],
    'Progressive Trance':["прогрессив транс"],
    'Uplifting Trance':["аплифтинг транс"],
    'Vocal Trance':["вокал транс"],
    'Psytrance':["псайтранс","психоделический транс"],
    'Goa Trance':["гоа транс"],
    'Hard Trance':["хард транс"],
    'Acid Trance':["эйсид транс","эсид транс"],
    'Tech Trance':["тек транс"],
    'Eurodance':["евродэнс","евроданс"],
    'Hands Up':["хэндс ап"],
    'Hardstyle':["хардстайл"],
    'Rawstyle':["роустайл"],
    'Euphoric Hardstyle':["эйфорик хардстайл"],
    'Hardcore Techno':["хардкор техно"],
    'Gabber':["габбер"],
    'Happy Hardcore':["хэппи хардкор"],
    'Frenchcore':["френчкор"],
    'Uptempo Hardcore':["аптемпо хардкор"],
    'Speedcore':["спидкор"],
    'Tekno':["текно"],
    'Free Tekno':["фри текно"],
    'Hard Bounce':["хард баунс"],
    'Jumpstyle':["джампстайл"],
    'Donk':["донк"],
    'Hard Dance':["хард дэнс","хард данс"],
    'Electronic':["электроник","электронная музыка","электронная"],
    'Electro':["электро"],
    'Electronica':["электроника"],
    'Future Bass':["фьючер бейс","фьюче бейс","фьючер бас"],
    'Dubstep':["дабстеп"],
    'Brostep':["бростеп"],
    'Riddim':["риддим"],
    'Melodic Dubstep':["мелодик дабстеп"],
    'Deep Dubstep':["дип дабстеп"],
    'Drumstep':["драмстеп"],
    'Color Bass':["колор бейс","колор бас"],
    'UK Bass':["юкей бейс","юкей бас"],
    'Breakbeat':["брейкбит"],
    'Big Beat':["биг бит"],
    'Nu Skool Breaks':["ню скул брейкс"],
    'Breaks':["брейкс"],
    'Drum & Bass':["драм энд бейс","драм бейс","драм басс","драм энд бэйс","драм энд бас","dnb","d&b","drum and bass","драм-н-бейс","днб","драм-н-бэйс","драм энд басс","драм н бас","драмэнбейс"],
    'Liquid DnB':["ликвид днб","ликвид драм энд бейс"],
    'Neurofunk':["нейрофанк"],
    'Jump Up':["джамп ап"],
    'Dancefloor DnB':["дэнсфлор днб","дансфлор днб"],
    'Jungle':["джангл","джунгли"],
    'Ragga Jungle':["рагга джангл"],
    'Darkstep':["даркстеп"],
    'Techstep':["текстеп"],
    'Minimal DnB':["минимал днб"],
    'Atmospheric DnB':["атмосферик днб"],
    'Intelligent DnB':["интеллиджент днб"],
    'Half-Time':["халф тайм"],
    'IDM':["идм"],
    'Glitch':["глитч"],
    'Wonky':["вонки"],
    'Downtempo':["даунтемпо"],
    'Trip-Hop':["трип хоп"],
    'Chillstep':["чиллстеп"],
    'Chillout':["чиллаут"],
    'Ambient':["эмбиент","эмбиэнт","амбиент"],
    'Dark Ambient':["дарк эмбиент"],
    'Drone':["дроун"],
    'Space Ambient':["спейс эмбиент"],
    'Berlin School':["берлин скул"],
    'Experimental Electronic':["экспериментал электроник"],
    'Electroacoustic':["электроакустика"],
    'Musique Concrète':["мюзик конкрет"],
    'Rock':["рок"],
    'Alternative Rock':["альтернатив рок","альтернативный рок"],
    'Indie Rock':["инди рок"],
    'Garage Rock':["гэридж рок","гараж рок"],
    'Psychedelic Rock':["психоделик рок"],
    'Hard Rock':["хард рок"],
    'Classic Rock':["классик рок"],
    'Progressive Rock':["прогрессив рок"],
    'Art Rock':["арт рок"],
    'Post-Rock':["пост рок"],
    'Math Rock':["мат рок"],
    'Noise Rock':["нойз рок"],
    'Shoegaze':["шугейз"],
    'Grunge':["гранж"],
    'Post-Grunge':["пост гранж"],
    'Britpop':["бритпоп"],
    'Glam Rock':["глэм рок"],
    'Stoner Rock':["стоунер рок"],
    'Surf Rock':["сёрф рок"],
    'Punk Rock':["панк рок"],
    'Pop Punk':["поп панк"],
    'Skate Punk':["скейт панк"],
    'Hardcore Punk':["хардкор панк"],
    'Post-Punk':["пост панк"],
    'New Wave':["нью вейв"],
    'Darkwave':["дарквейв"],
    'Coldwave':["колдвейв"],
    'Gothic Rock':["готик рок"],
    'Emo':["эмо"],
    'Midwest Emo':["мидвест эмо"],
    'Screamo':["скримо"],
    'Post-Hardcore':["пост хардкор"],
    'Metal':["метал","металл"],
    'Heavy Metal':["хэви метал","хэви металл","тяжелый металл"],
    'Nu Metal':["ню метал","ню металл"],
    'Alternative Metal':["альтернатив метал","альтернатив металл"],
    'Metalcore':["металкор","металлкор"],
    'Deathcore':["дэткор"],
    'Thrash Metal':["трэш метал","трэш металл"],
    'Death Metal':["дэт метал","дез метал","дэт металл"],
    'Black Metal':["блэк метал","блэк металл"],
    'Doom Metal':["дум метал","дум металл"],
    'Sludge Metal':["сладж метал","сладж металл"],
    'Power Metal':["пауэр метал","пауэр металл"],
    'Symphonic Metal':["симфонический метал","симфонический металл"],
    'Industrial Metal':["индастриал метал","индастриал металл"],
    'Progressive Metal':["прогрессив метал","прогрессив металл"],
    'Djent':["джент"],
    'Grindcore':["грайндкор"],
    'Jazz':["джаз"],
    'Smooth Jazz':["смус джаз"],
    'Acid Jazz':["эйсид джаз","эсид джаз"],
    'Jazz Fusion':["джаз фьюжн"],
    'Bebop':["бибоп"],
    'Hard Bop':["хард боп"],
    'Cool Jazz':["кул джаз"],
    'Modal Jazz':["модал джаз"],
    'Free Jazz':["фри джаз"],
    'Avant-Garde Jazz':["аван гард джаз"],
    'Contemporary Jazz':["контемпорари джаз"],
    'Latin Jazz':["латин джаз"],
    'Afro-Cuban Jazz':["афро кубинский джаз"],
    'Swing':["свинг"],
    'Big Band':["биг бэнд"],
    'Gypsy Jazz':["джипси джаз"],
    'Bossa Nova':["босса нова"],
    'Blues':["блюз"],
    'Delta Blues':["дельта блюз"],
    'Chicago Blues':["чикаго блюз"],
    'Electric Blues':["электрик блюз"],
    'Blues Rock':["блюз рок"],
    'Rhythm & Blues':["ритм энд блюз"],
    'Neo Jazz':["нео джаз"],
    'Nu Jazz':["ню джаз"],
    'Reggaeton':["реггетон","регетон"],
    'Dembow':["дембоу"],
    'Perreo':["перрео"],
    'Latin Urban':["латин урбан"],
    'Salsa':["сальса"],
    'Bachata':["бачата"],
    'Merengue':["меренге"],
    'Cumbia':["кумбия"],
    'Electro Cumbia':["электро кумбия"],
    'Regional Mexican':["региональный мексиканский"],
    'Corridos':["корридос"],
    'Corridos Tumbados':["корридос тумбадос"],
    'Banda':["банда"],
    'Norteño':["нортеньо"],
    'Mariachi':["мариачи"],
    'Samba':["самба"],
    'MPB':["мпб"],
    'Baile Funk':["байле фанк"],
    'Funk Carioca':["фанк кариока"],
    'Funk Mandelão':["фанк манделао"],
    'Brazilian Funk':["бразильский фанк"],
    'Brazilian Bass':["бразильский бейс","бразильский бас"],
    'Pagode':["пагоде"],
    'Forró':["форро"],
    'Axé':["аше"],
    'Tecnobrega':["технобрега"],
    'Guaracha':["гуарача"],
    'Latin Drill':["латин дрилл","латин дрил"],
    'Afrobeats':["афробитс"],
    'Afrobeat':["афробит"],
    'Afropop':["афропоп"],
    'Afro Fusion':["афро фьюжн"],
    'Afro Swing':["афро свинг"],
    'Afro R&B':["афро рнб"],
    'Alte':["альте"],
    'Gqom':["гком"],
    'Bacardi House':["бакарди хаус"],
    'Kwaito':["квайто"],
    'Soukous':["сукус"],
    'Highlife':["хайлайф"],
    'Hiplife':["хиплайф"],
    'Bongo Flava':["бонго флава"],
    'Gengetone':["генгетон"],
    'Ndombolo':["ндомболо"],
    'Dancehall':["дэнсхолл","дансхолл"],
    'Reggae':["регги"],
    'Roots Reggae':["рутс регги"],
    'Dub':["даб"],
    'Dub Poetry':["даб поэзия"],
    'Ragga':["рагга"],
    'Ska':["ска"],
    'Rocksteady':["рокстеди"],
    'Soca':["сока"],
    'Calypso':["калипсо"],
    'Zouk':["зук"],
    'Kompa':["компа"],
    'Bouyon':["буйон"],
    'Chutney':["чатни"],
    'Shatta':["шатта"],
    'Arabic Pop':["арабский поп"],
    'Arabic Trap':["арабский трэп"],
    'Mahraganat':["махраганат"],
    'Dabke':["дабке"],
    'Turkish Pop':["турецкий поп"],
    'Anatolian Rock':["анатолийский рок"],
    'Rai':["раи"],
    'Desi Hip-Hop':["дези хип хоп"],
    'Bhangra':["бангра"],
    'Bollywood':["болливуд"],
    'Qawwali':["каввали"],
    'Global Bass':["глобал бейс","глобал бас"],
    'World Fusion':["ворлд фьюжн"],
    'Balkans':["балканский"],
    'Slavic Folk':["славянский фолк"],
    'Acoustic':["акустик","акустика"],
    'Singer-Songwriter':["сингер сонграйтер"],
    'Folk':["фолк"],
    'Indie Folk':["инди фолк"],
    'Contemporary Folk':["контемпорари фолк"],
    'Folk Rock':["фолк рок"],
    'Americana':["американа"],
    'Country':["кантри"],
    'Country Pop':["кантри поп"],
    'Country Rock':["кантри рок"],
    'Alt-Country':["альт кантри"],
    'Outlaw Country':["аутло кантри"],
    'Bluegrass':["блюграсс"],
    'Gospel Blues':["госпел блюз"],
    'Roots Music':["рутс мьюзик"],
    'Flamenco':["фламенко"],
    'Flamenco Fusion':["фламенко фьюжн"],
    'Celtic Folk':["кельтский фолк"],
    'Instrumental Folk':["инструментал фолк"],
    'New Acoustic':["нью акустик"],
    'Classical':["классика","классическая музыка"],
    'Neo-Classical':["нео классика"],
    'Contemporary Classical':["контемпорари классика"],
    'Chamber Music':["камерный мьюзик"],
    'Orchestral':["оркестровый"],
    'Solo Piano':["соло пиано"],
    'String Ensemble':["стринг ансамбль"],
    'Cinematic':["кинематографический"],
    'Film Score':["фильм скор"],
    'Trailer Music':["трейлер мьюзик"],
    'Soundtrack':["саундтрек"],
    'Game Music':["гейм мьюзик"],
    'Anime Score':["аниме скор"],
    'Epic Orchestral':["эпик оркестровый"],
    'Hybrid Orchestral':["гибрид оркестровый"],
    'Minimalism':["минимализм"],
    'Modern Classical':["модерн классика"],
    'Ambient Soundscape':["эмбиент саундскейп"],
    'Lounge':["лаунж"],
    'Easy Listening':["изи лисенинг"],
    'New Age':["нью эйдж"],
    'Meditation':["медитация"],
    'Experimental Instrumental':["экспериментал инструментал"],
    'Industrial':["индастриал"],
    'Noise':["нойз"],
    'Sound Collage':["саунд коллаж"]
  };
  const clean=s=>String(s).toLowerCase().replace(/ё|э/g,'е').replace(/й/g,'и')
    .normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\d]/gu,'');
  // Exact labels take precedence over aliases shared by two styles.
  const dictionary=new Map();
  for(const [name,variants] of Object.entries(aliases)){
    dictionary.set(clean(name),{name,terms:[name,...variants]});
  }
  for(const entry of [...dictionary.values()].reverse()){
    for(const word of entry.terms){
      const id=clean(word);
      if(!dictionary.has(id))dictionary.set(id,entry);
    }
  }
  for(const [name,variants] of Object.entries(families)){
    if(!dictionary.has(clean(name)))dictionary.set(clean(name),{name,terms:[name,...variants]});
  }
  const key=name=>clean(dictionary.get(clean(name))?.name||name);
  const words=name=>dictionary.get(clean(name))?.terms||[name];
  const matches=(name,q)=>words(name).some(word=>clean(word).includes(clean(q)));
  const unique=list=>[...new Map(list.filter(Boolean).map(s=>[key(s),s])).values()];
  const styles=item=>Array.isArray(item.subgenres)?item.subgenres:item.subgenre?[item.subgenre]:[];
  const tokens=item=>[...words(item.genre),...(Object.hasOwn(families,item.genre)?families[item.genre]:[]),...styles(item).flatMap(words)];
  const dialog=document.createElement('dialog');
  dialog.id='stylesDialog';
  dialog.setAttribute('aria-labelledby','stylesTitle');
  dialog.innerHTML=`
    <div class="styles-head"><div><p class="kicker" id="styleGroup"></p><h2 id="stylesTitle">Поджанры</h2></div>
      <output aria-live="polite" id="styleCount"></output></div>
    <input id="styleSearch" type="search" aria-label="Поиск поджанров" placeholder="Найти поджанр" autocomplete="off" autofocus>
    <div class="style-pills"></div>
    <div id="styleList" role="group" aria-label="Доступные поджанры"></div>
    <div class="style-actions"><button type="button" class="btn light" id="stylesCancel">Отмена</button>
    <button type="button" class="btn primary" id="stylesDone">Готово</button></div>`;
  document.body.append(dialog);
  const search=dialog.querySelector('input'), list=dialog.querySelector('#styleList');
  function button(text,cls,action){
    const b=document.createElement('button');
    b.type='button';b.textContent=text;b.className=cls;b.onclick=action;return b;
  }
  function pills(container,values,remove){
    container.replaceChildren();
    for(const name of values){
      const chip=button(name,'style-chip',()=>remove(name));
      chip.setAttribute('aria-label','Удалить '+name);
      const cross=document.createElement('span');cross.textContent='×';cross.ariaHidden='true';
      chip.append(cross);container.append(chip);
    }
  }
  function open(group,options,current,apply,cancel=()=>{}){
    if(dialog.open)return;
    const draft=[...current];
    const choices=unique([...options,...current]);
    const boxes=[];
    dialog.querySelector('#styleGroup').textContent=group;
    function refresh(){
      dialog.querySelector('output').textContent='Выбрано '+draft.length+'/5';
      pills(dialog.querySelector('.style-pills'),draft,name=>{
        draft.splice(draft.indexOf(name),1);refresh();search.focus({preventScroll:true});
      });
      for(const box of boxes){
        box.checked=draft.includes(box.value);
        box.disabled=!box.checked&&draft.length>=5;
      }
    }
    function render(){
      list.replaceChildren();boxes.length=0;
      const filtered=choices.filter(name=>matches(name,search.value));
      for(const name of filtered){
        const label=document.createElement('label'), box=document.createElement('input');
        box.type='checkbox';box.value=name;boxes.push(box);
        box.onchange=()=>{
          if(box.checked&&draft.length<5&&!draft.includes(name))draft.push(name);
          if(!box.checked&&draft.includes(name))draft.splice(draft.indexOf(name),1);
          refresh();
        };
        label.append(box,document.createTextNode(name));list.append(label);
      }
      if(!filtered.length)list.textContent='Ничего не найдено. Попробуй другое написание.';
      list.scrollTop=0;refresh();
    }
    search.value='';search.oninput=render;render();
    const dismiss=()=>{dialog.close();cancel()};
    dialog.oncancel=e=>{e.preventDefault();dismiss()};
    dialog.querySelector('#stylesCancel').onclick=dismiss;
    dialog.querySelector('#stylesDone').onclick=()=>{
      if(draft.length>5)return;
      dialog.close();apply(draft);
    };
    dialog.showModal();
  }
  function bind(form){
    const field=form.elements.genre, host=form.querySelector('.style-field'), chips=host.querySelector('.style-pills');
    const trigger=host.querySelector('button');
    let group='',values=[];
    for(const name of Object.keys(groups))field.add(new Option(name,name));
    function paint(){
      trigger.disabled=!group;
      trigger.textContent=values.length?'Изменить поджанры':'Выбрать поджанры';
      pills(chips,values,name=>commit(group,values.filter(v=>v!==name)));
    }
    function commit(name,items){
      group=name;values=[...items];field.value=group;paint();
      host.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function choose(){
      const next=field.value;
      if(!next){commit('',[]);return}
      const available=Object.hasOwn(groups,next)&&groups[next].length?groups[next]:Object.values(groups).flat();
      const same=next===group;
      const selected=same?values:values.filter(v=>available.some(a=>key(a)===key(v)));
      open(next,available,selected,items=>commit(next,items),()=>{field.value=group});
    }
    field.onchange=choose;trigger.onclick=choose;
    function restore(item={}){
      group=item.genre||'';values=styles(item).slice();
      if(group&&![...field.options].some(o=>o.value===group))field.add(new Option(group,group));
      field.value=group;paint();
    }
    form.addEventListener('reset',()=>restore());
    restore();
    return {restore,values:()=>values.slice()};
  }
  function filter(container,pool,group,selected,apply){
    const available=unique(pool.filter(item=>!group||key(item.genre)===key(group)).flatMap(styles));
    if(!available.length&&!selected.length)return;
    const trigger=button('Поджанры'+(selected.length?' · '+selected.length:''),'',
      ()=>open(group||'Все жанры',available,selected,apply));
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-pressed',String(!!selected.length));
    container.append(trigger);
    if(selected.length){
      const row=document.createElement('div');row.className='style-pills';
      pills(row,selected,name=>apply(selected.filter(v=>v!==name)));container.append(row);
    }
  }
  return {bind,filter,key,words,tokens,styles,unique};
})();
