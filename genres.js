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
  const aliases={
    'Хип-хоп':['hip hop','рэп','rap'],'Трэп':['trap','треп'],'Поп':['pop'],
    'Андеграунд / Интернет':['underground','experimental','internet'],
    'Электроника':['electronic','электро'],'Техно / Транс':['techno','trance'],
    'Рок / Метал':['rock','metal','punk','панк'],'Джаз / Блюз':['jazz','blues'],
    'Латина / Бразилия':['latin','brazilian'],'Афро / Карибы / Мир':['african','global','caribbean'],
    'Акустика / Фолк / Кантри':['folk','country','acoustic'],'Классика / Кино':['classical','cinematic','instrumental'],
    'Hip-Hop':['хип-хоп'],'Rap':['рэп','реп'],'Trap':['трэп','треп'],'Pop':['поп'],
    'Drum & Bass':['dnb','d&b','drum and bass','драм-н-бейс','днб','драм энд бейс','драм-н-бэйс'],
    'R&B':['rnb','rhythm and blues','рнб','ар энд би'],'Pluggnb':["Plugg'n'B",'plugnb','плагнб','плаггнб'],
    'Opium':['опиум'],'Vampjerk':['vamp jerk','вампджерк'],'Dark Trap':['дарк трэп','дарк треп'],
    'Rage':['рейдж','рэйдж'],'Supertrap':['супертрэп','супертреп'],'Drill':['дрилл','дрил'],
    'UK Drill':['британский дрилл','юк дрилл','юкей дрилл'],'NY Drill':['new york drill','нью йорк дрилл'],
    'New Jazz':['нью джаз'],'Nu Jazz':['ню джаз'],'Jerk':['джерк'],'Hoodtrap':['худтрэп','худтреп'],
    'Sigilkore':['сигилкор','сигилкоре','sigilcore'],'Krushclub':['крашклаб','крушклаб'],
    'Lo-Fi':['лофай','лофи'],'Lo-Fi Hip-Hop':['лофай хип-хоп','лофи хип-хоп'],
    'Phonk':['фонк'],'Brazilian Phonk':['бразильский фонк'],'Boom Bap':['бум бэп','бум беп'],
    'Cloud Rap':['клауд рэп'],'Jersey Club':['джерси клаб'],'Grime':['грайм'],'Hyperpop':['хайперпоп','гиперпоп'],
    'Drain':['дрейн','drain inspired'],'Hardwave':['хардвейв','хардвэйв'],'Amapiano':['амапиано'],
    'House':['хаус'],'Deep House':['дип хаус'],'Tech House':['тек хаус'],'UK Garage':['ukg','юкей гэридж'],
    'Dubstep':['дабстеп'],'Techno':['техно'],'Trance':['транс'],'Ambient':['эмбиент','амбиент'],
    'Afrobeat':['афробит'],'Afrobeats':['афробитс'],'Latin Trap':['trap latino','латино трэп'],
    'Soul':['соул'],'Funk':['фанк'],'Jazz':['джаз'],'Blues':['блюз'],'Rock':['рок'],'Metal':['метал'],
    'Shoegaze':['шугейз'],'Reggaeton':['реггетон'],'Reggae':['регги'],'Folk':['фолк'],'Country':['кантри']
  };
  const clean=s=>String(s).toLowerCase().replace(/ё/g,'е').replace(/й/g,'и')
    .normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\d]/gu,'');
  const dictionary=new Map();
  for(const [name,variants] of Object.entries(aliases)){
    const entry={name,terms:[name,...variants]};
    for(const word of entry.terms)dictionary.set(clean(word),entry);
  }
  const key=name=>clean(dictionary.get(clean(name))?.name||name);
  const words=name=>dictionary.get(clean(name))?.terms||[name];
  const matches=(name,q)=>words(name).some(word=>clean(word).includes(clean(q)));
  const unique=list=>[...new Map(list.filter(Boolean).map(s=>[key(s),s])).values()];
  const styles=item=>Array.isArray(item.subgenres)?item.subgenres:item.subgenre?[item.subgenre]:[];
  const tokens=item=>[item.genre,...styles(item)].flatMap(words);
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
    const available=unique(pool.filter(item=>!group||item.genre===group).flatMap(styles));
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
  return {bind,filter,key,tokens,styles,unique};
})();
