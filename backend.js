import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm';
const db = createClient('https://bojzsnhxlujpqjxbivhz.supabase.co', 'sb_publishable_u0yni6iOgu1NX23pryJi4A_UgHf8X-H');
const $ = s => document.querySelector(s);
let session = null, profile = null, hasChampion = false;
async function rpc(name, args) { const {data,error}=await db.rpc(name,args); if(error) throw error; return data; }
function note(text){ $('#account-note').textContent=text; $('#settings-note').textContent=text; }
async function refresh(){
  const {data,error}=await db.auth.getSession(); if(error) throw error;
  session=data.session; profile=session ? (await rpc('get_my_profile'))[0] : null;
  window.rankingBackend.userId=session?.user?.id||null;
  window.dispatchEvent(new CustomEvent('shop-session',{detail:{userId:window.rankingBackend.userId}}));
  hasChampion = false;
  window.rankingBackend.hasChampion = false;
  window.dispatchEvent(new Event('champion-entitlement'));
  if (session) hasChampion = await rpc('has_champion_skin');
  window.rankingBackend.hasChampion = hasChampion;
  window.dispatchEvent(new Event('champion-entitlement'));
  $('#login').hidden=!!session; $('#logout').hidden=!session; $('#nickname-form').hidden=!session; $('#nickname').value=profile?.nickname||'';
  note(session ? (profile ? `${profile.nickname}님 로그인 중` : '설정에서 닉네임을 정해 주세요.') : '로그인하면 기록이 랭킹에 저장됩니다.');
}
$('#login').onclick=async()=>{const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)note(error.message);};
$('#logout').onclick=async()=>{const {error}=await db.auth.signOut();if(error)note(error.message);else {$('#nickname-status').textContent='';await refresh();}};
$('#nickname').addEventListener('input',()=>{$('#nickname-status').textContent='';});
$('#nickname-form').onsubmit=async e=>{
  e.preventDefault();
  const button=$('#nickname-save'), input=$('#nickname'), status=$('#nickname-status');
  button.classList.remove('pressed');void button.offsetWidth;button.classList.add('pressed');
  button.disabled=true;input.disabled=true;button.textContent='저장 중...';status.className='';status.textContent='닉네임을 저장하고 있어요.';
  let saved=false;
  try{
    await rpc('set_nickname',{p_nickname:input.value});saved=true;
    await refresh();status.className='success';status.textContent='✓ 닉네임이 저장되었어요!';
  }catch(error){status.className='error';status.textContent=saved?'닉네임은 저장됐지만 정보를 새로 불러오지 못했어요.':error.code==='23505'?'이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.':`저장하지 못했어요: ${error.message}`;}
  finally{button.disabled=false;input.disabled=false;button.textContent='닉네임 저장';}
};
$('#ranking-open').onclick=async()=>{
  $('#ranking-panel').hidden=false; $('#main-panel').hidden=true;
  const list=$('#ranking-list');list.replaceChildren();
  try{
    const rows=await rpc('get_leaderboard_with_skins');
    if(!rows.length)list.textContent='아직 기록이 없습니다.';
    rows.forEach((row,i)=>{
      const li=document.createElement('li');li.className='ranking-row';
      const rank=document.createElement('span');rank.className=i<3?`rank-medal rank-medal-${i+1}`:'rank-number';rank.textContent=i+1;rank.setAttribute('aria-label',`${i+1}위`);
      const portrait=document.createElement('canvas');portrait.className='ranking-portrait';portrait.width=80;portrait.height=80;portrait.setAttribute('aria-hidden','true');window.drawRankingSkin(portrait,row.skin_id);
      const name=document.createElement('span');name.className='ranking-name';name.textContent=row.nickname;
      const score=document.createElement('span');score.className='ranking-score';score.textContent=`${Math.floor(row.best_ms/60000)}분 ${Math.floor(row.best_ms/1000)%60}초`;
      li.append(rank,portrait,name,score);list.append(li);
    });
  }catch(error){list.textContent='랭킹을 불러오지 못했습니다: '+error.message;}
};
$('#ranking-back').onclick=()=>{$('#ranking-panel').hidden=true;$('#main-panel').hidden=false;};
$('#settings-open').onclick=()=>{$('#main-panel').hidden=true;$('#settings-panel').hidden=false;};
$('#settings-back').onclick=()=>{$('#settings-panel').hidden=true;$('#main-panel').hidden=false;};
db.auth.onAuthStateChange(()=>{setTimeout(()=>refresh().catch(e=>note(e.message)),0);});
refresh().catch(e=>note(e.message));
window.rankingBackend={hasChampion:false,userId:null,refresh,getShop:()=>rpc('get_shop'),getEagleRemaining:async()=>{const {data,error}=await db.from('eagle_skin_remaining').select('remaining').single();if(error)throw error;return data.remaining;},importShop:(coins,owned,selected)=>rpc('import_legacy_shop',{p_coins:coins,p_owned:owned,p_selected:selected}),chooseSkin:skin=>rpc('choose_shop_skin',{p_skin:skin}),chooseMap:map=>rpc('choose_shop_map',{p_map:map}),start:async()=>session&&profile?rpc('start_game_run'):null,finish:async(id,ms)=>{if(id)await rpc('finish_game_run',{p_run_id:id,p_score_ms:ms});},note};

window.dispatchEvent(new Event('eagle-stock-ready'));

const rankingDeadline = Date.parse('2026-11-26T17:00:00+09:00');
let rankingExpired = null;
function updateRankingCountdown(){
  const seconds=Math.ceil(Math.max(0,rankingDeadline-Date.now())/1000);
  const days=Math.floor(seconds/86400), hours=Math.floor(seconds%86400/3600), minutes=Math.floor(seconds%3600/60), rest=seconds%60;
  const text=seconds===0?'새로운 랭킹 이벤트 준비 중':`${days}일 ${String(hours).padStart(2,'0')}시간 ${String(minutes).padStart(2,'0')}분 ${String(rest).padStart(2,'0')}초`;
  document.querySelectorAll('[data-countdown]').forEach(el=>el.textContent=text);
  document.querySelectorAll('[data-countdown-label]').forEach(el=>el.textContent=seconds===0?'🏆 랭킹 이벤트':'🏆 랭킹 마감까지');
  document.querySelectorAll('[data-countdown-detail]').forEach(el=>el.hidden=seconds===0);
  const expired=seconds===0;
  if(rankingExpired===false && expired) window.dispatchEvent(new Event('ranking-deadline-passed'));
  rankingExpired=expired;
}
updateRankingCountdown();setInterval(updateRankingCountdown,1000);
