/* LiMATO • Salon Jurija Vege · 0.6.25
   The order of these codes is the order of the flag cells, never the menu sort order. */
(()=>{
  "use strict";
  const codes=Object.freeze(["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW","XK"]);
  const slNames=["Andora","Združeni arabski emirati","Afganistan","Antigva in Barbuda","Angvila","Albanija","Armenija","Angola","Antarktika","Argentina","Ameriška Samoa","Avstrija","Avstralija","Aruba","Alandski otoki","Azerbajdžan","Bosna in Hercegovina","Barbados","Bangladeš","Belgija","Burkina Faso","Bolgarija","Bahrajn","Burundi","Benin","Sveti Bartolomej","Bermudi","Brunej","Bolivija","Nizozemski Karibi","Brazilija","Bahami","Butan","Bouvetov otok","Bocvana","Belorusija","Belize","Kanada","Kokosovi otoki","Demokratična republika Kongo","Srednjeafriška republika","Kongo - Brazzaville","Švica","Slonokoščena obala","Cookovi otoki","Čile","Kamerun","Kitajska","Kolumbija","Kostarika","Kuba","Zelenortski otoki","Curaçao","Božični otok","Ciper","Češka","Nemčija","Džibuti","Danska","Dominika","Dominikanska republika","Alžirija","Ekvador","Estonija","Egipt","Zahodna Sahara","Eritreja","Španija","Etiopija","Finska","Fidži","Falklandski otoki","Mikronezija","Ferski otoki","Francija","Gabon","Združeno kraljestvo","Grenada","Gruzija","Francoska Gvajana","Guernsey","Gana","Gibraltar","Grenlandija","Gambija","Gvineja","Gvadelup","Ekvatorialna Gvineja","Grčija","Južna Georgia in Južni Sandwichevi otoki","Gvatemala","Gvam","Gvineja Bissau","Gvajana","Posebno upravno območje Ljudske republike Kitajske Hongkong","Heardov otok in McDonaldovi otoki","Honduras","Hrvaška","Haiti","Madžarska","Indonezija","Irska","Izrael","Otok Man","Indija","Britansko ozemlje v Indijskem oceanu","Irak","Iran","Islandija","Italija","Jersey","Jamajka","Jordanija","Japonska","Kenija","Kirgizistan","Kambodža","Kiribati","Komori","Sveti Krištof in Nevis","Severna Koreja","Južna Koreja","Kuvajt","Kajmanji otoki","Kazahstan","Laos","Libanon","Sveta Lucija","Lihtenštajn","Šrilanka","Liberija","Lesoto","Litva","Luksemburg","Latvija","Libija","Maroko","Monako","Moldavija","Črna gora","Francoski Sveti Martin","Madagaskar","Marshallovi otoki","Severna Makedonija","Mali","Mjanmar (Burma)","Mongolija","Posebno upravno območje Kitajske Makav","Severni Marianski otoki","Martinik","Mavretanija","Montserrat","Malta","Mavricij","Maldivi","Malavi","Mehika","Malezija","Mozambik","Namibija","Nova Kaledonija","Niger","Norfolški otok","Nigerija","Nikaragva","Nizozemska","Norveška","Nepal","Nauru","Niue","Nova Zelandija","Oman","Panama","Peru","Francoska Polinezija","Papua Nova Gvineja","Filipini","Pakistan","Poljska","Sveta Peter in Mihael","Pitcairn","Portoriko","Palestinsko ozemlje","Portugalska","Palav","Paragvaj","Katar","Reunion","Romunija","Srbija","Rusija","Ruanda","Saudova Arabija","Salomonovi otoki","Sejšeli","Sudan","Švedska","Singapur","Sveta Helena","Slovenija","Svalbard in Jan Mayen","Slovaška","Sierra Leone","San Marino","Senegal","Somalija","Surinam","Južni Sudan","Sveti Tomaž in Princ","Salvador","Nizozemski Sveti Martin","Sirija","Esvatini","Otoki Turks in Caicos","Čad","Francosko južno ozemlje","Togo","Tajska","Tadžikistan","Tokelav","Timor-Leste","Turkmenistan","Tunizija","Tonga","Turčija","Trinidad in Tobago","Tuvalu","Tajvan","Tanzanija","Ukrajina","Uganda","Stranski zunanji otoki Združenih držav","Združene države Amerike","Urugvaj","Uzbekistan","Vatikan","Sveti Vincencij in Grenadine","Venezuela","Britanski Deviški otoki","Ameriški Deviški otoki","Vietnam","Vanuatu","Wallis in Futuna","Samoa","Jemen","Mayotte","Južnoafriška republika","Zambija","Zimbabve","Kosovo"];
  const byId=id=>document.getElementById(id);
  const nick=byId("name"),country=byId("arenaCountry"),error=byId("identityError");
  const lang=()=>byId("lang").value;
  const labels={
    sl:["Narodnost","Izberi državo","Vpiši igralno ime z vsaj dvema znakoma."],
    en:["Nationality","Choose a country","Enter a nickname with at least two characters."],
    de:["Nationalität","Land auswählen"],fr:["Nationalité","Choisir un pays"],
    it:["Nazionalità","Scegli il paese"],es:["Nacionalidad","Elige un país"],
    pt:["Nacionalidade","Escolha o país"],zh:["国籍","选择国家或地区"],
    hi:["राष्ट्रीयता","देश चुनें"],ja:["国籍","国・地域を選択"],
    ru:["Гражданство","Выберите страну"],hr:["Nacionalnost","Odaberi državu"],
    sr:["Nacionalnost","Izaberi državu"],sq:["Kombësia","Zgjidh shtetin"],
    el:["Εθνικότητα","Επίλεξε χώρα"],he:["אזרחות","בחירת מדינה"],
    ar:["الجنسية","اختر بلدًا"],sw:["Uraia","Chagua nchi"],ko:["국적","국가 선택"],
    tr:["Uyruk","Ülke seçin"],id:["Kebangsaan","Pilih negara"],th:["สัญชาติ","เลือกประเทศ"],
    vi:["Quốc tịch","Chọn quốc gia"],pl:["Narodowość","Wybierz kraj"]
  };
  const words=()=>labels[lang()]||labels.en;
  const tidy=x=>String(x||"").trim().replace(/\s+/g," ");
  const validName=x=>{const n=[...tidy(x)].length;return n>=2&&n<=24;};
  const key="lbc-v0625-player";
  const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
  const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  let saved=null,names=new Map();
  try{saved=JSON.parse(get(key))}catch{}
  if(!nick.value)nick.value=get("lbc-v060-nickname")||"";
  const remembered=()=>saved?.nick===tidy(nick.value)&&codes.includes(saved.code)?saved.code:"";
  let owner=remembered()?tidy(nick.value):"";
  function remember(){
    if(!validName(nick.value)||!codes.includes(country.value))return;
    owner=tidy(nick.value);
    saved={nick:owner,code:country.value};
    set(key,JSON.stringify(saved));
    set("lbc-v060-nickname",owner);
  }
  function displayName(c){return names.get(c)||""}
  function badge(){
    const c=country.value,i=codes.indexOf(c),flag=byId("vgFlag"),cap=byId("vgCountryName");
    cap.textContent=displayName(c);
    flag.parentElement.hidden=i<0;
    country.classList.toggle("vg-hasCountry",i>=0);
    const player=byId("vgPlayer");
    player.hidden=i<0;
    player.replaceChildren();
    if(i<0)return;
    flag.style.backgroundPosition="-"+(i%16*32)+"px -"+(Math.floor(i/16)*24)+"px";
    const copy=flag.cloneNode(false);copy.removeAttribute("id");copy.setAttribute("aria-hidden","true");
    player.append(copy,document.createTextNode(displayName(c)));
  }
  function translateCountry(value){
    const l=lang(),[label,prompt]=words();
    byId("arenaCountryLabel").textContent=label;
    byId("salon").textContent=l==="sl"?"Salon Jurija Vege":"Jurij Vega · "+(l==="en"?"The Salon":"Salon");
    let intl;
    try{intl=new Intl.DisplayNames([l],{type:"region",fallback:"none"})}catch{}
    names=new Map(codes.map((c,i)=>[c,intl?.of(c)||slNames[i]]));
    const empty=new Option(prompt,"");empty.disabled=true;
    const cmp=new Intl.Collator(l);
    country.replaceChildren(empty,...[...names].sort((a,b)=>cmp.compare(a[1],b[1])).map(([c,n])=>new Option(n,c)));
    country.value=codes.includes(value)?value:"";
    badge();
  }
  function clear(){
    error.hidden=true;
    nick.removeAttribute("aria-invalid");country.removeAttribute("aria-invalid");
  }
  function validate(){
    clear();
    const field=!validName(nick.value)?nick:!codes.includes(country.value)?country:null;
    if(!field){remember();return true}
    error.textContent=field===nick?(words()[2]||byId("name").previousElementSibling.textContent+" · 2–24"):
      (lang()==="sl"?"Za začetek izberi svojo državo v polju »Narodnost«.":words()[1]);
    error.hidden=false;
    field.setAttribute("aria-invalid","true");field.focus();
    return false;
  }
  translateCountry(remembered());
  country.addEventListener("change",()=>{
    clear();owner=tidy(nick.value);badge();remember();
  });
  nick.addEventListener("input",()=>{
    clear();const name=tidy(nick.value);
    if(owner&&name!==owner || !country.value){
      country.value=remembered();owner=country.value?name:"";badge();
    }
    byId("player").textContent=name||"–";
  });
  byId("lang").addEventListener("change",()=>{
    translateCountry(country.value);
    if(!error.hidden)validate();
  });
  // Capture before the mode-specific handlers, including on slow first loads.
  window.addEventListener("click",e=>{
    if(e.target.closest?.("#start,#new,#arenaFind,#createRoom,#joinRoom")&&!validate()){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  function lock(){
    if(byId("playMode")?.value==="arena")return; // lockArena also accounts for spectators and queueing.
    for(const id of ["arenaCountry","playMode","v062Difficulty","aiLevel"]){
      const el=byId(id);if(el)el.disabled=nick.disabled;
    }
  }
  new MutationObserver(lock).observe(nick,{attributes:true,attributeFilter:["disabled"]});
  new MutationObserver(lock).observe(nick.closest(".setup"),{childList:true});
  // Display pieces on the idle board only. No sample numbers enter live game state.
  function sample(){
    const n=+byId("mode").value,tiles=byId("sampleTiles");
    tiles.replaceChildren(...Array.from({length:n},(_,i)=>{
      const tile=document.createElement("span");tile.className="tile";tile.textContent=i+1;return tile;
    }));
    byId("vgDice").replaceChildren(...[5,3,4,2].slice(0,defaultDice[n]).map(flatDie));
  }
  function idleRounds(){
    if(!byId("game").classList.contains("vg-intro")||byId("arenaMatch")?.hidden===false)return;
    s.rounds=Number(byId("rounds").value);
    s.max=Number(byId("mode").value);
    renderResults();
  }
  byId("rounds").addEventListener("change",idleRounds);
  byId("mode").addEventListener("change",idleRounds);
  byId("mode").addEventListener("change",sample);sample();
  const live=new MutationObserver(()=>{
    if(!byId("tiles").childElementCount)return;
    byId("rounds").removeEventListener("change",idleRounds);
    byId("mode").removeEventListener("change",idleRounds);
    live.disconnect();byId("game").classList.remove("vg-intro");
    byId("sampleTiles").remove();byId("vgDice").remove();byId("mode").removeEventListener("change",sample);
  });
  live.observe(byId("tiles"),{childList:true});
  window.LBCIdentity=Object.freeze({codes,displayName,validate,validName});
  window.addEventListener("load",()=>{if(!nick.disabled)byId("start").disabled=false;},{once:true});
})();
