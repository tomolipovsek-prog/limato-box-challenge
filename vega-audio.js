/* LiMATO v0.6.31 · audio is optional. No game action waits for a fetch or playback. */
(()=>{
  "use strict";
  const get=id=>document.getElementById(id);
  const bar=get("vgSound"), status=get("vgSoundStatus");
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!bar||!Audio)return;
  const names={
    sl:["Glasba","Zvok kock"], en:["Music","Dice sounds"], de:["Musik","Würfelton"],
    fr:["Musique","Son des dés"], it:["Musica","Suono dei dadi"], es:["Música","Sonido de dados"],
    pt:["Música","Som dos dados"], zh:["音乐","骰子声"], hi:["संगीत","पासे की आवाज़"],
    ja:["音楽","サイコロの音"], ru:["Музыка","Звук костей"], hr:["Glazba","Zvuk kockica"],
    sr:["Muzika","Zvuk kockica"], sq:["Muzika","Zëri i zareve"], el:["Μουσική","Ήχος ζαριών"],
    he:["מוזיקה","צליל הקוביות"], ar:["الموسيقى","صوت النرد"], sw:["Muziki","Sauti ya kete"],
    ko:["음악","주사위 소리"], tr:["Müzik","Zar sesi"], id:["Musik","Suara dadu"],
    th:["เพลง","เสียงลูกเต๋า"], vi:["Nhạc","Tiếng xúc xắc"], pl:["Muzyka","Dźwięk kości"]
  };
  const labels=()=>names[get("lang")?.value]||names.en;
  function channel(key,button,file,initial){
    const pref="lbc-audio-"+key;
    let on=initial;
    try{const saved=localStorage.getItem(pref);if(saved!==null)on=saved==="1"}catch{}
    return {pref,on,button:get(button),file,buffer:null,loading:null};
  }
  const music=channel("music","vgMusic","vega-zvoncki.mp3?v=0631",false);
  const dice=channel("dice","vgRollFx","vega-kocke.mp3?v=0629",true);
  const musicLevel=.32;
  let ctx, loop, effect, serial=0, away=false, primed=false;
  const visible=()=>!document.hidden&&!away;
  function render(){
    bar.setAttribute("aria-label",labels().join(" · "));
    [music,dice].forEach((ch,i)=>{
      ch.button.querySelector("span").textContent=labels()[i];
      ch.button.setAttribute("aria-pressed",String(ch.on));
      ch.button.setAttribute("aria-busy",String(!!ch.loading&&ch.on));
    });
  }
  function failed(ch){
    if(!ch.on)return;
    ch.on=false;
    const label=labels()[ch===music?0:1];
    status.textContent=label+" · "+(get("lang").value==="sl"?"Zvok ni na voljo. Poskusi znova.":"Audio unavailable. Please try again.");
    status.hidden=false;render();
  }
  function load(ch){
    if(ch.buffer)return Promise.resolve(ch.buffer);
    if(!ch.loading){
      const abort=new AbortController();
      const timeout=setTimeout(()=>abort.abort(),18000);
      ch.loading=fetch(ch.file,{signal:abort.signal})
        .then(res=>{if(!res.ok)throw Error("audio");return res.arrayBuffer()})
        .then(bytes=>ctx.decodeAudioData(bytes))
        .then(buf=>(ch.buffer=buf))
        .catch(()=>{failed(ch);return null})
        .finally(()=>{clearTimeout(timeout);ch.loading=null;render()});
      render();
    }
    return ch.loading;
  }
  function stopMusic(){
    if(!loop)return;
    const {src,volume}=loop;
    loop=null;
    try{
      const t=ctx.currentTime;
      volume.gain.cancelScheduledValues(t);
      volume.gain.setTargetAtTime(0,t,.025);src.stop(t+.13);
    }catch{try{src.stop()}catch{}}
  }
  function stopDice(){
    serial++;
    if(effect){try{effect.stop()}catch{}effect=null;}
  }
  async function playMusic(){
    if(!ctx||!music.on||loop||!visible())return;
    try{
      const buffer=await load(music);
      if(!buffer||!music.on||loop||!visible())return;
      const src=ctx.createBufferSource(),volume=ctx.createGain();
      src.buffer=buffer;src.loop=true;
      volume.gain.setValueAtTime(0,ctx.currentTime);
      volume.gain.linearRampToValueAtTime(musicLevel,ctx.currentTime+.30);
      src.connect(volume);volume.connect(ctx.destination);
      src.start();loop={src,volume};
    }catch{failed(music)}
  }
  function makeRoomForDice(when){
    if(!loop||!music.on)return;
    const gain=loop.volume.gain;
    // Keep the music's attack gentle and the dice transient clear even on a phone.
    const now=ctx.currentTime;
    const level=gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level,now);
    gain.linearRampToValueAtTime(Math.min(level,musicLevel*.6),when);
    gain.setTargetAtTime(musicLevel,when+.43,.17);
  }
  async function roll(){
    if(!dice.on||!ctx||!visible())return;
    const token=++serial, since=performance.now();
    try{
      const buffer=await load(dice);
      // A late download must never replay a previous turn or a queued effect.
      if(!buffer||!visible()||!dice.on||serial!==token||performance.now()-since>650||ctx.state!=="running")return;
      const src=ctx.createBufferSource(),volume=ctx.createGain();
      src.buffer=buffer;
      // Variation is local and independent of the random numbers used to play.
      src.playbackRate.value=[.97,1.04,.91,1,.95,1.06,.92][token%7];
      volume.gain.value=.88;
      src.connect(volume);volume.connect(ctx.destination);
      if(effect)effect.stop();
      src.onended=()=>{if(effect===src)effect=null};
      const when=ctx.currentTime+.09;
      src.start(when);effect=src;
      makeRoomForDice(when);
    }catch{failed(dice)}
  }
  function resume(){
    if(!ctx||!visible())return;
    if(ctx.state!=="running")ctx.resume().catch(()=>{});
  }
  // Start the context synchronously during a user action, including Safari on iOS.
  function activate(){
    if(!visible()||(!dice.on&&!music.on))return;
    try{
      if(!ctx||ctx.state==="closed"){
        ctx=new Audio();
        primed=false;
      }
      resume();
      if(!primed){
        const src=ctx.createBufferSource();
        src.buffer=ctx.createBuffer(1,1,ctx.sampleRate);src.connect(ctx.destination);src.start();primed=true;
      }
      if(dice.on&&!dice.buffer&&!dice.loading)void load(dice);
      if(music.on&&!music.loading)void playMusic();
    }catch{failed(music);failed(dice)}
  }
  for(const ch of [music,dice]){
    ch.button.addEventListener("click",()=>{
      status.hidden=true;ch.on=!ch.on;
      try{localStorage.setItem(ch.pref,ch.on?"1":"0")}catch{}
      render();
      if(ch.on){activate();if(ch===dice)void roll()}
      else if(ch===music)stopMusic();
      else stopDice();
    });
  }
  function gesture(e){
    if(!e.isTrusted||bar.contains(e.target))return;
    if(!ctx||ctx.state!=="running"||(music.on&&!loop&&!music.loading))activate();
  }
  for(const type of ["click","touchend","keydown"])document.addEventListener(type,gesture,{capture:true,passive:true});
  function visibility(){
    if(!ctx)return;
    if(!visible()){
      stopDice();ctx.suspend().catch(()=>{});
    }else if(dice.on||music.on){
      resume();void playMusic();
    }
  }
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",()=>{away=true;visibility()});
  window.addEventListener("pageshow",()=>{away=false;visibility()});
  get("lang").addEventListener("change",render);
  window.addEventListener("load",render,{once:true});
  render();bar.hidden=false;
  window.LBCSound=Object.freeze({roll});
})();
