/* LiMATO Box Challenge v0.6.31 — Turn & Timer UI patch
   Additive patch: v0.6.0 core/Arena remains intact.
   Server-side ordering and timers are implemented by 01-ARENA-v0625.sql.
*/
(function(){
  "use strict";

  const q=id=>document.getElementById(id);

  const TXT={
    sl:{
      waiting:"Če ni dovolj igralcev, prosta mesta zapolnijo računalniški tekmeci.",
      mixed:"V tej tekmi sodelujejo tudi računalniški igralci.",
      human:"V tej tekmi igrajo samo ljudje.",
      hint:"Vsak vrže dve kocki. Začne igralec z najnižjo vsoto. Samo izenačeni mečejo znova. Čas za celo rundo je odvisen od Boxa. 1–9 = 40 s · 1–12 = 45 s · 1–15 = 50 s · 1–18 = 60 s. Po vsakih 1.000 dokončanih tekmah −1 s, največ −5 s.",
      title:"⚡ Arena: vrstni red in čas",
      body:"Žreb z dvema kockama določi vrstni red za vse runde. Začne igralec z najnižjo vsoto. Ob izenačenju znova mečejo samo izenačeni igralci. Ura teče skozi celotno igralčevo rundo — med meti, razmišljanjem in provokacijami. Če igralec konča prej, igra takoj preide na naslednjega. Če čas poteče, se runda zaključi z zatečenim rezultatom (preostale odprte številke + pribitki). Časi: Classic 40 s, Extended 45 s, Pro 50 s, Master 60 s. Po vsakih 1.000 dokončanih tekmah se igralčev čas zmanjša za 1 sekundo, največ za 5 sekund.",
      community:"🎤 Community Voice",
      communityBody:"Komentarji so omejeni na 75 znakov in gredo najprej v pregled. Provokacije in humor so dobrodošli; grožnje, grobe žaljivke, opolzkost in podobna vsebina niso sprejeti."
    },
    en:{
      waiting:"Computer players fill any open seats if there are not enough people.",
      mixed:"This match includes computer players.",
      human:"All players in this match are human.",
      hint:"Everyone rolls two dice. Lowest total starts. Only tied players roll again. Round time depends on the Box. 1–9 = 40 s · 1–12 = 45 s · 1–15 = 50 s · 1–18 = 60 s. Every 1,000 completed matches reduces time by 1 s, max −5 s.",
      title:"⚡ Arena: order and timer",
      body:"Two dice decide the order for all rounds. The lowest total starts. Tied players roll again. The clock runs for the player's entire round — throws, thinking and provocations included. If a player finishes early, play passes immediately. If time expires, the current round state becomes the score (remaining open numbers + penalties). Times: Classic 40 s, Extended 45 s, Pro 50 s, Master 60 s. Every 1,000 completed matches reduces that player's time by 1 second, up to 5 seconds.",
      community:"🎤 Community Voice",
      communityBody:"Comments are limited to 75 characters and are reviewed before entering the shared pool. Witty provocation and humor are welcome; threats, severe abuse and sexual obscenity are rejected."
    }
  };

  function lang(){
    return q("lang")?.value==="sl" ? "sl" : "en";
  }

  function updateVersion(){
    document.title="LiMATO Box Challenge v0.6.31";
    const sub=document.querySelector(".brandWrap p");
    if(sub) sub.textContent="Arena Beta v0.6.31";
  }

  function addArenaHint(){
    const panel=q("arenaPanel");
    if(!panel) return;
    let box=q("v061ArenaHint");
    if(!box){
      box=document.createElement("div");
      box.id="v061ArenaHint";
      box.style.cssText=[
        "margin-top:10px",
        "padding:10px 12px",
        "border:1px solid rgba(214,166,255,.35)",
        "border-radius:12px",
        "background:rgba(20,8,34,.35)",
        "line-height:1.35",
        "font-size:.92rem",
        "opacity:.94"
      ].join(";");
      const head=panel.querySelector(".v060-arenaHead");
      if(head) head.after(box); else panel.prepend(box);
    }
    const a=window.LBCArenaV060?.arena, text=TXT[lang()];
    // Report the kind of match without identifying individual opponents.
    const status=!a?.match||!a.players.length ? "waiting" :
      a.players.some(p=>p.is_ai) ? "mixed" :
      a.players.length===Number(a.match.player_count) ? "human" : "waiting";
    const hint=text[status]+" "+text.hint;
    if(box.textContent!==hint)box.textContent=hint;
  }

  function appendHelp(){ /* v0.6.17: MASTER help lives in script.js for all 24 languages. */ }

  function wireCommunityButton(){
    const area=q("v060CommentBody");
    const btn=q("v060CommentSubmit");
    if(!area||!btn) return;

    const sync=()=>{
      const n=area.value.trim().length;
      btn.disabled=n<3 || n>75;
    };
    area.addEventListener("input",sync);
    btn.addEventListener("click",()=>setTimeout(sync,150));
    sync();
  }

  function refresh(){
    updateVersion();
    addArenaHint();
    appendHelp();
    wireCommunityButton();
  }

  // v0.6.0 mounts synchronously before its first await, but wait a moment
  // so this patch is safe even if script loading order changes later.
  if(window.LBCArenaV060)window.LBCArenaV060.updateHint=addArenaHint;
  setTimeout(refresh,80);
  setTimeout(refresh,500);

  q("help")?.addEventListener("click",()=>setTimeout(appendHelp,0));
  q("lang")?.addEventListener("change",()=>setTimeout(()=>{
    addArenaHint();
    appendHelp();
  },0));
})();
