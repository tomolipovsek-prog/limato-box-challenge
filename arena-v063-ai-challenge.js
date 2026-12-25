/* LiMATO Box Challenge v0.6.30 — AI Challenge
   Additive patch: keeps Solo / Invite / Arena / Hard Mode intact.
   AI opponent uses the same Box, rounds, dice-change penalties and scoring rules.
*/
(()=>{
"use strict";
const $=id=>document.getElementById(id);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function aiPause(ms){ await sleep(Math.max(80,Math.round(ms))); }

const TURN_SECONDS={9:40,12:45,15:50,18:60};
const ai={
  enabled:false, started:false, level:"challenger", results:[], roundLogs:[], running:false,
  turnTimer:null, turnEndsAt:0, turnOwner:null, starter:"human", generation:0, orderFirst:"human", orderWaiting:false, orderHuman:null, orderAI:null, style:null, lastHumanResultsSeen:0
};

function turnSeconds(){
  return TURN_SECONDS[Number(s?.max)] || 40;
}
function renderTurnTimer(){
  const el=$("aiTurnTimer");
  if(!el)return;
  if((!s?.active && !(ai.running && ai.turnOwner==="ai")) || !ai.turnEndsAt){el.textContent="--:--";return;}
  const left=Math.max(0,Math.ceil((ai.turnEndsAt-Date.now())/1000));
  el.textContent=`${String(Math.floor(left/60)).padStart(2,"0")}:${String(left%60).padStart(2,"0")}`;
  const wrap=$("aiTurnTimerWrap");
  if(wrap){
    wrap.style.color=left<=7?"#ff9a9a":"#ffd66d";
    const title=wrap.querySelector("div");
    if(title) title.textContent=ai.turnOwner==="ai"?"⏱️ ODŠTEVALNIK — LiMATO AI":"⏱️ ODŠTEVALNIK — IGRALEC";
  }
}
function stopTurnTimer(){
  if(ai.turnTimer){clearInterval(ai.turnTimer);ai.turnTimer=null;}
  ai.turnEndsAt=0; ai.turnOwner=null;
  renderTurnTimer();
}
function startTurnTimer(owner="human"){
  stopTurnTimer();
  if($("playMode")?.value==="arena")return;
  // v0.6.18: after the human finishes the LAST round, core sets s.active=false
  // before LiMATO AI has replayed that same round. Human timers still require
  // an active round; AI timers are allowed while the AI playback is running.
  if(owner==="human" && !s?.active)return;
  if(owner==="ai" && !ai.running)return;
  ai.turnOwner=owner;
  ai.turnEndsAt=Date.now()+turnSeconds()*1000;
  renderTurnTimer();
  ai.turnTimer=setInterval(()=>{
    renderTurnTimer();
    if(Date.now()>=ai.turnEndsAt){
      const expiredOwner=ai.turnOwner;
      if(expiredOwner==="human" && !ai.running && s?.active){
        stopTurnTimer();
        finish("⏱️ Čas je potekel.");
      }
      // AI timeout is consumed cooperatively by showAIRound; do not call human finish().
    }
  },200);
}
function turnExpired(owner){return ai.turnOwner===owner && ai.turnEndsAt && Date.now()>=ai.turnEndsAt;}

function injectUI(){
  const pm=$("playMode");
  if(!pm) return;

  if(!pm.querySelector('option[value="ai"]')){
    const opt=document.createElement("option");
    opt.value="ai";
    opt.textContent="🤖 Proti AI";
    pm.appendChild(opt);
  }

  const mount=$("extrasMount");
  if(!mount || $("aiChallengeBox")) return;

  const box=document.createElement("section");
  box.id="aiChallengeBox";
  box.className="aiChallengeBox";
  box.hidden=true;
  box.innerHTML=`
    <b>🤖 AI CHALLENGE</b>
    <div class="aiChallengeGrid">
      <label><span>Težavnost AI</span>
        <select id="aiLevel">
          <option value="beginner">🟢 Začetnik</option>
          <option value="challenger" selected>🟡 Izzivalec</option>
          <option value="master">🔴 Mojster</option>
        </select>
      </label>
    </div>
    <div id="aiScoreCard" class="aiScoreCard" hidden>
      <div class="aiScoreRows" style="align-items:stretch">
        <div style="padding:10px">
          👤 <b id="aiHumanName">Igralec</b><br><strong id="aiHumanTotal">0</strong>
          <div style="margin-top:8px;font-weight:800;color:#ffd66d">Rezultati</div>
          <div id="aiHumanRounds" style="margin-top:5px;line-height:1.6">R1: – &nbsp; R2: – &nbsp; R3: –</div>
        </div>
        <div style="padding:10px">
          🤖 <b id="aiOpponentName">LiMATO AI</b><br><strong id="aiOpponentTotal">0</strong>
          <div style="margin-top:8px;font-weight:800;color:#ffd66d">Rezultati</div>
          <div id="aiOpponentRounds" style="margin-top:5px;line-height:1.6">R1: – &nbsp; R2: – &nbsp; R3: –</div>
        </div>
      </div>
      <div id="aiRoundInfo" style="display:none"></div>
      <div id="aiStartRoll" style="margin-top:10px;padding:10px;border-radius:10px;background:rgba(0,0,0,.18);text-align:center;font-weight:800" hidden></div>
      <div id="aiLive" style="margin-top:10px;padding:10px;border-radius:10px;background:rgba(0,0,0,.18);text-align:center;line-height:1.55" hidden></div>
      <div id="aiVerdict" class="aiVerdict"></div>
    </div>`;
  mount.appendChild(box);
  mountTurnTimerInResultsPanel();

  pm.addEventListener("change",()=>{ai.started=false; syncMode(); stopTurnTimer(); syncUnifiedTimerMode();});
  $("name")?.addEventListener("input",()=>{
    if($("aiHumanName")) $("aiHumanName").textContent=$("name").value.trim()||"Igralec";
  });
  $("aiLevel").addEventListener("change",()=>{
    ai.level=$("aiLevel").value;
    renderAI();
  });
}



function mountTurnTimerInResultsPanel(){
  if($("aiTurnTimerWrap")) return;
  const results=$("results");
  if(!results || !results.parentElement) return;
  const wrap=document.createElement("div");
  wrap.id="aiTurnTimerWrap";
  wrap.style.cssText="margin:8px 0 10px;padding:10px;border:1px solid rgba(255,214,109,.45);border-radius:12px;text-align:center;font-weight:900;color:#ffd66d";
  wrap.innerHTML=`<div style="font-size:14px;margin-bottom:5px">⏱️ ODŠTEVALNIK</div><div id="aiTurnTimer" style="font-size:28px;line-height:1">--:--</div>`;
  results.parentElement.insertBefore(wrap,results);
}



async function decideWhoStarts(){
  if(!ai.enabled)return "human";
  const host=$("aiStartRoll");
  // The draw uses HTML for emphasis. Treat the nickname only as text.
  const nick=document.createElement("span");
  nick.textContent=$("name")?.value.trim()||"Igralec";
  const human=nick.innerHTML;
  ai.orderWaiting=true; ai.orderHuman=null; ai.orderAI=null;
  // Alternate who is invited to make the first live order roll from match to match.
  const first=ai.orderFirst;
  ai.orderFirst=first==="human"?"ai":"human";
  if(host){host.hidden=false;host.innerHTML=`🎲 <b>MET ZA VRSTNI RED</b><br>Vsak vrže 4 kocke — nižji seštevek začne.<br><br>${first==="human"?`👤 <b>${human}</b> prvi: pritisni <b>VRZI KOCKE</b>.`:`🤖 <b>LiMATO AI</b> prvi meče…`}`;}
  const roll4=()=>Array.from({length:4},()=>1+Math.floor(Math.random()*6));
  const display=async(vals,label)=>{
    showDice(vals); const total=vals.reduce((a,b)=>a+b,0);
    if(host) host.innerHTML=`🎲 <b>MET ZA VRSTNI RED</b><br>${label}: ${vals.join(" + ")} = <b>${total}</b>`;
    await sleep(3000); return total;
  };
  const humanRoll=()=>new Promise(resolve=>{
    const b=$("roll"); if(!b){resolve(null);return;}
    b.disabled=false;
    const handler=async e=>{e.preventDefault();e.stopImmediatePropagation();b.removeEventListener("click",handler,true);b.disabled=true;resolve(await display(roll4(),`👤 ${human}`));};
    b.addEventListener("click",handler,true);
  });
  const aiRoll=async()=>{if(host)host.innerHTML=`🎲 <b>MET ZA VRSTNI RED</b><br>🤖 LiMATO AI meče 4 kocke…`;await sleep(700);return display(roll4(),"🤖 LiMATO AI");};
  let hs,as;
  do{
    if(first==="human"){hs=await humanRoll();as=await aiRoll();}
    else{as=await aiRoll();if(host)host.innerHTML+=`<br>👤 <b>${human}</b>: pritisni <b>VRZI KOCKE</b>.`;hs=await humanRoll();}
    if(hs===as && host){host.innerHTML+=`<br>🤝 <b>Izenačeno — ponovni met.</b>`;await sleep(1500);}
  }while(hs===as);
  const starter=hs<as?"human":"ai";
  ai.orderWaiting=false;
  if(host)host.innerHTML=`🎲 <b>MET ZA VRSTNI RED</b><br>👤 ${human}: <b>${hs}</b> &nbsp; • &nbsp; 🤖 LiMATO AI: <b>${as}</b><br>🏁 <b>NA POTEZI: ${starter==="human"?human:"LiMATO AI"}</b>`;
  $("dice").innerHTML="";
  await sleep(1200);
  return starter;
}
function syncMode(){
  const pm=$("playMode");
  ai.enabled=pm?.value==="ai";
  ai.level=$("aiLevel")?.value||"challenger";
  if($("aiChallengeBox")) $("aiChallengeBox").hidden=!ai.enabled;
  if($("aiScoreCard")) $("aiScoreCard").hidden=!ai.enabled;
}
function subsets(nums,target){
  const out=[];
  function rec(i,left,cur){
    if(left===0){out.push(cur.slice());return}
    if(left<0||i>=nums.length)return;
    rec(i+1,left-nums[i],[...cur,nums[i]]);
    rec(i+1,left,cur);
  }
  rec(0,target,[]);
  return out;
}
function defaultDiceFor(max){return ({9:2,12:2,15:3,18:4})[max]||2}

// Changes cost exactly what changeDice charges a human, before the next throw.
const changeCost=[2,3,4];
const chance=[new Float64Array(25)];
chance[0][0]=1;
for(let d=1;d<=4;d++){
  const row=new Float64Array(25);
  for(let t=d;t<=6*d;t++)for(let face=1;face<=Math.min(t,6);face++)row[t]+=chance[d-1][t-face]/6;
  chance.push(row);
}

// A board is a subset of the remaining tiles. Each subset has 16 cases
// (0–3 changes already used, 1–4 dice). Values are expected points still
// closable, net of FUTURE fees. Solve small boards bottom-up, so a phone
// never has to build a table for all 2^18 positions of the largest Box.
async function solveBoard(tiles){
  const limit=1<<tiles.length, totals=new Uint8Array(limit);
  const fixed=new Float32Array(limit*16), best=new Float32Array(limit*16);
  const byTarget=new Float32Array(25*16);
  let start=Date.now();
  for(let mask=1;mask<limit;mask++){
    // Let the UI breathe on slower phones while filling a cold table.
    if(mask%128===0&&Date.now()-start>=6){await sleep(0);start=Date.now();}
    const low=mask & -mask;
    totals[mask]=totals[mask^low]+tiles[31-Math.clz32(low)];
    byTarget.fill(0);
    // Compare every legal way to cover the same observed total.
    for(let sub=mask;sub;sub=(sub-1)&mask){
      const t=totals[sub];
      if(t>24)continue;
      const after=(mask^sub)*16;
      for(let j=0;j<16;j++){
        const gain=t+best[after+j], k=t*16+j;
        if(gain>byTarget[k])byTarget[k]=gain;
      }
    }
    const base=mask*16;
    for(let j=0;j<16;j++){
      const d=(j&3)+1;
      let gain=0;
      // A missed total closes zero points and ends the round.
      for(let t=d;t<=6*d;t++)gain+=chance[d][t]*byTarget[t*16+j];
      fixed[base+j]=gain;
    }
    for(let j=0;j<16;j++){
      const changes=j>>2;
      let gain=fixed[base+j];
      if(changes<3){
        const next=base+4*(changes+1);
        for(let i=0;i<4;i++)if(i!==(j&3))gain=Math.max(gain,fixed[next+i]-changeCost[changes]);
      }
      best[base+j]=gain;
    }
  }
  const position=items=>items.reduce((mask,tile)=>mask|(1<<tiles.indexOf(tile)),0);
  return {
    dice(open,d,changes,margin){
      if(changes>=3)return d;
      const base=position(open)*16+changes*4;
      let choice=d, gain=fixed[base+d-1]+margin;
      for(let i=1;i<=4;i++){
        const candidate=fixed[base+4+i-1]-changeCost[changes];
        if(d!==i&&candidate>gain){choice=i;gain=candidate;}
      }
      return choice;
    },
    value(left,d,changes){return best[position(left)*16+changes*4+d-1];}
  };
}
const fullBoxCache=new Map();
function strategyFor(open,max){
  if(open.length!==max)return solveBoard(open);
  if(!fullBoxCache.has(max))fullBoxCache.set(max,solveBoard(open));
  return fullBoxCache.get(max);
}

// On large, dense boards prefer to clear expensive tiles with a single
// selection and keep combinations available for likely follow-up rolls.
function openingValue(left,d){
  let sums=1, risk=0;
  for(const n of left){sums|=sums<<n;risk+=n*n;}
  let gain=0;
  for(let t=d;t<=6*d;t++)if(sums&(1<<t))gain+=chance[d][t]*t;
  return gain+left.length*.32-risk*.003;
}
// A profile belongs to a seat for the entire match, not to its skill level.
// Rank spans 0 (quick) to 1 (deliberate). Warm-up, follow-through and the
// tendency to stop and reconsider vary independently between opponents.
function playingStyle(rank){
  return {
    pace:.73+.55*rank+Math.random()*.05,
    follow:.70+.68*Math.random(),
    rethink:.09+.19*Math.random(),
    spread:.34+.29*Math.random()
  };
}
function roundRhythm(style,max){
  const pace=style.pace*(.92+Math.random()*.16);
  const boxScale=({9:1,12:.96,15:.9,18:.87})[max]||1;
  let flow=0,previous=0,justPaused=false;
  const start=Math.round(580+pace*(400+Math.random()*1240));
  function step(m,seconds){
    // Use only visible information from this roll, never later throws or the score.
    const extra=Math.max(0,(m.move?.length||1)-1);
    const branch=Math.min(1,Math.log2(Math.max(1,m.options))/2.7);
    const effort=Math.min(1,branch*.7+extra*.23+(m.switchPenalty ? .19:0));
    const easy=m.move&&m.options===1&&!extra&&!m.switchPenalty;
    const urgency=Math.max(.38,Math.min(1,(seconds-1)/(6+1.9*m.openBefore.length)));
    const seed=Math.random()*2-1;
    flow=.41*flow+.59*seed;
    const rethink=!justPaused&&m.move&&!easy&&Math.random()<style.rethink*(.55+effort);
    justPaused=!!rethink;
    const linger=rethink?880+Math.random()*1480:0;
    const reaction=!m.move?700:easy?580:870+1270*effort;
    const thinking=(reaction*(1+style.spread*(.6*seed+.4*flow))+130+Math.random()*510+linger);
    const follow=(m.move?410+Math.random()*970:490+Math.random()*530)*style.follow;
    // Keep the 900 ms die animation and a readable board even on a quick play.
    const factor=.85*pace*urgency*boxScale;
    const after=Math.max(480,Math.min(1900,Math.round(230+factor*follow)));
    let before=900+Math.round(Math.max(390,Math.min(4850,thinking*factor)));
    // A quick run or second look breaks up near-identical consecutive beats.
    if(previous&&Math.abs(before+after-previous)<380&&urgency>.8){
      before+=(seed>0||before<2060)?520+Math.round(Math.random()*460):-460;
    }
    before=Math.min(before,7200-after);
    previous=before+after;
    return {before,after};
  }
  return {start,step};
}

// Occasionally prefer a plausible but less valuable combination. There is
// no re-roll, no change to valid sums, and no adjustment to match standings.
function chooseMove(opts,open,level,plan,d,changes,attention){
  if(!opts.length)return null;
  if(opts.length===1)return opts[0];
  if(level==="beginner")return opts[Math.floor(Math.random()*opts.length)];
  const ranked=opts.map(c=>{
    const left=open.filter(n=>!c.includes(n));
    return {c,value:plan?plan.value(left,d,changes):openingValue(left,d)};
  }).sort((a,b)=>b.value-a.value);
  const easier=level==="club", expert=level==="master";
  // A single oversight per round at most. Wait for a genuine choice on a
  // solved board, avoid catastrophic moves and prefer a simple alternative.
  if(plan&&!attention.slipped&&Math.random()<attention.chance){
    const limit=expert?3.5:easier?6.5:5;
    const alternatives=ranked.slice(1).filter(x=>{
      const loss=ranked[0].value-x.value;
      return loss>=.7&&loss<=limit;
    }).sort((a,b)=>a.c.length-b.c.length || b.value-a.value);
    if(alternatives.length){
      attention.slipped=true;
      return alternatives[Math.floor(Math.random()*Math.min(3,alternatives.length))].c;
    }
  }
  // Other variations are near-equivalent; no continuing cascade of blunders.
  const tolerance=plan?(expert ? 0.08:easier ? 0.65:.35):.65;
  if(Math.random()<(expert ? 0.12:easier ? 0.33:.22)){
    const near=ranked.slice(1,4).filter(x=>ranked[0].value-x.value<=tolerance);
    if(near.length)return near[Math.floor(Math.random()*near.length)].c;
  }
  return ranked[0].c;
}

async function playAIRound(max,level){
  let open=Array.from({length:max},(_,i)=>i+1),penalty=0,switches=0;
  let dice=defaultDiceFor(max),throws=0,moves=[],plan=null;
  const attention={slipped:false,chance:level==="master" ? .065:level==="club" ? .23:.135};
  while(open.length&&throws<max){
    // Cache the whole Classic and Extended table. Larger boxes transition
    // to the exact solver once only ten tiles remain (at most 1024 states).
    if(!plan&&(max<=12||open.length<=10)&&level!=="beginner")plan=await strategyFor(open,max);
    // Open with the same standard dice as the player. A lower-skill
    // opponent only switches when its expected benefit is more decisive.
    const margin=level==="master"?0:level==="club"?1.5:.7;
    const nd=plan&&throws>0?plan.dice(open,dice,switches,margin):dice;
    let switchPenalty=0;
    if(nd!==dice){
      switchPenalty=changeCost[switches];
      penalty+=switchPenalty; switches++; dice=nd;
    }
    const vals=Array.from({length:dice},()=>1+Math.floor(Math.random()*6));
    const target=vals.reduce((a,b)=>a+b,0); throws++;
    const opts=subsets(open,target);
    const move=chooseMove(opts,open,level,plan,dice,switches,attention);
    moves.push({vals,target,options:opts.length,move:move?move.slice():null,dice,switchPenalty,openBefore:open.slice()});
    if(!move)break;
    open=open.filter(n=>!move.includes(n));
  }
  return {score:open.reduce((a,b)=>a+b,0)+penalty,penalty,throws,open,moves,slipped:attention.slipped};
}

// The public entry point supplies Arena seats only. The optional beginner
// in the local duel calls playAIRound directly and stays beginner-friendly.
window.LiMATOAIEngine=window.LiMATOAIEngine||{};
Object.assign(window.LiMATOAIEngine,{playingStyle,roundRhythm});
window.LiMATOAIEngine.playRound=(max,level="challenger")=>playAIRound(Number(max)||9,level==="beginner"?"club":level);

function levelName(){return ai.level==="beginner"?"🟢 Začetnik":ai.level==="master"?"🔴 Mojster":"🟡 Izzivalec"}
function renderAI(){
  if(!$("aiScoreCard"))return;
  $("aiScoreCard").hidden=!ai.enabled;
  if(!ai.enabled)return;
  $("aiHumanName").textContent=$("name")?.value.trim()||$("player")?.textContent.trim()||"Igralec";
  $("aiOpponentName").textContent="LiMATO AI "+levelName();
  $("aiHumanTotal").textContent=(typeof s!=="undefined"&&Array.isArray(s.results))?s.results.reduce((a,b)=>a+b,0):0;
  $("aiOpponentTotal").textContent=ai.results.reduce((a,b)=>a+b,0);
  const rounds=(typeof s!=="undefined"&&s.rounds)?s.rounds:3;
  const humanRounds=Array.from({length:rounds},(_,i)=>`R${i+1}: ${s.results[i]??"–"}`).join(" &nbsp; • &nbsp; ");
  const aiRounds=Array.from({length:rounds},(_,i)=>`R${i+1}: ${ai.results[i]??"–"}`).join(" &nbsp; • &nbsp; ");
  if($("aiHumanRounds")) $("aiHumanRounds").innerHTML=humanRounds;
  if($("aiOpponentRounds")) $("aiOpponentRounds").innerHTML=aiRounds;
}

function setLiveBase(html){
  const live=$("aiLive"); if(!live)return;
  live.dataset.base=html; live.innerHTML=html;
}
function flashAICloseButton(on){
  const b=$("close"); if(!b)return;
  if(on){
    if(!b.dataset.aiOldStyle) b.dataset.aiOldStyle=b.getAttribute("style")||"";
    b.disabled=true;
    b.style.setProperty("background","#ffffff","important");
    b.style.setProperty("color","#21152f","important");
    b.style.setProperty("border-color","#ffffff","important");
    b.style.setProperty("opacity","1","important");
    b.style.setProperty("box-shadow","0 0 16px rgba(255,255,255,.45)","important");
  }else{
    const old=b.dataset.aiOldStyle;
    if(old!==undefined){
      if(old) b.setAttribute("style",old); else b.removeAttribute("style");
      delete b.dataset.aiOldStyle;
    }
    b.disabled=true;
  }
}

function humanRoundSnapshot(){
  return {
    open:Array.isArray(s.open)?s.open.slice():[], sel:Array.isArray(s.sel)?s.sel.slice():[],
    target:s.target, dice:s.dice, penalty:s.penalty, rolled:s.rolled, rolling:s.rolling,
    switches:s.switches, perfect:s.perfect
  };
}
function restoreHumanSnapshot(h){
  if(!h)return;
  s.open=h.open.slice(); s.sel=h.sel.slice(); s.target=h.target; s.dice=h.dice;
  s.penalty=h.penalty; s.rolled=h.rolled; s.rolling=h.rolling;
  s.switches=h.switches; s.perfect=h.perfect;
  renderTiles(); $("dice").innerHTML=""; update(); renderResults();
}

async function showAIRound(roundIndex,r){
  const live=$("aiLive");
  if(!live)return r;
  const renderAITiles=open=>{
    const host=$("tiles"); if(!host)return;
    host.innerHTML="";
    for(let n=1;n<=s.max;n++){
      const e=document.createElement("div");
      e.className="tile "+(open.includes(n)?"open":"closed"); e.textContent=n; host.appendChild(e);
    }
  };
  const restoreHumanBoard=()=>{renderTiles();$("dice").innerHTML="";$("target").textContent=s.target??"–";$("selected").textContent=sum(s.sel||[]);update();};
  let actualOpen=Array.from({length:s.max},(_,i)=>i+1), actualPenalty=0, completedThrows=0;
  live.hidden=false;
  setLiveBase(`🤖 <b>LiMATO AI — runda ${roundIndex+1}</b><br>🎲 Na potezi je LiMATO AI`);
  if($("ai")) $("ai").textContent="🤖 LiMATO AI je na potezi…";
  const rhythm=roundRhythm(ai.style||playingStyle(.5),Number(s.max));
  await aiPause(rhythm.start);

  for(let i=0;i<r.moves.length;i++){
    if(turnExpired("ai")) break;
    const m=r.moves[i];
    const timing=rhythm.step(m,(ai.turnEndsAt-Date.now())/1000);
    const decision=timing.before-900;
    const prep=120+Math.random()*150;
    const closeTime=Math.max(160,decision*(.18+Math.random()*.27));
    const think=m.move?decision-closeTime:decision;
    const tail=timing.after-prep;

    if(m.switchPenalty){
      actualPenalty+=m.switchPenalty;
      setLiveBase(`🤖 <b>LiMATO AI — runda ${roundIndex+1}</b><br>🔄 Zamenja število kock na <b>${m.dice}</b> &nbsp; (+${m.switchPenalty} pribitka)`);
      $("diceCount").textContent=m.dice; $("penalty").textContent=actualPenalty;
      await aiPause(250+Math.random()*360); if(turnExpired("ai")) break;
    }

    renderAITiles(actualOpen); $("target").textContent="–"; $("selected").textContent="0";
    $("score").textContent=actualOpen.reduce((a,b)=>a+b,0)+actualPenalty; $("dice").innerHTML="";
    setLiveBase(`🤖 <b>LiMATO AI — met ${i+1}</b><br>🎲 Meče <b>${m.dice}</b> ${m.dice===1?"kocko":"kocke"}…`);
    if($("ai")) $("ai").textContent=`🤖 LiMATO AI meče ${m.dice} — met ${i+1}`;
    await aiPause(prep); if(turnExpired("ai")) break;

    showDice(m.vals); await sleep(900); if(turnExpired("ai")) break;
    completedThrows++; $("target").textContent=m.target;
    setLiveBase(`🤖 <b>LiMATO AI — met ${i+1}</b><br>🎲 ${m.vals.join(" + ")} = <b>${m.target}</b><br>🧠 Razmišlja…`);
    await aiPause(think); if(turnExpired("ai")) break;

    if(m.move){
      const tiles=[...document.querySelectorAll("#tiles .tile")];
      m.move.forEach(n=>tiles[n-1]?.classList.add("selected"));
      $("selected").textContent=m.move.reduce((a,b)=>a+b,0);
      setLiveBase(`🤖 <b>LiMATO AI — met ${i+1}</b><br>🧠 Izbere: <b>${m.move.join(" + ")}</b>`);
      flashAICloseButton(true);
      await aiPause(closeTime); if(turnExpired("ai")){flashAICloseButton(false);break;}
      // Confirm one complete combination, just like a human click.
      actualOpen=actualOpen.filter(n=>!m.move.includes(n));
      renderAITiles(actualOpen);
      $("score").textContent=actualOpen.reduce((a,b)=>a+b,0)+actualPenalty;
      $("selected").textContent="0"; $("target").textContent="–"; $("dice").innerHTML=""; flashAICloseButton(false);
      if(!actualOpen.length||turnExpired("ai"))break;
      await aiPause(tail);
    }else{
      setLiveBase(`${live.dataset.base||live.innerHTML}<br>⛔ Ni veljavne kombinacije. Runda je končana.`);
      await aiPause(timing.after);
      break;
    }
  }
  const timedOut=turnExpired("ai");
  const actual={...r,score:actualOpen.reduce((a,b)=>a+b,0)+actualPenalty,penalty:actualPenalty,throws:completedThrows,open:actualOpen};
  setLiveBase(`🤖 <b>LiMATO AI — konec runde ${roundIndex+1}</b><br>${timedOut?"⏱️ Čas je potekel.<br>":""}Rezultat: <b>${actual.score}</b>${actual.penalty?` &nbsp; (pribitek ${actual.penalty})`:""}`);
  if($("ai")) $("ai").textContent=`🤖 AI R${roundIndex+1}: ${actual.score}`;
  stopTurnTimer(); flashAICloseButton(false); await aiPause(350); restoreHumanBoard(); return actual;
}
function waitForFinalAI(){
  if(!ai.started || s.results.length!==s.rounds || ai.results[s.rounds-1]!==undefined)return;
  // Solo unlocks the controls when the last human score is saved. In a duel
  // the AI may still have its last round to play before the result is final.
  lockSetup(true);
  $("new").disabled=true;
}

async function runAIForHumanRound(roundIndex){
  if(!ai.enabled || ai.running || ai.results[roundIndex] !== undefined) return;
  waitForFinalAI();
  ai.running=true;
  stopTurnTimer();
  const humanState=humanRoundSnapshot();
  // During AI play the human cannot accidentally advance or throw.
  if($("roll")) $("roll").disabled=true;
  if($("close")) $("close").disabled=true;
  if($("change")) $("change").disabled=true;
  if($("diceChoice")) $("diceChoice").disabled=true;
  if($("next")) $("next").hidden=true;
  try{
    if($("ai")) $("ai").textContent="🤖 LiMATO AI razmišlja…";
    startTurnTimer("ai");
    const planned=await playAIRound(s.max,ai.level);
    const r=await showAIRound(roundIndex,planned);
    ai.results[roundIndex]=r.score;
    ai.roundLogs[roundIndex]=r;
  } finally {
    restoreHumanSnapshot(humanState);
    ai.running=false;
    renderAI();
    if(s?.active && $("ai")) $("ai").textContent=`👤 Na potezi: ${$("name")?.value.trim()||"Igralec"}`;
  }
}

function finalVerdict(){
  if(!ai.started || !ai.enabled || s.results.length!==s.rounds || ai.results.filter(v=>v!==undefined).length!==s.rounds) return;
  stopTurnTimer();
  const h=s.results.reduce((a,b)=>a+b,0),a=ai.results.reduce((x,y)=>x+y,0);
  const human=$("name")?.value.trim()||"Igralec";
  $("aiVerdict").textContent=
    h<a ? `🏆 Zmagovalec je ${human}! ${h} : ${a}` :
    h>a ? `🏆 Zmagovalec je LiMATO AI! ${h} : ${a}` :
          `🤝 Neodločeno! ${h} : ${a}`;
  ai.started=false;
  lockSetup(false);
  $("new").disabled=false;
  window.LBCArenaV060.completedMatch("ai");
}
function resetAI(){
  stopTurnTimer();
  syncMode(); ai.results=[]; ai.roundLogs=[]; ai.running=false; ai.starter="human";
  ai.style=ai.enabled?playingStyle(.15+.7*Math.random()):null;
  ai.lastHumanResultsSeen=0; aiAutoAdvancePending=false;
  if($("aiStartRoll")){$("aiStartRoll").hidden=true;$("aiStartRoll").innerHTML="";}
  if($("aiVerdict"))$("aiVerdict").textContent="";
  if($("aiRoundInfo"))$("aiRoundInfo").textContent="";
  if($("aiLive")){$("aiLive").textContent="";$("aiLive").hidden=true;}
  renderAI();
}

const oldStart=startMatch;
startMatch=async function(){
  resetAI();
  oldStart();
  ai.started=ai.enabled;
  mountTurnTimerInResultsPanel();
  if(!ai.enabled){ if($("playMode")?.value!=="arena" && s.active) startTurnTimer("human"); return; }

  $("aiScoreCard").hidden=false;
  mountTurnTimerInResultsPanel();
  renderAI();
  // Nobody can play while the live 4-dice order roll is running.
  if($("roll")) $("roll").disabled=true; if($("close")) $("close").disabled=true; if($("change")) $("change").disabled=true; if($("diceChoice")) $("diceChoice").disabled=true;
  ai.starter=await decideWhoStarts();
  renderAI();
  if(ai.starter==="ai") await runAIForHumanRound(0);
  // Human receives the same restored round state and a fresh, merciless timer.
  if(s.active){$("roll").disabled=false;$("change").disabled=s.switches>=3;$("diceChoice").disabled=s.switches>=3;startTurnTimer("human");}
};

// v0.6.15 — in AI Challenge the match flows by itself. Once BOTH players have
// completed the current round, advance to the next round automatically.
let aiAutoAdvancePending=false;
function scheduleAIAutoAdvance(){
  if(!ai.enabled || aiAutoAdvancePending || ai.running || !s?.active) return;
  const idx=s.round-1;
  if(idx<0 || s.results.length<=idx || ai.results[idx]===undefined) return;
  if(s.round>=s.rounds) return;
  aiAutoAdvancePending=true;
  if($("next")) $("next").hidden=true;
  setMsg("Runda je zaključena. Samodejno nadaljujem…");
  setTimeout(async()=>{
    try{
      if(!ai.enabled || ai.running || !s?.active || s.round>=s.rounds) return;
      const doneIdx=s.round-1;
      if(s.results.length<=doneIdx || ai.results[doneIdx]===undefined) return;
      await nextRound();
    } finally { aiAutoAdvancePending=false; }
  },650);
}

const oldFinish=finish;
finish=function(reason){
  if($("playMode")?.value!=="arena") stopTurnTimer();
  const before=s.results.length;
  const ret=oldFinish(reason);
  const idx=before;

  if(ai.enabled && s.results.length>before){
    waitForFinalAI();
    renderAI();
    if($("next")) $("next").hidden=true;
    (async()=>{
      // v0.6.13: HUMAN -> AI is automatic. No click on NEXT/ROLL is required to wake the AI.
      if(ai.results[idx]===undefined){
        if($("ai")) $("ai").textContent="🤖 Na potezi: LiMATO AI";
        await aiPause(180);
        await runAIForHumanRound(idx);
      }
      renderAI();
      const humanDone=s.results.length>=s.rounds;
      const aiDone=ai.results.filter(v=>v!==undefined).length>=s.rounds;
      if(humanDone && aiDone){
        if($("next")) $("next").hidden=true;
        finalVerdict();
      }else if(!humanDone){
        scheduleAIAutoAdvance();
      }
    })();
  }
  return ret;
};

const oldNext=nextRound;
nextRound=async function(){
  if(ai.enabled&&ai.running){setMsg("🤖 AI še zaključuje svojo rundo…");return;}
  if(!s.active||s.round>=s.rounds){
    if($("next")) $("next").hidden=true;
    return;
  }
  const currentIndex=s.round-1;
  if(ai.enabled && ai.results[currentIndex]===undefined){
    setMsg("🤖 Najprej mora LiMATO AI zaključiti to rundo.");
    return;
  }
  oldNext();
  renderAI();
  if(!ai.enabled && $("playMode")?.value!=="arena" && s.active) startTurnTimer("human");

  // In an AI-first match, AI must also open R2/R3/... before the human.
  const newIndex=s.round-1;
  if(ai.enabled && ai.starter==="ai" && ai.results[newIndex]===undefined){
    if($("next")) $("next").hidden=true;
    await runAIForHumanRound(newIndex);
    renderAI();
  }
  if(ai.enabled && s.active){
    // oldNext/startRound re-enables the human controls; AI playback may have disabled them again.
    if($("roll")) $("roll").disabled=false;
    if($("change")) $("change").disabled=s.switches>=3;
    if($("diceChoice")) $("diceChoice").disabled=s.switches>=3;
    if($("close")) $("close").disabled=true;
    startTurnTimer("human");
  }
};

// One and only one NEXT route. Capture phase blocks stale handlers from the core/older patches.
document.addEventListener("click",e=>{
  const b=e.target.closest?.("#next");
  if(!b)return;
  e.preventDefault();
  e.stopImmediatePropagation();
  void nextRound();
},true);



// v0.6.14 — HARD AUTO HANDOFF WATCHDOG.
// Some older core handlers can retain their original finish() reference. Instead of trusting
// only the wrapper above, observe the authoritative human result array. The moment a new
// human round result appears, AI takes that same round automatically — no NEXT click.
setInterval(()=>{
  try{
    // Choosing AI after Solo or Arena leaves the previous scores on screen.
    // They never belong to the AI until the user actually starts a match.
    if(!ai.started || !ai.enabled || ai.running || !s || !Array.isArray(s.results)) return;
    const humanCount=s.results.length;
    if(humanCount<=0){ ai.lastHumanResultsSeen=0; return; }
    ai.lastHumanResultsSeen=Math.max(ai.lastHumanResultsSeen,humanCount);
    const idx=humanCount-1;
    if(ai.results[idx]===undefined){
      if($("next")) $("next").hidden=true;
      if($("ai")) $("ai").textContent="🤖 Na potezi: LiMATO AI";
      void runAIForHumanRound(idx).then(()=>{
        renderAI();
        const humanDone=s.results.length>=s.rounds;
        const aiDone=ai.results.filter(v=>v!==undefined).length>=s.rounds;
        if(humanDone && aiDone){ if($("next")) $("next").hidden=true; finalVerdict(); }
        else if(!humanDone){ scheduleAIAutoAdvance(); }
      });
    }
  }catch(_e){}
},120);

// v0.6.12 — keep the lower Results timer visible in every mode.
// Arena remains server-authoritative; we only MIRROR its existing Arena clock here.
function syncUnifiedTimerMode(){
  const mode=$("playMode")?.value;
  mountTurnTimerInResultsPanel();
  const wrap=$("aiTurnTimerWrap");
  if(!wrap)return;
  if(mode==="arena"){
    const src=$("arenaTimer");
    const dst=$("aiTurnTimer");
    const title=wrap.querySelector("div");
    if(title) title.textContent="⏱️ ODŠTEVALNIK — IGRALEC";
    if(src&&dst) dst.textContent=src.textContent||"--:--";
  }else if(!s?.active && !(ai.running && ai.turnOwner==="ai")){
    const dst=$("aiTurnTimer"); if(dst)dst.textContent="--:--";
  }
}
const arenaTimerObserver=new MutationObserver(()=>{
  if($("playMode")?.value==="arena") syncUnifiedTimerMode();
});
function hookArenaTimerMirror(){
  const src=$("arenaTimer");
  if(src && !src.dataset.v0612Mirror){
    src.dataset.v0612Mirror="1";
    arenaTimerObserver.observe(src,{childList:true,subtree:true,characterData:true});
  }
  syncUnifiedTimerMode();
}
setInterval(hookArenaTimerMirror,500);

function bootAIChallenge(){
  let tries=0;
  const timer=setInterval(()=>{
    tries++;
    if($("playMode")){
      clearInterval(timer);injectUI();syncMode();renderAI();
      if($("start")) $("start").onclick=()=>startMatch();
      if($("new")) $("new").onclick=()=>startMatch();
      if($("next")) $("next").onclick=()=>nextRound();
      if($("name")){
        const syncHumanName=()=>{if($("aiHumanName")) $("aiHumanName").textContent=$("name").value.trim()||$("player")?.textContent.trim()||"Igralec";};
        $("name").addEventListener("input",syncHumanName);
        $("name").addEventListener("change",syncHumanName);
        syncHumanName();
      }
      console.info("LiMATO Box Challenge v0.6.30 AI Challenge mounted");
    }else if(tries>=100){
      clearInterval(timer);
      console.warn("LiMATO AI Challenge: #playMode was not created in time.");
    }
  },100);
}
bootAIChallenge();
console.info("LiMATO Box Challenge v0.6.30 AI Challenge loaded");
})();
