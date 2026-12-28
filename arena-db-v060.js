// LiMATO Box Challenge v0.6.39 — Arena/Supabase data layer.
// Uses its own persisted auth storage so the proven v0.5 Invite Room remains untouched.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cfg = window.LBC_SUPABASE || {};
const configured = /^https:\/\//.test(cfg.url || "") && String(cfg.key || "").length > 20;
const projectRef = configured ? new URL(cfg.url).hostname.split(".")[0] : "local";
const sb = configured
  ? createClient(cfg.url, cfg.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storageKey: `lbc-v060-${projectRef}-auth`
      }
    })
  : null;

async function ensureAuth(){
  if(!sb) throw new Error("Supabase ni nastavljen.");
  const {data:{session}, error:sessionError}=await sb.auth.getSession();
  if(sessionError) throw sessionError;
  if(session?.user) return session.user;
  const {data,error}=await sb.auth.signInAnonymously();
  if(error) throw error;
  return data.user;
}

async function getUser(){
  if(!sb) return null;
  const user=await ensureAuth();
  const {data,error}=await sb.auth.getUser();
  if(error) throw error;
  return data.user || user;
}

async function isPermanent(){
  const u=await getUser();
  return !!u && !u.is_anonymous;
}

// The guest and the permanent account share the same user id.
// Country is a player's choice, never inferred from language, IP or email.
const localized=(sl,en)=>document.getElementById("lang")?.value==="sl"?sl:en;
const countryValid=code=>!!window.LBCIdentity?.codes.includes(code);
const profileCountry=u=>u?.user_metadata?.lbc_country_code;
const sameIdError=()=>new Error(localized("Račun se je spremenil. Osveži igro.","Account changed. Reload the game."));
function requireIdentity(person){
  const shownName=String(document.getElementById("name")?.value||"").trim().replace(/\s+/g," ");
  if(!window.LBCIdentity?.validName(person?.nickname)||shownName!==person.nickname)
    throw new Error(localized("Preveri igralno ime.","Check your nickname."));
  if(!countryValid(person.countryCode)||document.getElementById("arenaCountry")?.value!==person.countryCode)
    throw new Error(localized("Za dokončanje vpisa izberi državo.","Select a country to finish registration."));
}
async function upsertProfile(nickname, completedGames=0, countryCode){
  requireIdentity({nickname,countryCode});
  const u=await ensureAuth();
  const values={owner_id:u.id,nickname,updated_at:new Date().toISOString()};
  // A country-only amendment must never reset a player's game count.
  if(completedGames!==null)values.completed_games=Math.max(0,Number(completedGames)||0);
  const {error}=await sb.from("lbc_profiles").upsert(values,{onConflict:"owner_id"});
  if(error) throw error;
  return u.id;
}

async function savedNickname(uid){
  const {data,error}=await sb.from("lbc_profiles").select("nickname").eq("owner_id",uid).maybeSingle();
  if(error)throw error;
  return data?.nickname||"";
}

function stored(u,person){
  return u?.id===person.uid && profileCountry(u)===person.countryCode &&
    u.user_metadata?.lbc_nickname===person.nickname && countryValid(person.countryCode);
}
async function savePlayerIdentity(person, forSignup=false){
  requireIdentity(person);
  const current=await getUser();
  if(!current?.id||current.id!==person.uid||current.is_anonymous!==forSignup)throw sameIdError();
  if(await upsertProfile(person.nickname,null,person.countryCode)!==person.uid)throw sameIdError();
  requireIdentity(person);
  const {data,error}=await sb.auth.updateUser({data:{
    lbc_nickname:person.nickname,lbc_country_code:person.countryCode
  }});
  if(error)throw error;
  const u=data?.user;
  if(!stored(u,person)||u.is_anonymous!==forSignup)
    throw new Error(localized("Shranjevanje države ni potrjeno. Poskusi znova.","Country not saved. Try again."));
  return u;
}

let pendingEmail=null;
function resetEmailIdentity(){pendingEmail=null;}
async function requestEmailIdentity(email,person){
  requireIdentity(person);
  resetEmailIdentity();
  const addr=String(email||"").trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr))throw new Error(localized("Preveri e-naslov.","Check your email."));
  // Persist first, because a player can follow an email link instead of entering a code.
  await savePlayerIdentity(person,true);
  requireIdentity(person);
  const publicUrl="https://tomolipovsek-prog.github.io/limato-box-challenge/";
  const {data,error}=await sb.auth.updateUser({email:addr},{emailRedirectTo:publicUrl});
  if(error) throw error;
  if(data?.user?.id!==person.uid)throw sameIdError();
  pendingEmail={...person,email:addr};
  return data;
}

async function verifyEmailIdentity(email,token,person){
  requireIdentity(person);
  const pending=pendingEmail;
  const code=String(token||"").trim();
  if(!pending||pending.uid!==person.uid||pending.nickname!==person.nickname||
     pending.countryCode!==person.countryCode||pending.email!==email||!/^\d{6}$/.test(code))
    throw new Error(localized("Preveri podatke in zahtevaj novo kodo.","Check your details and request a new code."));
  const current=await getUser();
  if(!stored(current,person)||pendingEmail!==pending)throw sameIdError();
  requireIdentity(person);
  const {data,error}=await sb.auth.verifyOtp({email,token:code,type:"email_change"});
  if(error)throw error;
  const confirmed=await getUser();
  if(!stored(confirmed,person)||confirmed.is_anonymous!==false||
     (confirmed.email && confirmed.email.toLowerCase()!==email.toLowerCase()))
    throw new Error(localized("Račun še ni potrjen. Preveri e-pošto.","Account not confirmed. Check your email."));
  resetEmailIdentity();
  return confirmed;
}

async function joinQueue(settings){
  if(!window.LBCIdentity?.codes.includes(settings.countryCode))throw new Error("Izberi državo.");
  if(!window.LBCIdentity?.validName(settings.nickname))throw new Error("Preveri igralno ime.");
  const player=await getUser();
  if(!player?.is_anonymous && !countryValid(profileCountry(player)))
    throw new Error(localized("Pred igro dopolni profil in shrani državo.","Complete your country information to play."));
  await upsertProfile(settings.nickname,settings.completedGames||0,settings.countryCode);
  const {data,error}=await sb.rpc("lbc_arena_join_v0624",{
    p_nickname:settings.nickname, p_max_number:Number(settings.maxNumber),
    p_rounds:Number(settings.rounds),p_player_count:Number(settings.playerCount),
    p_persona:settings.persona,
    p_country_code:settings.countryCode
  });
  if(error?.code==="PGRST202"||error?.code==="42883"){
    throw new Error("Arena v0.6.25 potrebuje posodobitev SQL. Če je že nameščena, počakaj nekaj sekund in osveži stran.");
  }
  if(error)throw error;
  const row=Array.isArray(data)?data[0]:data;
  return row || {out_match_id:null,out_status:"queued",out_waiting:1};
}

async function pollQueue(){
  const u=await ensureAuth();
  const {data,error}=await sb.from("lbc_arena_queue")
    .select("status,match_id,player_count,max_number,rounds,joined_at,last_seen")
    .eq("owner_id",u.id).maybeSingle();
  if(error) throw error;
  return data;
}

async function heartbeatQueue(){
  const u=await ensureAuth();
  const {error}=await sb.from("lbc_arena_queue")
    .update({last_seen:new Date().toISOString()})
    .eq("owner_id",u.id).eq("status","queued");
  if(error) throw error;
}

async function cancelQueue(){
  const u=await ensureAuth();
  const {error}=await sb.from("lbc_arena_queue").delete().eq("owner_id",u.id).eq("status","queued");
  if(error) throw error;
}

let legacyMatch=null;
async function getMatch(matchId){
  const u=await ensureAuth();
  // One PostgreSQL statement, so a finished status and the final scores are consistent.
  const sent=Date.now();
  const {data,error}=await sb.rpc("lbc_arena_snapshot_v0624",{p_match_id:matchId});
  if(error)throw error;
  if(!data?.match)throw new Error("Tekma ni dosegljiva.");
  const {match,humans,bots,states,server_time}=data;
  const offset=Date.parse(server_time)-(sent+Date.now())/2;
  const ai=(bots||[]).map(b=>({
    ...b,is_ai:true,owner_id:`ai:${matchId}:${b.seat}`,
    completed_games:0
  }));
  const players=[...(humans||[]),...ai].sort((a,b)=>a.seat-b.seat);
  // Snapshot uses to_jsonb(row), so a missing key means the legacy layout.
  legacyMatch=players.some(p=>!Object.prototype.hasOwnProperty.call(p,"round_penalties"))?matchId:null;
  return {match,players,states:states||[],userId:u.id,offset};
}

function subscribeMatch(matchId, onChange){
  if(!sb) return null;
  const ch=sb.channel(`lbc-v060-match-${matchId}-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes",{event:"*",schema:"public",table:"lbc_arena_matches",filter:`id=eq.${matchId}`},onChange)
    .on("postgres_changes",{event:"*",schema:"public",table:"lbc_arena_players",filter:`match_id=eq.${matchId}`},onChange)
    .on("postgres_changes",{event:"*",schema:"public",table:"lbc_arena_state",filter:`match_id=eq.${matchId}`},onChange)
    .on("postgres_changes",{event:"*",schema:"public",table:"lbc_arena_ai_slots",filter:`match_id=eq.${matchId}`},onChange)
    .subscribe();
  return ch;
}

async function unsubscribe(channel){
  if(sb && channel) await sb.removeChannel(channel);
}

async function saveState(matchId, snapshot){
  const payload={
    round_number:Number(snapshot.roundNumber)||1,
    dice_changes:Number.isInteger(snapshot.changes)?snapshot.changes:null,
    open_numbers:Array.isArray(snapshot.openNumbers)?snapshot.openNumbers:[],
    dice_values:Array.isArray(snapshot.diceValues)?snapshot.diceValues:[],
    target:Number.isFinite(snapshot.target)?snapshot.target:null,
    round_score:Number(snapshot.roundScore)||0,
    total_score:Number(snapshot.totalScore)||0,
    message:String(snapshot.message||"").slice(0,180)
  };
  const {data,error}=await sb.rpc("lbc_arena_frame_v0624",{
    p_match_id:matchId,p_seat:Number(snapshot.seat),p_round_number:payload.round_number,p_frame:payload
  });
  if(error)throw error;
  return data;
}


// Send the inclusive score and the dice-change part in one guarded transaction.
// A missing v0.6.32 RPC during rollout can safely use the original endpoint.
// A connection failure does NOT prove that the server rejected the first call.
async function commitRound(matchId,seat,roundNumber,roundScore,penalty){
  const args={p_match_id:matchId,p_round_number:Number(roundNumber),p_round_score:Number(roundScore)};
  if(seat!==null)args.p_seat=Number(seat);
  let result;
  if(matchId!==legacyMatch){
    result=await sb.rpc("lbc_arena_complete_v0632",{
      ...args,p_seat:seat===null?null:Number(seat),p_penalty:penalty??null
    });
    if(result.error?.code==="PGRST202")legacyMatch=matchId;
  }
  if(!result||result.error?.code==="PGRST202"){
    result=await sb.rpc(seat===null?"lbc_arena_complete_turn":"lbc_arena_complete_ai_turn",args);
  }
  if(result.error)throw result.error;
  return Array.isArray(result.data)?result.data[0]:result.data;
}

function completeTurn(matchId,roundNumber,roundScore,penalty){
  return commitRound(matchId,null,roundNumber,roundScore,penalty);
}

async function forceTimeout(matchId){
  const {data,error}=await sb.rpc("lbc_arena_force_timeout",{p_match_id:matchId});
  if(error) throw error;
  return Array.isArray(data)?data[0]:data;
}

async function leaveMatch(matchId){
  const {data,error}=await sb.rpc("lbc_arena_leave_match",{p_match_id:matchId});
  if(error) throw error;
  return data;
}

async function tryFillAI(){
  const {data,error}=await sb.rpc("lbc_arena_try_fill_ai");
  if(error) throw error;
  const row=Array.isArray(data)?data[0]:data;
  return row||null;
}

function completeAITurn(matchId,seat,roundNumber,roundScore,penalty){
  return commitRound(matchId,seat,roundNumber,roundScore,penalty);
}

async function loadCommunityComments(language){
  if(!sb) return [];
  await ensureAuth();
  const {data,error}=await sb.from("lbc_community_comments")
    .select("id,nickname,language,persona,body")
    .eq("status","approved")
    .eq("language",String(language||"sl").slice(0,5))
    .order("created_at",{ascending:false})
    .limit(300);
  if(error) throw error;
  return data||[];
}

async function submitCommunityComment(payload){
  const u=await ensureAuth();
  const {data,error}=await sb.from("lbc_community_comments").insert({
    owner_id:u.id,
    nickname:String(payload.nickname||"").trim().slice(0,24),
    language:String(payload.language||"sl").slice(0,5),
    persona:String(payload.persona||"provoker").slice(0,20),
    body:String(payload.body||"").trim().slice(0,75),
    status:"pending"
  }).select("id").single();
  if(error) throw error;
  return data;
}

async function logModeration(category){
  const u=await ensureAuth();
  const {error}=await sb.from("lbc_moderation_events").insert({
    owner_id:u.id,
    category:String(category||"blocked").slice(0,40)
  });
  if(error) console.warn("LiMATO moderation log:",error.message);
}

// Tournaments use the existing Arena session and never accept client scores.
async function tournament(action,args){
  const controller=new AbortController();
  let timer;
  const timeout=new Promise((_,reject)=>{
    timer=setTimeout(()=>{controller.abort();reject(new Error("Tournament request timed out"))},20000);
  });
  try {
    await Promise.race([ensureAuth(),timeout]);
    if(controller.signal.aborted)throw new Error("Tournament session timed out");
    const request=sb.rpc("lbc_t36",{p_action:action,p_args:args}).abortSignal(controller.signal);
    const {data,error}=await Promise.race([request,timeout]);
    if(error)throw error;
    if(!data?.code)throw new Error("Missing tournament state");
    return data;
  }finally{clearTimeout(timer)}
}
async function read39(name,params,expected){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
    const {data:sessionInfo,error:sessionError}=await sb.auth.getSession();
    if(sessionError||!expected||sessionInfo?.session?.user?.id!==expected)throw sameIdError();
    const {data,error}=await sb.rpc(name,params).abortSignal(controller.signal);
    if(error)throw error;
    return data;
  }finally{clearTimeout(timer)}
}

window.LBCArenaDB={
  rating39:(expected)=>read39("lbc_rating39",{},expected),
  field39:(source,game,expected)=>read39("lbc_field39",{p_source:source,p_game:game},expected),
  tournament,
  configured,
  ensureAuth,
  getUser,
  isPermanent,
  upsertProfile,
  savedNickname,
  savePlayerIdentity,
  resetEmailIdentity,
  requestEmailIdentity,
  verifyEmailIdentity,
  joinQueue,
  pollQueue,
  heartbeatQueue,
  cancelQueue,
  getMatch,
  subscribeMatch,
  unsubscribe,
  saveState,
  completeTurn,
  forceTimeout,
  leaveMatch,
  tryFillAI,
  completeAITurn,
  loadCommunityComments,
  submitCommunityComment,
  logModeration
};
window.dispatchEvent(new CustomEvent("lbc-arena-db-ready"));
