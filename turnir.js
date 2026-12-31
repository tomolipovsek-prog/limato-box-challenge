/* LiMATO Box Challenge 0.6.39 • Shared identity for play, results and the draw. */
(() => {
"use strict";
function locale39() {
  return document.getElementById("lang")?.value || document.documentElement.lang || "sl";
}
function country39(raw) {
  const code=String(raw || "").toUpperCase();
  const label=window.LBCIdentity?.displayName?.(code);
  if(label) return label;
  if(/^[A-Z]{2}$/.test(code)){
    try {
      const native=new Intl.DisplayNames([locale39()],{type:"region",fallback:"none"}).of(code);
      if(native) return native;
    } catch {}
  }
  return code || (locale39()==="sl" ? "Država ni znana" : "Country unknown");
}
function person39(p,cls,esc){
  const c=String(p.country||"").toUpperCase(), i=window.LBCIdentity?.codes?.indexOf(c)??-1;
  const name=esc(p.name), country=esc(country39(c));
  const flag=i<0 ? '<span aria-hidden="true" class="t36unknown">◎</span>' :
    '<span class="v0622-flag" aria-hidden="true" title="'+country+'" style="background-position:-'+i%16*32+'px -'+Math.floor(i/16)*24+'px"></span>';
  return '<span class="'+cls+' tperson39">'+flag+
    '<span class="tnick39"><bdi class="tname39" title="'+name+'">'+name+'</bdi>'+
    (window.LBCPi39?.badge('tournament',p.id)||"")+'</span>'+
    '<span class="tland39" lang="'+esc(locale39())+'" title="'+country+'"><bdi>'+country+'</bdi></span></span>';
}

// Measure before the bracket zoom transform. Only a name wider than its cell
// needs fitting. Leave the score, flag and nickname at their normal sizes.
const queued39=new Set();
let frame39=0;
function fit39(root){
  if(!root) return;
  queued39.add(root);
  if(frame39) return;
  frame39=requestAnimationFrame(()=>{
    frame39=0;
    const edits=[];
    for(const host of queued39){
      if(!host.isConnected || host.hidden)continue;
      for(const row of host.querySelectorAll(".tland39,.pi39land")){
        const text=row.firstElementChild, available=row.clientWidth, natural=text.offsetWidth;
        if(!available||!natural)continue;
        const scale=natural<=available?"":"scaleX("+((available-1)/natural).toFixed(4)+")";
        if(text.style.transform!==scale) edits.push([text,scale]);
      }
    }
    queued39.clear();
    for(const [text,scale] of edits) text.style.transform=scale;
  });
}
function fitArena(){fit39(document.getElementById("arenaPanel"))}
function refit39(){fit39(document.getElementById("t36"));fitArena()}
document.addEventListener("toggle",e=>{if(e.target.open&&e.target.closest("#arenaPanel"))fitArena()},true);
window.addEventListener("resize",refit39,{passive:true});
document.fonts?.ready.then(refit39);
document.fonts?.addEventListener?.("loadingdone",refit39);


function coin39(){
  const title=locale39()==="sl"?"Povečaj LiMATO slot":"Enlarge LiMATO slot";
  return '<button type="button" class="tslot39" aria-haspopup="dialog" title="'+title+'" aria-label="'+title+'"><i class="tginko38" aria-hidden="true"></i></button>';
}
function showSlot39(){
  let popup=document.getElementById("tSlotView39");
  if(!popup){
    popup=document.createElement("dialog");
    popup.id="tSlotView39";
    popup.setAttribute("aria-label","LiMATO");
    popup.innerHTML='<i class="tginko38" aria-hidden="true"></i><button type="button" autofocus></button>';
    document.body.append(popup);
    popup.addEventListener("click",()=>popup.close());
  }
  popup.lastElementChild.textContent=locale39()==="sl"?"Zapri":"Close";
  if(!popup.open)popup.showModal();
}


/* LiMATO π. Online balances come only from the authenticated read-only RPCs.
 * Training is a separate local record, never uploaded. */
(() => {
"use strict";
const q=id=>document.getElementById(id);
const sl=()=>q("lang")?.value==="sl", t=(s,e)=>sl()?s:e;
const fmt=n=>Number.isFinite(n)?n.toFixed(2).replace(".",sl()?",":".").replace("-","−"):"…";
const score=(w,l)=>(5+314*(w-l))/100;
const me=()=>window.LBCArenaV060?.arena?.account?.id||"";
const db=()=>window.LBCArenaDB;
let personal=null, user="", unavailable=false, serial=0, practice=false, tournament=null, refreshing=false;
const group=()=>({id:"",sig:"",map:{},own:0,version:0,fail:false,waiting:false,again:false,stamp:0});
const views={arena:group(),tournament:group()};
function tone(n){return !Number.isFinite(n)?"":n<0?"negative":n>.05?"positive":"base"}
function badge(kind,id){
  if(!Number.isInteger(id)||id<1)return "";
  const rec=views[kind],value=rec.map[id];
  return '<span class="pi39-field" data-seat="'+id+'" data-kind="'+kind+'" data-tone="'+tone(value)+
    '" title="'+t("Rating igralca","Player rating")+'">π '+(rec.fail&&!Number.isFinite(value)?"–":fmt(value))+'</span>';
}
function paintField(kind){
  const rec=views[kind];
  document.querySelectorAll('.pi39-field[data-kind="'+kind+'"]').forEach(el=>{
    const v=rec.map[el.dataset.seat], str="π "+(rec.fail&&!Number.isFinite(v)?"–":fmt(v));
    if(el.textContent!==str)el.textContent=str;
    if(el.dataset.tone!==tone(v))el.dataset.tone=tone(v);
  });
  refit39();
}
const cache=new Map();
const localKey=()=>"lbc-practice-39-"+(me()||"guest");
function training(){
  const key=localKey();
  try{
    const v=JSON.parse(localStorage.getItem(key));
    if(v&&Number.isSafeInteger(v.wins)&&Number.isSafeInteger(v.losses)&&v.wins>=0&&v.losses>=0&&typeof v.runs==="object"&&v.runs)return v;
  }catch{}
  return cache.get(key)||{wins:0,losses:0,runs:{}};
}
function writeLocal(v){
  const k=localKey();
  cache.set(k,v);
  try{localStorage.setItem(k,JSON.stringify(v))}catch{}
}
function localMatch(human,ai){
  if(!Number.isFinite(human)||!Number.isFinite(ai)||human===ai)return;
  const v=training();
  if(human<ai)v.wins++;else v.losses++;
  writeLocal(v); paint();
}
function practiceBadge(target,id,value){
  if(!q(target))return;
  let node=q(id);
  if(!node){
    node=document.createElement("span");
    node.id=id;
    node.className="pi39-field";
    q(target).after(node);
  }
  node.title=t("Rating treninga","Practice rating");
  node.textContent="π "+fmt(value);
  node.dataset.tone=tone(value);
}
function practiceDisplay(l){
  if(q("playMode")?.value!=="ai")return;
  practiceBadge("aiHumanName","pi39Practice",score(l.wins,l.losses));
  const decided=!!q("aiVerdict")?.textContent?.trim();
  const d=decided?Math.sign(Number(q("aiHumanTotal")?.textContent)-Number(q("aiOpponentTotal")?.textContent)):0;
  practiceBadge("aiOpponentName","pi39Computer",score(d>0?1:0,d<0?1:0));
}
function localDraw(data,run){
  const record=training(),field={},id=data.me;
  let count=0;
  for(const p of data.players)field[p.id]=5;
  for(const m of data.matches){
    if(m.bye||!m.win||!m.a||!m.b)continue;
    const loss=m.a===m.win?m.b:m.a;
    field[m.win]+=314;field[loss]-=314;
    if((m.a===id||m.b===id)&&++count>(record.runs[run]||0)){
      if(m.win===id)record.wins++;else record.losses++;
    }
  }
  if(count>(record.runs[run]||0)){record.runs[run]=count;writeLocal(record)}
  for(const k in field)field[k]/=100;
  field[id]=score(record.wins,record.losses);
  return field;
}
function paint(){
  const panel=q("pi39");
  if(!panel)return;
  const mode=q("playMode")?.value;
  const local=(mode==="tournament"&&practice)||mode==="ai";
  const l=training(),stat=local?l:personal;
  practiceDisplay(l);
  const points=local?score(l.wins,l.losses):stat?.rating;
  const flag=views[mode]?.fail;
  const active=mode==="tournament"?tournament:mode==="arena"?views.arena.id:null;
  panel.hidden=mode!=="arena"&&mode!=="tournament"&&mode!=="ai";
  const title=local?t("Trening","Practice"):t("Moj rating","My rating");
  const strip=q("pi39Strip");
  if(strip){
    strip.hidden=panel.hidden||!Number.isFinite(points);
    strip.dataset.tone=tone(points);
    strip.textContent="π "+fmt(points);
    strip.title=title;
  }
  const val=(num)=>num==null?"–":num;
  const line=(name,w,l)=>'<tr><th scope="row">'+name+'</th><td>'+val(w)+'</td><td>'+val(l)+'</td></tr>';
  const labels=q("pi39brief");
  labels.innerHTML='<span class="pi39-main"><b>π</b> '+title+' <strong data-tone="'+tone(points)+'">'+
    (unavailable&&!local&&points==null?"–":fmt(points))+'</strong></span><span class="pi39-wl">'+
    t("Zmage","Wins")+' <b>'+val(stat?.wins)+'</b><i>·</i>'+t("Porazi","Losses")+' <b>'+val(stat?.losses)+'</b></span>'+
    ((!local&&(unavailable||flag))?'<span class="pi39warn">'+t("Preveri povezavo","Check connection")+'</span>':'');
  q("pi39rows").innerHTML='<table><thead><tr><th>'+t("Spletni rating","Online rating")+' π '+(unavailable&&!personal?"–":fmt(personal?.rating))+'</th><th>'+t("Zmage","Wins")+'</th><th>'+t("Porazi","Losses")+'</th></tr></thead><tbody>'+
    line(t("Arena","Arena"),personal?.arena_wins,personal?.arena_losses)+
    line(t("Turnirski dvoboji","Tournament duels"),personal?.tournament_wins,personal?.tournament_losses)+
    line(t("Skupaj na spletu","Online total"),personal?.wins,personal?.losses)+
    line(t("Trening","Practice")+" · π "+fmt(score(l.wins,l.losses)),l.wins,l.losses)+'</tbody></table>';
  q("pi39how").innerHTML=t(
    "<b>Od 28. 12. 2026</b> · Začetni rating je 0,05. Za vsako zmago dobiš 3,14 točke, za vsak poraz jih izgubiš 3,14. Rating lahko pade pod ničlo. V Areni je prvo mesto zmaga, tudi če si ga deliš. Vse nižje uvrstitve štejejo za poraz. Na turnirju šteje vsak odločen dvoboj, tudi predaja. Prost prehod ne šteje.",
    "<b>From 28 Dec 2026</b> · Start at 0.05. Each win adds 3.14 and each loss subtracts 3.14. Ratings can go below zero. First place in the Arena, including shared first, counts as a win. Other places count as losses. Every decided tournament duel counts, including forfeits. Byes do not count.")+
    '<p>'+t("Rating ob imenu vidijo soigralci. Računalniški igralci začnejo vsak dogodek z 0,05. Trening in način Proti AI se beležita ločeno od spleta na tej napravi. Točke in sloti so brez denarne vrednosti.",
    "Participants see your rating next to your name. Computer players start each event at 0.05. Practice and AI Challenge are kept separate from online results on this device. Points and slots have no cash value.")+'</p>';
  const note=q("pi39issue");
  note.hidden=!unavailable&&(!flag||!active);
  note.textContent=t("Spletnega ratinga ni bilo mogoče osvežiti. Preveri povezavo in namestitev posodobitve Supabase v0.6.39.",
                     "Online ratings could not be refreshed. Check your connection and the Supabase v0.6.39 update.");
  q("pi39again").textContent=t("Osveži rating","Refresh rating");
  q("pi39again").disabled=refreshing;
}
async function personalRead(){
  const id=me(),db39=db();
  if(!id||!db39?.rating39||window.LBCT36Preview)return;
  const epoch=++serial;
  if(id!==user){user=id;personal=null;unavailable=false}
  refreshing=true;
  try{
    const r=await db39.rating39(id);
    if(epoch!==serial||id!==me())return;
    if(!r||!["rating","wins","losses","tournament_wins","tournament_losses","arena_wins","arena_losses"].every(k=>Number.isFinite(r[k])))throw Error();
    personal=r;unavailable=false;
  }catch{
    if(epoch===serial)unavailable=true;
  }finally{
    if(epoch===serial){refreshing=false;paint()}
  }
}
async function pull(kind,rec){
  if(!rec.id||rec.practice||!db()?.field39||!me())return;
  if(rec.waiting){rec.again=true;return}
  rec.waiting=true;rec.stamp=Date.now();
  const version=rec.version;
  try{
    const data=await db().field39(kind,rec.id,me());
    if(!data||Array.isArray(data)||typeof data!=="object"||!Object.keys(data).length||!Object.values(data).every(Number.isFinite))throw Error();
    if(views[kind]===rec&&rec.version===version){rec.map=data;rec.fail=false}
  }catch{
    if(views[kind]===rec&&rec.version===version){rec.map={};rec.fail=true}
  }finally{
    rec.waiting=false;
    if(views[kind]===rec){
      if(rec.again){rec.again=false;pull(kind,rec)}
      else {paintField(kind);paint()}
    }
  }
}
function sync(kind,id,sig){
  let r=views[kind];
  if(r.id!==id){r=views[kind]=group();r.id=id}
  if(r.sig===sig){if(r.fail&&!r.waiting&&Date.now()-r.stamp>15000)pull(kind,r);return}
  r.sig=sig;r.version++;
  pull(kind,r);
}
function tour(data,demo,run,ownChanged){
  tournament=data.code;practice=demo;
  if(demo){
    const v=views.tournament;
    const sig=run+":"+data.matches.filter(m=>m.win&&!m.bye).length;
    if(!v.practice||v.sig!==sig){
      const r=views.tournament=group();r.id="DEMO";r.sig=sig;r.practice=true;
      r.map=localDraw(data,run);paintField("tournament");paint();
    }
    return;
  }
  const done=data.matches.filter(m=>m.win&&!m.bye).length;
  const sig=data.status+":"+done+":"+data.players.map(p=>p.id).join(",");
  const changed=views.tournament.id!==data.code;
  sync("tournament",data.code,sig);
  if(ownChanged||changed)personalRead();
  if(changed)paint();
}
function arena(id,status){
  const changed=views.arena.id!==id||views.arena.sig!==status;
  sync("arena",id,status);
  if(changed&&status==="finished")personalRead();
}
function clear(kind){
  views[kind]=group();
  if(kind==="tournament"){practice=false;tournament=null}
  paint();
}
function refresh(){
  personalRead();
  const kind=q("playMode")?.value;
  if(views[kind])pull(kind,views[kind]);
}
function activate(){
  const panel=q("pi39");
  if(!panel)return;
  q("pi39again").addEventListener("click",refresh);
  if(q("aiVerdict"))new MutationObserver(()=>practiceDisplay(training())).observe(q("aiVerdict"),{childList:true});
  q("playMode")?.addEventListener("change",()=>{paint();if(!personal&&!refreshing)personalRead()});
  q("lang").addEventListener("change",()=>{paint();paintField("arena");paintField("tournament")});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!panel.hidden)refresh()});
  window.addEventListener("online",refresh);
  paint();
  if(me()&&!refreshing&&!personal)refresh();
}
window.LBCPi39=Object.freeze({badge,arena,tour,clear,refresh,localMatch,fitArena});
if(document.readyState==="complete")activate();else window.addEventListener("load",activate,{once:true});
})();

/* LiMATO Box Challenge • local tournament. No accounts, networking or storage. */
(() => {
  "use strict";

  const startDice = {9:2, 12:2, 15:3, 18:4};
  const penalties = [0, 2, 5, 9];
  const sum = a => a.reduce((n, v) => n + v, 0);
  const randomInt = max => Math.floor(Math.random() * max);
  const rollDie = () => 1 + randomInt(6);

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; --i) {
      const j = randomInt(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // Draw one nickname per country before reusing a country in large fields.
  const roster = [
    "SI Zala Žiga Neža Rok", "AT Fiona Lenz Anja Felix", "HR Vedran Petra Dario Ema",
    "IT Bianca Davide Chiara Flavio", "HU Bence Réka Zoltán Ildikó", "BA Lejla Adnan Ena Mirza",
    "RS Teodora Miloš Jovana Lazar", "ME Vuk Milica Danilo Anđela", "AL Drita Luan Besa Arben",
    "MK Biljana Goran Elena Dejan", "GR Nikos Eleni Yannis Sofia", "BG Iva Kaloyan Yana Boris",
    "RO Sorin Ioana Radu Alina", "CZ Šimon Klára Jakub Tereza", "SK Zuzana Matej Lenka Marek",
    "PL Piotr Alicja Oskar Zofia", "DE Lukas Greta Jan Freya", "CH Urs Lara Remo Noemi",
    "FR Lucille Maël Zoé Théo", "BE Jelle Elise Koen Amélie", "NL Bram Sanne Daan Femke",
    "GB Arthur Esme Owen Poppy", "IE Orla Cian Niamh Darragh", "ES Inés Jorge Alba Iker",
    "PT Tiago Inês Vasco Filipa", "IS Björn Ásta Einar Embla", "NO Sigrid Olav Ingrid Mikkel",
    "SE Alva Nils Ebba Gustav", "DK Mads Signe Kasper Ida", "FI Aino Eero Saara Onni",
    "EE Liis Tõnis Maarja Rasmus", "LV Māra Jānis Līga Edgars", "LT Milda Jonas Rūta Mantas",
    "UA Olena Taras Oksana Danylo", "GE Nino Levan Tamar Giorgi", "TR Elif Kerem İpek Burak",
    "MA Salma Amine Asma Rayan", "EG Tarek Farah Mostafa Hana", "TN Youssef Rim Kais Ines",
    "GH Kofi Akosua Kwame Abena", "NG Adaeze Tunde Chioma Emeka", "SN Awa Idrissa Aminata Ibra",
    "KE Zuri Otieno Wanjiku Kamau", "ZA Sipho Lerato Thabo Zola", "ET Selam Dawit Tigist Abebe",
    "JO Omar Lina Zaid Reem", "AE Mariam Hamad Dana Khalid", "IN Arjun Priya Vikram Ananya",
    "PK Ayesha Bilal Hina Saad", "BD Rafi Nusrat Tanvir Rupa", "NP Sita Nabin Asha Rajan",
    "KZ Aigerim Timur Aida Askar", "CN Mei Wei Xinyi Hao", "JP Ren Yui Haruto Aoi",
    "KR Jisoo Minho Haeun Jiho", "TH Mali Niran Pim Chai", "VN Linh Minh Thảo Huy",
    "PH Tala Paolo Ligaya Carlo", "ID Putri Adi Sari Bima", "MY Amir Aina Azlan Nur",
    "AU Ruby Lachlan Matilda Flynn", "NZ Maia Wiremu Isla Kauri", "FJ Mere Jone Litia Pita",
    "CA Noah Élodie Liam Avery", "US Hazel Mason Riley Wyatt", "MX Ximena Diego Luz Emilio",
    "CR Andrés Marisol Esteban Jimena", "JM Shanice Devon Imani Andre", "CO Camila Simón Daniela Juan",
    "PE Valeria Luis Lucía Miguel", "BR Caio Luana João Beatriz", "CL Tomás Antonia Benja Paz",
    "AR Mateo Alma Facundo Malena", "UY Agustina Bruno Martina Joaquín"
  ];

  function field(name, country, size) {
    const players = [{id:1, name, country}];
    const used = new Set([name.toLowerCase()]);
    const pools = roster.map(row => {
      const [code, ...names] = row.split(" ");
      return {code, names:shuffle(names)};
    });
    for (let pass = 0; pass < 4; ++pass) {
      for (const pool of shuffle(pools)) {
        let nick = pool.names.pop();
        while (nick && used.has(nick.toLowerCase())) nick = pool.names.pop();
        if (!nick) continue;
        players.push({id:players.length + 1, name:nick, country:pool.code, bot:true, ai:true});
        used.add(nick.toLowerCase());
        if (players.length === size) return players;
      }
    }
    throw new Error("size");
  }

  // One bit per tile. Enumerate only subsets worth 24 or less, once. This
  // keeps even seven rounds for 256 entrants independent of the UI timers.
  const moves = Array.from({length:25}, () => []);
  function listMoves(next, total, mask) {
    for (let n = next; n <= 18 && total + n <= 24; ++n) {
      const selected = mask | (1 << (n - 1));
      moves[total + n].push(selected);
      listMoves(n + 1, total + n, selected);
    }
  }
  listMoves(1, 0, 0);
  const toMask = tiles => tiles.reduce((mask, n) => mask | (1 << (n - 1)), 0);

  // The bit at position t is set iff t can be made from distinct open tiles.
  function possible(mask) {
    let totals = 1;
    while (mask) {
      const tile = 32 - Math.clz32(mask & -mask);
      totals |= totals << tile;
      mask &= mask - 1;
    }
    return totals;
  }

  // Estimate how many points the next throw can clear, counting misses as 0.
  const odds = [new Float64Array(25)];
  odds[0][0] = 1;
  for (let d = 1; d <= 4; ++d) {
    const p = new Float64Array(25);
    for (let t = d; t <= d * 6; ++t) {
      for (let n = 1; n <= 6 && n <= t; ++n) p[t] += odds[d-1][t-n] / 6;
    }
    odds.push(p);
  }
  function expected(totals, dice) {
    let gain = 0;
    for (let n = dice; n <= 6 * dice; ++n) {
      if (totals & (1 << n)) gain += odds[dice][n] * n;
    }
    return gain;
  }

  function draw(players) {
    const n = 2 ** Math.ceil(Math.log2(players.length));
    const seeds = shuffle(players.map(p => p.id));
    const matches = [];
    // Shuffle the entrants uniformly. Space round-one byes across the tree,
    // with an independent random starting position and no empty pairings.
    const pairs = n / 2, byes = n - players.length, offset = randomInt(pairs);
    for (let r = 1, count = pairs; count; ++r, count >>= 1) {
      for (let slot = 1; slot <= count; ++slot) {
        const bye = r === 1 && (slot * byes + offset) % pairs < byes;
        const a = r === 1 ? seeds.pop() : null;
        const b = r === 1 && !bye ? seeds.pop() : null;
        matches.push({r, slot, a, b, win:bye ? a : null, bye,
          sa:[], sb:[], ca:[], cb:[], forfeit:null, tie:false, draws:[], opener:null,
          draw_until:null, actor:null, deadline:null, timeouts:[]});
      }
    }
    return matches;
  }

  // The draw and AI streams belong to their own pair. The number of UI
  // polls (or a reload) cannot change another table's dice or its pace.
  const seconds = {9:40,12:45,15:50,18:60};
  const iso = ms => new Date(ms).toISOString();
  const seats = m => m.sa.length + m.sb.length;
  const has = (m,id) => m.a===id || m.b===id;
  function stream(state, index, step) {
    let x = (state.seed ^ Math.imul(index+1, 0x85ebca6b) ^ Math.imul(step+1, 0xc2b2ae35)) >>> 0;
    return () => {
      x = (x + 0x6d2b79f5) >>> 0;
      let y = Math.imul(x ^ (x >>> 15), 1|x);
      y ^= y + Math.imul(y ^ (y >>> 7), 61|y);
      return ((y ^ (y >>> 14)) >>> 0) / 4294967296;
    };
  }
  function decide(state,index,m) {
    const diff = sum(m.sa)-sum(m.sb) || sum(m.ca)-sum(m.cb);
    m.tie = diff === 0;
    m.win = (diff || stream(state,index,16)() - .5) < 0 ? m.a : m.b;
  }
  function allowance(state,m) {
    return 1000*(seconds[state.box]-(m.actor===state.me?state.cut:0));
  }
  function drawOrder(state,index,m,at) {
    const rnd = stream(state,index,0);
    const die = () => 1 + Math.floor(rnd()*6);
    let diff;
    do {
      const row=[die(),die(),die(),die()];
      m.draws.push(row);
      diff=row[0]+row[1]-row[2]-row[3];
    } while (diff===0);
    m.opener = m.actor = diff<0 ? m.a : m.b;
    const start = at+1000*Math.min(14,8+2*(m.draws.length-1));
    m.draw_until = iso(start);
    m.deadline = iso(start+allowance(state,m));
  }

  function newBoard(state,m) {
    const round = 1+Math.floor(seats(m)/2);
    return {
      id:m.actor, r:m.r, slot:m.slot, round, rev:(m.r-1)*1000+(round-1)*100+1,
      open:Array.from({length:state.box}, (_, i) => i + 1),
      dice:startDice[state.box], changes:0, rolled:[], deadline:m.deadline
    };
  }

  // Decisions are made from the bot's own open tiles and current dice.
  // Keep the upcoming animation in the local save, outside the bracket.
  // Only moves whose timestamps have elapsed are applied to the live board.
  function botPlan(state,index,m) {
    const box=state.box, seat=m.actor;
    const rnd=stream(state,index,1+seats(m));
    const board=newBoard(state,m);
    const margin=(seat%7)*.19;
    const weight=.06+(seat%5)*.04;
    const full=(1<<box)-1;
    const events=[];
    let open=full,dice=board.dice,changes=0,turns=0,elapsed=0;
    function event(action,delay,value) {
      elapsed += delay;
      events.push({action,at:elapsed,value});
    }
    while(open) {
      if(open!==full && changes<3) {
        const sums=possible(open);
        const gain=expected(sums,dice);
        if(gain<3.5*dice*.85) {
          let choice=dice,best=gain+penalties[changes+1]-penalties[changes]+margin;
          for(let d=1;d<=4;++d) {
            const value=expected(sums,d);
            if(value>best){best=value;choice=d;}
          }
          if(choice!==dice) {
            ++changes;
            dice=choice;
            event("switch",650+rnd()*800,dice);
          }
        }
      }
      ++turns;
      const rolled=Array.from({length:dice},()=>1+Math.floor(rnd()*6));
      const target=sum(rolled);
      event("roll",1000+rnd()*850,rolled);
      let move=0,best=-1;
      for(const pick of moves[target]) {
        if((pick&open)!==pick) continue;
        const high=32-Math.clz32(pick);
        const value=expected(possible(open^pick),dice)+high*weight;
        if(value>best || (value===best && pick>move)){move=pick;best=value;}
      }
      if(!move) break;
      open^=move;
      event("close",1450+rnd()*1200,move);
    }
    event("end",1100+rnd()*850,null);
    const budget=seconds[box]*1000;
    const style=.91+(seat%9)*.022;
    const pace=(4900+turns*2970+changes*980)*style*(.81+.38*rnd());
    const duration=Math.min(budget-900-rnd()*1900,Math.max(12000+rnd()*4000,pace));
    const start=Date.parse(m.deadline)-budget;
    for(const ev of events) ev.at=start+Math.round(ev.at*duration/elapsed);
    return {board,events};
  }

  function finish(state,index,m,at) {
    state.ended[index]=at;
    state.plans[index]=null;
    m.actor=null;
    m.deadline=null;
    if(has(m,state.me)) state.board=null;
    if(index===state.matches.length-1) state.status="done";
  }
  function finishTurn(state,index,m,b,at,timeout=false) {
    const side = m.actor===m.a?"a":"b";
    if(timeout) m.timeouts.push(1+seats(m));
    m["s"+side].push(sum(b.open)+penalties[b.changes]);
    m["c"+side].push(b.changes);
    state.plans[index]=null;
    if(m.actor===state.me) state.board=null;
    if(seats(m)===2*state.rounds) {
      decide(state,index,m);
      finish(state,index,m,at);
      return;
    }
    m.actor=m.actor===m.a?m.b:m.a;
    m.deadline=iso(at+allowance(state,m));
  }

  function botStep(state,index,m,now) {
    const plan=state.plans[index] ?? (state.plans[index]=botPlan(state,index,m));
    const b=plan.board;
    while(plan.events.length && plan.events[0].at<=now) {
      const ev=plan.events.shift();
      ++b.rev;
      if(ev.action==="end") {
        finishTurn(state,index,m,b,ev.at);
        return true;
      }
      if(ev.action==="roll") b.rolled=ev.value;
      if(ev.action==="close") {
        b.open=b.open.filter(n=>!(ev.value & (1<<(n-1))));
        b.rolled=[];
      }
      if(ev.action==="switch") { b.dice=ev.value; ++b.changes; }
    }
    return false;
  }

  // Earlier stages are always ahead of their parents in matches. Use the
  // exact completion times of both feeders when advancing after a pause.
  function sync(state,now) {
    const count=state.matches.length+1;
    for(let i=0;i<state.matches.length;++i) {
      const m=state.matches[i];
      if(m.win) continue;
      let ready=state.created;
      if(m.r>1 && !m.opener) {
        const offset=count-(count>>(m.r-2))+(m.slot-1)*2;
        m.a=state.matches[offset].win;
        m.b=state.matches[offset+1].win;
        if(!m.a || !m.b) continue;
        ready=Math.max(state.ended[offset],state.ended[offset+1]);
      }
      if(state.withdrawn && has(m,state.withdrawn)) {
        m.forfeit=state.withdrawn;
        m.win=m.a===m.forfeit?m.b:m.a;
        finish(state,i,m,Math.max(ready,state.leftAt));
        continue;
      }
      if(!m.opener) drawOrder(state,i,m,ready);
      if(now<Date.parse(m.draw_until)) continue;
      while(!m.win) {
        if(m.actor===state.me) {
          const b=state.board ?? (state.board=newBoard(state,m));
          const end=Date.parse(b.deadline);
          if(now<end) break;
          finishTurn(state,i,m,b,end,true);
        } else if(!botStep(state,i,m,now)) break;
      }
    }
  }

  function present(state,now,requested) {
    state.serverNow=iso(now);
    state.watch=null;
    if(state.board || state.status!=="playing") return state;
    const mine=state.matches.findIndex(m=>!m.win && m.a && m.b && has(m,state.me));
    let i=mine;
    if(i<0) {
      if(requested) i=state.matches.findIndex((m,j)=>m.r===requested.r && m.slot===requested.slot && state.plans[j]);
      if(i<0) i=state.plans.findIndex(Boolean);
    }
    if(i>=0 && state.plans[i]) state.watch={...state.plans[i].board};
    return state;
  }

  function create(args,now) {
    const size=Number(args.size),box=Number(args.box),rounds=Number(args.rounds);
    const name=String(args.name||"").trim().replace(/\s+/g," ");
    const country=String(args.country||"").toUpperCase();
    if(!Number.isInteger(size)||size<4||size>256||!startDice[box]||
      ![3,5,7].includes(rounds)||[...name].length<2||[...name].length>24||
      !/^[A-Z]{2}$/.test(country)||(window.LBCIdentity?.codes&&!window.LBCIdentity.codes.includes(country))) {
      throw new Error("LBC_INVALID");
    }
    const players=field(name,country,size);
    const matches=draw(players);
    const cut=Number.isInteger(args.cut)?Math.min(5,Math.max(0,args.cut)):0;
    const state={code:"DEMO",status:"playing",paced:true,rules38:true,cut,me:1,host:1,size,box,rounds,
      seed:randomInt(4294967296),created:now,players,matches,board:null,lastRoll:[],
      plans:matches.map(()=>null),ended:matches.map(m=>m.win?now:null)};
    sync(state,now);
    return present(state,now,args.watch);
  }

  function move(state,action,args,now) {
    const b=state.board;
    const i=state.matches.findIndex(m=>m.r===b.r && m.slot===b.slot);
    const m=state.matches[i];
    ++b.rev;
    if(action==="switch") {
      const d=args.dice;
      if(b.rolled.length || b.changes>=3 || ![1,2,3,4].includes(d) || d===b.dice) throw new Error("LBC_MOVE");
      b.dice=d; ++b.changes;
    } else if(action==="roll") {
      if(b.rolled.length) throw new Error("LBC_MOVE");
      state.lastRoll=b.rolled=Array.from({length:b.dice},rollDie);
      if(!(possible(toMask(b.open))&(1<<sum(b.rolled)))) finishTurn(state,i,m,b,now);
    } else if(action==="close") {
      const tiles=args.tiles;
      if(!b.rolled.length||!Array.isArray(tiles)||!tiles.length||new Set(tiles).size!==tiles.length||
          !tiles.every(n=>b.open.includes(n))||sum(tiles)!==sum(b.rolled)) throw new Error("LBC_MOVE");
      b.open=b.open.filter(n=>!tiles.includes(n));
      b.rolled=[];
      if(!b.open.length) finishTurn(state,i,m,b,now);
    } else throw new Error("LBC_INVALID");
  }

  // Preserve the prior snapshot for scoring notifications and allow JSON
  // persistence. Events already scheduled on a saved board are immutable.
  function copy(prev) {
    return {...prev,lastRoll:[],ended:prev.ended.slice(),
      board:prev.board && {...prev.board},
      matches:prev.matches.map(m=>m.win?m:{...m,draws:m.draws.slice(),sa:m.sa.slice(),sb:m.sb.slice(),
        ca:m.ca.slice(),cb:m.cb.slice(),timeouts:m.timeouts.slice()}),
      plans:prev.plans.map(p=>p && {board:{...p.board},events:p.events.slice()})};
  }

  function act(previous,action,args={}) {
    if(action==="create") return create(args,Date.now());
    if(!previous||previous.code!=="DEMO"||!previous.paced||args.code!==previous.code) throw new Error("LBC_NOT_FOUND");
    if(previous.status!=="playing" && action!=="get") throw new Error("LBC_CLOSED");
    if(!["get","leave","roll","switch","close"].includes(action)) throw new Error("LBC_INVALID");
    const now=Math.max(Date.now(),Date.parse(previous.serverNow));
    const state=copy(previous);
    sync(state,now);
    if(action==="leave") {
      if(state.status==="playing" && state.matches.some(m=>!m.win && has(m,state.me))) {
        state.withdrawn=state.me;
        state.leftAt=now;
        sync(state,now);
      }
    } else if(action!=="get") {
      if(!previous.board || args.rev!==previous.board.rev) throw new Error("LBC_STALE");
      // A late click records the timeout but may never affect another turn.
      if(state.board && state.board.rev===args.rev) {
        move(state,action,args,now);
        sync(state,now);
      }
    }
    return present(state,now,args.watch);
  }

  window.LBCTournamentDemo=Object.freeze({act});
})();

;
/* LiMATO Box Challenge · tournament spectator view.
 * This module only displays the supplied results. It never advances a player,
 * breaks a tie, or writes any scores to a tournament. */
(() => {
  "use strict";
  const instances = new WeakMap();
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));
  const seq = n => Array.from({length:n}, (_,i) => i);
  const known = x => x != null && x !== "" && Number.isFinite(+x);
  const total = a => a.reduce((sum,n) => sum + (known(n) ? +n : 0), 0);
  const fee = n => [0,2,5,9][+n] ?? 0;
  const key = m => m.r + "-" + m.slot;
  const has = (m,id) => id != null && (m.a === id || m.b === id);
  const finished = m => m.win != null;
  const summary = a => a.some(known) ? total(a) : "–";
  const cup = '<svg class="t36cup" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 11H7c0 11 5 18 14 19m26-19h10c0 11-5 18-14 19M30 41v6l-7 6h18l-7-6v-6M19 58h26"/><path d="M16 6h32c0 21-4 35-16 35S16 27 16 6Z" fill="currentColor" fill-opacity=".12"/><path d="m32 13 2.4 6 6.4.4-5 4 1.6 6.3-5.4-3.5-5.4 3.5 1.6-6.3-5-4 6.4-.4Z" fill="currentColor" stroke="none"/></svg>';
  const svg = path => '<svg class="t36icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';

  const icons = {
    tree:svg("M3 3h6v6H3m0 6h6v6H3M9 6h7v12H9m7-6h5"),
    ranks:svg("M3 20v-9h6V4h6v10h6v6zM9 11v9m6-6v6"),
    games:svg("M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h4"),
    target:svg("M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z"),
    next:svg("m8 5 7 7-7 7"),
    back:svg("m16 5-7 7 7 7")
  };

  function player(p, fallback = "–") {
    if (!p) return '<span class="t36wait">' + esc(fallback) + '</span>';
    return person39(p,"t36user",esc);
  }

  // Every slot is present from the start.
  function model(state, lang) {
    const t = (sl,en) => lang === "sl" ? sl : en;
    const people = new Map((state.players || []).map(p => [p.id,p]));
    // The room limit can exceed the number of entrants actually seeded.
    const seeded = state.status === "playing" || state.status === "done";
    const entrants = (seeded && people.size) || +state.size || people.size;
    const depth = Math.ceil(Math.log2(Math.max(2,Math.min(256,entrants))));
    const size = 2 ** depth;
    const supplied = new Map((state.matches || []).map(m => [key(m),m]));
    const matches = new Map();
    const number = m => size - (size >> (m.r - 1)) + m.slot;
    const stage = r => [
      t("Finale","Final"), t("Polfinale","Semifinals"), t("Četrtfinale","Quarterfinals"),
      t("Osmina finala","Round of 16")
    ][depth-r] || t(r+". krog","Round of "+(size >> (r-1)));
    const get = (r,s) => matches.get(r+"-"+s);
    for (let r=1; r<=depth; r++) {
      for (let slot=1; slot<=(size >> r); slot++) {
        const data = supplied.get(r+"-"+slot);
        const m = {...data,r,slot};
        m.a = m.a ?? get(r-1,2*slot-1)?.win ?? null;
        m.b = m.b ?? get(r-1,2*slot)?.win ?? null;
        for (const field of ["sa","sb","ca","cb"]) if (!Array.isArray(m[field])) m[field] = [];
        m.ready = Boolean(data && m.a != null && m.b != null && !m.bye);
        m.playing = state.status === "playing" && m.ready && !finished(m) &&
          (state.paced || state.code !== "DEMO" || state.board?.r === r);
        matches.set(key(m),m);
      }
    }
    const all = Array.from(matches.values());
    const mine = all.filter(m => has(m,state.me));
    const own = mine.filter(m => m.ready || finished(m)).pop() || mine.at(-1);
    const latest = all.filter(m => m.playing).pop() || all.filter(finished).pop() || all[0];
    const champ = state.status === "done" ? people.get(get(depth,1).win) : null;
    const rounds = Math.min(20,Math.max(1,+state.rounds || 3));
    const rows = new Map(Array.from(people,([id,p]) => [id, {
      p, wins:0, played:0, count:0, score:0, switches:0, fees:0, zeros:0,
      rank:champ && id === champ.id ? 1 : null, slots:champ && id === champ.id ? 30 : 0
    }]));
    for (const m of all) for (const side of ["a","b"]) {
      const row = rows.get(m[side]);
      if (!row) continue;
      row.last = m;
      if (m.bye) continue;
      if (finished(m)) {
        row.played++;
        if (m.win === row.p.id) { row.wins++; row.slots += 10; }
        else row.rank = 1 + (size >> m.r);
      }
      const scores = m["s"+side], changes = m["c"+side];
      row.score += total(scores);
      row.count += scores.filter(known).length;
      row.zeros += scores.filter(n => known(n) && +n === 0).length;
      row.switches += total(changes);
      row.fees += total(changes.map(fee));
    }
    return {t,people,depth,size,matches,all,number,stage,get,own,latest,champ,rounds,rows,me:state.me,
      done:state.status === "done",cancelled:state.status === "cancelled"};
  }

  function result(v,m) {
    const t = v.t;
    if (m.bye) return t("Prost prehod","Bye");
    if (m.forfeit != null && m.tie) return t("Iztek časa · žreb","Timeout · draw");
    if (m.forfeit != null) return t("Predaja","Forfeit");
    if (finished(m)) return m.tie ? t("Žreb","Draw") : t("Končano","Complete");
    if (v.cancelled) return t("Prekinjeno","Cancelled");
    if (m.playing) return t("V živo","Live");
    return t("Čakanje","Pending");
  }

  function competitor(v,m,side) {
    const p = v.people.get(m[side]);
    const feeder = v.get(m.r-1,m.slot*2-(side === "a" ? 1 : 0));
    const label = m.bye ? v.t("Prosto","Bye") :
      feeder ? v.t("Zmagovalec","Winner")+" #"+v.number(feeder) : v.t("Čakanje","Pending");
    return player(p,label);
  }

  function card(v,m) {
    const row = side => {
      const won = finished(m) && m[side] === m.win;
      const score = m.forfeit != null && m.forfeit === m[side] ? v.t("P","F") : summary(m["s"+side]);
      return '<span class="t36line'+(won ? " t36won" : "")+'">'+competitor(v,m,side)+
        '<span class="t36score">'+(won ? "✓ " : "")+score+'</span></span>';
    };
    return '<button type="button" class="t36card'+(has(m,v.me) ? " t36own" : "")+
      '" data-game="'+key(m)+'"><span class="t36meta"><span>#'+v.number(m)+'</span>'+
      '<span'+(m.playing ? ' class="t36live"' : '')+'>'+result(v,m)+'</span></span>'+
      row("a")+row("b")+'</button>';
  }

  // A single map for every branch. Large draws meet in the middle.
  function mapGeometry(v){
    const {depth,size,get}=v, two=size>=16, step=262, h=128, pad=12, title=37;
    const cols=two?depth*2-1:depth+1, rows=two?size/4:size/2;
    const width=cols*step-26+2*pad,height=title+rows*h+10;
    const cells=new Map(), headers=[],edges=[];
    const x=i=>pad+i*step;
    const right=two?cols-1:depth;
    const slot=(r,s)=>{
      const n=size>>r, far=two&&n>1&&s>n/2;
      const col=far?right-r+1:r-1;
      const span=two&&n===1?rows:2**(r-1);
      const center=title+h*(span*((s-1)%(two&&n>1?n/2:n)+.5));
      return {x:x(col),y:center-59,far};
    };
    for(let i=0;i<cols;i++){
      const r=two&&i>=depth?cols-i:i+1;
      headers.push('<div class="t36heading" style="left:'+x(i)+'px">'+(r<=depth?v.stage(r):v.t("Prvak","Champion"))+'</div>');
    }
    for(const m of v.all){
      const p=slot(m.r,m.slot);
      cells.set(key(m),p);
      if(m.r<depth){
        const q=slot(m.r+1, Math.ceil(m.slot/2));
        const start=p.x+(p.far?0:236),end=q.x+(p.far?236:0);
        edges.push('M'+start+' '+(p.y+59)+' H'+(start+end)/2+' V'+(q.y+59)+' H'+end);
      }
    }
    const final=cells.get(depth+"-1");
    const award=two?{x:final.x,y:final.y+146}:{x:x(depth),y:final.y-6};
    edges.push(two?'M'+(final.x+118)+' '+(final.y+118)+' v28':'M'+(final.x+236)+' '+(final.y+59)+' h26');
    return {width,height,cells,headers,edges,award};
  }
  function mapAward(v){
    return cup+(v.champ?player(v.champ):'<span class="t36wait">'+v.t("Zmagovalec","Champion")+'</span>');
  }
  function mapProgress(v){
    const live=v.all.filter(m=>m.playing).length,done=v.all.filter(m=>finished(m)&&!m.bye).length;
    return '<span>'+v.t("Končano","Complete")+' <b>'+done+' / '+(v.people.size-1)+'</b></span>'+
      '<span class="t36live">'+v.t("V živo","Live")+' <b>'+live+'</b></span>';
  }
  function tree(v,ui) {
    const {t,depth}=v, geo=mapGeometry(v);
    ui.geo=geo;
    const position=p=>'style="left:'+p.x+'px;top:'+p.y+'px"';
    const control=(act,txt,label=txt)=>'<button type="button" data-map="'+act+'" aria-label="'+label+'" title="'+label+'">'+txt+'</button>';
    return '<div class="tmapbar"><div class="tmapstat">'+mapProgress(v)+'</div><div class="tmapgroup">'+
      control("out","−",t("Pomanjšaj","Zoom out"))+'<output class="tzoomvalue"></output>'+
      control("in","+",t("Povečaj","Zoom in"))+control("fit",t("Vse","Fit all"))+'</div><div class="tmapgroup">'+
      (v.own?control("own",icons.target+t("Moja tekma","My match"),t("Moja tekma","My match")):"")+
      control("final",t("Finale","Final"))+'</div></div>'+
      '<div class="tmapport" role="region" tabindex="0" aria-label="'+t("Celoten turnir","Full bracket")+'">'+
      '<div class="tmapsheet"><div class="tmapart" style="width:'+geo.width+'px;height:'+geo.height+'px">'+
      '<svg aria-hidden="true" width="'+geo.width+'" height="'+geo.height+'"><path stroke="#dbb375" stroke-width="1.8" vector-effect="non-scaling-stroke" fill="none" d="'+geo.edges.join(" ")+'"/></svg>'+
      geo.headers.join("")+v.all.map(m=>'<div class="tbox38" '+position(geo.cells.get(key(m)))+'>'+card(v,m)+'</div>').join("")+
      '<div class="t36award" '+position(geo.award)+'>'+mapAward(v)+'</div></div></div></div>'+
      '<p class="t36hint">'+t("Povečaj s + in premakni razpredelnico s prstom ali miško. Izberi dvoboj za rezultate rund.",
      "Zoom in with + and drag to move. Select a match to see each round.")+'</p>';
  }
  function attachMap(body,ui,v){
    const port=body.querySelector(".tmapport"),sheet=port.firstElementChild,art=sheet.firstElementChild;
    const {width:w,height:h,cells}=ui.geo, zoom=body.querySelector(".tzoomvalue");
    const cards=new Map([...art.querySelectorAll("[data-game]")].map(b=>[b.dataset.game,b.parentNode]));
    let scale=0,base=0,ox=0,oy=0,drag=null,squelch=false;
    const dim=()=>[port.clientWidth,port.clientHeight];
    function paint(z,point,anchor){
      const [W,H]=dim();if(!W||!H)return;
      const [ax,ay]=anchor||[W/2,H/2];
      const px=point?point[0]:(port.scrollLeft+ax-ox)/scale;
      const py=point?point[1]:(port.scrollTop+ay-oy)/scale;
      scale=Math.max(base,Math.min(2.4,z));
      ox=Math.max(0,(W-w*scale)/2);oy=Math.max(0,(H-h*scale)/2);
      sheet.style.width=Math.max(W,Math.ceil(w*scale))+"px";
      sheet.style.height=Math.max(H,Math.ceil(h*scale))+"px";
      art.style.transform="translate("+ox+"px,"+oy+"px) scale("+scale+")";
      port.scrollLeft=ox+px*scale-ax;port.scrollTop=oy+py*scale-ay;
      zoom.textContent=Math.round(100*scale)+"%";
      body.querySelector('[data-map="out"]').disabled=scale<=base+.0001;
      body.querySelector('[data-map="in"]').disabled=scale>=2.4;
      ui.scale=scale<=base+.0001?null:scale;
      art.classList.toggle("tmini",scale<.39);
      save();
    }
    function save(){
      if(!port.isConnected||!scale||!port.clientWidth)return;
      ui.center=[(port.scrollLeft+port.clientWidth/2-ox)/scale,(port.scrollTop+port.clientHeight/2-oy)/scale];
    }
    function resize(){
      if(!port.isConnected||port.clientWidth<1)return;
      const H=Math.min(Math.max(235,window.innerHeight*.66),810);
      const W=port.clientWidth;
      port.style.height=Math.min(H,Math.max(238,Math.ceil(h*Math.min(1.25,W/w))+7))+"px";
      base=Math.min(1.25,(port.clientWidth-3)/w,(port.clientHeight-3)/h);
      paint(ui.scale||base,ui.scale&&ui.center||[w/2,h/2]);
    }
    function go(k){
      const pos=cells.get(k); if(!pos)return;
      paint(Math.max(scale,Math.min(1.12,(port.clientWidth-24)/236)),[pos.x+118,pos.y+59]);
      art.querySelector(".tmark38")?.classList.remove("tmark38");
      cards.get(k)?.classList.add("tmark38");
    }
    function adjust(act){
      if(act==="fit")paint(base,[w/2,h/2]);
      else if(act==="in")paint(scale<.32?Math.min(.5,scale*2):scale*1.35);
      else if(act==="out")paint(scale/1.45);
    }
    function refresh(next,old){
      const stat=body.querySelector(".tmapstat");
      if(mapProgress(next)!==mapProgress(old))stat.innerHTML=mapProgress(next);
      if(next.champ?.id!==old.champ?.id)art.querySelector(".t36award").innerHTML=mapAward(next);
      for(const m of next.all){
        const k=key(m),prev=old.matches.get(k);
        if(m.a===prev.a&&m.b===prev.b&&m.playing===prev.playing&&m.win===prev.win&&
          m.forfeit===prev.forfeit&&summary(m.sa)===summary(prev.sa)&&summary(m.sb)===summary(prev.sb))continue;
        const el=cards.get(k),focus=el.contains(document.activeElement);
        el.innerHTML=card(next,m);
        if(focus)el.firstElementChild.focus({preventScroll:true});
      }
    }
    port.addEventListener("scroll",save,{passive:true});
    port.addEventListener("pointerdown",e=>{
      if(e.pointerType==="touch"||e.button!==0)return;
      squelch=false;drag=[e.clientX,e.clientY,port.scrollLeft,port.scrollTop];
    });
    port.addEventListener("pointermove",e=>{
      if(!drag||e.pointerType==="touch")return;
      if(!e.buttons){drag=null;return}
      const dx=drag[0]-e.clientX,dy=drag[1]-e.clientY;
      if(!squelch&&Math.hypot(dx,dy)<5)return;
      if(!squelch){port.setPointerCapture(e.pointerId);port.classList.add("tgrabbing");squelch=true}
      port.scrollLeft=drag[2]+dx;port.scrollTop=drag[3]+dy;
    });
    for(const ev of ["pointerup","pointercancel","lostpointercapture"])port.addEventListener(ev,()=>{
      drag=null;port.classList.remove("tgrabbing");setTimeout(()=>{squelch=false},0);
    });
    port.addEventListener("click",e=>{
      if(squelch){e.stopPropagation();e.preventDefault();return}
      if(scale<.39&&e.detail){
        const rect=port.getBoundingClientRect();
        const point=[(port.scrollLeft+e.clientX-rect.left-ox)/scale,(port.scrollTop+e.clientY-rect.top-oy)/scale];
        paint(Math.min(1,(port.clientWidth-18)/236),point);
        e.stopPropagation();e.preventDefault();
      }
    },true);
    port.addEventListener("keydown",ev=>{
      if(["+","-","=","0"].includes(ev.key)){ev.preventDefault();adjust(ev.key==="0"?"fit":ev.key==="-"?"out":"in")}
    });
    port.addEventListener("focusin",ev=>{if(scale<.39&&ev.target.dataset.game&&ev.target.matches(':focus-visible'))go(ev.target.dataset.game)});
    const observer=new ResizeObserver(resize);observer.observe(body);
    window.addEventListener("resize",resize);
    resize();
    return {go,adjust,refresh,destroy(){save();observer.disconnect();window.removeEventListener("resize",resize)}};
  }


  function standings(v) {
    const {t} = v;
    const metrics = [
      ["played",t("Tekme","Played")],["wins",t("Zmage","Wins")],["score",t("Točke","Score")],
      ["zeros",t("Ničle","Zeros")],["switches",t("Menjave","Switches")],
      ["fees",t("Pribitki","Fees")],["slots",t("Sloti","Slots")]
    ];
    const order = Array.from(v.rows.values()).sort((a,b) =>
      (a.rank || 0)-(b.rank || 0) || b.wins-a.wins || a.score-b.score);
    const long = order.length > 8;
    const jump = long ? '<div class="t36bar"><div class="t36tools">'+
      (v.people.has(v.me) ? '<button type="button" data-place="me">'+icons.target+t("Moje mesto","My place")+'</button>' : '')+
      '<button type="button" data-place="first">↑ '+t("Na vrh","Top")+'</button></div></div>' : '';
    return jump+'<div class="t36table'+(long ? " t36long" : "")+'" role="table" aria-label="'+t("Lestvica","Standings")+'">'+
      '<div class="t36tr t36labels" role="row"><span role="columnheader">#</span><span role="columnheader">'+
      t("Igralec","Player")+'</span>'+metrics.map(([,label]) => '<span role="columnheader">'+label+'</span>').join("")+
      '</div>'+order.map(row => {
        const own = row.p.id === v.me;
        const link = '<button type="button" data-history="'+Number(row.p.id)+'">'+player(row.p)+icons.next+'</button>';
        return '<div class="t36tr'+(own ? " t36mine" : "")+(row.rank === 1 ? ' t36first' : '')+'" role="row">'+
          '<span role="cell">'+(row.rank ?? "–")+'</span><span role="cell">'+link+'</span>'+
          metrics.map(([k,label]) => '<span role="cell"><span class="t36metric">'+label+'</span>'+
            (k==="score" && !row.count ? "–" : row[k])+(k==="slots" ? coin39() : "")+'</span>').join("")+'</div>';
      }).join("")+'</div><p class="t36hint">'+t(
        "Igralci, ki izpadejo v istem krogu, si delijo mesto. Točke že vključujejo pribitke. Izberi igralca za pregled tekem.",
        "Players eliminated in the same stage share a place. Scores include fees. Select a player to see their matches.")+
      '</p><p class="t36hint">'+t(
        "10 slotov za vsak dobljen dvoboj in dodatnih 30 za naslov. Prost prehod ne šteje. Sloti veljajo le na tem turnirju in nimajo denarne vrednosti.",
        "10 slots per match win, excluding byes, plus 30 for the title. Slots only count in this tournament and have no cash value.")+'</p>';
  }

  function scorecard(v,m,side) {
    const {t,rounds} = v;
    const scores=m["s"+side], changes=m["c"+side];
    const won = finished(m) && m[side] === m.win;
    const modifier = won ? " t36winner" : "";
    const state = won ? t("Zmaga","Won") :
      m.forfeit != null && m.forfeit === m[side] ? t("Predaja","Forfeit") : "";
    const lines = seq(Math.max(rounds,scores.length,changes.length)).map(i =>
      '<tr><th scope="row">'+(i+1)+(m.timeouts?.includes(2*i+(m.opener===m[side]?1:2))?' <span class="ttimeout38" title="'+t("Iztek časa","Time expired")+'">⌛</span>':'')+'</th><td>'+(known(scores[i]) ? +scores[i] : "–")+
      '</td><td>'+(known(changes[i]) ? +changes[i] : "–")+'</td><td>'+
      (known(changes[i]) ? "+"+fee(changes[i]) : "–")+'</td></tr>');
    return '<div class="t36sheet'+modifier+'"><div class="t36sheetname">'+competitor(v,m,side)+
      '<span>'+state+'</span></div><table><thead><tr><th>'+t("Runda","Round")+'</th><th>'+t("Točke","Score")+
      '</th><th>'+t("Menjave","Switches")+'</th><th>'+t("Pribitek","Fee")+'</th></tr></thead><tbody>'+
      lines.join("")+'</tbody><tfoot><tr><th>'+t("Skupaj","Total")+'</th><td>'+summary(scores)+'</td><td>'+
      summary(changes)+'</td><td>'+(changes.some(known) ? "+"+total(changes.map(fee)) : "–")+
      '</td></tr></tfoot></table></div>';
  }

  function detail(v,ui) {
    const {t,people,all} = v;
    const games = ui.filter == null ? all : all.filter(m => has(m,ui.filter));
    const m = games.find(g => key(g) === ui.game) || games.at(-1) || v.own || v.latest;
    const index = games.indexOf(m);
    const line = g => '#'+v.number(g)+' · '+v.stage(g.r)+' · '+
      esc(people.get(g.a)?.name || "–")+' / '+esc(people.get(g.b)?.name || "–");
    const reason = m.bye ? t("Prost prehod brez igre.","Bye. No match played.") :
      m.forfeit != null && m.tie ? t("Obema je hkrati potekel čas. Odločil je žreb.","Both players timed out together. A draw decided the winner.") :
      m.forfeit != null && m.opener ? t("Tekma se je končala s predajo.","Match ended by forfeit.") :
      m.forfeit != null ? t("Tekma se je končala s predajo ali iztekom časa.","The match ended by forfeit or timeout.") :
      finished(m) && m.tie ? t("Ob enakih točkah in številu menjav je odločil žreb.","Scores and switch counts were tied. The draw decided the winner.") :
      finished(m) && total(m.sa)===total(m.sb) ? t("Odločilo je manjše število menjav.","Fewer switches broke the tie.") : "";
    const order=m.opener&&m.draws?.length?
      '<div class="tdetail38"><b>'+t("Žreb","Draw")+'</b> '+m.draws.map(a=>a[0]+" + "+a[1]+" = "+(a[0]+a[1])+" &nbsp; / &nbsp; "+a[2]+" + "+a[3]+" = "+(a[2]+a[3])).join(" &nbsp; → &nbsp; ")+
      ' · '+t("Začne ","First up · ")+esc(people.get(m.opener)?.name)+'</div>':"";
    const watch=m.playing&&m.actor&&!all.some(x=>x.playing&&has(x,v.me))?'<button type="button" data-watch38="'+key(m)+'">'+t("Spremljaj v živo","Watch live")+'</button>':"";
    return '<div class="t36filters"><select data-pick="person" aria-label="'+t("Igralec","Player")+'">'+
      '<option value="">'+t("Vsi igralci","All players")+'</option>'+
      Array.from(people.values()).map(p => '<option value="'+Number(p.id)+'"'+(ui.filter === p.id ? ' selected' : '')+'>'+
        esc(p.name)+' · '+esc(country39(p.country))+'</option>').join("")+'</select>'+
      '<div class="t36steps"><button type="button" data-step="-1" aria-label="'+t("Prejšnja tekma","Previous match")+
      '"'+(index<=0 ? ' disabled' : '')+'>'+icons.back+'</button>'+
      '<select data-pick="game" aria-label="'+t("Tekma","Match")+'">'+games.map(g =>
        '<option value="'+key(g)+'"'+(g===m ? ' selected' : '')+'>'+line(g)+'</option>').join("")+'</select>'+
      '<button type="button" data-step="1" aria-label="'+t("Naslednja tekma","Next match")+
      '"'+(index<0 || index>=games.length-1 ? ' disabled' : '')+'>'+icons.next+'</button></div></div>'+
      '<div class="t36bar"><strong class="t36title">'+v.stage(m.r)+' · #'+v.number(m)+' · '+result(v,m)+'</strong>'+
      watch+'<button type="button" data-jump="game">'+icons.tree+t("Pokaži v razpredelnici","Show in bracket")+'</button></div>'+
      order+'<div class="t36sheets">'+scorecard(v,m,"a")+scorecard(v,m,"b")+'</div>'+
      '<p class="t36hint">'+(reason ? '<b>'+reason+'</b> ' : '')+
      (m.timeouts?.length?t("⌛ Iztek časa. ","⌛ Time expired. "):"")+t("Točke vključujejo pribitke za menjavo kock. Prva menjava doda 2, druga 3 in tretja 4 točke.",
        "Scores include dice switch fees. The first switch adds 2 points, the second 3 and the third 4.")+'</p>';
  }

  function crown(v) {
    if (!v.champ) return "";
    const row = v.rows.get(v.champ.id);
    return '<div class="t36crown" role="status">'+cup+'<div class="t36honor"><span>'+
      v.t("Zmagovalec turnirja","Tournament champion")+'</span>'+player(v.champ)+'</div>'+
       '<b class="tcoins38">'+coin39()+'<span>'+row.slots+' '+v.t("slotov","slots")+'</span></b></div>';
  }

  function create(el,code) {
    const root = document.createElement("div");
    root.className = "t36view";
    root.dir = "ltr";
    root.innerHTML = '<div class="t36hero"></div><div class="t36tabs" role="group"></div><div class="t36body"></div>';
    el.replaceChildren(root);
    const defaults = {tab:"tree",scale:null,center:null,y:0,game:null,filter:null};
    const ui = {...defaults};
    const hero = root.querySelector(".t36hero"), tabs = root.querySelector(".t36tabs"), body = root.querySelector(".t36body");
    const contents = {tree,ranks:standings,games:detail};
    let v, previous, priorCrown, priorTabs, priorBody;
    let map, mapped, language;
    function draw() {
      fit39(root);
      const t = v.t;
      const top = crown(v);
      if (top !== priorCrown) { hero.innerHTML=top; priorCrown=top; }
      const navigation = [["tree",t("Celoten turnir","Full bracket")],["ranks",t("Lestvica","Standings")],["games",t("Tekme","Matches")]]
        .map(([id,label]) => '<button type="button" data-tab="'+id+'" aria-pressed="'+(ui.tab===id)+'">'+
          icons[id]+label+'</button>').join("");
      const active = root.contains(document.activeElement) ? document.activeElement : null;
      const selector = active?.getAttributeNames().find(k => k.startsWith("data-"));
      const value = selector && active.getAttribute(selector);
      if (navigation !== priorTabs) { tabs.innerHTML=navigation; priorTabs=navigation; }
      if(map&&ui.tab==="tree"&&language===locale39()&&mapped.size===v.size){
        if(mapped!==v) map.refresh(v,mapped);
        mapped=v;
        return;
      }
      const next = contents[ui.tab](v,ui);
      if (next !== priorBody) {
        map?.destroy();map=null;
        body.innerHTML=next;
        priorBody=next;
        if(ui.tab==="tree"){
          map=attachMap(body,ui,v);mapped=v;language=locale39();
        }
        const list=body.querySelector(".t36long");
        if (list) {
          list.scrollTop=ui.y;
          list.addEventListener("scroll",() => { if (list.isConnected) ui.y=list.scrollTop; },{passive:true});
        }
      }
      if (selector && !active.isConnected)
        root.querySelector('['+selector+'="'+value+'"]')?.focus({preventScroll:true});
    }

    root.addEventListener("click", event => {
      const btn = event.target.closest("button");
      if (!btn || !root.contains(btn) || btn.disabled) return;
      const {tab,game,history,jump,step,place} = btn.dataset;
      const op=btn.dataset.map;
      if(op){
        if(op==="own"&&v.own)map.go(key(v.own));
        else if(op==="final")map.go(v.depth+"-1");
        else map.adjust(op);
        return;
      }
      if (place) {
        const list=body.querySelector(".t36long");
        if (place === "first") list.scrollTop=0;
        else list.querySelector(".t36mine")?.scrollIntoView({block:"center"});
        return;
      }
      const before = ui.tab;
      if (tab) ui.tab = tab;
      if (game) { ui.tab="games"; ui.game=game; ui.filter=null; }
      if (history) {
        ui.filter=+history;
        const last = v.rows.get(ui.filter)?.last;
        if (!last) return;
        ui.tab="games"; ui.game=key(last);
      }
      if (step) {
        const select = body.querySelector('[data-pick="game"]');
        ui.game = select.options[select.selectedIndex + +step].value;
      }
      if (jump) ui.tab="tree";
      draw();
      if(jump&&ui.game)map?.go(ui.game);
      if (before !== ui.tab && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({block:"start"});
      if (game || history) body.querySelector('[data-pick="game"]')?.focus({preventScroll:true});
    });

    root.addEventListener("change", event => {
      const {value,dataset:{pick}} = event.target;
      if (pick === "person") {
        ui.filter=value === "" ? null : +value;
        const m = v.rows.get(ui.filter)?.last;
        if (m) ui.game=key(m);
      }
      if (pick === "game") ui.game=value;
      draw();
    });

    return {root,code,destroy(){map?.destroy()},update(state,lang) {
      // Dice animation and clock updates have no impact on the bracket.
      const hash=JSON.stringify([lang,locale39(),state.status,state.size,state.rounds,state.me,state.players,state.matches]);
      if (hash === previous) return;
      const next = model(state,lang);
      const fresh = !v || v.size!==next.size ||
        (v.done && state.status==="playing");
      const oldOwn=v?.own;
      v=next;
      root.lang=lang;
      if (fresh) Object.assign(ui,defaults);
      if(v.own&&ui.tab==="tree"&&(!oldOwn||oldOwn.win!==v.own.win||key(oldOwn)!==key(v.own))){
        ui.game=key(v.own);ui.filter=null;
      }
      if (!ui.game || !v.matches.has(ui.game)) ui.game=key(v.own || v.latest);
      if (ui.filter != null && !v.people.has(ui.filter)) ui.filter=null;
      draw();
      previous=hash;
    }};
  }

  function render(el,state,lang="sl") {
    if (!el || !state) return;
    let instance=instances.get(el);
    if (!instance || instance.code !== state.code || instance.root.parentNode !== el) {
      instance?.destroy();instance=create(el,state.code);
      instances.set(el,instance);
    }
    instance.update(state,lang === "sl" ? "sl" : "en");
  }
  window.LBCTournamentView=Object.freeze({render,clear(el){
    instances.get(el)?.destroy(); instances.delete(el);el.replaceChildren();
  }});
})();

;
/* LiMATO Box Challenge 0.6.39 • Turnir. Only a practice score is available. */
(()=>{
"use strict";
const q=id=>document.getElementById(id), isPreview=!!window.LBCT36Preview;
const lang=()=>q("lang").value==="sl"?"sl":"en", t=(sl,en)=>lang()==="sl"?sl:en;
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sumOf=a=>(a||[]).reduce((a,b)=>a+b,0), fees=[0,2,5,9];
const key="lbc-t36-"+(isPreview?"preview":"play");
const moneyModes=Object.freeze([{unit:"EUR",enabled:false},{unit:"Pi",enabled:false}]);
const read=()=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const store=o=>{try{if(o)localStorage.setItem(key,JSON.stringify(o));else localStorage.removeItem(key)}catch{}};
const codeRx=/^[0-9A-F]{8}$/;
let room=null, offline=false, picked=[], pending=false, net=0, seq=0, nextPoll=0, offset=0, lastPoint="", err="", runId="", preset=8, panel, openRules=false, lastCard="";
let invite=(location.hash.match(/^#turnir=([a-f0-9]{8})$/i)||[])[1]?.toUpperCase()||"";
const previous=read();
const cup=`<svg aria-hidden="true" class="tcup" width="72" height="72" viewBox="0 0 96 96" fill="none">
<defs><linearGradient id="t36gold" x2="95%" y2="84%"><stop stop-color="#ffe692"/><stop offset=".24" stop-color="#fff5c3"/><stop offset=".56" stop-color="#eab053"/><stop offset=".74" stop-color="#fff1a4"/><stop offset="1" stop-color="#c88130"/></linearGradient></defs>
<circle cx="48" cy="48" r="44" stroke="#f8d69c" opacity=".38"/><path d="M25 25H13Q12 51 35 50M71 25H83Q84 51 61 50" stroke="url(#t36gold)" stroke-width="5" stroke-linecap="round"/>
<path d="M25 18H71Q71 52 52 57V64L56 70H40L44 64V57Q25 52 25 18ZM31 73H65L68 79H28Z" fill="url(#t36gold)"/>
<path d="M48 23L51 31L60 32L53 38L55 47L48 42L41 47L43 38L36 32L45 31Z" fill="#613056"/>
<path d="M31 22Q32 47 45 52" stroke="white" opacity=".54" stroke-width="2.5"/><path d="M19 54L21 59L26 61L21 63L19 68L17 63L12 61L17 59ZM77 54L79 59L84 61L79 63L77 68L75 63L70 61L75 59Z" fill="#ffe1a3"/></svg>`;
const tag=(id,txt,cls="",disabled=false)=>`<button type="button" class="${cls}" id="t36-${id}" ${disabled?"disabled":""}>${txt}</button>`;
const player=p=>p?person39(p,"tplayer",esc):"—";
const getPlayer=id=>room.players.find(p=>p.id===id);
const mine=m=>m.a===room.me||m.b===room.me;
const lost=()=>room.withdrawn===room.me||room.matches.some(m=>mine(m)&&m.win&&m.win!==room.me);
const isActive=()=>q("playMode")?.value==="tournament";
const stage=(r,n)=>({1:t("Finale","Final"),2:t("Polfinale","Semifinals"),3:t("Četrtfinale","Quarterfinals")}[Math.ceil(Math.log2(n))-r+1]||t(r+". krog","Stage "+r));
const current=()=>room.board&&room.matches.find(m=>m.slot===room.board.slot&&m.r===room.board.r);
function message(text="",recover=false){
  err=text;const el=q("t36-msg");if(el){
    el.hidden=!text;el.textContent=text;
    if(text&&recover){
      const b=document.createElement("button");b.type="button";b.id="t36-local";
      b.textContent=t("Zapri na tej napravi","Close on this device");
      el.append(" ",b);
    }
  }
}
function terms(){
  const future=t("V pripravi","In development");
  return `<div class="tprizes">
    <div><b>${coin39()} ${t("LiMATO sloti","LiMATO slots")}</b>
    <span>${t("10 slotov za zmago v dvoboju in še 30 za naslov. Veljajo le na tem turnirju in nimajo denarne vrednosti.","10 slots per match win and 30 extra for the title. For this tournament only, no cash value.")}</span></div>
    <div class="tsoon">${moneyModes.map(m=>`<button type="button" disabled>${m.unit} · ${future}</button>`).join("")}</div></div>`;
}
function rules(){
  return `<details id="t36-rules" ${openRules?"open":""}><summary>${t("Kako poteka turnir?","How do tournaments work?")}</summary><ol>
    ${[
    t("Za preizkus izberi število igralcev in zaigraj proti računalniku. Za spletni turnir pošlji povabilo prijateljem. Vsak se pridruži s svojo napravo.","Practise against computer players or invite friends to a private online tournament. Each player joins on a separate device."),
    t("Gostitelj lahko začne s 4 do 256 prijavljenimi ali pred žrebom dopolni prosta mesta z računalniškimi igralci. Žreb določi pare in morebitne proste prehode. Zmagovalci napredujejo do finala. En poraz pomeni izpad.","The host can start with 4 to 256 entrants or fill vacancies with computer players before the draw. A random draw assigns pairs and any byes. Winners advance. One loss eliminates you."),
    t("Pred vsakim dvobojem oba samodejno vržeta po dve kocki. Začne nižja vsota. Ob izenačenju oba ponovita met. Vrstni red velja za vse runde dvoboja.","Before every match each player automatically rolls two dice. Lowest total starts. Ties are rerolled. The order stays the same for every round of this match."),
    t("Najprej en igralec odigra celo rundo, nato drugi. Po metu zapri številke, ki skupaj dajo vsoto kock. Ko ni več kombinacije ali zapreš vse številke, igra tekmec.","One player plays a full round, then the other. Close tiles that add up to the roll. When no combination remains or all tiles are closed, the other player takes over."),
    t("V posamezni rundi lahko pred metom trikrat spremeniš število kock. Pribitki +2, +3 in +4 se prištejejo preostalim številkam. Nižji seštevek zmaga. Ob izenačenju odloči manj menjav, nato žreb.","Change the dice count up to three times per round before rolling. Costs of +2, +3 and +4 add to your open tiles. Lowest total wins. Ties go to fewer changes, then a draw."),
    t("Čas za celotno rundo je odvisen od Boxa. 1–9 · 40 s, 1–12 · 45 s, 1–15 · 50 s, 1–18 · 60 s. Vsakih 1.000 dokončanih tekem čas skrajša za sekundo, največ za pet. Ura se med meti in menjavami ne ustavi. Ob izteku se zabeleži vsota odprtih številk in pribitkov. Nasprotnik prevzame potezo.","Time per full round depends on the Box. 1–9 · 40 s, 1–12 · 45 s, 1–15 · 50 s, 1–18 · 60 s. Every 1,000 completed matches removes one second, up to five. Rolls and switches use the same clock. When time runs out, open tiles plus penalties count and play passes to your opponent."),
    t("Dvoboji potekajo vzporedno. Če izpadeš, lahko spremljaš preostale tekme ali se vrneš v Areno. Med čakanjem ostani na strani, da ne zamudiš novega dvoboja.","Matches run in parallel. After elimination you can follow other matches or return to the Arena. Keep this page open while waiting so you don’t miss the next match."),
    t("V zavihku Celoten turnir so vsi pari. Povečaj z + in povleci razpredelnico. Moja tekma poišče tvoj dvoboj, Vse pa znova prikaže celoten turnir. Izberi tekmo za pregled rund.","Full bracket shows every match. Use + and drag to explore. My match locates your game. Fit all restores the full view. Select any match to see round scores."),
    t("Sloti veljajo samo za ta turnir. Ni vplačil, nakupov, prenosov ali izplačil. Prosti prehod ne prinese slotov.","Slots count only for this tournament. No deposits, purchases, transfers or withdrawals. Byes earn no slots.")
    ].map(x=>"<li>"+x+"</li>").join("")}
  </ol></details>`;
}
function head(sub,title,desc,right=""){
  return `<div class="thead36">${cup}<div><small>${sub}</small><h2>${title}</h2><p>${desc}</p></div>${right}</div>`;
}
function home(){
  const demoText=t("Preizkus proti računalniku","Practise against the computer");
  const saved=read()?.code,cont=!isPreview&&codeRx.test(saved)?saved:"";
  return `${head(t("LiMATO • Izločanje","LiMATO • Knockout"),t("Turnir","Tournament"),
      t("Od prvega dvoboja do finala. Zmaga nižji seštevek.","From the first match to the final. Lowest total wins."))}
    <div class="thome ${isPreview?"tprev":""}">
      <div class="tsetup">
        <div class="tsize"><label for="t36-size">${t("Število igralcev","Players")} <small>4–256</small></label>
        <input id="t36-size" type="number" inputmode="numeric" min="4" max="256" step="1" value="${esc(preset)}" required></div>
        <div class="tsteps">${[4,8,16,32,64,128,256].map(n=>`<button type="button" data-size="${n}" aria-pressed="${+preset===n}">${n}</button>`).join("")}</div>
        <div id="t36-preview" aria-live="polite"></div>
        <div class="tstart">${isPreview?"":tag("host",t("Ustvari spletni turnir","Host online"),"primary")}
        ${tag("demo",demoText,isPreview?"primary":"")}</div>
      </div>
      ${isPreview?`<div class="tjoin"><h3>${t("Predogled","Preview")}</h3><p>${t("Začni preizkus in vrzi kocke. Zapri številke, ki skupaj dajo vsoto meta. Spodaj odpri Celoten turnir in izberi dvoboj za ogled rezultatov.","Start practice and roll the dice. Close tiles that add up to your roll. Open the bracket below and select a match to see the scores.")}</p></div>`:
      `<div class="tjoin ${invite?"tinvited":""}"><h3>${t("Imaš povabilo?","Have an invitation?")}</h3>
        <p>${t("Vpiši kodo gostitelja. Box in število rund določi gostitelj.","Enter the host’s code. The host sets the Box and number of rounds.")}</p>
        <label for="t36-code">${t("Koda turnirja","Tournament code")}</label>
        <div class="tentry"><input id="t36-code" spellcheck="false" autocomplete="off" placeholder="AB12CD34" autocapitalize="characters" maxlength="96" value="${esc(invite)}">
        ${tag("join",t("Pridruži se","Join"),invite?"primary":"")}</div>${cont&&read()?.code===cont?tag("resume",t("Nadaljuj","Resume")+" · "+esc(cont)):""}</div>`}
    </div>${terms()}`;
}
function preview(){
  const input=q("t36-size");if(!input)return;
  preset=input.value;
  const n=+preset, k=Math.ceil(Math.log2(n)), skip=2**k-n;
  panel.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.size===n));
  q("t36-preview").textContent=(!Number.isInteger(n)||n<4||n>256)?t("Vpiši celo število od 4 do 256.","Enter a whole number from 4 to 256."):
    t("Število krogov","Stages")+"  "+k+"   ·   "+t("Dvoboji","Matches")+"  "+(n-1)+(skip?"   ·   "+t("Prosti prehodi","Byes")+"  "+skip:"");
}
function fillMessage(n,cap){
  const k=cap-n;
  return t(`Prijavljeni igralci · ${n}\nRačunalniški igralci · ${k}\nSkupaj · ${cap}\n\nZaprem prijave in začnem žreb?`,
           `Registered players · ${n}\nComputer players · ${k}\nTotal · ${cap}\n\nClose registration and start the draw?`);
}
function lobby(){
  const host=room.host===room.me,n=room.players.length,cap=room.size,k=cap-n;
  const mayFill=host&&k>0&&room.canFillAI&&room.rules38;
  const info=host
    ?(!room.rules38?t("V Supabase najprej zaženi turnir.sql v0.6.38, nato osveži stran.","Install turnir.sql v0.6.38 in Supabase, then reload the page.")
      :k===0?t("Vsa mesta so zasedena. Žreb lahko začneš.","All seats are taken. You can start the draw.")
      :n>=4?t("Začni s prijavljenimi ali zapolni preostala mesta z računalniškimi igralci.","Start with the current players or fill the remaining seats with computer players.")
      :t("Počakaj na vsaj štiri prijave ali zapolni prosta mesta z računalniškimi igralci.","Wait for at least four sign-ups or fill the empty seats with computer players."))
    :t("Počakaj na žreb in pusti stran odprto. Gostitelj lahko prosta mesta zapolni z računalniškimi igralci.","Keep this page open for the draw. The host can fill open seats with computer players.");
  const pct=(100*n/cap).toFixed(3);
  return head(t("Spletni turnir","Online tournament"),t("Čakalnica","Lobby"),detailsText(),
    tag("leave",host?t("Prekliči turnir","Cancel tournament"):t("Zapusti","Leave"),"tquiet"))+
    `<div class="tlobby">
      <div class="tentry"><b id="t36-pin">${esc(room.code)}</b>${tag("share",t("Kopiraj povabilo","Copy invitation"))}</div>
      <div class="t37count" aria-live="polite">
        <div><b>${t("Prijave","Signed up")} ${n} / ${cap}</b><span>${t("Prosta mesta","Open seats")} · ${k}</span></div>
        <div class="t37bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      </div>
    </div>
    <div class="troster">${room.players.map(p=>`<div>${player(p)}<small>${p.id===room.host?t("Gostitelj","Host"):p.id===room.me?t("Ti","You"):""}</small></div>`).join("")}</div>
    <div class="t37start">
      <p>${info}</p>
      ${host?`<div>${tag("begin",t("Začni žreb","Start draw")+" · "+n,mayFill?"tquiet":"primary",n<4||!room.rules38)}
      ${mayFill?tag("fill",t("Dopolni z AI in začni žreb","Fill with AI and start draw")+" · "+cap,"primary"):""}</div>`:""}
    </div>${terms()}`;
}
function detailsText(){return "Box 1–"+room.box+"  ·  "+room.rounds+" "+t("runde","rounds").replace("runde",room.rounds===3?"runde":"rund")}
function showBoard(){
  const b=room.board,m=current(),other=getPlayer(m.a===room.me?m.b:m.a),left=m.a===room.me?m.sa:m.sb,right=m.a===room.me?m.sb:m.sa;
  const total=sumOf(b.rolled), rolling=!total;
  return `<div class="tduel">
    <div class="tstage"><span>${offline?t("Preizkus","Practice"):esc(room.code)} · ${stage(b.r,room.players.length)} · ${t("Runda","Round")} ${b.round}/${room.rounds}</span>
    <time id="t36-clock"></time></div>
    <div class="tpair">
      <div>${player(getPlayer(room.me))}<strong>${left.length?sumOf(left):"–"}</strong></div>
      <small>VS</small>
      <div>${player(other)}<strong>${right.length?sumOf(right):"–"}</strong></div>
    </div>
    <div class="tscores"><strong class="tmymove38">${t("Na potezi si","Your turn")}</strong> ${t("Tvoje runde","Your rounds")}  ${Array.from({length:room.rounds},(_,i)=>`<span class="${i===left.length?"tnow":""}">${left[i]??"–"}</span>`).join("")} <b>${t("Pribitek","Penalty")} +${fees[b.changes]}</b></div>
    <div class="twood">
      <div class="tgrid" style="--n:${room.box===15?8:room.box===18?9:room.box}">
      ${Array.from({length:room.box},(_,i)=>{const a=b.open.includes(i+1); return `<button type="button" data-tile="${i+1}" class="${a?"":"tshut"}" aria-pressed="false" ${a&&!rolling?"":"disabled"}>${i+1}</button>`}).join("")}
      </div>
      <div class="twell"><div class="dice" id="t36-tray"></div></div>
      <div class="tread"><div>${t("Cilj","Target")}<b>${total||"–"}</b></div><div>${t("Izbrano","Selected")}<b id="t36-picked">0</b></div><div>${t("Preostanek","Remaining")}<b>${sumOf(b.open)+fees[b.changes]}</b></div></div>
    </div>
    <div class="tbottom ds-tour">
      <div class="ds-tour-count"><span>${t("Kocke","Dice")}</span><b>${b.dice}</b></div>
      <div class="ds-tour-nums" role="group" aria-label="${t('Menjava kock','Change dice')}">
        ${[1,2,3,4].map(n=>`<button type="button" data-amount="${n}" aria-pressed="${n===b.dice}" class="${n===b.dice?'is-current':''}" ${!rolling||b.changes>=3?"disabled":""}>${n}</button>`).join("")}
      </div>
      ${tag("switch",b.changes<3?t("Zamenjaj","Change")+"<strong>+"+[2,3,4][b.changes]+"</strong>":t("Menjave","Changes")+"<strong>3/3</strong>","",true)}
    </div>
    <div class="tact">${tag("roll",t("Vrzi kocke","Roll dice"),rolling?"primary":"",!rolling)}
    ${tag("close",t("Zapri izbrane","Close selected"),rolling?"":"primary",true)}</div>
    <p class="tnudge" role="status">${rolling?t("Vrzi kocke ali pred metom zamenjaj njihovo število.","Roll the dice or change the dice count first."):t("Izberi številke, ki skupaj dajo ","Pick tiles that add up to ")+total+"."}</p>
    <div class="tbottom">${tag("leave",t("Predaj","Forfeit"),"tquiet")}</div></div>`;
}
let follow38=false,viewing=null, lastSound="", lastSave=0;
const now38=()=>Date.now()+offset;
const ownLive=()=>room?.matches.find(m=>mine(m)&&!m.win&&m.a&&m.b);
const lookup38=b=>b&&room?.matches.find(m=>m.r===b.r&&m.slot===b.slot);
const exits38=()=>`<div class="texits38">${!isPreview?tag("arena",t("← NAZAJ V ARENO","← BACK TO ARENA"),"tquiet"):""}${tag("back",t("Nov turnir","New tournament"),"primary")}</div>`;
function toArena(){
  if(!room||!(room.status==="done"||room.status==="cancelled"||lost()))return;
  reset();
  const mode=q("playMode");
  mode.value="arena";
  mode.dispatchEvent(new Event("change",{bubbles:true}));
  q("game").scrollIntoView({block:"start"});
  if(!mode.disabled)mode.focus({preventScroll:true});
}
function drawState(){
  if(!room?.paced||room.status!=="playing"||room.board||room.watch)return null;
  let m=ownLive();
  if(!m&&viewing){const pick=lookup38(viewing);if(pick?.actor&&!pick.win&&Date.parse(pick.draw_until)>now38())m=pick}
  if(!m)m=room.matches.find(x=>x.actor&&!x.win&&Date.parse(x.draw_until)>now38());
  if(!m?.draws?.length||!m.actor)return null;
  const left=Date.parse(m.draw_until)-now38(), k=m.draws.length;
  const length=Math.min(14,6+2*k)*1000, per=Math.min(2500,(length-2600)/k);
  const pos=Math.min(k-1,Math.max(0,Math.floor((length-left)/per)));
  const reveal=left<length-k*per;
  return {m,roll:m.draws[pos],pos,reveal,left};
}
function drawCard(d){
  const {m,roll,pos,reveal}=d;
  const row=(id,i)=>`<div class="tdrawseat38 ${reveal&&id===m.opener?"tfirst38":""}">${player(getPlayer(id))}
    <div class="tfaces38"><div class="trdice38" id="td38-${i}"></div><b>${roll[i]+roll[i+1]}</b></div>
    <div class="tbody38">${!reveal?(pos?t("Ponovni met","Reroll"):t("Met za žreb","Opening roll")):id===m.opener?t("Začne","Goes first"):t("Drugi na vrsti","Goes second")}</div></div>`;
  return `<div class="tduel tdraw38">
    <div class="tstage"><span>${stage(m.r,room.players.length)} · ${t("Žreb vrstnega reda","Draw for first turn")}</span><time id="td38-left"></time></div>
    <div class="tdrawpair38">${row(m.a,0)}${row(m.b,2)}</div>
    <div class="treason38">${reveal?t("Začne ","First up · ")+esc(getPlayer(m.opener).name):pos?t("Izenačeno. Oba mečeta znova.","A tie. Both players roll again."):t("Vsak vrže dve kocki. Začne nižja vsota.","Two dice each. Lowest total goes first.")}</div>
    <p class="tguide38">${t("Izmenjujeta se po vsaki odigrani rundi. Čas začne teči po žrebu.","Take turns playing a full round each. The clock starts after the draw.")}</p>
  </div>`;
}
function watchCard(){
  const b=room.watch, m=lookup38(b), a=getPlayer(b.id), y=b.id===m.a?"a":"b", z=y==="a"?"b":"a", other=getPlayer(m[z]);
  const score=s=>s.length?sumOf(s):"–";
  const label=b.rolled.length?t("Vsota meta","Roll total"):t("Kocke","Dice");
  return `<div class="tduel twatch38">
    <div class="tstage"><span>${stage(m.r,room.players.length)} · ${t("Runda","Round")} ${b.round}/${room.rounds}</span><time id="t36-clock"></time></div>
    <div class="tpair">
      <div class="tactive38">${player(a)}<strong>${score(m["s"+y])}</strong></div>
      <small>VS</small>
      <div>${player(other)}<strong>${score(m["s"+z])}</strong></div>
    </div>
    <div class="tstatus38"><b>${t("Na potezi","On turn")} · ${esc(a.name)}</b><span>${mine(m)?t("Počakaj na svojo potezo","Wait for your turn"):t("V živo","Live")}</span></div>
    <div class="twood">
      <div class="tgrid" style="--n:${room.box===15?8:room.box===18?9:room.box}">
        ${Array.from({length:room.box},(_,i)=>`<button type="button" class="${b.open.includes(i+1)?"":"tshut"}" disabled>${i+1}</button>`).join("")}
      </div>
      <div class="twell"><div class="dice" id="t36-tray"></div></div>
      <div class="tread"><div>${label}<b>${sumOf(b.rolled)||b.dice}</b></div><div>${t("Pribitek","Penalty")}<b>+${fees[b.changes]}</b></div><div>${t("Preostanek","Remaining")}<b>${sumOf(b.open)+fees[b.changes]}</b></div></div>
    </div>
  </div>`;
}
function order38(m){
  if(!m?.opener||!m.draws?.length)return "";
  const first=getPlayer(m.opener), second=getPlayer(m.a===m.opener?m.b:m.a);
  return `<p class="tguide38">${t("Vrstni red","Turn order")} · ${esc(first.name)} → ${esc(second.name)}</p>`;
}
function result38(){
  const m=room.matches.filter(g=>mine(g)&&g.win&&!g.bye).at(-1);
  if(!m)return "";
  const me=m.a===room.me?"a":"b", opp=me==="a"?"b":"a", win=m.win===room.me;
  const line=side=>{
    const sc=m["s"+side]||[], p=getPlayer(m[side]);
    return `<div class="tfin38 ${m.win===m[side]?"tgood38":""}">${player(p)}
      <span class="tfinrounds38">${sc.map((n,i)=>"<span>R"+(i+1)+" <b>"+n+"</b></span>").join("")}</span>
      <strong>${sc.length?sumOf(sc):"–"}</strong></div>`;
  };
  let note=m.forfeit?t("Predaja","Forfeit"):m.tie?t("Odločil je žreb","Decided by draw"):sumOf(m.sa)===sumOf(m.sb)?t("Odločilo je manj menjav","Fewer switches won"):t("Zmaga nižji seštevek","Lowest score wins");
  const live=room.status==="playing"&&lost()&&room.paced;
  const slots=10*room.matches.filter(g=>g.win===room.me&&!g.bye).length+(room.status==="done"&&win&&m.r===Math.ceil(Math.log2(room.players.length))?30:0);
  return `<section class="trecap38" aria-label="${t("Tvoj rezultat","Your result")}">
    <div class="tfinhead38"><span>${stage(m.r,room.players.length)} · ${win?t("Zmaga","Victory"):t("Poraz","Defeat")}</span><span>${t("Skupaj","Total")}</span></div>
    ${line(me)}${line(opp)}
    <div class="tfinfoot38"><span>${note} · ${t("Zmagovalec","Winner")} <bdi>${esc(getPlayer(m.win)?.name)}</bdi></span>
    <span class="tmycoins38">${coin39()}${t("Moji sloti","My slots")} <b>${slots}</b></span>
    <div>${tag("recap",t("Moje runde","My rounds"),"tquiet")}
      ${live?tag("spectate",follow38?t("Skrij prenos","Hide live match"):t("Spremljaj v živo","Watch live"),"tquiet"):""}
    </div></div></section>`;
}

function panelHtml(){
  if(!room)return home();
  if(room.status==="lobby")return lobby();
  if(room.status==="cancelled")return head("LiMATO",t("Turnir je preklican","Tournament cancelled"),"",exits38());
  if(room.board)return showBoard()+order38(current());
  const out=lost(),finished=room.status==="done",last=room.matches.filter(mine).at(-1);
  const title=finished?t("Rezultati turnirja","Tournament results"):out?t("Tvoj dvoboj je končan","Your run has ended"):last&&last.a&&last.b?t("Čakamo na drugi rezultat","Waiting for the other score"):t("Čakamo na tekmeca","Waiting for your opponent");
  const desc=finished?detailsText()+"  ·  "+t("Igralcev ","Players ")+room.players.length:out?t("Turnir se nadaljuje. Spodaj so vsi pari.","The tournament continues. See all matches below."):t("Pusti stran odprto. Naslednji dvoboj se začne samodejno.","Keep this page open. Your next match starts automatically.");
  let top=head((offline?t("Preizkus","Practice"):esc(room.code))+"  ·  "+(finished?t("Konec turnirja","Event complete"):last?stage(last.r,room.players.length):"LiMATO"),title,desc,finished||out?exits38():tag("leave",t("Predaj","Forfeit"),"tquiet"));
  if(finished||out||!ownLive())top+=result38();
  if(!room.paced||finished||(out&&!follow38))return top;
  const own=ownLive(),d=drawState();
  if(own)top=d&&own.r>1?result38():"";
  const middle=d?drawCard(d):room.watch?watchCard():`<p class="tguide38">${t("Osvežujem potek igre …","Updating match …")}</p>`;
  const footer=own?`<div class="tbottom">${!d?order38(own):"<span></span>"}${tag("leave",t("Predaj","Forfeit"),"tquiet")}</div>`:"";
  return top+`<div class="tplayer38">${middle}${footer}</div>`;
}
function paint38(d){
  if(!d)return;
  const key=[room.code,d.m.r,d.m.slot,d.pos].join("-");
  const fresh=!d.reveal&&key!==lastSound&&d.left>1000;
  if(fresh)window.LBCSound?.roll?.();
  lastSound=key;
  for(const i of [0,2])paintDice(q("td38-"+i),d.roll.slice(i,i+2),fresh);
}
function tick(){
  const countdown=q("td38-left"),m=room?.paced&&ownLive();
  if(countdown){
    const d=drawState();
    if(d)countdown.textContent=Math.max(0,Math.ceil(d.left/1000))+" s";
    if(!d||d.left<=0)nextPoll=0;
    return;
  }
  const clock=q("t36-clock"),board=room?.board||room?.watch;
  if(!clock||!board?.deadline){if(m&&Date.parse(m.draw_until)<=now38()&&!room.watch&&!room.board)nextPoll=0;return}
  const secs=Math.max(0,Math.ceil((Date.parse(board.deadline)-now38())/1000));
  clock.textContent=String(Math.floor(secs/60)).padStart(2,"0")+":"+String(secs%60).padStart(2,"0");
  clock.className=secs<=10?"tover":"";
  if(!secs&&!pending){nextPoll=0;if(room.board)for(const e of panel.querySelectorAll(".tduel button:not(#t36-leave)"))e.disabled=true}
}


function paintDice(host,vals,animate){
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  host.replaceChildren(...vals.map(v=>{
    if(animate&&!reduced)return cube(v);
    const wrap=document.createElement("div");wrap.className="cubeWrap";wrap.append(flatDie(v));return wrap;
  }));
  host.setAttribute("role","img");
  host.setAttribute("aria-label",t("Kocke ","Dice ")+vals.join(" + "));
}
function selection(){
  const b=room?.board;if(!b)return;
  const n=sumOf(picked);
  q("t36-picked").textContent=n;
  q("t36-picked").className=n>sumOf(b.rolled)?"tover":"";
  panel.querySelectorAll("[data-tile]").forEach(el=>el.setAttribute("aria-pressed",picked.includes(+el.dataset.tile)));
  q("t36-close").disabled=!n||n!==sumOf(b.rolled);
}
function focusPlayArea(){
  requestAnimationFrame(()=>{
    const el=lastPoint?q("t36-flash"):q("t36-live");
    if(!isActive()||!room||!el)return;
    const rect=el.getBoundingClientRect();
    if(rect.top<0||rect.bottom>innerHeight-30||room.status==="done")el.scrollIntoView({block:"start"});
  });
}
function lock(flag){
  
  for(const id of ["name","mode","rounds","playMode"]){
    const val=flag||(isPreview&&id==="playMode");
    if(q(id).disabled!==val)q(id).disabled=val;
  }
  if(isPreview)q("playMode").disabled=true;
  q("game").classList.toggle("tbusy",flag);
}
function render(force=false){
  if(!isActive())return;
  const b=room?.board, live=q("t36-live"), view=q("t36-results");
  panel.lang=lang();panel.dir="ltr";

  const following=!!room&&(!lost()||follow38);
  const d=following?drawState():null;
  const sig=JSON.stringify([lang(),room?.code,room?.status,b,following&&room?.watch,following,room?.rules38,d?.m.r,d?.m.slot,d?.pos,d?.reveal,room?.status==="lobby"?room.players:null,b?current():room?.matches.filter(mine),lastPoint]);
  if(force||sig!==lastCard){
    lastCard=sig;
    fit39(live);
    openRules=!!q("t36-rules")?.open;
    const mixed=room?.players?.some(p=>p.ai);
    live.innerHTML=panelHtml()+(mixed?`<p class="t37note">${t("V tem turnirju sodelujejo tudi računalniški igralci.","This tournament includes computer players.")}</p>`:"");
    q("t36-how").innerHTML=rules();
    const status=q("t36-flash");status.hidden=!lastPoint;status.textContent=lastPoint;
    if(!room)preview();
    if(d)paint38(d);
    if(following&&room?.paced&&room.watch&&!b){
      const w=room.watch, tray=q("t36-tray");
      if(tray){
        const soundKey=[room.code,w.r,w.slot,w.id,w.round,w.rev].join("-");
        if(w.rolled?.length){
          const fresh=soundKey!==lastSound;
          paintDice(tray,w.rolled,fresh);
          if(fresh)window.LBCSound?.roll?.();
          lastSound=soundKey;
        }else{
          const hint=document.createElement("span");
          hint.className="twait";hint.textContent=t("Pripravlja met","Getting ready")+" · "+w.dice;
          tray.append(hint);
        }
      }
    }
    if(b){
      const tray=q("t36-tray");
      if(b.rolled.length)paintDice(tray,b.rolled,false);
      else {
        const hint=document.createElement("span");
        hint.className="twait";hint.textContent=t("Kocke na voljo","Ready to roll")+"  ·  "+b.dice;
        tray.append(hint);
      }

      selection();tick();
    }
  }
  tick();
  view.hidden=!room?.matches?.length;
  if(!view.hidden)window.LBCTournamentView.render(view,room,lang());
  else if(view.firstChild)window.LBCTournamentView.clear(view);
}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
function reset(keep=false){
  ++seq;follow38=false;viewing=null;lastSound="";lastSave=0;const had=!!room;
  window.LBCPi39?.clear("tournament");
  room=null;offline=false;picked=[];invite="";runId="";lastPoint="";lastCard="";
  if(had&&!keep)store(null);
  if(location.hash.startsWith("#turnir="))try{history.replaceState(null,"",location.pathname+location.search)}catch{}
  lock(false);message();
  if(!isPreview&&had&&!keep)window.LBCArenaV060?.readyForNext();
  if(isPreview)setTimeout(()=>q("playMode").disabled=true,0);
  render(true);
  if(had)q("game").scrollIntoView({block:"start"});
}
function diff(before,after,action){
  if(!before||before.status!=="playing"||!after.matches.length)return "";
  const old=before.board;
  const m=old&&after.matches.find(x=>x.r===old.r&&x.slot===old.slot);
  let txt="";
  if(m){
    const scores=m.a===after.me?m.sa:m.sb;
    const nr=2*(old.round-1)+(m.opener===after.me?1:2);
    const late=m.timeouts?.includes(nr);
    if(late)txt=t("Čas je potekel. ","Time is up. ")+t("Runda ","Round ")+old.round+" · "+scores[old.round-1]+t(" t."," pts.");
    else if(scores.length>=old.round)txt=(action==="roll"&&after.lastRoll?.length?t("Ni kombinacije za ","No move for ")+sumOf(after.lastRoll)+". ":(action==="close"?t("Vse številke zaprte! ","All tiles closed! "):""))+t("Runda ","Round ")+old.round+" · "+scores[old.round-1]+t(" t."," pts.");
  }
  const game=after.matches.slice().reverse().find(x=>!x.bye&&x.win&&(x.a===after.me||x.b===after.me)&&!before.matches.find(y=>x.r===y.r&&y.slot===x.slot)?.win);
  if(game){
    const won=game.win===after.me;
    if(won&&!game.forfeit)txt+=" "+t("Dvoboj ","Match ")+sumOf(game.a===after.me?game.sa:game.sb)+" ∶ "+sumOf(game.a===after.me?game.sb:game.sa)+".";
    const end=won?(after.status==="done"&&game.r===Math.ceil(Math.log2(after.players.length))?t("Pokal je tvoj!","You won the cup!"):t("Napreduješ!","You advance!")):t("Izpad v dvoboju.","Eliminated.");
    const reason=game.forfeit?(after.paced||offline?t("Predaja. ","Forfeit. "):t("Predaja ali iztek časa. ","Forfeit or timeout. ")):game.tie?t("Odločil je žreb. ","Decided by draw. "):"";
    txt+=" "+reason+end;
  }
  return txt.trim();
}
function ownPairBefore(old){return old?.matches?.find(m=>!m.win&&m.a&&m.b&&(m.a===old.me||m.b===old.me))}
function accept(data,action,before){
  if(!data.players&&before?.code===data.code&&data.version===before.version)data={...data,players:before.players,matches:before.matches};
  if(!Array.isArray(data.players)||!Array.isArray(data.matches))throw Error("LBC_INVALID");
  const resolved=before?.status==="playing"&&data.matches.some(x=>x.win&&!x.bye&&(x.a===data.me||x.b===data.me)&&!before.matches.find(y=>x.r===y.r&&y.slot===x.slot)?.win);
  if(resolved){viewing=null;follow38=false}
  if(viewing&&!data.board&&data.matches.some(m=>m.r===viewing.r&&m.slot===viewing.slot&&!m.win&&m.actor&&Date.parse(m.draw_until)>now38())&&!ownPairBefore(data))data.watch=null;
  const changed=resolved||before?.board?.rev!==data.board?.rev||before?.board?.r!==data.board?.r||before?.status!==data.status;
  if(changed||!before){picked=[];lastPoint=""}
  if(action!=="get"||changed){
    const hint=diff(before,data,action);
    if(hint)lastPoint=hint;
  }
  room=data;
  window.LBCPi39?.tour(data,offline,runId,resolved||action==="leave");
  if(data.status==="cancelled"){store(null)}
  else if(action!=="leave"||offline){
    if(offline){
      if(action!=="get"||changed||Date.now()-lastSave>3500){
        store(data.status==="done"?null:{code:"DEMO",runId,snapshot:data});lastSave=Date.now();
      }
    }
    else if(action!=="get"||!before)store({code:data.code});
  }
  const me=getPlayer(room.me);
  if(me&&(!before||action==="join")){
    q("mode").value=data.box;q("rounds").value=data.rounds;
    for(const id of ["mode","rounds"])q(id).dispatchEvent(new Event("change"));
    if(!window.LBCArenaV060?.arena?.permanent){
      q("name").value=me.name;q("arenaCountry").value=me.country;
      q("arenaCountry").dispatchEvent(new Event("change",{bubbles:true}));
    }
    lock(true);
  }
  if(!isPreview&&room.matches.length&&(lost()||room.status==="done"||action==="leave")){
    window.LBCArenaV060?.completedTournament(offline?runId:room.code);
  }
  if(action==="leave"&&!offline&&!(before?.status==="playing"&&lost())){reset();return}
  if(invite&&data.code===invite){
    invite="";try{history.replaceState(null,"",location.pathname+location.search)}catch{}
  }
  render();
  if(!before||resolved||(before.status!==room.status&&!(room.status==="done"&&lost()))||(!ownPairBefore(before)&&ownLive())||(!before.board&&room.board)||(!room.board&&before.board)||(lastPoint&&room.board&&before?.board?.rev!==room.board.rev))focusPlayArea();
}
function errorText(e){
  const msg=e?.message||String(e);
  const map={
    LBC_AUTH:t("Prijava je potekla. Osveži stran.","Your session expired. Reload the page."),
    LBC_INVALID:t("Preveri ime, državo in število igralcev.","Check your nickname, country and player count."),
    LBC_NOT_FOUND:t("Preveri kodo in uporabi isti brskalnik kot ob prijavi.","Check the code and use the same browser you joined with."),
    LBC_FULL:t("Turnir je poln.","The tournament is full."),
    LBC_CLOSED:t("Prijave za ta turnir so zaprte.","This tournament is closed."),
    LBC_HOST:t("To lahko stori le gostitelj.","Only the host can do this."),
    LBC_ROSTER:t("Seznam prijav se je spremenil. Preveri nova prosta mesta in znova potrdi žreb.","The player list has changed. Check the open seats and confirm the draw again."),
    LBC_MIN:t("Za začetek potrebujemo vsaj štiri igralce.","At least four players are needed."),
    LBC_TURN:t("Na potezi je tekmec. Osvežujem igro.","Your opponent is playing. Refreshing the board."),
    LBC_STALE:t("Plošča se je spremenila. Osvežujem stanje.","Board changed. Refreshing."),
    LBC_MOVE:t("Ta poteza ni dovoljena.","That move is not allowed.")};
  if(e?.code==="PGRST202"||msg.includes("lbc_t36")||e?.code==="42883")return t("Spletni turnir še ni nameščen. Skrbnik naj v Supabase zažene turnir.sql. Preizkus deluje ločeno.","The host needs to install turnir.sql in Supabase. Practice is available separately.");
  return map[Object.keys(map).find(k=>msg.includes(k))]||t("Povezava je prekinjena. Preveri internet in poskusi znova.","Connection interrupted. Check your internet connection and try again.");
}
async function run(action,args={},demo=offline){
  const poll=action==="get"&&!!room;
  if(pending||(!isActive())||(poll&&net))return;
  if(!poll){
    pending=true;panel.setAttribute("aria-busy","true");panel.classList.add("tacting");
    message();
  }
  const id=++seq, old=room;
  if(!old&&!demo)q("playMode").disabled=true;
  const release=()=>{if(!old&&!room&&!demo&&!isPreview)q("playMode").disabled=q("name").disabled};
  if(!room&&demo&&action==="create")runId="practice-"+Date.now()+"-"+Math.random().toString(36).slice(2);
  if(old){args.code=old.code;if(old.board)args.rev=old.board.rev;if(old.version!=null&&["get","roll","switch","close","start","start_ai"].includes(action))args.version=old.version}
  if(action==="get"&&viewing)args.watch=viewing;
  if(poll)net=id;
  try{
    const reply=demo?window.LBCTournamentDemo.act(old,action,args):await window.LBCArenaDB.tournament(action,args);
    if(seq!==id||!isActive())return;
    if(reply.serverNow)offset=demo?0:Date.parse(reply.serverNow)-Date.now();
    if(action==="roll"&&reply.lastRoll?.length&&q("t36-tray")){
      paintDice(q("t36-tray"),reply.lastRoll,true);
      window.LBCSound?.roll?.();
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches)await delay(850);
      if(!reply.board?.rolled?.length)await delay(360);
    }
    if(id!==seq||!isActive())return;
    offline=demo;
    if(poll&&err&&(reply.status!=="lobby"||err!==t("Povabilo je kopirano. Pošlji ga prijateljem.","Invitation copied. Send it to your friends.")))message();
    accept(reply,action,old);
  }catch(e){
    if(id!==seq)return;
    if(!demo&&old&&e?.message?.includes("LBC_ROSTER")){
      try{
        const fresh=await window.LBCArenaDB.tournament("get",{code:old.code});
        if(id===seq&&isActive()){
          accept(fresh,"get",old);
          if(fresh.status==="lobby"){
            message(errorText(e));
            q("t36-msg")?.scrollIntoView({block:"nearest"});
          }
        }
      }catch{message(errorText(e))}
    }else if(!demo&&e?.message?.includes("LBC_NOT_FOUND")&&(old||action==="get")){
      if(old)reset();
      else {store(null);render(true)}
      message(t("V tem brskalniku nimaš več dostopa do turnirja. Preveri kodo in prijavo.","This browser no longer has access to that tournament. Check your code and sign-in."));
    }else{
      message(errorText(e),!!old&&!demo&&!e?.message?.includes("LBC_"));
      q("t36-msg")?.scrollIntoView({block:"nearest"});
    }
    if(demo)console.warn("Tournament practice",e);
  }finally{
    if(!poll){pending=false;panel.classList.remove("tacting");panel.removeAttribute("aria-busy")}
    release();
    if(net===id)net=0;
    if(id===seq)nextPoll=Date.now()+(err?2100:room?.paced?(offline?380:room.board?2800:lost()&&!follow38?1700:room.watch?710:1000):!room?.board?2400:6000);
  }
}
function start(kind){
  if(room)return;
  if(!isPreview&&!window.LBCArenaV060?.accountReady()){
    if(!q("v060RegisterOverlay")?.open)message(t("Počakaj na preverjanje računa.","Please wait for the account check."));
    return;
  }
  if(!window.LBCIdentity.validate())return;
  const args={name:q("name").value.trim().replace(/\s+/g," "),country:q("arenaCountry").value};
  if(kind==="join"){
    const input=q("t36-code"),v=input.value.trim().toUpperCase().split("#TURNIR=").at(-1).replace(/\s/g,"");
    if(!codeRx.test(v)){message(t("Vpiši 8-mestno kodo iz povabila.","Enter the 8-character invitation code."));input.focus();return}
    return run("join",{...args,code:v},false);
  }
  if(!q("t36-size").reportValidity())return;
  if(kind==="demo"){
    try{args.cut=Math.min(5,Math.floor((Number(localStorage.getItem("lbc-completed-games"))||0)/1000))}catch{}
  }
  run("create",{...args,size:+preset,box:+q("mode").value,rounds:+q("rounds").value},kind==="demo");
}
async function onClick(e){
  const b=e.target.closest("button");
  if(!b||pending||b.disabled)return;
  if(b.dataset.size){q("t36-size").value=b.dataset.size;preview();return}
  if(b.dataset.tile){
    const n=+b.dataset.tile;
    if(!room?.board?.rolled?.length||!room.board.open.includes(n))return;
    picked=picked.includes(n)?picked.filter(x=>x!==n):[...picked,n];
    selection();return;
  }
  const id=b.id.slice(4);
  if(id==="local"){
    if(confirm(t("Spletni turnir se bo nadaljeval. Če si na potezi, čas še teče. Zaprem prikaz na tej napravi?","The online tournament continues and your clock may still run. Close it on this device?")))reset(true);
    return;
  }
  if(["demo","host","join"].includes(id))return start(id);
  if(id==="arena"){toArena();return}
  if(id==="spectate"){
    follow38=!follow38;if(!follow38)viewing=null;nextPoll=0;render(true);
    if(follow38)q("t36-live").querySelector(".tplayer38")?.scrollIntoView({block:"start"});
    else q("t36-results").scrollIntoView({block:"start"});
    return;
  }
  if(id==="recap"){
    q("t36-results").querySelector('[data-tab="games"]').click();
    const person=q("t36-results").querySelector('[data-pick="person"]');
    person.value=String(room.me);person.dispatchEvent(new Event("change",{bubbles:true}));
    q("t36-results").scrollIntoView({block:"start"});return;
  }
  if(id==="back"){reset();return}
  if(id==="resume"&&read()?.code)return run("get",{code:read().code},false);
  if(!room)return;
  if(id==="share"){
    const url=location.origin+location.pathname+"#turnir="+room.code;
    try{await navigator.clipboard.writeText(url);message(t("Povabilo je kopirano. Pošlji ga prijateljem.","Invitation copied. Send it to your friends."));
      const copyMsg=err;setTimeout(()=>{if(err===copyMsg)message()},5000)}
    catch{prompt(t("Kopiraj povezavo","Copy link"),url)}
    return;
  }
  if(id==="leave"){
    const lobby=room.status==="lobby",cancel=lobby&&room.me===room.host;
    if(confirm(cancel?t("Prekličem turnir za vse?","Cancel for everyone?"):lobby?t("Zapustiš čakalnico?","Leave the lobby?"):t("Želiš predati dvoboj in izpasti s turnirja?","Forfeit your match and leave the competition?")))return run(cancel?"cancel":"leave");
    return;
  }
  if(id==="fill"){
    if(room.status!=="lobby"||room.host!==room.me||!room.canFillAI||room.players.length>=room.size)return;
    if(confirm(fillMessage(room.players.length,room.size)))return run("start_ai");
    return;
  }
  if(id==="begin"&&room.rules38)return run("start");
  if(!room.board)return;
  if(room.board.deadline&&now38()>=Date.parse(room.board.deadline)){nextPoll=0;return}
  if(id==="roll")return run("roll");
  if(b.dataset.amount||id==="switch"){
    const state=room.board;
    if(state.rolled.length||state.changes>=3)return;
    const set=b.closest(".ds-tour");
    if(!set)return;
    if(b.dataset.amount){
      for(const opt of set.querySelectorAll("[data-amount]"))opt.setAttribute("aria-pressed",String(opt===b));
      q("t36-switch").disabled=Number(b.dataset.amount)===state.dice;
      return;
    }
    const dice=Number(set.querySelector('[data-amount][aria-pressed="true"]')?.dataset.amount);
    if([1,2,3,4].includes(dice)&&dice!==state.dice)return run("switch",{dice});
    return;
  }
  if(id==="close")return run("close",{tiles:picked.slice()});
}
function mode(){
  if(!isActive()&&room){q("playMode").value="tournament";return}
  const active=isActive();q("game").classList.toggle("tournament36",active);
  panel.hidden=!active;
  if(active){render(true)}else{++seq;message()}
}
function option(){
  const sel=q("playMode");
  if(isPreview)q("playModeLabel").textContent=t("Način igre","Game mode");
  let o=sel.querySelector('[value="tournament"]');
  if(!o){o=new Option("","tournament");sel.add(o)}
  o.textContent=t("🏆 Turnir","🏆 Tournament");
}
function gameHelp(){
  if(!isActive())return;
  const list=q("t36-how")?.querySelector("ol");
  if(!list)return;
  q("helpTitle").textContent=t("Turnir • Navodila","Tournament • How to play");
  q("helpBody").replaceChildren(list.cloneNode(true));
  q("helpBody").firstChild.id="t36-help-section";
  q("helpBody").parentElement.scrollTop=0;
}
function boot(){
  if(!q("playMode")||panel)return;
  option();
  panel=document.createElement("section");panel.id="t36";panel.hidden=true;
  panel.innerHTML='<p id="t36-msg" role="status" hidden></p><p id="t36-flash" role="status" hidden></p><div id="t36-live"></div><div id="t36-results" hidden></div><div id="t36-how"></div>';
  q("extrasMount").after(panel);
  panel.addEventListener("click",e=>{
    if(e.target.closest(".tslot39")){showSlot39();return}
    const button=e.target.closest("[data-game],[data-watch38]");
    if(button&&room?.paced&&room.status==="playing"&&!ownLive()){
      const [r,slot]=(button.dataset.game||button.dataset.watch38).split("-").map(Number);
      const m=room.matches.find(g=>g.r===r&&g.slot===slot);
      if(m?.actor&&!m.win){
        viewing={r,slot};nextPoll=0;
        if(button.dataset.watch38){
          follow38=true;room.watch=null;render(true);
          panel.querySelector(".tplayer38")?.scrollIntoView({block:"start"});
        }
      }
    }
    onClick(e);
  });
  q("help")?.addEventListener("click",gameHelp);
  panel.addEventListener("keydown",ev=>{
    if(ev.key==="Enter"&&ev.target.id==="t36-code"){ev.preventDefault();q("t36-join")?.click()}
  });
  panel.addEventListener("input",e=>{
    if(e.target.id==="t36-size")preview();
    if(e.target.id==="t36-code")invite=e.target.value.trim().toUpperCase().split("#TURNIR=").at(-1);
  });
  q("playMode").addEventListener("change",mode);
  q("lang").addEventListener("change",()=>{option();if(isActive()){lastPoint="";message();render(true);if(!q("helpOverlay").hidden)gameHelp()}});
  if(isPreview){
    q("name").value="Lipe67";
    q("arenaCountry").value="SI";
    q("arenaCountry").dispatchEvent(new Event("change",{bubbles:true}));
  }
  if(isPreview||invite||previous?.code){
    q("playMode").value="tournament";q("playMode").dispatchEvent(new Event("change",{bubbles:true}));
    if(previous?.code&&(!invite||invite===previous.code)){
      let attempts=0;
      const resume=()=>{
        if(!isActive()||room||pending)return;
        if(!isPreview&&!window.LBCArenaV060?.arena.accountLoaded){
          if(++attempts<100)setTimeout(resume,120);
          return;
        }
        try{
          if(previous.code==="DEMO"&&previous.snapshot?.code==="DEMO"&&previous.snapshot?.status==="playing"&&previous.snapshot.paced){
            offline=true;runId=previous.runId;
            accept(window.LBCTournamentDemo.act(previous.snapshot,"get",{code:"DEMO"}),"resume",null)
          }else if(codeRx.test(previous.code))run("get",{code:previous.code},false);
        }catch{store(null);reset()}
      };resume();
    }
  }
  setInterval(()=>{
    if(!isActive()||!room||document.hidden)return;
    tick();
    if(!pending&&room.paced&&!room.board&&!room.watch&&room.status==="playing")render();
    if(["playing","lobby"].includes(room.status)&&!pending&&!net&&Date.now()>=nextPoll)run("get");
  },200);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)nextPoll=0});
  window.addEventListener("hashchange",()=>{
    if(room||pending)return;
    const c=location.hash.match(/^#turnir=([a-f0-9]{8})$/i);
    if(c){invite=c[1].toUpperCase();q("playMode").value="tournament";q("playMode").dispatchEvent(new Event("change"))}
  });
}
if(document.readyState==="complete")boot();else window.addEventListener("load",boot,{once:true});
})();

})();
