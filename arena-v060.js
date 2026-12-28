/* LiMATO Box Challenge v0.6.0 — Arena additive controller.
   IMPORTANT: intentionally additive. v0.5.0 core and Invite Room stay intact. */
(function(){
  "use strict";

  const V="0.6.39";
  const TRIAL_LIMIT=7;
  const TIME_BY_BOX={9:40,12:45,15:50,18:60};
  const LS={
    nick:"lbc-v060-nickname",
    baseline:"lbc-v060-trial-baseline",
    strikes:"lbc-v060-comment-strikes",
    mutedUntil:"lbc-v060-comment-muted-until"
  };

  const q=id=>document.getElementById(id);
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

  const arena={
    db:null,
    user:null,
    permanent:false,account:null,accountLoaded:false,accountError:"",
    queueTimer:null,
    heartbeatTimer:null,
    matchTimer:null,
    countdownTimer:null,
    channel:null,
    matchId:null,
    match:null,
    players:[],
    states:[],
    userId:null,
    myTurn:false,
    active:false,
    currentTurnKey:null,
    submittedTurnKey:null,
    lastDice:[],
    snapshotTimer:null,
    watchdogBusy:false,
    queueStartedAt:0,
    serverOffset:0, startTimer:null, submitTimer:null, pending:null, frameWrites:Promise.resolve(),
    flow:0,polling:false,aiBusy:false,
    aiTurnKey:null, aiFrame:null, aiFrameKey:null, aiGeneration:0, refreshing:false, refreshAgain:false, watchRollKey:null, celebratedMatch:null, orderMatch:null, tempos:new Map()
  };

  const serverNow=()=>Date.now()+arena.serverOffset;
  const drawing=m=>m?.status==="playing"&&Date.parse(m.draw_until)>serverNow();
  function sortedPlayers(players,m){
    const order=m.turn_order||[];
    return players.slice().sort((a,b)=>order.length?order.indexOf(a.seat)-order.indexOf(b.seat):a.seat-b.seat);
  }
  function lockArena(locked){
    ["name","mode","rounds","persona","playMode","arenaPlayerCount","arenaCountry","v062Difficulty"].forEach(id=>{
      if(q(id))q(id).disabled=locked||(id==="arenaCountry"&&arena.permanent&&knownCountry(arena.account));
    });
  }
  const COUNTRY_CODES=["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW","XK"];
  const sl=()=>lang()==="sl";
  const word=(a,b)=>sl()?a:b;
  function selectedCountry(){return q("arenaCountry")?.value||"";}
  function countryOf(p){return String(p?.country_code||(p?.owner_id===arena.userId?selectedCountry():"")||"").toUpperCase();}
  function flagHTML(p){
    const c=countryOf(p),i=COUNTRY_CODES.indexOf(c);
    if(i<0)return '<span class="v0622-unknownFlag" title="'+word("Država ni navedena","Country not specified")+'">🌐</span>';
    return '<span class="v0622-flag" role="img" aria-label="'+esc(c)+'" title="'+esc(c)+'" style="background-position:-'+(i%16*32)+'px -'+(Math.floor(i/16)*24)+'px"></span>';
  }
  function playerLabel(p){
    const c=countryOf(p), name=window.LBCIdentity?.displayName(c);
    return '<span class="vg-mark">'+flagHTML(p)+(name?'<span class="vg-land pi39land"><bdi>'+esc(name)+'</bdi></span>':"")+'</span>'+'<span class="v0622-playerName">'+esc(p?.nickname||"–")+(window.LBCPi39?.badge("arena",p?.seat)||"")+'</span>';
  }
  function scoreOf(p){const rs=Array.isArray(p.round_scores)?p.round_scores:[];return rs.reduce((a,b)=>a+Number(b||0),0);}
  function completedRounds(p,rounds){
    return Array.isArray(p.round_scores)&&p.round_scores.length===Number(rounds)&&p.round_scores.every(v=>Number.isInteger(v)&&v>=0&&v<=999);
  }
  function finalIntegrity(players,match){
    const expected=Number(match?.player_count);
    const missing=players.filter(p=>p.status!=="abandoned"&&!completedRounds(p,match?.rounds));
    const absent=Number.isInteger(expected)&&expected>0?Math.max(0,expected-players.length):0;
    const valid=players.length===expected&&new Set(players.map(p=>p.seat)).size===expected
      &&players.every(p=>Number.isInteger(p.seat)&&p.seat>=1&&p.seat<=expected)
      &&players.some(p=>p.status!=="abandoned");
    return {ok:valid&&missing.length===0&&absent===0,missing,absent};
  }
  function rankPlayers(players,rounds){
    const complete=p=>p.status!=="abandoned"&&completedRounds(p,rounds);
    const ordered=players.slice().sort((a,b)=>Number(complete(b))-Number(complete(a))||Number(a.status==="abandoned")-Number(b.status==="abandoned")||scoreOf(a)-scoreOf(b)||a.seat-b.seat);
    return ordered.map(p=>({p,eligible:complete(p),rank:complete(p)?ordered.findIndex(v=>complete(v)&&scoreOf(v)===scoreOf(p))+1:null}));
  }
  function aiLeader(){return arena.players.filter(p=>!p.is_ai&&p.status!=="abandoned"&&!p.left_at).sort((a,b)=>a.seat-b.seat)[0];}
  // Cosmetic identities only. Everyone at a table sees the same roster.
  const labelArenaBots=(()=>{
    // Local given names and words for handles. Country codes index the existing flag sprite.
    const pools=new Map();
    function pool(codes,words){
      const bag=words.split(" ");
      for(const code of codes.split(" "))pools.set(code,bag);
    }
    pool("SI","Ajda Jaka Nejc Zala Tine Ursa Neza Lan Primoz Jan Manca Tisa Vid Svit Brina Kaja Miha Uros Kras Soca Bled Triglav");
    pool("HR","Borna Dora Ivan Nela Petra Tena Fran Roko Stipe Karla Nika Toni Vito Dalmacija Otok Krk Jadran");
    pool("RS ME BA","Nikola Sava Tarik Ena Milos Una Bojan Lana Emir Dusan Amina Luka Ivo Vuk Milica Drina Tara Mostar");
    pool("MK","Vesna Goce Dejan Jana Pero Petar Elena Blazhe Mila Boris Biser Vardar Ohrid");
    pool("AL XK","Arta Luan Drita Valon Gent Besa Enis Era Ilir Bora Donika Drin Vjosa Fatos");
    pool("IT","Gio Carlo Rina Dario Marco Lupo Luca Elena Rocco Fabio Rita Gigi Vale Chiara Alba Nino Vespa Sole Roma Garda");
    pool("MT","Toni Manuel Lara Maria Karl Jean Ben Clare Andre Nadia Sliema Gozo Mdina");
    pool("ES","Javi Alvaro Raul Julia Bea Carmen Manu Eva Pablo Guille Isa Dani Paco Sergio Clara Luz Fuego Sol Vigo Mar");
    pool("PT","Rui Joao Ivo Luis Ines Beatriz Diogo Ana Tiago Nuno Sofia Bia Pedro Leo Porto Tejo Faro");
    pool("FR","Lea Lou Jules Manon Luc Remi Noe Camille Elise Marc Lise Chloe Sacha Alex Nico Paul Zoe Lune Vent Ciel Sable");
    pool("BE LU","Emile Julie Bas Eva Bram Lars Noa Gilles Wim Tess Alex Noor Max Liege Brugge Ardenne");
    pool("NL","Daan Bram Rik Anne Saar Lars Ilse Tess Sem Pim Lisa Max Ruben Lotte Iris Joost Maas Delft Utrecht");
    pool("DE","Kai Leon Jana Nele Jonas Paul Tobi Leni Lars Tim Uwe Sven Lena Finn Felix Ben Jule Wald Elbe Berlin Rhein");
    pool("AT","Sigi Lukas Lisa Stefan Anna Max Flo Marie Niki Felix Greta Moritz Jakob Sophie Alpen Wien Enns Graz");
    pool("CH","Livia Urs Nino Joel Lara Jan Luca Gian Lea Marc Andri Nina Noel Reto Sina Aare Jura Valais Bern");
    pool("DK","Mads Liva Niels Astrid Oskar Lars Jens Emil Freja Soren Lauge Viggo Ida Lise Fjord Fyn");
    pool("SE","Alva Emil Frida Hugo Saga Ebba Erik Otto Nils Olle Liv Stina Gustav Sven Elin Kaj Malin Lund Umea");
    pool("NO","Ingrid Even Olav Lars Solveig Sigrid Knut Tor Mari Kari Ivar Lea Sondre Eira Espen Rune Bergen Nord");
    pool("FI","Simo Lumi Anni Eetu Aki Veera Oona Eero Aino Pekka Jari Lauri Saara Niilo Mikko Sanni Juho Sisu Suomi");
    pool("IS","Ari Birta Edda Freyja Helga Inga Aron Thor Magnus Hekla Loki Saga Einar Orri Vik");
    pool("GB","Will Izzy Mae Alfie Charlie Nick Max Liam Amy Ellie Joey Tom Evie Ted Finn Kate Moss Fox London Tyne Clyde");
    pool("IE","Cian Niamh Aisling Dara Sean Eoin Orla Niall Finn Ciara Conor Aidan Erin Oisin Shay Kerry Cork Derry");
    pool("PL","Ola Jan Marek Bartek Basia Ada Piotr Lena Jacek Tomek Zosia Magda Kuba Iga Antek Witek Ewa Wisla Krakow");
    pool("CZ SK","Tomas Zuzka Eva Ondra Jakub Matyas Miro Jan Jana Tereza Filip Sima Peter Hana Radek Nika Brno Tatry");
    pool("HU","Zoli Gabor Bence Eszti Noemi Dori Laci Nori Tibor Mate Peter Attila Kata Lili Imre Duna Balaton");
    pool("RO MD","Radu Luca Irina Ioan Vlad Dan Ana Mara Tudor Paul Sorin Adi Elena Mihai Andrei Alina Rares Cluj");
    pool("BG","Boris Simo Eva Nikol Dimo Teo Ivan Gabi Rosi Mira Petar Maya Todor Rila Varna Iskar");
    pool("GR CY","Iris Kostas Nikos Eleni Andreas Yannis Zoe Theo Aris Dimi Maria Alex Petros Sofia Thanos Kreta Naxos");
    pool("LT","Lina Ieva Jonas Rasa Lukas Domas Ruta Milda Ugne Matas Justas Tomas Saule Neris");
    pool("LV","Martins Liene Ilze Reinis Rihards Janis Aija Dace Zane Elina Karlis Gatis Juris Riga");
    pool("EE","Kati Indrek Peeter Liis Piret Jaan Taavi Kaja Liisa Mari Rasmus Erik Tartu Saare");
    pool("UA","Oksana Artem Lesia Max Danylo Oleh Taras Bohdan Iryna Olena Mykola Mila Nazar Sofi Dnipro Lviv");
    pool("RU BY","Ivan Sasha Vera Anton Katya Denis Dima Misha Nina Pavel Boris Roma Alex Olga Irina Vika Leon Mira");
    pool("TR","Ece Eren Emre Can Yasin Ada Ali Suna Selin Elif Deniz Arda Esra Kaya Alp Asli Mert Ipek Izmir");
    pool("GE","Nino Levan Giorgi Tiko Lika Dato Maia Luka Saba Ana Mari Giga Tbilisi Kura");
    pool("AM","Ani Aram Mari Tigran Sona Hayk Vahan Tatev Narek Lilit Anahit Aren Levon Sevan");
    pool("AZ","Ayla Elnur Aysel Kamran Rauf Leyla Nigar Orkhan Sabina Javid Farid Baku");
    pool("US","Jake Jay Emma Lily Jax Mia Wes Cole Alex Jade Finn Cody Quinn Rory Brook Sky Duke Andy Sam Miles Juno Austin Indy");
    pool("CA","Jules Sam Maya Leo Noah Theo Chaz Drew Marc Ava Jamie Lou Tess Jack Nate Remy Eli Jasper Yukon Banff");
    pool("MX","Chuy Memo Luis Miguel Beto Ale Xime Luz Pepe Lupita Jose Fer Paco Ceci Raul Mari Diego Neto Maya Sol");
    pool("BZ GY","Ali Earl Maya Ian Rosa John Erin Evan Joe Ella Roy Kay Vince Leon Ryan Kai");
    pool("GT HN SV NI CR PA","Sofi Ale Luis Dani Isa Cris Jorge Ana Mario Gaby Jose Rene Julia David Lalo Andres Sol Tico");
    pool("CU DO","Leo Ada Raul Carlos Yuli Jose Alba Rigo Tony Mariel Luis Fran Lili Tito Ana Mar Son");
    pool("JM TT BB BS","Andre Kade Sasha Alisha Zion Des Kay Nia Sean Jay Omar Devon Leah Chris Kian Coral Reef");
    pool("HT","Marie Jean Yves Noel Pierre Junior Rose Mica Jo Jude Eddy Dani Lise Solay");
    pool("BR","Duda Gui Joao Gabi Neto Rafa Ana Bia Pedro Leo Luiza Beto Lucas Bela Caio Thiago Nando Zeca Sol Rio Bahia Samba");
    pool("AR UY","Santi Mati Nico Agus Mili Vale Emi Fede Pato Facu Leo Manu Seba Luz Juan Cami Ciro Nati Rio Sur");
    pool("CL","Paz Seba Jose Dani Cami Ines Mati Tomas Bea Nico Cris Mario Santi Diego Vale Sur Andes Atacama");
    pool("PE BO EC","Luz Ana Diego Javi Juan Cris Leo Rosa Jose Ivan Luis Vale Ceci Josue Sol Andes Condor");
    pool("CO VE PY","Juan Cami Lina Simon Rosa Diego Pablo Luis Cris Dani Andres Mateo Santi Carlos Sol Rio Cafe");
    pool("SR","Ravi Tara Joy Anil Raj Kevin Ash Rohan Maya Nita Chan Sid Sita Robin");
    pool("MA DZ TN","Yasin Amine Karim Imane Rania Omar Idris Leila Yara Ali Aya Hiba Sami Rami Ilyas Lina Adam Atlas");
    pool("EG LY SD","Youssef Adel Hana Noor Ali Hala Dina Ziad Sara Omar Mariam Ahmed Nada Nader Amr Malik Nile");
    pool("ET ER","Abel Meron Amanuel Eden Selam Hanna Tesfay Kidus Beza Henok Lulit Dawit Rahel Yonas");
    pool("SO DJ","Ayaan Abdi Amal Fadumo Ilyas Maryam Omar Layla Hani Samira Liban Jama Aden Farah");
    pool("KE TZ UG RW BI","Amani Juma Nuru Ali Asha Kato Joy Musa Neema David Joan Peter Wema Grace Imani Zuri Kito Safari");
    pool("NG","Chidi Tunde Ada Seyi Nneka Ayo Emeka Efe Bisi Kemi Uche Nnamdi Tobi Femi Lola Zainab Lagos");
    pool("GH","Kojo Kofi Ama Abena Kwame Akosua Yaw Esi Nana Kwaku Adwoa Yaa Kweku Kwesi Accra");
    pool("SN ML GN GM BF NE MR","Moussa Adama Mariam Amadou Awa Fatou Aliou Mamadou Aminata Ibra Samba Binta Oumar Salif Issa");
    pool("SL LR","Emmy John Abu David Hassan Alex Fatu Aisha Ishmael Daniel Ruth Josie Junior Lydia");
    pool("CI CM GA CD CG BJ TG TD","Grace David Aime Joelle Alex Awa Eric Yves Esther Jean Joel Flora Ange Paul Kofi Marc Junior");
    pool("ZA NA BW ZW ZM MW","Lebo Katlego Neo Sam Thabo Ben Naledi Lindi Sipho Chris Kuda Zara Dan Kay June Tumi Luna");
    pool("AO MZ CV","Joao Ana Edson Mario Paulo Isabel Pedro Leo Beto Rosa Carlos Sara Jorge Mara Luz");
    pool("MG MU SC","Rina Aina Fara Anil Maya Joel Rani Mika Ryan Dina Bruno Lisa Sari Jade Oceane");
    pool("IL","Noam Eitan Ron Maya Lior Amir Tal Yael Omer Dana Tomer Gal Yuval Neta Adi Aviv");
    pool("JO LB PS SY IQ","Omar Fadi Haneen Zain Samir Nabil Sami Yara Reem Tarek Huda Rami Noor Jad Jana Karim Ali Ruba");
    pool("AE BH QA SA KW OM YE","Faisal Layla Ali Rayan Amal Zayed Mariam Khalid Maha Saif Noura Fahad Hadi Anas Nada Sami Dana");
    pool("IR AF","Arman Dara Roshan Arya Leila Sina Hamed Saba Tara Farid Sami Roya Milad Nima Reza Zara");
    pool("KZ KG UZ TJ TM","Timur Alina Dilshod Murat Kamila Aida Aziza Bakyt Adil Samir Damir Sultan Rustam Aliya Asel");
    pool("IN","Ravi Anu Riya Amit Tara Priya Arjun Jai Neha Dev Kiran Meera Ishaan Raj Maya Adi Vikram Asha Arya Goa");
    pool("PK BD","Ali Ayan Iman Farhan Nila Imran Zoya Rafi Arif Fahim Sara Safa Saba Adeel Sami Noor Bilal");
    pool("LK NP BT MV","Suman Nima Lila Arun Sonam Tashi Anil Milan Ravi Sanju Asha Tara Rani Kiran Daya Nila");
    pool("CN TW","Lin Ming Xin Wei Hui Mei Shan Jun Yun Liang Xia Fang Tao Chen Yan Lei Han Jia Xiao Long Bo Hao");
    pool("MN","Bat Bataa Naran Saran Dulguun Altan Naraa Ariun Temuulen Erdene Bold Tuya");
    pool("JP","Sora Yui Kai Riku Hiro Aya Rin Kaito Mina Ryo Akira Hana Yuki Keiko Haru Nao Sakura Kenta Kumo Fuji Nami");
    pool("KR","Min Joon Hae Bora Hye Jisu Ara Jiho Jina Tae Sujin Yuna Minho Hyun Hana Jun Jin Seul Busan");
    pool("PH","Joey Angel Bea Paolo Carlo Mia May AJ Rina Noel Kim Nico Jun Lia Miguel Pia Leo Tala Cebu");
    pool("ID","Andi Putri Sari Dwi Budi Rizky Ayu Bayu Eka Wayan Agung Dewi Rani Sri Ari Raka Dian Joko Bali");
    pool("MY SG BN","Nur Adam Farah Amir Mei Jun Wei Jia Siti Lee Kai Aiman Syed Hana Ben Yin Ken Riz Sam");
    pool("VN","Anh Linh Minh Thanh Huy Hoa Mai Quang Long Lan Bao An Thao Tuan Hai Ngoc Son Khoa");
    pool("TH LA","Pim Nok Ton Ploy Mint Dao Beam Mali Noi Som Mook Bua Kai Lek Jai Nam Niran Thai");
    pool("KH","Dara Srey Sokha Vanna Samnang Chea Bopha Rith Pisey Leak Sophea Nita Angkor");
    pool("MM","Aung Thiri Htet Min May Win Nway Hein Moe Nyein Myat Zar Lin Tun");
    pool("AU NZ","Jack Lachie Aria Zoe Tess Dave Mila Oliver Ruby Finn Max Charlie Beau Levi Kiri Kai Nate Riley Cam Sunny");
    pool("FJ WS TO PG VU","Sina Manu Ana Vili Lani Sela Mika Joe Pita Sione Ben Niko Mere Lucy Koa Lia Coral");
    const countries=[...pools.keys()];
    const words=s=>s.split(" ");
    const places=words("Apex Ash Aspen Axis Bark Blaze Blue Bolt Brook Byte Canyon Cedar Chime Clay Cliff Cloud Coast Code Coral Cove Creek Dash Dawn Delta Dot Drift Dune Dusk Echo Fern Finch Flint Flow Flux Fog Forest Frost Gale Gear Glen Glow Gold Grove Hill Ice Ink Isle Jade Jet Key Kite Lake Leaf Lens Light Lime Loop Lotus Lynx Mango Mist Moon Moss Muse Neon Night North Oak Orbit Peak Pearl Pine Pixel Plum Pond Pulse Rain Ray Reef Ridge River Rock Rose Rush Sand Sea Shade Silk Sky Snow Sonic Spark Speed Star Stone Storm Sun Surf Swift Terra Tide Torch Trail Tree Vale Wave West Wind Wing Wolf Zen");
    const calls=words("Arko Bibi Kiko Uki Momo Kiri Roro Vee Milo Yaro Oka Nami Dodo Noa Fizz Lulu Nori Koda Pika Miko Nox Kiwi Fino Pico Tiki Maze Miso Zuri GoGo Nova Ren Rio Koi Luma Echo Remi Dino Ari Skye Mimi Ash Mio Obi Pix Iko Ami");
    const ends=words("ram ino ani roo iko osi rio ola uki axo ix ie on oki zen avi ilu ava aki ilo era ari iro amo");
    const initials="ABCDEFGHJKLMNPRSTUVWXYZ";
    const clean=x=>String(x??"").normalize("NFKC").trim();
    // Cosmetic variants, digits and separators do not bypass the recent-name filter.
    const key=x=>clean(x).toLowerCase().replace(/[\s\-_.]/g,"");
    const stem=x=>key(x).replace(/[0-9]/g,"");
    const country=p=>clean(p?.country_code).toUpperCase();
    const archived=words("mia77 nordicfox lukaq nina88 maxbox kira21 leox tara9 janpro sofiq starv26 zoeice almapulse velvet339 gustavdust7 silver403 ella931 novacove2 marccrow emmiowl6 sophiekite ronja17 ivory70 tidelight iriscove maplesnow winter92 ollicomet6 nicotide sagehawk");
    const usable=x=>typeof x==="string"&&x.length>=2&&x.length<=24&&/^[\p{L}\p{M}\p{N}_.-]+$/u.test(x)&&stem(x)!=="";
    function sequence(str){
      // A private, repeatable stream for presentation. Never touch the dice RNG.
      let h=2166136261;
      for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);
      return n=>{
        h=(h+0x9e3779b9)|0;
        let s=Math.imul(h^(h>>>16),0x21f0aaad);
        s=Math.imul(s^(s>>>15),0x735a2d97);
        return Math.floor((((s^(s>>>15))>>>0)/4294967296)*n);
      };
    }
    const makeName=(bag,next,style)=>{
      const pick=arr=>arr[next(arr.length)];
      const root=pick(bag), place=pick(places), call=pick(calls), initial=pick(initials);
      const num=String(10+next(90)), join=pick(["",".","_",""]);
      let tag;
      switch(style){
        case 0: tag=root+join+num;break;
        case 1: tag=place+join+root;break;
        case 2: tag=root+join+place;break;
        case 3: tag=root+initial+num;break;
        case 4: tag=root+join+call;break;
        case 5: tag=initial+join+root+num;break;
        case 6: tag=call+join+place;break;
        case 7: tag=root.toLowerCase()+pick(ends)+num;break;
        case 8: tag=place+join+pick(places)+(next(2)?num:"");break;
        case 9: tag=root+join+pick(bag);break;
        case 10: tag=call+pick(ends)+join+initial;break;
        case 11: tag=root+join+initial+pick(initials);break;
      }
      return {tag:next(4)?tag:tag.toLowerCase(),root:stem(root)};
    };
    return function labelArenaBots(players,matchId,options={}){
      const bots=players.filter(p=>p.is_ai).sort((a,b)=>a.seat-b.seat);
      if(!bots.length)return players.slice();
      const humans=players.filter(p=>!p.is_ai);
      const recent=Array.isArray(options?.recent)?options.recent:[];
      const scheduled=Array.isArray(options?.scheduled)?options.scheduled:[];
      const reserved=new Set(humans.map(country)),seen=new Set(humans.map(p=>key(p.nickname)));
      const avoid=new Set([...humans,...recent].map(p=>stem(p?.nickname)));
      const history=new Set(recent.slice(0,40).map(country));
      const assigned=new Map();
      for(const p of bots){
        // A stored roster takes precedence over history, e.g. after a page reload.
        const s=scheduled.find(t=>t?.seat===p.seat);
        if(!s||!usable(s.nickname))continue;
        const code=country(s);
        if(!(typeof COUNTRY_CODES==="undefined"?pools.has(code):COUNTRY_CODES.includes(code))||
           reserved.has(code)||seen.has(key(s.nickname)))continue;
        assigned.set(p.seat,{nickname:s.nickname,country_code:code});
        seen.add(key(s.nickname));reserved.add(code);avoid.add(stem(s.nickname));
      }
      const available=countries.filter(c=>!reserved.has(c)&&!history.has(c));
      const styles=Array.from({length:12},(_,i)=>i);
      const roots=new Set();
      for(const x of archived)avoid.add(stem(x));
      for(const p of bots){
        if(assigned.has(p.seat))continue;
        const next=sequence("LBC-34|"+String(matchId).toLowerCase()+"|"+p.seat);
        const code=available.splice(next(available.length),1)[0];
        let nickname;
        for(let i=0;i<64;i++){
          const ix=next(styles.length),{tag,root}=makeName(pools.get(code),next,styles[ix]);
          if(tag.length<5||tag.length>13||seen.has(key(tag))||avoid.has(stem(tag))||roots.has(root)||/^([a-z]{2,})\1$/.test(stem(tag)))continue;
          styles.splice(ix,1);nickname=tag;roots.add(root);break;
        }
        // Even a very long imported history cannot exhaust the name generator.
        if(!nickname){
          const base=pools.get(code)[0]+initials[next(initials.length)];
          let i=next(50000);
          do{nickname=base+(i++).toString(36);}while(seen.has(key(nickname))||avoid.has(stem(nickname)));
        }
        seen.add(key(nickname));avoid.add(stem(nickname));
        assigned.set(p.seat,{nickname,country_code:code});
      }
      return players.map(p=>p.is_ai?{...p,...assigned.get(p.seat)}:p);
    };
  })();

  // Only remember generated computer opponents, never human names or accounts.
  // Local history is used exclusively when there's a single human viewer.
  const rosterFor=(()=>{
    const key="lbc-arena-bots-34";
    let last=null, history=[];
    function read(){
      try{
        const rows=JSON.parse(localStorage.getItem(key));
        if(Array.isArray(rows))history=rows.slice(0,200).filter(r=>r&&typeof r.id==="string"&&Array.isArray(r.bots)&&r.bots.length<=5&&r.bots.every(b=>b&&Number.isInteger(b.seat)&&typeof b.nickname==="string"&&typeof b.country_code==="string"));
      }catch{}
      return history;
    }
    const original="FR FI SE AT ES".split(" ").map(country_code=>({country_code}));
    return function rosterFor(players,id){
      if(!id||!players.some(p=>p.is_ai))return players;
      const signature=JSON.stringify([id,...players.slice().sort((a,b)=>a.seat-b.seat).map(p=>p.is_ai?[p.seat]:[p.seat,p.nickname,p.country_code])]);
      if(last?.signature===signature){
        return players.map(p=>p.is_ai?{...p,...last.bySeat.get(p.seat)}:p);
      }
      const history=read(), solo=players.filter(p=>!p.is_ai).length===1;
      const saved=history.find(r=>r.id===id);
      const recent=history.filter(r=>r.id!==id).flatMap(r=>r.bots).slice(0,200);
      const labeled=labelArenaBots(players,id,solo
        ?{scheduled:saved?.bots,recent:[...recent,...original]}
        :{recent:original});
      const bots=labeled.filter(p=>p.is_ai).map(({seat,country_code,nickname})=>({seat,country_code,nickname}));
      last={signature,bySeat:new Map(bots.map(b=>[b.seat,b]))};
      if(!saved){
        history.unshift({id,bots});
        let count=0;
        history.length=history.filter(r=>{const keep=count<200;count+=r.bots.length;return keep}).length;
        try{localStorage.setItem(key,JSON.stringify(history))}catch{}
      }
      return labeled;
    };
  })();

  // Distinct speed bands per table; the same bot keeps its style across rounds.
  function tempoFor(bot){
    if(!arena.tempos.has(bot.owner_id)){
      const bots=arena.players.filter(p=>p.is_ai).sort((a,b)=>a.seat-b.seat);
      for(let i=bots.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));[bots[i],bots[j]]=[bots[j],bots[i]];
      }
      bots.forEach((p,i)=>{
        const rank=bots.length===1 ? .18+.67*Math.random():i/(bots.length-1);
        arena.tempos.set(p.owner_id,window.LiMATOAIEngine.playingStyle(rank));
      });
    }
    return arena.tempos.get(bot.owner_id);
  }
  function lang(){ return q("lang")?.value || "sl"; }
  function nick(){ return (q("name")?.value || "").trim().replace(/\s+/g," ").slice(0,24); }
  function validNick(){ return nick().length>=2; }
  function rawCompleted(){ return Math.max(0,+localStorage.getItem("lbc-completed-games")||0); }
  function ensureBaseline(){
    if(localStorage.getItem(LS.baseline)===null) localStorage.setItem(LS.baseline,"0");
  }
  function trialUsed(){ ensureBaseline(); return Math.max(0,rawCompleted()-(+localStorage.getItem(LS.baseline)||0)); }
  function trialLeft(){ return Math.max(0,TRIAL_LIMIT-trialUsed()); }
  function needsRegistration(){ return !arena.permanent && trialUsed()>=TRIAL_LIMIT; }

  const T={
    sl:{
      arena:"⚡ LiMATO ARENA", arenaSub:"Samodejno poišče igralce z enakim Boxom in številom rund.",
      players:"Igralcev", find:"IGRAJ ONLINE", cancel:"PREKLIČI", inviteMode:"🔗 Online soba – povabi", arenaMode:"⚡ Arena – samodejno",
      nicknameNeed:"Najprej vpiši vzdevek (najmanj 2 znaka).", trial:n=>`Gost · ${Math.min(trialUsed(),TRIAL_LIMIT)}/${TRIAL_LIMIT} tekem`,
      registered:"LiMATO Player račun ✓", searching:n=>`Iščem soigralce… prijavljenih približno ${n}.`,
      matched:"Tekmeci najdeni. Arena se začenja!", turn:"Na potezi", round:"Runda", time:"Čas", watching:"V živo spremljaš",
      you:"TI", timedOut:"⏱️ Čas je potekel.", syncing:"Sinhroniziram Areno…", arenaError:"Arena trenutno ni dosegljiva.",
      community:"Community Voice", communitySub:"Dodaj kratko provokacijo ali komentar. Največ 75 znakov.", addComment:"🎤 DODAJ SVOJ KOMENTAR",
      registerTitle:"Ustvari račun", registerIntro:"Končal si sedem poskusnih tekem.",
      email:"E-pošta", sendCode:"POŠLJI KODO", otp:"6-mestna koda", verify:"POTRDI", close:"ZAPRI",
      privacy:"E-pošta je namenjena prijavi v igralni račun, ne oglaševanju.", codeSent:"Koda je poslana. Preveri e-pošto.",
      verified:"Račun je potrjen. Dobrodošel nazaj v Areno! 🚀", manualLink:"Če Supabase javi napako, preveri nastavitev »Allow manual linking«.",
      commentTitle:"🎤 LiMATO Community Voice", commentPersona:"Vrsta", commentText:"Tvoj komentar", submit:"POŠLJI V PREGLED",
      pending:"Super. Komentar je v čakalnici za pregled.", blocked1:"🟨 Rumeni karton. Provokacija ja, grožnje in grobe žaljivke ne. Poskusi bolj duhovito. 😂",
      blocked2:"🟥 Komentatorska klop za 24 ur. Igraš lahko naprej, komentarji pa malo počivajo. 😈",
      muted:"Komentiranje trenutno počiva. Kocke pa še vedno delajo. 🎲",
      opponentComment:name=>`🤖 ${name}: `,
      leaving:"Zapustil si Areno."
    },
    en:{
      arena:"⚡ LiMATO ARENA", arenaSub:"Automatically finds players with the same Box and round count.",
      players:"Players", find:"PLAY ONLINE", cancel:"CANCEL", inviteMode:"🔗 Online room – invite", arenaMode:"⚡ Arena – automatic",
      nicknameNeed:"Enter a nickname first (at least 2 characters).", trial:n=>`Free trial: ${Math.min(trialUsed(),TRIAL_LIMIT)}/${TRIAL_LIMIT} completed matches`,
      registered:"LiMATO Player account ✓", searching:n=>`Looking for players… about ${n} queued.`,
      matched:"Players found. Arena is starting!", turn:"Turn", round:"Round", time:"Time", watching:"Watching live",
      you:"YOU", timedOut:"⏱️ Time is up.", syncing:"Syncing Arena…", arenaError:"Arena is currently unavailable.",
      community:"Community Voice", communitySub:"Add a short provocation or comment. Max 75 characters.", addComment:"🎤 ADD YOUR COMMENT",
      registerTitle:"Create your account", registerIntro:"You have finished your seven trial matches.",
      email:"Email", sendCode:"SEND CODE", otp:"6-digit code", verify:"VERIFY", close:"CLOSE",
      privacy:"Email is used for signing into your player account, not advertising.", codeSent:"Code sent. Check your email.",
      verified:"Account verified. Welcome back to the Arena! 🚀", manualLink:"If Supabase reports an error, check »Allow manual linking«.",
      commentTitle:"🎤 LiMATO Community Voice", commentPersona:"Type", commentText:"Your comment", submit:"SEND FOR REVIEW",
      pending:"Great. Your comment is waiting for review.", blocked1:"🟨 Yellow card. Provocation yes; threats and heavy abuse no. Make it witty. 😂",
      blocked2:"🟥 Commentary bench for 24 hours. You can keep playing; comments take a rest. 😈",
      muted:"Commenting is resting for now. The dice still work. 🎲",
      opponentComment:name=>`🤖 ${name}: `,
      leaving:"You left the Arena."
    }
  };
  const tx=(k,...args)=>{
    const d=T[lang()]||T.en;
    const v=d[k]??T.en[k]??k;
    return typeof v==="function"?v(...args):v;
  };

  function toast(text,kind="warn"){
    let el=q("v060Toast");
    if(!el){
      el=document.createElement("div");
      el.id="v060Toast";
      el.style.cssText="position:fixed;z-index:99999;left:50%;bottom:max(22px,env(safe-area-inset-bottom));transform:translateX(-50%);max-width:min(92vw,560px);padding:12px 16px;border-radius:14px;background:#1d1029;color:#fff;border:1px solid #8c68b3;box-shadow:0 10px 35px #000a;font-weight:800;text-align:center";
      document.body.appendChild(el);
    }
    el.textContent=text;
    el.style.borderColor=kind==="bad"?"#b94a58":kind==="ok"?"#72b855":"#c79b42";
    el.hidden=false;
    clearTimeout(el._t);
    el._t=setTimeout(()=>el.hidden=true,3200);
  }

  function setArenaStatus(text,kind=""){
    const el=q("arenaStatus"); if(!el)return;
    el.textContent=text||""; el.className="v060-arenaStatus "+kind;
  }

  function waitForDb(){
    return new Promise(async resolve=>{
      if(window.LBCArenaDB) return resolve(window.LBCArenaDB);
      let n=0;
      while(!window.LBCArenaDB && n++<80) await wait(100);
      resolve(window.LBCArenaDB||null);
    });
  }

  function extendComments(){
    try{
      if(typeof A==="undefined") return;
      A.sl.professor.push(
        "Zapiši si v mislih dve vsoti. Katera ti pusti več možnosti?",
        "V salonu imamo šestilko, pero in točno toliko časa, kot ga kaže ura.",
        "Pri dveh kockah ima sedmica šest poti, dvojka le eno.",
        "Še preden spustiš pero, preveri vsoto odprtih številk."
      );
      A.sl.comic.push("Sveča bo še gorela. Za uro pa ne jamčim.","Za ta met bi še zvezdoslovec dvakrat pogledal v nebo.");
      A.en.professor.push("With two dice there are six ways to make seven, but only one to make two.","Before you put the quill down, check the sum of the open tiles.");
      const extraSL={
        friend:[
          "Ajde, mirno. Ena dobra poteza in si nazaj v igri.",
          "Ne lovi popolnosti — zapri pametno.",
          "Lepo. Samo brez panike, kocke še niso šef.",
          "Dober tempo. Poglej še eno kombinacijo.",
          "Tole imaš. Počasi in z glavo."
        ],
        professor:[
          "Zanimiva odločitev. Matematika bi rada še besedo.",
          "Preden klikneš: preveri, ali obstaja cenejša kombinacija.",
          "Vsota je prava. Vprašanje je, ali je izbira optimalna.",
          "Majhna številka danes lahko pomeni velik problem jutri.",
          "Analiza, prosim. Kocke niso izgovor."
        ],
        provoker:[
          "Kaj je zdej… a boš danes al kaj?",
          "A te je krč zagrabu?",
          "Ja kva si pa to naredu… dej, dej.",
          "Hm… tole je blo pa čist mim.",
          "Čas teče, Einstein.",
          "A rabiš kalkulator al bo šlo?",
          "Nasprotnik se ti že smeji.",
          "Ne glej mene. Številke čakajo.",
          "Tole je strategija… ali umetniški vtis?",
          "Ajde, junak. Klikni že neki.",
          "Kocke so bile bolj pripravljene kot ti.",
          "A je to plan ali improvizacija?"
        ],
        comic:[
          "A računaš al pečeš palačinke?",
          "Halo Houston… imamo matematiko!",
          "Kocke so oddale poročilo. Ti še vedno sestankuješ.",
          "Tole bo še za vnuke za povedat.",
          "Če bi številke znale govoriti, bi zdaj kričale.",
          "Mirno. Nihče še ni klical računovodje.",
          "Dve možnosti: genialno ali material za blooperje.",
          "Tvoj kalkulator je pravkar dal odpoved."
        ]
      };
      Object.entries(extraSL).forEach(([p,arr])=>{ if(A.sl?.[p]) A.sl[p].push(...arr); });
      const extraEN={
        friend:["Easy now. One good move at a time.","Nice pace. Check one more combination.","You have this. Think, then close."],
        professor:["The sum is correct. The strategy may still be questionable.","Before you click, check the cheaper combination.","Small numbers now can become big problems later."],
        provoker:["Today would be nice…","Need a calculator or are we doing this?","The clock is moving faster than your strategy.","Was that the plan… really?","Your opponent is already smiling.","Come on, champion. Pick something."],
        comic:["Are you calculating or baking pancakes?","Houston, we have mathematics.","The dice finished their job. Your meeting can end now.","Your calculator just resigned."]
      };
      Object.entries(extraEN).forEach(([p,arr])=>{ if(A.en?.[p]) A.en[p].push(...arr); });
    }catch(e){ console.warn("LiMATO comments:",e); }
  }

  function mount(){
    const setup=document.querySelector(".setup");
    const nameInput=q("name");
    if(!setup||!nameInput) return;

    const saved=localStorage.getItem(LS.nick);
    if(saved && !nameInput.value) nameInput.value=saved;

    const hint=document.createElement("small");
    hint.id="v060NameHint";
    hint.className="v060-nameHint";
    nameInput.parentElement.appendChild(hint);

    nameInput.addEventListener("input",()=>{
      const n=nick();
      if(n) localStorage.setItem(LS.nick,n);
      if(q("player")) q("player").textContent=n||"–";
      refreshGate();
    });

    const community=document.createElement("section");
    community.className="v060-community";
    community.innerHTML=`<div><b>🎤 <span id="v060CommunityTitle"></span></b><p id="v060CommunitySub"></p></div><button id="v060CommunityOpen"></button>`;
    const rules=document.querySelector(".rules");
    rules?.after(community);
    q("v060CommunityOpen").onclick=openCommunityModal;

    const register=document.createElement("dialog");
    register.id="v060RegisterOverlay";
    register.className="v060-modal";
    register.setAttribute("aria-labelledby","v060RegTitle");
    register.setAttribute("aria-describedby","v060RegIntro");
    register.hidden=true;
    register.innerHTML=`
      <div class="vg-eyebrow">LiMATO Player</div>
      <h2 id="v060RegTitle"></h2>
      <p id="v060RegIntro"></p>
      <div class="v060-form">
        <div id="v626Identity"></div>
        <div id="v626Credentials">
          <label><span id="v060EmailLabel"></span><input id="v060RegEmail" type="email" required autocomplete="email" placeholder="ime@primer.si"></label>
          <button id="v060SendCode" class="primary" type="button" disabled></button>
          <div id="v060OtpWrap" hidden>
            <label><span id="v060OtpLabel"></span><input id="v060RegOtp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="123456"></label>
            <button id="v060VerifyCode" class="primary" type="button" disabled></button>
          </div>
        </div>
        <button id="v626Save" class="primary" type="button" hidden disabled></button>
      </div>
      <p id="v060RegMsg" class="v060-msg" role="status" aria-live="polite"></p>
      <p id="v060RegPrivacy"></p>
      <div class="v060-actions"><button type="button" id="v060RegClose"></button></div>`;
    document.body.appendChild(register);
    q("v626Register").onclick=openRegisterModal;
    q("v060SendCode").onclick=requestCode;
    q("v060VerifyCode").onclick=verifyCode;
    q("v626Save").onclick=completeProfile;
    q("v060RegClose").onclick=closeRegister;
    register.addEventListener("cancel",e=>{e.preventDefault();closeRegister();});
    register.addEventListener("keydown",e=>{
      if(e.key!=="Enter"||e.target.tagName!=="INPUT"||e.isComposing)return;
      e.preventDefault();
      if(e.target.id==="name")q("arenaCountry").focus();
      else if(e.target.id==="v060RegEmail")q("v060SendCode").click();
      else if(e.target.id==="v060RegOtp")q("v060VerifyCode").click();
    });
    q("v060RegEmail").addEventListener("input",changeRegistration);
    q("v060RegOtp").addEventListener("input",refreshRegistration);
    q("arenaCountry").addEventListener("change",changeRegistration);
    q("arenaCountry").addEventListener("change",refreshGate);
    q("name").addEventListener("input",changeRegistration);

    const cm=document.createElement("div");
    cm.id="v060CommentOverlay";
    cm.className="v060-overlay";
    cm.hidden=true;
    cm.innerHTML=`<div class="v060-modal">
      <h2 id="v060CommentTitle"></h2>
      <div class="v060-form">
        <label><span id="v060CommentPersonaLabel"></span>
          <select id="v060CommentPersona">
            <option value="friend">🙂 Friend</option>
            <option value="professor">🤓 Professor</option>
            <option value="provoker" selected>😈 Provoker</option>
            <option value="comic">😂 Comic</option>
          </select>
        </label>
        <label><span id="v060CommentTextLabel"></span>
          <textarea id="v060CommentBody" maxlength="75"></textarea>
        </label>
        <div><b class="v060-count"><span id="v060Chars">0</span>/75</b></div>
      </div>
      <p id="v060CommentMsg" class="v060-msg"></p>
      <div class="v060-actions"><button id="v060CommentSubmit" class="primary"></button><button id="v060CommentClose"></button></div>
    </div>`;
    document.body.appendChild(cm);
    q("v060CommentBody").addEventListener("input",()=>q("v060Chars").textContent=q("v060CommentBody").value.length);
    q("v060CommentSubmit").onclick=submitComment;
    q("v060CommentClose").onclick=()=>cm.hidden=true;

    addArenaOption();
    translateV060();
    refreshGate();

    // Gate every path that can start a new match.
    ["start","new"].forEach(id=>q(id)?.addEventListener("click",gateClick,true));
    ["createRoom","joinRoom"].forEach(id=>q(id)?.addEventListener("click",gateClick,true));

    // Keep the visible player label in sync immediately.
    if(q("player")) q("player").textContent=nick()||"–";

    // Existing analytics consent text from v0.5 no longer claims that nicknames can never be stored.
    setTimeout(refreshConsentText,250);

    installCoreHooks();
    document.addEventListener("click",e=>{
      if(q("playMode")?.value!=="arena")return;
      if(e.target.closest?.("#roll,#close,#change,#next,#tiles .tile,#new") && (!arena.active || !arena.myTurn || e.target.closest?.("#next,#new") || (secondsLeft()??0)<=0 || arena.submittedTurnKey===arena.currentTurnKey || arena.match?.status!=="playing")){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    const order=()=>{const m=q("playModeWrap"),d=q("v062DifficultyWrap");if(m&&d&&m.parentNode===d.parentNode&&m.nextElementSibling!==d)m.after(d);};
    order();new MutationObserver(order).observe(setup,{childList:true});
  }

  const compactModes=window.matchMedia("(max-width: 940px)");
  function refreshModeLabels(){
    const pm=q("playMode");
    if(!pm)return;
    const room=pm.querySelector('option[value="online"]'), automatic=pm.querySelector('option[value="arena"]');
    if(room)room.textContent=compactModes.matches?word("🔗 Online soba","🔗 Online room"):tx("inviteMode");
    if(automatic)automatic.textContent=compactModes.matches?"⚡ Arena":tx("arenaMode");
  }
  function addArenaOption(){
    const pm=q("playMode");
    if(!pm || pm.querySelector('option[value="arena"]')) return;
    const o=document.createElement("option");
    o.value="arena";pm.appendChild(o);
    refreshModeLabels();
    compactModes.addEventListener?.("change",refreshModeLabels);

    const panel=document.createElement("section");
    panel.id="arenaPanel"; panel.hidden=true;
    panel.innerHTML=`<div class="v060-arenaHead">
      <div class="v060-arenaTitle"><div><b id="arenaTitle"></b><span id="lbc-build">v${V}</span></div><small id="arenaSub"></small></div>
      <div class="v060-arenaControls">
        <label><span id="arenaPlayersLabel"></span>
          <select id="arenaPlayerCount"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select>
        </label>
        <button id="arenaFind" class="primary"></button>
        <button id="arenaCancel" hidden></button>
      </div>
    </div>
    <p id="arenaStatus" class="v060-arenaStatus"></p>
    <div id="arenaMatch" hidden>
      <div class="v060-turnbar">
        <div class="v060-turnwho"><span id="arenaTurnLabel"></span>: <strong id="arenaTurnName">–</strong> · <span id="arenaRoundLabel"></span> <b id="arenaRoundValue">–</b></div>
        <div id="arenaTimerWrap" class="v060-timer"><span id="arenaTimeLabel"></span><b id="arenaTimer">--:--</b></div>
      </div>
      <div id="arenaOrder" class="v0622-order" aria-live="polite"></div>
      <div id="arenaPlayers" class="v060-playerGrid"></div>
      <section id="arenaFinal" class="v0622-final" hidden aria-live="polite"></section>
      <div id="arenaWatch" class="v060-watch" hidden>
        <div class="v0623-watchInfo">
          <h3><span id="arenaWatchingLabel"></span>: <span id="arenaWatchingName">–</span></h3>
          <div id="arenaWatchTiles" class="v060-watchTiles"></div>
          <div class="v060-watchMeta">
            <span>🎲 <b id="arenaWatchDice">–</b></span>
            <span>🎯 <b id="arenaWatchTarget">–</b></span>
            <span>📊 <b id="arenaWatchScore">–</b></span>
          </div>
          <p id="arenaWatchMessage"></p>
        </div>
        <div class="v0623-rollTray">
          <div id="arenaWatchRoll" class="v0623-diceRow" role="group" aria-label="Dice"></div>
        </div>
      </div>
    </div>`;

    q("extrasMount")?.appendChild(panel);
    const stamp=()=>{const sub=document.querySelector(".brandWrap p");if(sub&&sub.textContent!=="Arena Beta v"+V)sub.textContent="Arena Beta v"+V;if(document.title!=="LiMATO Box Challenge v"+V)document.title="LiMATO Box Challenge v"+V;};
    stamp();[200,800,1600].forEach(ms=>setTimeout(stamp,ms));
    q("arenaFind").onclick=startQueue;
    q("arenaCancel").onclick=cancelArena;
    pm.addEventListener("change",onPlayModeChanged);
  }

  function onPlayModeChanged(){
    const isArena=q("playMode")?.value==="arena";
    if(!isArena && arena.match?.status==="finished") void exitMatch();
    if(q("arenaPanel")) q("arenaPanel").hidden=!isArena;
    if(isArena){
      if(q("onlinePanel")) q("onlinePanel").hidden=true;
      q("start").hidden=true;
    }else{
      q("start").hidden=false;
    }
    refreshGate();
  }

  function gateClick(e){
    if(!accountReady()||!window.LBCIdentity?.validate()){e.preventDefault();e.stopImmediatePropagation();return false;}
    if(!validNick()){
      e.preventDefault();e.stopImmediatePropagation();
      toast(tx("nicknameNeed"),"warn");
      q("name")?.focus();
      return false;
    }
    if(needsRegistration()){
      e.preventDefault();e.stopImmediatePropagation();
      openRegisterModal();
      return false;
    }
  }

  // Distinguish an anonymous trial from an existing, incomplete LiMATO account.
  const reg={busy:false,home:[],link:false};
  const knownCountry=u=>window.LBCIdentity?.codes.includes(u?.user_metadata?.lbc_country_code);
  const incomplete=()=>arena.permanent&&!knownCountry(arena.account);
  const person=()=>({uid:arena.account?.id,nickname:nick(),countryCode:selectedCountry()});
  const validPerson=()=>window.LBCIdentity?.validName(nick())&&window.LBCIdentity.hasSelection();
  const missingText=()=>word("Za dokončanje vpisa in igranje izberi državo svojega državljanstva ter jo shrani.",
                             "Choose and save your country to finish registration and play.");
  function accountReady(){
    if(!arena.accountLoaded){
      toast(arena.accountError||word("Preverjam račun …","Checking your account…"));
      return false;
    }
    if(incomplete()||needsRegistration()){
      openRegisterModal();return false;
    }
    return !q("v060RegisterOverlay")?.open;
  }
  function refreshGate(){
    ensureBaseline();
    const h=q("v060NameHint"),b=q("v626Register");
    if(b){
      b.hidden=!arena.accountLoaded||!!arena.accountError||!(incomplete()||needsRegistration());
      b.textContent=incomplete()?word("Dopolni profil","Complete profile"):word("Ustvari račun","Create account");
    }
    if(h){
      h.className="v060-nameHint";
      if(arena.accountError){h.textContent=arena.accountError;h.classList.add("warn");}
      else if(!arena.accountLoaded){h.textContent=word("Preverjam račun …","Checking your account…");}
      else if(incomplete()){h.textContent=missingText();h.classList.add("warn");}
      else if(arena.permanent){h.textContent=tx("registered");h.classList.add("ok");}
      else if(needsRegistration()){
        h.textContent=word("7/7 tekem • Za nadaljevanje se registriraj.","7/7 matches • Register to continue.");
        h.classList.add("warn");
      }else{
        h.textContent=tx("trial",trialUsed());
        if(!selectedCountry())h.textContent+=word(" • Izberi državo."," • Choose a country.");
        if(trialLeft()<=2||!selectedCountry())h.classList.add("warn");
      }
    }
    if(q("playMode")?.value==="arena")q("start").hidden=true;
  }
  function regMessage(text="",kind=""){
    q("v060RegMsg").textContent=text;
    q("v060RegMsg").className="v060-msg "+kind;
  }
  function resetCode(){
    q("v060OtpWrap").hidden=true;
    q("v060RegOtp").value="";
    arena.db?.resetEmailIdentity?.();
  }
  function changeRegistration(){
    if(!q("v060RegisterOverlay")?.open||reg.busy)return;
    const sent=!q("v060OtpWrap").hidden;
    resetCode();
    regMessage(sent?word("Podatki so se spremenili. Zahtevaj novo kodo.","Details changed. Request a new code."):"","warn");
    refreshRegistration();
  }
  function refreshRegistration(){
    const dialog=q("v060RegisterOverlay");
    if(!dialog?.open)return;
    const hasIdentity=!!validPerson();
    const email=q("v060RegEmail");
    const hasEmail=email.validity.valid && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    const canSend=!reg.busy && !reg.link && hasIdentity && hasEmail;
    q("v060SendCode").disabled=!canSend;
    q("v060VerifyCode").disabled=!canSend || q("v060OtpWrap").hidden || !/^\d{6}$/.test(q("v060RegOtp").value);
    q("v626Save").disabled=reg.busy || !reg.link || !hasIdentity;
    q("v060RegClose").disabled=reg.busy;
    q("v060RegOtp").readOnly=email.readOnly=q("name").readOnly=reg.busy;
    q("arenaCountry").disabled=reg.busy;
    dialog.setAttribute("aria-busy",String(reg.busy));
    q("v060SendCode").textContent=q("v060OtpWrap").hidden?tx("sendCode"):word("POŠLJI NOVO KODO","SEND NEW CODE");
  }
  function openRegisterModal(){
    const dialog=q("v060RegisterOverlay");
    if(!dialog||dialog.open||!arena.accountLoaded||!arena.db||q("name").disabled||arena.active||
       (!incomplete()&&!needsRegistration()))return;
    reg.link=incomplete();
    translateV060();
    q("v060RegTitle").textContent=reg.link?word("Dopolni svoj profil","Complete your profile"):word("Ustvari račun","Create your account");
    q("v060RegIntro").textContent=reg.link?missingText():(needsRegistration()?tx("registerIntro")+" ":"")+word(
      "Za nadaljevanje potrdi igralno ime, izberi državo svojega državljanstva in vpiši e-pošto.",
      "To continue, confirm your nickname, choose your country of citizenship and enter your email.");
    q("v060RegPrivacy").textContent=word("Izbrana zastava bo del tvojega profila. V Areni bodo soigralci videli tvoje igralno ime, zastavo in državo.",
      "Your country is saved to your account. Other Arena players see your nickname, flag and country.")+(reg.link?"":" "+tx("privacy"));
    q("v626Save").textContent=word("SHRANI IN NADALJUJ","SAVE AND CONTINUE");
    q("v626Save").hidden=!reg.link;
    q("v626Credentials").hidden=reg.link;
    q("v060RegEmail").value="";
    regMessage();resetCode();
    // Move the existing controls into the dialog so the player only chooses once.
    reg.home=[];
    q("identityError").hidden=true;
    for(const node of [q("name").closest("label"),q("identityCountry"),q("identityError")]){
      const slot=document.createComment("player field");
      node.before(slot);
      reg.home.push([slot,node]);
      q("v626Identity").appendChild(node);
    }
    dialog.hidden=false;
    dialog.showModal();
    window.LBCIdentity.resetChoice();
    refreshRegistration();
    const first=!validNick()?"name":!validPerson()?"arenaCountry":reg.link?"v626Save":"v060RegEmail";
    q(first).focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function closeRegister(){
    const dialog=q("v060RegisterOverlay");
    if(reg.busy||!dialog.open)return;
    resetCode();
    q("v060RegEmail").value="";
    q("identityError").hidden=true;
    for(const [slot,node] of reg.home)slot.replaceWith(node);
    reg.home=[];
    dialog.close();
    dialog.hidden=true;
    if(arena.permanent && knownCountry(arena.account))
      window.LBCIdentity.restore(nick(),arena.account.user_metadata.lbc_country_code);
    else window.LBCIdentity.resetChoice();
    refreshGate();
  }
  async function submitRegistration(action){
    if(reg.busy||!q("v060RegisterOverlay")?.open||!window.LBCIdentity?.validate())return;
    if((action==="save")!==reg.link)return;
    const who=person(), email=q("v060RegEmail").value.trim(), token=q("v060RegOtp").value;
    refreshRegistration();
    const button={send:"v060SendCode",verify:"v060VerifyCode",save:"v626Save"}[action];
    if(!who.uid||q(button).disabled)return;
    reg.busy=true;
    if(action==="send")resetCode();
    refreshRegistration();
    regMessage(action==="send"?word("Pošiljam kodo …","Sending code…"):word("Preverjam podatke …","Checking details…"));
    let complete=false;
    try{
      if(action==="send"){
        const response=await arena.db.requestEmailIdentity(email,who);
        if(response?.user?.is_anonymous!==false){
          q("v060OtpWrap").hidden=false;
          regMessage(tx("codeSent"),"ok");
          q("v060RegOtp").focus();return;
        }
        arena.account=await arena.db.getUser();
      }else if(action==="verify"){
        arena.account=await arena.db.verifyEmailIdentity(email,token,who);
      }else{
        arena.account=await arena.db.savePlayerIdentity(who);
      }
      if(arena.account?.is_anonymous!==false || arena.account.id!==who.uid ||
         arena.account.user_metadata?.lbc_country_code!==who.countryCode)
        throw new Error(word("Shranjevanje ni potrjeno. Osveži igro.","Save not confirmed. Reload the page."));
      arena.permanent=true;
      window.LBCPi39?.refresh();
      complete=true;
    }catch(e){
      regMessage(e?.message||word("Poskusi znova.","Please try again."),"bad");
    }finally{
      reg.busy=false;
      refreshRegistration();
      if(complete){
        closeRegister();
        toast(action==="save"?word("Država je shranjena. Zdaj lahko igraš!","Country saved. You can play now!"):tx("verified"),"ok");
      }
    }
  }
  function requestCode(){return submitRegistration("send");}
  function verifyCode(){return submitRegistration("verify");}
  function completeProfile(){return submitRegistration("save");}


  function openCommunityModal(){
    translateV060();
    const until=+localStorage.getItem(LS.mutedUntil)||0;
    const msg=q("v060CommentMsg");
    if(Date.now()<until){
      msg.textContent=tx("muted");msg.className="v060-msg warn";
      q("v060CommentSubmit").disabled=true;
    }else{
      msg.textContent="";msg.className="v060-msg";
      q("v060CommentSubmit").disabled=false;
    }
    q("v060CommentOverlay").hidden=false;
    q("v060CommentBody").focus();
  }

  function normalizeModeration(v){
    return String(v||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"");
  }

  function moderateLocal(text){
    const v=normalizeModeration(text);
    if(/https?:\/\/|www\.|@\w+\.\w+/.test(v)) return {ok:false,cat:"link_or_contact"};
    if(/\b(ubil|ubij|zakol|zaklal|murder|kill|rape|posil)\w*\b/.test(v)) return {ok:false,cat:"threat"};
    if(/\b(jebem\s+ti\s+mater|pizd|kurc|retard|idiot\s+zafukan|fuck\s+you|motherfucker)\w*/.test(v)) return {ok:false,cat:"gross_abuse"};
    if(/\b(sex|porn|fuk|fuck|suck\s+my|blowjob|dick|pussy)\w*/.test(v)) return {ok:false,cat:"sexual"};
    return {ok:true,cat:"clean"};
  }

  async function submitComment(){
    const body=q("v060CommentBody").value.trim();
    const msg=q("v060CommentMsg");
    if(body.length<3){msg.textContent="Napiši vsaj 3 znake.";msg.className="v060-msg warn";return}
    if(body.length>75){msg.textContent="Največ 75 znakov.";msg.className="v060-msg warn";return}
    if(!validNick()){msg.textContent=tx("nicknameNeed");msg.className="v060-msg warn";return}

    const verdict=moderateLocal(body);
    if(!verdict.ok){
      let strikes=(+localStorage.getItem(LS.strikes)||0)+1;
      localStorage.setItem(LS.strikes,String(strikes));
      arena.db?.logModeration(verdict.cat);
      if(strikes>=2){
        localStorage.setItem(LS.mutedUntil,String(Date.now()+24*60*60*1000));
        msg.textContent=tx("blocked2");msg.className="v060-msg bad";
        q("v060CommentSubmit").disabled=true;
      }else{
        msg.textContent=tx("blocked1");msg.className="v060-msg warn";
      }
      return;
    }
    try{
      q("v060CommentSubmit").disabled=true;
      await arena.db.submitCommunityComment({
        nickname:nick(),language:lang(),persona:q("v060CommentPersona").value,body
      });
      msg.textContent=tx("pending");msg.className="v060-msg ok";
      q("v060CommentBody").value="";q("v060Chars").textContent="0";
    }catch(e){msg.textContent=e?.message||String(e);msg.className="v060-msg bad"}
    finally{ if(Date.now()>(+localStorage.getItem(LS.mutedUntil)||0)) q("v060CommentSubmit").disabled=false; }
  }

  async function startQueue(){
    if(!accountReady()||!window.LBCIdentity?.validate())return;
    if(!validNick()){toast(tx("nicknameNeed"),"warn");q("name").focus();return}
    if(needsRegistration()){openRegisterModal();return}
    if(!arena.db?.configured){setArenaStatus("Najprej dokončaj Supabase nastavitev za v0.6.0.","bad");return}
    if(arena.active)return;
    const flow=++arena.flow;
    try{
      await stopArenaTimers(false);
      arena.active=true;lockArena(true);
      arena.queueStartedAt=Date.now();
      q("arenaFind").disabled=true;
      q("arenaCancel").hidden=false;
      q("arenaMatch").hidden=true;
      q("arenaWatch").hidden=true;q("arenaFinal").hidden=true;
      q("arenaCountry").disabled=true;
      arena.tempos.clear();arena.orderMatch=null;arena.celebratedMatch=null;
      const settings={
        nickname:nick(),
        maxNumber:+q("mode").value,
        rounds:+q("rounds").value,
        playerCount:+q("arenaPlayerCount").value,
        persona:q("persona").value,
        completedGames:rawCompleted(),countryCode:selectedCountry()
      };
      const r=await arena.db.joinQueue(settings);
      if(flow!==arena.flow)return;
      setArenaStatus(tx("searching",r?.out_waiting||1),"warn");
      if(r?.out_match_id) return enterMatch(r.out_match_id);

      arena.queueTimer=setInterval(pollQueue,1600);
      arena.heartbeatTimer=setInterval(()=>arena.db.heartbeatQueue().catch(()=>{}),10000);
    }catch(e){
      if(flow!==arena.flow)return;
      arena.active=false;lockArena(false);q("arenaCancel").hidden=true;
      console.error(e);setArenaStatus((e?.message||tx("arenaError")),"bad");
      q("arenaFind").disabled=false;q("arenaCountry").disabled=arena.permanent&&knownCountry(arena.account);
    }
  }

  async function pollQueue(){
    if(arena.polling||!arena.active||arena.matchId)return;
    const flow=arena.flow;arena.polling=true;
    try{
      const r=await arena.db.pollQueue();
      if(!r||arena.flow!==flow||!arena.active||arena.matchId)return;
      if(r.match_id) return enterMatch(r.match_id);
      if(Date.now()-arena.queueStartedAt>=6000){
        const f=await arena.db.tryFillAI();
        if(arena.flow!==flow||!arena.active||arena.matchId)return;
        if(f?.out_match_id) return enterMatch(f.out_match_id);
      }
      setArenaStatus(tx("searching","…"),"warn");
    }catch(e){if(arena.flow===flow)setArenaStatus(e?.message||tx("arenaError"),"bad")}
    finally{arena.polling=false;}
  }

  async function cancelArena(){
    arena.flow++;clearInterval(arena.queueTimer);clearInterval(arena.heartbeatTimer);
    if(arena.matchId){
      try{if(arena.match?.status!=="finished")await arena.db.leaveMatch(arena.matchId)}catch(e){}
      await exitMatch();
      setArenaStatus(tx("leaving"),"warn");
      return;
    }
    try{await arena.db?.cancelQueue()}catch(e){}
    arena.active=false;lockArena(false);
    await stopArenaTimers(false);
    q("arenaFind").disabled=false;q("arenaCancel").hidden=true;q("arenaCountry").disabled=arena.permanent&&knownCountry(arena.account);
    setArenaStatus("");
  }

  async function enterMatch(id){
    switchBook.reset(id);q("arenaFinal").replaceChildren();
    showMatchFees(null);
    clearInterval(arena.queueTimer);clearInterval(arena.heartbeatTimer);
    arena.queueTimer=arena.heartbeatTimer=null;
    arena.matchId=id;arena.active=true;arena.currentTurnKey=null;arena.submittedTurnKey=null;
    arena.pending=null;arena.frameWrites=Promise.resolve();arena.serverOffset=0;
    resetDraw();disableCoreForSpectator();
    q("arenaPlayers").replaceChildren();q("arenaTurnName").textContent="–";
    q("next").hidden=true;q("new").disabled=true;
    if(typeof s!=="undefined"){
      s.active=false;read();s.round=1;s.results=[];s.open=[];s.sel=[];s.penalty=0;
      s.target=null;s.rolled=false;s.rolling=false;renderTiles();renderResults();update();
      q("tiles").replaceChildren();q("dice").replaceChildren();q("selected").textContent="0";
      q("target").textContent="–";q("message").textContent="";q("ai").textContent="";
    }
    arena.aiFrame=null;arena.aiFrameKey=null;arena.watchRollKey=null;arena.orderMatch=null;
    arena.tempos.clear();q("arenaFinal").hidden=true;q("arenaCountry").disabled=true;
    setArenaStatus(tx("matched"),"ok");
    q("arenaMatch").hidden=false;
    q("arenaCancel").hidden=false;
    q("arenaFind").disabled=true;
    if(arena.channel) await arena.db.unsubscribe(arena.channel);
    arena.channel=arena.db.subscribeMatch(id,()=>refreshMatch().catch(console.warn));
    clearInterval(arena.countdownTimer);
    arena.countdownTimer=setInterval(updateCountdownDisplay,200);
    clearInterval(arena.matchTimer);
    arena.matchTimer=setInterval(()=>refreshMatch().catch(console.warn),1500);
    try{await refreshMatch()}catch(e){setArenaStatus(tx("syncing"),"warn");console.warn(e)}
  }

  function currentKey(){
    const m=arena.match;
    return m && arena.matchId+":"+m.current_round+":"+m.current_seat;
  }

  async function refreshMatch(){
    if(!arena.matchId||!arena.db)return;
    if(arena.refreshing){arena.refreshAgain=true;return;}
    arena.refreshing=true;
    const id=arena.matchId;
    try{
      const data=await arena.db.getMatch(id);
      if(arena.matchId!==id)return;
      const m=data.match,previous=currentKey();
      if(Number.isFinite(data.offset))arena.serverOffset=data.offset;
      arena.match=m;arena.players=sortedPlayers(rosterFor(data.players,id),m);
      arena.userId=data.userId;arena.states=switchBook.receive(id,data.states);
      arena.user=arena.players.find(p=>p.owner_id===data.userId);
      if(!arena.user){await exitMatch();return;}
      window.LBCPi39?.arena(id,m.status);
      if(m.status==="abandoned"){
        await exitMatch();setArenaStatus(tx("leaving"),"warn");return;
      }
      const key=currentKey(),current=arena.players.find(p=>p.seat===m.current_seat);
      if(key!==previous||m.status!=="playing"){
        arena.myTurn=false;arena.pending=null;arena.submittedTurnKey=null;
        clearTimeout(arena.submitTimer);arena.submitTimer=null;
        arena.aiGeneration++;arena.aiBusy=false;arena.aiTurnKey=null;
        arena.aiFrame=null;arena.aiFrameKey=null;arena.watchRollKey=null;
        if(typeof s!=="undefined"){
          s.results=[...(arena.user.round_scores||[])];s.round=m.current_round;
          s.max=m.max_number;s.rounds=m.rounds;s.active=false;s.rolled=false;s.rolling=false;
          renderResults();update();q("next").hidden=true;
          if(m.status==="finished")setPlaying(false);
        }
      }
      renderArena();
      clearTimeout(arena.startTimer);arena.startTimer=null;
      if(m.status==="finished"){
        arena.currentTurnKey=null;
        clearInterval(arena.countdownTimer);arena.countdownTimer=null;
        clearInterval(arena.matchTimer);arena.matchTimer=null;
        const check=finalIntegrity(arena.players,m);
        setArenaStatus(check.ok?word("🏆 Arena je končana. Zmaga najnižji seštevek.","🏆 Arena finished. Lowest total wins."):
          word("Manjkajo rezultati. Zmagovalec še ni potrjen.","Results missing. No confirmed winner yet."),check.ok?"ok":"bad");
        q("arenaCancel").textContent=word("ZAPRI ARENO","CLOSE ARENA");
        lockArena(false);q("arenaCountry").disabled=true;q("name").disabled=true;
        q("arenaTimer").textContent="00:00";q("arenaTurnName").textContent="–";
        q("arenaWatch").hidden=true;disableCoreForSpectator();
        renderFinal();
        if(check.ok && arena.user.status!=="abandoned" && completedRounds(arena.user,m.rounds))
          completedMatch("arena",id);
        return;
      }
      lockArena(true);
      if(m.status!=="playing"||!current){
        disableCoreForSpectator();return;
      }
      if(drawing(m)){
        arena.myTurn=false;disableCoreForSpectator();
        setArenaStatus(word("Tekmeci so zbrani. Čas začne teči po žrebu.","All players are here. The timer starts after the draw."),"ok");
        arena.startTimer=setTimeout(()=>{
          if(arena.matchId===id)refreshMatch().catch(console.warn);
        },Math.max(20,Date.parse(m.draw_until)-serverNow()+25));
        return;
      }
      if(arena.orderMatch!==id||q("arenaStatus").textContent===tx("syncing")){
        arena.orderMatch=id;
        setArenaStatus(m.turn_order?word("Žreb je končan. Vrstni red velja za vse runde.","The draw is complete. This order applies to every round."):tx("matched"),"ok");
      }
      const expired=(secondsLeft()??0)<=0;
      if(current.is_ai){
        arena.myTurn=false;disableCoreForSpectator();
        if(!expired && aiLeader()?.owner_id===arena.userId)driveAITurn(current,key).catch(console.warn);
      }else if(current.owner_id===arena.userId){
        if(!expired&&(!arena.myTurn||arena.currentTurnKey!==key)){
          arena.myTurn=true;arena.currentTurnKey=key;arena.submittedTurnKey=null;
          beginMyTurn();
        }
      }else{
        arena.myTurn=false;disableCoreForSpectator();
      }
      runWatchdog();
    }finally{
      arena.refreshing=false;
      if(arena.refreshAgain){arena.refreshAgain=false;queueMicrotask(()=>refreshMatch().catch(console.warn));}
    }
  }


  async function driveAITurn(bot,turnKey){
    if(arena.aiBusy||arena.aiTurnKey===turnKey)return;
    if(!window.LiMATOAIEngine?.playRound){setArenaStatus("AI engine unavailable","bad");return;}
    const id=arena.matchId, round=arena.match.current_round, max=arena.match.max_number, generation=++arena.aiGeneration;
    const valid=()=>arena.aiGeneration===generation && arena.matchId===id && arena.match?.status==="playing" && arena.match.current_round===round && arena.match.current_seat===bot.seat&&aiLeader()?.owner_id===arena.userId;
    arena.aiBusy=true;arena.aiTurnKey=turnKey;arena.aiFrameKey=turnKey;
    let open=Array.from({length:max},(_,i)=>i+1), penalty=0, changes=0, serial=0;
    const rhythm=window.LiMATOAIEngine.roundRhythm(tempoFor(bot),max);
    let writes=Promise.resolve();
    const paint=(vals=[],target=null,message="…")=>{
      if(!valid())return;
      arena.aiFrame={changes,open_numbers:open.slice(),dice_values:vals,target,round_score:open.reduce((x,y)=>x+y,0)+penalty,message,roll_serial:serial};
      renderWatchState(arena.aiFrame,max,turnKey);
      // The elected human client publishes the bot's actual frame using its existing state row.
      const frame=arena.aiFrame;
      writes=writes.then(()=>valid()?switchBook.publish(id,{seat:bot.seat,nickname:bot.nickname,roundNumber:round,openNumbers:frame.open_numbers,changes:frame.changes,diceValues:frame.dice_values,target:frame.target,roundScore:frame.round_score,totalScore:scoreOf(bot),message:"@AI:"+bot.seat+":"+serialFor(frame)+":"+frame.message}):null).catch(console.warn);
    };
    const serialFor=f=>f.roll_serial;
    const pause=async ms=>{
      const remaining=Math.max(0,(secondsLeft()??0)*1000);
      await wait(Math.min(ms,remaining));
      return ms<remaining && valid() && (secondsLeft()??0)>0;
    };
    let timedOut=false, lastVals=[],lastTarget=null;
    try{
      paint([],null,word("Pripravlja met…","Preparing to roll…"));
      if(!await pause(rhythm.start))timedOut=true;
      const result=!timedOut&&valid()?await window.LiMATOAIEngine.playRound(max,bot.skill||"challenger"):null;
      for(const move of result?.moves||[]){
        if(!valid())break;
        if((secondsLeft()??0)<=0){timedOut=true;break;}
        serial++;
        if(move.switchPenalty)changes++;
        penalty+=move.switchPenalty||0;
        lastVals=move.vals;lastTarget=move.target;
        const change=move.switchPenalty?word("Menjava kock +","Dice change +")+move.switchPenalty+" · ":"";
        paint(lastVals,lastTarget,change+word("Premišljuje…","Thinking…"));
        const delays=rhythm.step(move,secondsLeft()??0);
        if(!await pause(delays.before)){timedOut=valid();break;}
        if(!move.move){
          paint(lastVals,lastTarget,change+word("Ni možne poteze","No valid move"));
          await pause(delays.after);break;
        }
        open=open.filter(n=>!move.move.includes(n));
        paint(lastVals,lastTarget,change+"✓ "+move.move.join(" + "));
        if(!await pause(delays.after)){timedOut=valid();break;}
        if(!open.length)break;
      }
      if(valid()){
        if(timedOut){
          // The server already has the last committed board from before the deadline.
          // No pending combination is closed once its thinking time is exhausted.
          paint(lastVals,lastTarget,word("⏱ Čas je potekel – preostale številke štejejo.","⏱ Time ran out – remaining tiles count."));
        }
        await Promise.race([writes,wait(timedOut?100:350)]);
        if(valid()){
          if(timedOut)await arena.db.forceTimeout(id);
          else{
            const score=open.reduce((x,y)=>x+y,0)+penalty;
            if(DICE_COSTS[changes]===penalty&&(secondsLeft()??0)>0)
              switchBook.remember(id,bot.seat,round,changes,score);
            await arena.db.completeAITurn(id,bot.seat,round,score,penalty);
          }
        }
      }
    }catch(e){
      // Never replay a rolled round after an uncertain network response.
      if(valid())setArenaStatus(tx("syncing"),"warn");
      console.warn("LiMATO Arena AI turn:",e);
    }
    finally{if(arena.aiGeneration===generation){arena.aiBusy=false;if(arena.matchId===id)await refreshMatch();}}
  }

  // A score already includes the dice fee and may include other HARD mistakes.
  // Keep the number of accepted switches for EACH seat/round, never use score
  // differences, number of dice, or DOM text to guess how many there were.
  const DICE_COSTS=[0,2,5,9];
  const switchBook=(()=>{
    // Old servers store one live state per human, also used to drive bots.
    // Carry a compact history in this app's existing frame protocol. The
    // @AI:seat:serial: prefix remains intact for server timeout validation.
    // Positions: 6 seats x 7 rounds. "-" is unknown, 0 is an actual zero.
    const wire=/^(@AI:([1-6]):\d+:)?~M1:([0-3-]{42})~/;
    const slot=(seat,round)=>(seat-1)*7+round-1;
    let id=null,entries=new Map();
    function reset(matchId){id=matchId;entries.clear()}
    function remember(matchId,seat,round,count,score,local=true){
      if(id!==matchId||!id||!Number.isInteger(seat)||seat<1||seat>6||
         !Number.isInteger(round)||round<1||round>7||!Number.isInteger(count)||
         count<0||count>3||!Number.isInteger(score)||score<DICE_COSTS[count]||score>999)return;
      const k=slot(seat,round), old=entries.get(k);
      if(!local&&old?.local&&old.score===score)return;
      entries.set(k,{count,score,local});
    }
    function countFor(p,index){
      const score=p.round_scores?.[index];
      if(!Number.isInteger(score)||score<0||score>999)return null;
      const costs=p.round_penalties;
      if(costs!=null){
        if(!Array.isArray(costs)||costs.length!==p.round_scores.length)return null;
        if(costs[index]!=null){
          const n=DICE_COSTS.indexOf(costs[index]);
          return n>=0&&costs[index]<=score?n:null;
        }
      }
      const record=entries.get(slot(p.seat,index+1));
      return arena.matchId===id&&id&&record?.score===score?record.count:null;
    }
    function receive(matchId,states){
      if(id!==matchId)reset(matchId);
      const leader=aiLeader();
      return (states||[]).map(st=>{
        const msg=String(st.message||""), tag=msg.match(wire);
        if(!tag)return st;
        const clean={...st,message:(tag[1]||"")+msg.slice(tag[0].length)};
        const owner=arena.players.find(p=>!p.is_ai&&p.owner_id===st.owner_id);
        if(!owner||st.match_id&&st.match_id!==id||!Number.isInteger(st.round_number)||
           st.round_number<1||st.round_number>arena.match.rounds)return clean;
        const actor=tag[2]?Number(tag[2]):owner.seat;
        // Never allow a spectator to provide a different human's changes.
        // Old drivers retain data for earlier bots only after leaving.
        const driver=owner===leader||((owner.left_at||owner.status==="abandoned")&&
          (!leader||owner.seat<leader.seat));
        if(tag[2]&&(!driver||!arena.players.some(p=>p.is_ai&&p.seat===actor)))return clean;
        for(const p of arena.players){
          if(p.is_ai?!driver:p!==owner)continue;
          const scores=p.round_scores||[];
          for(let i=0;i<Math.min(st.round_number,scores.length,7);i++){
            const digit=tag[3][slot(p.seat,i+1)];
            if(digit==="-")continue;
            if(i+1===st.round_number){
              // A stale pre-finish board is not evidence of the final count.
              if(p.seat===actor){if(st.round_score!==scores[i])continue}
              else if(arena.match.turn_order?.indexOf(p.seat)>=arena.match.turn_order?.indexOf(actor))continue;
            }
            remember(matchId,p.seat,i+1,Number(digit),scores[i],false);
          }
        }
        return clean;
      });
    }
    function publish(matchId,frame){
      if(id!==matchId||arena.matchId!==id||!arena.db)return Promise.resolve(false);
      const history=Array(42).fill("-"),driver=aiLeader()?.owner_id===arena.userId;
      for(const p of arena.players){
        if(p.is_ai?!driver:p.owner_id!==arena.userId)continue;
        (p.round_scores||[]).slice(0,7).forEach((_,i)=>{
          const c=countFor(p,i);
          if(c!=null)history[slot(p.seat,i+1)]=String(c);
        });
      }
      const n=frame.changes;
      if(Number.isInteger(n)&&n>=0&&n<=3)history[slot(frame.seat,frame.roundNumber)]=String(n);
      const msg=String(frame.message||"");
      const prefix=msg.match(/^@AI:[1-6]:\d+:/)?.[0]||"";
      const message=prefix+"~M1:"+history.join("")+"~"+msg.slice(prefix.length);
      return arena.db.saveState(matchId,{...frame,message});
    }
    return {reset,receive,publish,remember,countFor};
  })();
  function diceStats(p){
    const scores=p?.round_scores;
    if(!Array.isArray(scores)||!scores.length)return null;
    const perRound=Array.from(scores,(_,i)=>switchBook.countFor(p,i));
    if(perRound.some(n=>n==null))return null;
    return {perRound,changes:perRound.reduce((s,n)=>s+n,0),paid:perRound.reduce((s,n)=>s+DICE_COSTS[n],0)};
  }

  // At the end, switch the strip from core's last-round fee to match totals.
  function showMatchFees(p){
    const strip=q("lbc-match-fees"),single=q("penalty")?.parentElement;
    if(!strip||!single)return;
    single.hidden=!!p;strip.hidden=!p;
    if(!p)return;
    const totals=diceStats(p);
    strip.textContent=word("Menjave","Changes")+" "+(totals?.changes??"–")+" · "+
      word("Pribitek","Penalty")+" "+(totals?(totals.paid?"+"+totals.paid:"0"):"–");
  }

  function renderFeeBreakdown(el,ranked,rounds){
    const wasOpen=!!el.querySelector("#lbc-breakdown[open]");
    const panel=document.createElement("details");
    panel.id="lbc-breakdown";
    panel.open=wasOpen;
    const people=ranked.map(({p})=>{
      const rs=p.round_scores||[];
      const cells=Array.from({length:rounds},(_,i)=>{
        const n=i<rs.length?switchBook.countFor(p,i):null;
        const fee=n==null?"–":n?"+"+DICE_COSTS[n]:"0";
        return '<li'+(n?' class="lbc-changed"':'')+'><span>R'+(i+1)+'</span><b>'+
          (n==null?'–':n+'×')+'</b><span>'+fee+'</span></li>';
      }).join("");
      return '<section><h4>'+playerLabel(p)+(p.owner_id===arena.userId?" · "+esc(tx("you")):"")+'</h4>'+
        '<ol style="--n:'+rounds+'">'+cells+'</ol></section>';
    }).join("");
    panel.innerHTML='<summary>'+word("Menjave po rundah","Changes by round")+'</summary>'+
      '<p>'+word("Pri vsaki rundi sta prikazana število menjav in pribitek v točkah.","Each round shows the number of dice changes and their cost in points.")+'</p>'+people;
    return panel;
  }
  function renderFinal(){
    const m=arena.match, el=q("arenaFinal"); if(!m||m.status!=="finished"||!el)return;
    const check=finalIntegrity(arena.players,m);
    showMatchFees(arena.user);
    const ranked=check.ok?rankPlayers(arena.players,m.rounds):arena.players.slice().sort((a,b)=>Number(a.status==="abandoned")-Number(b.status==="abandoned")||a.seat-b.seat).map(p=>({p,eligible:completedRounds(p,m.rounds)&&p.status!=="abandoned",rank:null}));
    const winners=check.ok?ranked.filter(x=>x.rank===1):[];
    el.hidden=false;
    const cols=Array.from({length:m.rounds},(_,i)=>'<th scope="col">R'+(i+1)+'</th>').join("");
    const countLabel=word("Menjave","Changes");
    const penaltyLabel=word("Pribitek","Penalty");
    const unavailable=word("Ni podatka o menjavah","Dice change data unavailable");
    let missingCost=false;
    const rows=ranked.map(({p,rank,eligible})=>{
      const rs=p.round_scores||[];
      const details=diceStats(p);
      if(!details)missingCost=true;
      const split=details?details.perRound.map((c,i)=>'R'+(i+1)+' · '+c+'× ('+(c?'+'+DICE_COSTS[c]:'0')+')').join(' / '):unavailable;
      const countCell='<td class="lbc-switches" data-col="'+countLabel+'" title="'+esc(split)+'">'+
        '<span class="'+(details?.changes?'lbc-used':'lbc-neutral')+'">'+(details?details.changes:'–')+'</span></td>';
      const costCell='<td class="lbc-cost" data-col="'+penaltyLabel+'" title="'+esc(split)+'">'+
        '<span class="'+(details?.paid?'lbc-paid':'lbc-neutral')+'">'+(details?(details.paid?'+'+details.paid:'0'):'–')+'</span></td>';
      const cells=Array.from({length:m.rounds},(_,i)=>'<td class="lbc-round" data-col="R'+(i+1)+'">'+esc(rs[i]??"–")+'</td>').join("");
      return '<tr class="'+(rank===1?"v0622-winnerRow":"")+'"><td>'+ (rank??"–")+'</td><th scope="row"><span class="lbc-standing">'+playerLabel(p)+'</span>' +(eligible?"":'<small> '+(p.status==="abandoned"?word("Odstopil","Withdrawn"):word("Manjkajo runde","Missing rounds"))+'</small>')+'</th>'+cells+countCell+costCell+'<td data-col="'+word("Runde","Rounds")+'">'+esc(rs.length)+'/'+m.rounds+'</td><td data-col="'+word("Ničle","Zeros")+'">'+esc(rs.filter(x=>x===0).length)+'</td><td data-col="'+word("Skupaj","Total")+'"><strong>'+esc(scoreOf(p))+'</strong></td></tr>';
    }).join("");
    const breakdown=renderFeeBreakdown(el,ranked,m.rounds);
    el.innerHTML='<div class="v0622-victory"><div class="v0622-trophy">'+(check.ok?"🏆":"⚠")+'</div><div class="v0622-victoryLabel">'+(!check.ok?word("NEPOPOLNA TEKMA – ZMAGOVALEC NI POTRJEN","INCOMPLETE MATCH – NO CONFIRMED WINNER"):winners.length>1?word("DELJENO PRVO MESTO","JOINT WINNERS"):winners.length?word("ZMAGOVALEC","WINNER"):word("TEKMA KONČANA","MATCH FINISHED"))+'</div><h2>'+winners.map(x=>playerLabel(x.p)).join(' · ')+'</h2>'+(winners.length?'<strong class="v0622-victoryScore">'+scoreOf(winners[0].p)+' '+word("točk","points")+'</strong>':'')+'</div><div class="v0622-tableWrap"><table class="v0622-table" aria-describedby="lbc-cost-note" data-rounds="'+Number(m.rounds)+'"><caption>'+(check.ok?word("Končni vrstni red · manj točk je bolje","Final standings · lower is better"):word("Začasni rezultati · manjkajo neodigrane runde","Provisional scores · unplayed rounds missing"))+'</caption><thead><tr><th>#</th><th>'+word("Igralec","Player")+'</th>'+cols+'<th scope="col">'+countLabel+'</th><th scope="col">'+penaltyLabel+'</th><th>'+word("Runde","Rounds")+'</th><th>'+word("Ničle","Zeros")+'</th><th>'+word("Skupaj","Total")+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
      '<p id="lbc-cost-note">'+word("Menjave in pribitek so sešteti za celo tekmo. Točke za menjave so že vštete v rezultate rund.","Changes and penalties cover the whole match. Dice change penalties are already included in the round scores.")+
      (missingCost?' <span>– = '+unavailable.toLowerCase()+'</span>':'')+'</p>';
    el.appendChild(breakdown);
    if(arena.celebratedMatch!==arena.matchId){if(check.ok)arena.celebratedMatch=arena.matchId;
      if(winners.length&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
        for(let i=0;i<42;i++){const c=document.createElement("i");c.className="v0622-goldConfetti";c.style.left=Math.random()*100+"vw";c.style.background=["#fff0a0","#e8b447","#c78c21","#fff8d3"][i%4];c.style.animationDelay=Math.random()*0.9+"s";document.body.appendChild(c);setTimeout(()=>c.remove(),4200);}
      }
      el.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"nearest"});
    }
  }

  // v0.6.24 — Supabase owns every roll and the order. The animation never rolls anew.
  let drawUI={id:null,key:"",phase:-1,timer:null};
  function resetDraw(){
    clearTimeout(drawUI.timer);
    drawUI={id:null,key:"",phase:-1,timer:null};
    q("arenaMatch")?.classList.remove("v0624-drawing","v0624-results");
    q("arenaOrder")?.replaceChildren();
  }

  function renderDraw(m){
    const box=q("arenaOrder");
    if(!box)return;
    const id=arena.matchId;
    if(drawUI.id!==id){resetDraw();drawUI.id=id;}
    clearTimeout(drawUI.timer);
    const draws=Array.isArray(m.seat_draw)?m.seat_draw:[];
    const entries=arena.players.map(p=>({p,rolls:draws.find(d=>d.seat===p.seat)?.rolls}));
    const valid=entries.length>0&&entries.every(({rolls})=>Array.isArray(rolls)&&rolls.length&&
      rolls.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isInteger(n)&&n>=1&&n<=6)));
    const finished=m.status==="finished";
    const left=Date.parse(m.draw_until)-serverNow();
    const drawing=valid&&m.status==="playing"&&left>0;
    const panel=q("arenaMatch");
    panel.classList.toggle("v0624-drawing",drawing);
    panel.classList.toggle("v0624-results",finished);
    if(!valid){
      // Matches already in progress before the upgrade have no stored dice.
      box.textContent=word("Vrstni red igranja","Playing order");
      drawUI.key="";
      return;
    }

    // The last four seconds are for reading the result, regardless of ties.
    // Re-enter at the correct stage if this tab was temporarily in the background.
    const extra=Math.max(...entries.map(e=>e.rolls.length))-1;
    const step=Math.min(2000,6000/Math.max(1,extra));
    const remaining=Math.max(0,Math.ceil((left-4000)/step));
    const phase=drawing?Math.max(drawUI.phase,0,extra+1-remaining):extra+2;
    const ordered=phase>extra;
    const nextIn=left-(ordered?0:4000+(extra-phase)*step);
    if(drawing){
      drawUI.timer=setTimeout(()=>{
        if(drawUI.id===id&&arena.matchId===id&&arena.match)renderDraw(arena.match);
      },Math.max(10,nextIn+5));
    }
    const key=JSON.stringify([phase,lang(),finished,entries.map(({p})=>[p.seat,p.nickname,countryOf(p),p.status==="abandoned"])]);
    if(key===drawUI.key)return;
    const firstView=drawUI.phase<0;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate=!ordered&&!reduced&&phase>drawUI.phase&&nextIn>900&&typeof cube==="function";
    if(drawing&&!ordered&&phase>drawUI.phase&&nextIn>300)window.LBCSound?.roll();
    drawUI.key=key;
    drawUI.phase=phase;

    // Reveal the order only after all tied groups have had their extra throws.
    if(!ordered)entries.sort((a,b)=>a.p.seat-b.p.seat);
    const heading=ordered?word("Izžrebani vrstni red","Drawn order"):
      phase?word("Ponovni met","Tie-break roll"):word("Žreb vrstnega reda","Roll for turn order");
    const starter=entries.find(x=>x.p.status!=="abandoned")?.p||entries[0].p;
    const note=ordered?word("Začne ","First up ")+playerLabel(starter):
      phase?word("Znova mečejo le izenačeni igralci.","Only tied players roll again."):
      word("Začne igralec z najnižjo vsoto.","Lowest total goes first.");
    const cards=entries.map(({p,rolls},i)=>{
      const index=ordered?0:Math.min(phase,rolls.length-1);
      const moving=!ordered&&phase===index;
      const pair=rolls[index];
      const other=ordered?rolls.slice(1):rolls.slice(0,index);
      const previous=other.map(([a,b])=>a+" + "+b+" = "+(a+b)).join(" · ");
      const label=ordered?word("Ponovni met","Tie-break"):word("Prej","Previously");
      return '<li class="'+(ordered&&i===0?"is-first":phase&&moving?"is-tied":"")+'">'+
        '<div class="v0624-drawName">'+(ordered?'<b class="v0624-rank">'+(i+1)+'</b>':"")+playerLabel(p)+(p.status==="abandoned"?word(" (odstop)"," (out)"):"")+'</div>'+
        '<div class="v0624-pair'+(animate&&moving?" is-rolling":"")+'" dir="ltr">'+
          '<span class="v0624-dice" role="img" aria-label="'+pair.join(" + ")+'"></span>'+
          '<strong>'+(pair[0]+pair[1])+'</strong></div>'+
        (previous?'<small>'+label+' <bdi dir="ltr">'+previous+'</bdi></small>':"")+'</li>';
    }).join("");
    const list='<ol class="v0624-drawList" style="--seats:'+entries.length+'">'+cards+'</ol>';
    if(drawing){
      box.innerHTML='<div class="v0624-drawTitle"><h3>'+heading+'</h3><span>'+note+'</span></div>'+list;
    }else{
      const history=word("Meti za žreb","Draw rolls");
      box.innerHTML='<details><summary><strong>'+heading+'</strong><span>'+history+'</span></summary>'+list+'</details>';
    }

    box.querySelectorAll(".v0624-dice").forEach((tray,i)=>{
      const rolls=entries[i].rolls;
      const pair=rolls[ordered?0:Math.min(phase,rolls.length-1)];
      if(typeof flatDie!=="function"){tray.textContent=pair.join(" + ");return;}
      const spinning=animate&&rolls.length>phase;
      for(const n of pair)tray.appendChild(spinning?cube(n):flatDie(n));
    });
    if(firstView&&drawing)box.scrollIntoView({block:"nearest",behavior:reduced?"instant":"smooth"});
  }


  function renderArena(){
    const m=arena.match;if(!m)return;
    const current=arena.players.find(p=>p.seat===m.current_seat);
    q("arenaTurnName").innerHTML=m.status==="playing"&&current?playerLabel(current):"–";
    window.LBCPi39?.fitArena();
    window.LBCArenaV060.updateHint?.();
    renderDraw(m);
    q("arenaRoundValue").textContent=`${m.current_round}/${m.rounds}`;

    q("arenaPlayers").innerHTML=arena.players.map((p,i)=>{
      const rs=Array.isArray(p.round_scores)?p.round_scores:[];
      const score=scoreOf(p);
      const classes=["v060-player",p.owner_id===arena.userId?"me":"",p.seat===m.current_seat&&m.status==="playing"?"current":""].filter(Boolean).join(" ");
      const state=p.status==="finished"?word("končal","finished"):p.status==="abandoned"?word("odstopil","withdrew"):`${rs.length}/${m.rounds}`;
      return `<div class="${classes}"><div class="v0622-playerLabel">${playerLabel(p)}</div><small>#${i+1} ${p.owner_id===arena.userId?"· "+tx("you"):""} · ${state} · ${score}</small></div>`;
    }).join("");

    const key=arena.matchId+":"+m.current_round+":"+m.current_seat;
    const st=arena.states.find(x=>x.owner_id===current?.owner_id&&Number(x.round_number)===Number(m.current_round)&&!String(x.message||"").startsWith("@AI:"));
    const aiState=arena.states.find(x=>x.owner_id===aiLeader()?.owner_id&&Number(x.round_number)===Number(m.current_round)&&String(x.message||"").startsWith("@AI:"+current?.seat+":"));
    const watch=q("arenaWatch");
    if(m.status==="playing" && !drawing(m) && current && current.owner_id!==arena.userId){
      watch.hidden=false;
      q("arenaWatchingName").innerHTML=playerLabel(current);
      const frame=current.is_ai?(arena.aiFrameKey===key?arena.aiFrame:(aiState?{...aiState,roll_serial:Number(aiState.message.split(":")[2]),message:aiState.message.split(":").slice(3).join(":")}:null)):st;
      renderWatchState(frame,m.max_number,key);
    }else watch.hidden=true;

    updateCountdownDisplay();
  }

  function renderWatchState(st,maxNumber,key){
    const open=new Set(Array.isArray(st?.open_numbers)?st.open_numbers:Array.from({length:maxNumber},(_,i)=>i+1));
    q("arenaWatchTiles").innerHTML=Array.from({length:maxNumber},(_,i)=>i+1).map(n=>`<span class="v060-watchTile ${open.has(n)?"":"closed"}">${n}</span>`).join("");
    const vals=Array.isArray(st?.dice_values)?st.dice_values.map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=6):[];
    const rollKey=key+":"+(st?.roll_serial??"")+":"+vals.join(",")+":"+(st?.roll_serial==null?(st?.open_numbers||[]).join(","):"");
    if(arena.watchRollKey!==rollKey){
      arena.watchRollKey=rollKey;
      if(vals.length)window.LBCSound?.roll();
      const tray=q("arenaWatchRoll");
      tray.replaceChildren();
      for(const v of vals){
        // Reuse the exact same 3-D cube, trajectory and final face as the player's roll.
        let die;
        if(typeof cube==="function"&&!matchMedia("(prefers-reduced-motion: reduce)").matches)die=cube(v);
        else if(typeof flatDie==="function"){
          die=document.createElement("div");die.className="cubeWrap";
          die.appendChild(flatDie(v));
        }else{
          die=document.createElement("span");die.className="v0622-die";die.textContent=String.fromCodePoint(0x267f+v);
        }
        die.setAttribute("role","img");die.setAttribute("aria-label",String(v));tray.appendChild(die);
      }
      q("arenaWatchRoll").setAttribute("aria-label",word("Met: ","Roll: ")+vals.join(" + "));
    }
    q("arenaWatchDice").textContent=vals.join(" + ")||"–";
    q("arenaWatchTarget").textContent=st?.target??(vals.length?vals.reduce((a,b)=>a+b,0):"–");
    q("arenaWatchScore").textContent=st?.round_score??"–";
    q("arenaWatchMessage").textContent=st?.message||tx("syncing");
  }

  async function beginMyTurn(){
    if(!arena.user||!arena.match)return;
    arena.lastDice=[];enableCoreForMyTurn();

    // Restore rounds that may have been timed out while this browser was away.
    const serverScores=Array.isArray(arena.user.round_scores)?arena.user.round_scores.map(Number):[];
    try{
      if(typeof s!=="undefined"){
        s.max=arena.match.max_number;
        s.rounds=arena.match.rounds;
        s.results=[...serverScores];
        s.round=arena.match.current_round;
        q("mode").value=String(arena.match.max_number);
        q("rounds").value=String(arena.match.rounds);

        if(serverScores.length===0 && arena.match.current_round===1 && !s.active){
          startMatch();
        }else{
          s.active=true;
          lockSetup(true);
          startRound();
          renderResults();
          setPlaying(true);
        }
      }
    }catch(e){console.warn("LiMATO turn restore:",e)}

    clearInterval(arena.countdownTimer);
    arena.countdownTimer=setInterval(updateCountdownDisplay,250);
    scheduleSnapshot();
  }

  function disableCoreForSpectator(){
    ["roll","close","change","diceChoice","next"].forEach(id=>{const el=q(id);if(el)el.disabled=true});
  }
  function enableCoreForMyTurn(){
    if(typeof s==="undefined")return;
    if(s.rolled){q("close").disabled=false}
    else q("roll").disabled=false;
    if(s.switches<3&&!s.rolled){q("change").disabled=false;q("diceChoice").disabled=false}
  }

  function secondsLeft(){
    const m=arena.match;if(!m?.turn_started_at)return null;
    const end=new Date(m.turn_started_at).getTime()+(Number(m.turn_seconds)||TIME_BY_BOX[m.max_number]||30)*1000;
    return Math.min(Number(m.turn_seconds)||60,(end-serverNow())/1000);
  }

  function updateCountdownDisplay(){
    const left=arena.match?.status==="finished"?0:drawing(arena.match)?null:secondsLeft();
    if(!q("arenaTimer"))return;
    if(left===null){q("arenaTimer").textContent="--:--";return;}
    const sec=Math.max(0,Math.ceil(left));
    q("arenaTimer").textContent=`${String(Math.floor(sec/60)).padStart(2,"0")}:${String(sec%60).padStart(2,"0")}`;
    q("arenaTimerWrap").classList.toggle("urgent",sec<=7);
    if(arena.myTurn && left<=0 && arena.currentTurnKey===currentKey()) timeoutMyTurn();
  }

  function timeoutMyTurn(){
    if(!arena.myTurn||!arena.match||arena.submittedTurnKey===arena.currentTurnKey)return;
    try{
      if(typeof s!=="undefined" && s.active){
        finish(tx("timedOut"));
      }else{
        arena.db.forceTimeout(arena.matchId).catch(console.warn);
      }
    }catch(e){arena.db.forceTimeout(arena.matchId).catch(console.warn)}
  }

  async function runWatchdog(){
    if(arena.watchdogBusy||!arena.match||arena.match.status!=="playing")return;
    const left=secondsLeft();
    if(left!==null && left<-0.25){
      arena.watchdogBusy=true;
      try{await arena.db.forceTimeout(arena.matchId)}catch(e){}
      finally{arena.watchdogBusy=false}
    }
  }

  async function submitTurnFromCore(){
    const turn=arena.pending;
    if(!turn||!arena.myTurn||turn.key!==currentKey()||arena.submittedTurnKey===turn.key)return;
    arena.submittedTurnKey=turn.key;
    disableCoreForSpectator();
    try{
      // Send the final, exact board before commit. Order after earlier frames.
      // Bound the wait and never hold up a deadline or resubmit because of stats.
      if(!turn.published&&(secondsLeft()??0)>0){
        turn.published=true;
        arena.frameWrites=arena.frameWrites.then(()=>arena.pending===turn&&turn.key===currentKey()
          ?switchBook.publish(turn.id,turn.frame):false).catch(console.warn);
        await Promise.race([arena.frameWrites,wait(clamp((secondsLeft()-.45)*1000,0,350))]);
      }
      if(arena.pending!==turn||turn.key!==currentKey())return;
      if((secondsLeft()??0)>0)switchBook.remember(turn.id,turn.frame.seat,turn.round,turn.frame.changes,turn.score);
      await arena.db.completeTurn(turn.id,turn.round,turn.score,turn.penalty);
      if(turn.id!==arena.matchId)return;
      await refreshMatch();
    }catch(e){
      if(arena.pending!==turn)return;
      console.warn("LiMATO complete turn:",e);
      setArenaStatus(tx("syncing"),"warn");
      // Retry the identical score only while this very same turn is current.
      arena.submitTimer=setTimeout(()=>{
        if(arena.pending!==turn||currentKey()!==turn.key)return;
        arena.submittedTurnKey=null;
        submitTurnFromCore();
      },1000);
    }
  }

  function snapshot(){
    if(!arena.active||!arena.myTurn||!arena.matchId||!arena.db)return;
    const open=[...document.querySelectorAll("#tiles .tile.open")].map(x=>+x.textContent).filter(Number.isFinite);
    if(arena.submittedTurnKey===arena.currentTurnKey)return;
    const targetText=q("target")?.textContent;
    const target=targetText && targetText!=="–" ? +targetText : null;
    const roundScore=+q("score")?.textContent||0;
    const totalScore=+q("total")?.textContent||0;
    const id=arena.matchId,key=arena.currentTurnKey;
    const frame={seat:arena.user.seat,changes:s.switches,
      nickname:nick(),roundNumber:arena.match?.current_round||1,
      openNumbers:open,diceValues:q("dice")?.children.length?arena.lastDice:[],target,
      roundScore,totalScore,message:q("message")?.textContent||""
    };
    arena.frameWrites=arena.frameWrites.then(()=>id===arena.matchId&&key===currentKey()?
      switchBook.publish(id,frame):null).catch(console.warn);
  }

  function scheduleSnapshot(){
    if(arena.snapshotTimer)return;
    arena.snapshotTimer=setTimeout(()=>{arena.snapshotTimer=null;snapshot()},100);
  }

  function installCoreHooks(){
    try{
      // Capture dice values for spectators.
      if(typeof showDice==="function"){
        const oldShowDice=showDice;
        showDice=function(vals){arena.lastDice=[...(vals||[])];const r=oldShowDice(vals);if(vals?.length)window.LBCSound?.roll();scheduleSnapshot();return r};
      }
      if(typeof renderTiles==="function"){
        const oldRender=renderTiles;
        renderTiles=function(){const r=oldRender();scheduleSnapshot();return r};
      }
      if(typeof setMsg==="function"){
        const oldMsg=setMsg;
        setMsg=function(x){const r=oldMsg(x);scheduleSnapshot();return r};
      }
      if(typeof update==="function"){
        const oldUpdate=update;
        update=function(){const r=oldUpdate();scheduleSnapshot();return r};
      }

      // In Arena, the active player receives a taunt from one of the opponents'
      // selected commentator personalities — not from their own commentator.
      if(typeof provoke==="function"){
        const oldProvoke=provoke;
        provoke=function(){
          if(arena.active && arena.myTurn && arena.players.length>1 && typeof A!=="undefined"){
            const opponents=arena.players.filter(p=>p.owner_id!==arena.userId && p.persona!=="silent");
            const opp=opponents[Math.floor(Math.random()*opponents.length)];
            if(opp){
              const pools=A[s.lang]||A.en;
              const pool=pools[opp.persona]||pools.provoker||[];
              if(pool.length){
                q("ai").textContent=tx("opponentComment",opp.nickname)+pool[Math.floor(Math.random()*pool.length)];
                scheduleSnapshot();
                return;
              }
            }
          }
          return oldProvoke();
        };
      }

      // The core computes timeout score exactly as requested: remaining open numbers + penalties.
      if(typeof finish==="function"){
        const oldFinish=finish;
        finish=function(reason){
          const before=Array.isArray(s?.results)?s.results.length:0;
          if(arena.active && (!arena.myTurn || !arena.match || arena.currentTurnKey!==currentKey() ||
             before!==arena.match.current_round-1 || s.round!==arena.match.current_round ||
             arena.submittedTurnKey===arena.currentTurnKey))return;
          const r=oldFinish(reason);
          const after=Array.isArray(s?.results)?s.results.length:0;
          if(arena.active && arena.myTurn && after>before){
            q("next").hidden=true;q("new").disabled=true;lockArena(true);
            arena.pending={id:arena.matchId,key:arena.currentTurnKey,round:arena.match.current_round,
              score:Number(s.results[before]),penalty:DICE_COSTS[s.switches]??null,
              frame:{seat:arena.user.seat,changes:s.switches,roundNumber:arena.match.current_round,
                openNumbers:[...s.open],diceValues:[...arena.lastDice],target:null,
                roundScore:Number(s.results[before]),totalScore:s.results.reduce((x,y)=>x+y,0),
                message:word("Runda končana","Round complete")}};
            submitTurnFromCore();
          }
          // A round is not a completed match. Count only the final result.
          return r;
        };
      }

      const observer=new MutationObserver(scheduleSnapshot);
      ["tiles","dice","message","score","target","total"].forEach(id=>{
        const el=q(id);if(el)observer.observe(el,{subtree:true,childList:true,characterData:true,attributes:true});
      });
    }catch(e){console.warn("LiMATO v0.6 hooks:",e)}
  }

  // Only a completed match consumes a guest choice. The result screen in the
  // Arena retains the flag until the player closes it or changes mode.
  const countedResults=new WeakSet();
  let lastArenaId=null;
  function completedMatch(mode,id=null){
    if(mode==="arena"){
      if(!id||id!==arena.matchId||id===lastArenaId||arena.match?.status!=="finished")return;
      lastArenaId=id;
    }else{
      if(arena.active||s.active||s.results.length!==s.rounds||countedResults.has(s.results))return;
      countedResults.add(s.results);
      if(mode==="ai"&&q("aiOpponentTotal")) window.LBCPi39?.localMatch(s.results.reduce((n,x)=>n+x,0),Number(q("aiOpponentTotal").textContent));
    }
    const before=rawCompleted();
    const scores=mode==="arena"?arena.user.round_scores:s.results;
    onlineHook("matchFinished",{total:scores.reduce((a,b)=>a+b,0),box:s.max,rounds:s.rounds});
    // The existing backend normally increments the browser counter synchronously.
    if(rawCompleted()===before)localStorage.setItem("lbc-completed-games",String(before+1));
    void syncProfileCount();
    if(mode!=="arena")readyForNext();
  }
  function readyForNext(){
    window.LBCIdentity.resetChoice();
    refreshGate();
    if(needsRegistration())openRegisterModal();
  }

  async function syncProfileCount(){
    refreshGate();
    try{ if(arena.accountLoaded && !incomplete() && validPerson()) await arena.db.upsertProfile(nick(),rawCompleted(),selectedCountry()); }catch(e){}
  }

  async function loadCommunity(){
    try{
      if(!arena.db||typeof A==="undefined")return;
      const rows=await arena.db.loadCommunityComments(lang());
      rows.forEach(c=>{
        const dictionary=A[c.language]||A.en;
        if(dictionary?.[c.persona] && !dictionary[c.persona].includes(c.body)) dictionary[c.persona].push(c.body);
      });
    }catch(e){}
  }

  async function exitMatch(){
    window.LBCPi39?.clear("arena");
    clearTimeout(arena.startTimer);clearTimeout(arena.submitTimer);clearTimeout(arena.snapshotTimer);
    arena.startTimer=null;arena.submitTimer=null;arena.snapshotTimer=null;arena.pending=null;
    resetDraw();lockArena(false);arena.serverOffset=0;
    if(typeof s!=="undefined"){s.active=false;s.rolling=false;s.rolled=false;setPlaying(false);lockSetup(false);}
    q("new").disabled=false;q("next").hidden=true;q("celebrate").hidden=true;
    clearInterval(arena.matchTimer);clearInterval(arena.countdownTimer);
    arena.matchTimer=arena.countdownTimer=null;
    arena.aiGeneration++;arena.aiFrame=null;arena.aiFrameKey=null;
    const channel=arena.channel;
    arena.channel=null;arena.matchId=null;arena.match=null;arena.players=[];arena.states=[];
    window.LBCArenaV060.updateHint?.();
    arena.myTurn=false;arena.active=false;arena.currentTurnKey=null;arena.submittedTurnKey=null;arena.aiTurnKey=null;arena.aiBusy=false;
    switchBook.reset(null);showMatchFees(null);
    q("arenaMatch").hidden=true;q("arenaWatch").hidden=true;q("arenaFinal").hidden=true;q("arenaCountry").disabled=arena.permanent&&knownCountry(arena.account);q("arenaFind").disabled=false;q("arenaCancel").hidden=true;
    ["name","mode","rounds","persona","playMode"].forEach(id=>{const el=q(id);if(el)el.disabled=false});
    q("arenaCancel").textContent=tx("cancel");
    readyForNext();
    if(channel)await arena.db?.unsubscribe(channel);
  }

  async function stopArenaTimers(unsubscribe=true){
    [arena.queueTimer,arena.heartbeatTimer,arena.matchTimer,arena.countdownTimer].forEach(x=>clearInterval(x));
    arena.queueTimer=arena.heartbeatTimer=arena.matchTimer=arena.countdownTimer=null;
    if(unsubscribe&&arena.channel){await arena.db?.unsubscribe(arena.channel);arena.channel=null}
  }

  function refreshConsentText(){
    const c=q("consentText");if(!c)return;
    c.textContent=lang()==="sl"
      ?"Dovoliš anonimno statistiko za izboljšanje igre? V Areni se igralno ime in izbrana država shranita in prikažeta soigralcem. E-pošto shranimo le ob odprtju računa LiMATO Player."
      :"Allow anonymous game analytics? The Arena stores your nickname and chosen country and displays them to other players. Email is only stored if you create a LiMATO Player account.";
  }

  function translateV060(){
    if(q("arenaTitle")){
      q("arenaTitle").textContent=tx("arena");q("arenaSub").textContent=tx("arenaSub");
      q("arenaPlayersLabel").textContent=tx("players");q("arenaFind").textContent=tx("find");q("arenaCancel").textContent=arena.match?.status==="finished"?word("ZAPRI ARENO","CLOSE ARENA"):tx("cancel");
      q("arenaTurnLabel").textContent=tx("turn");q("arenaRoundLabel").textContent=tx("round");q("arenaTimeLabel").textContent=tx("time");
      q("arenaWatchingLabel").textContent=tx("watching");
      refreshModeLabels();
    }
    if(q("v060CommunityTitle")){
      q("v060CommunityTitle").textContent=tx("community");q("v060CommunitySub").textContent=tx("communitySub");q("v060CommunityOpen").textContent=tx("addComment");
    }
    if(q("v060RegTitle")&&!q("v060RegisterOverlay").open){
      q("v060RegTitle").textContent=tx("registerTitle");q("v060RegIntro").textContent=tx("registerIntro");q("v060RegPrivacy").textContent=tx("privacy");
      q("v060EmailLabel").textContent=tx("email");q("v060SendCode").textContent=tx("sendCode");q("v060OtpLabel").textContent=tx("otp");
      q("v060VerifyCode").textContent=tx("verify");q("v060RegClose").textContent=tx("close");
    }
    if(q("v060CommentTitle")){
      q("v060CommentTitle").textContent=tx("commentTitle");q("v060CommentPersonaLabel").textContent=tx("commentPersona");
      q("v060CommentTextLabel").textContent=tx("commentText");q("v060CommentSubmit").textContent=tx("submit");q("v060CommentClose").textContent=tx("close");
    }
    refreshGate();refreshConsentText();
  }

  async function boot(){
    ensureBaseline();
    extendComments();
    mount();
    refreshConsentText();
    arena.db=await waitForDb();
    try{
      if(!arena.db?.configured)throw new Error("Missing Arena configuration");
      const user=await arena.db.getUser();
      if(!user?.id||typeof user.is_anonymous!=="boolean")throw new Error("Missing player session");
      arena.account=user;
      arena.permanent=!user.is_anonymous;
      if(arena.permanent){
        let accountName=user.user_metadata?.lbc_nickname||"";
        if(!window.LBCIdentity.validName(accountName)){
          try{accountName=await arena.db.savedNickname(user.id);}catch{}
        }
        const original=nick();
        const restored=window.LBCIdentity.validName(accountName)?accountName:original;
        window.LBCIdentity.restore(restored,knownCountry(user)?user.user_metadata.lbc_country_code:"");
      }else window.LBCIdentity.resetChoice();
      arena.accountLoaded=true;
      window.LBCPi39?.refresh();
      refreshGate();
      if(!q("name").disabled)q("start").disabled=false;
      if(incomplete()||needsRegistration())openRegisterModal();
      window.addEventListener("storage",e=>{
        if(e.key!=="lbc-completed-games"||arena.permanent)return;
        refreshGate();
        if(needsRegistration()&&!arena.active&&!q("name").disabled)openRegisterModal();
      });
      void loadCommunity();
    }catch(e){
      arena.accountError=word("Računa ni bilo mogoče preveriti. Preveri povezavo in osveži stran.",
        "Account check failed. Check your connection and reload.");
      refreshGate();
      setArenaStatus(arena.accountError,"bad");
    }

    q("lang")?.addEventListener("change",()=>{setTimeout(()=>{translateV060();loadCommunity();if(arena.match){renderArena();renderFinal();}},0)});

    window.addEventListener("beforeunload",()=>{
      if(arena.matchId && arena.myTurn && arena.match?.status==="playing") switchBook.publish(arena.matchId,{
        seat:arena.user?.seat,changes:s.switches,nickname:nick(),roundNumber:arena.match?.current_round||1,
        openNumbers:[...document.querySelectorAll("#tiles .tile.open")].map(x=>+x.textContent),
        diceValues:q("dice")?.children.length?arena.lastDice:[],target:null,roundScore:+q("score")?.textContent||0,totalScore:+q("total")?.textContent||0,message:""
      }).catch(()=>{});
    });
  }

  window.addEventListener("load",boot,{once:true});
  // One finished tournament uses one guest game. Never use Solo's score here.
  function completedTournament(key){
    try{
    const countedKey="lbc-t36-counted";
    let past=[];
    try{past=JSON.parse(localStorage.getItem(countedKey)||"[]")}catch{}
    if(!key||!Array.isArray(past)||past.includes(key))return;
    localStorage.setItem(countedKey,JSON.stringify([...past.slice(-127),key]));
    localStorage.setItem("lbc-completed-games",String(rawCompleted()+1));
    void syncProfileCount().catch(()=>{});
    }catch{ /* Local storage may be unavailable. Still show the results. */ }
  }
  window.LBCArenaV060={version:V,arena,accountReady,completedMatch,completedTournament,readyForNext,openRegister:openRegisterModal,openCommunity:openCommunityModal};
})();
