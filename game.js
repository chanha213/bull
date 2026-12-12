const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
const overlay = document.querySelector('#overlay'), action = document.querySelector('#action');
const timeEl = document.querySelector('#time'), bestEl = document.querySelector('#best');
const center = {x:400,y:300}, radius = 255, keys = new Set();
const mapSkins=[{id:'classic',name:'기본 경기장',price:0},{id:'christmas',name:'크리스마스 경기장',price:400},{id:'oasis',name:'오아시스 경기장',price:400}];
let selectedMap='classic',ownedMaps=['classic'];
function guestMapKey(){return localStorage.getItem('ole-shop-imported-by')?'ole-guest-maps-v1':'ole-maps-v1';}
function loadGuestMaps(){try{const data=JSON.parse(localStorage.getItem(guestMapKey())||'{}');ownedMaps=['classic',...mapSkins.filter(map=>map.id!=='classic'&&data.owned?.includes(map.id)).map(map=>map.id)];selectedMap=ownedMaps.includes(data.selected)?data.selected:'classic';}catch{ownedMaps=['classic'];selectedMap='classic';}}
function saveGuestMaps(){try{localStorage.setItem(guestMapKey(),JSON.stringify({owned:ownedMaps,selected:selectedMap}));}catch{}}
loadGuestMaps();
const christmasFrame = new Image();
christmasFrame.onload=()=>{
  if(selectedMap==='christmas')paintArena();
  const shop=document.querySelector('#shop-panel'),maps=document.querySelector('#map-skins');
  if(shop && maps && !shop.hidden && !maps.hidden)renderMapShop();
};
christmasFrame.src='christmas-frame.webp?v=1';
const oasisScale=220/255;
const oasisPool={x:619,y:632,radius:340};
const oasisArt=document.createElement('canvas');
const oasisFrame = new Image();
oasisFrame.onload=()=>{
  oasisArt.width=oasisFrame.naturalWidth;
  oasisArt.height=oasisFrame.naturalHeight;
  const art=oasisArt.getContext('2d');
  art.drawImage(oasisFrame,0,0);
  const {x,y,radius}=oasisPool;
  const pool=art.getImageData(x-radius,y-radius,radius*2,radius*2);
  const {data}=pool;
  const waterBlue=[101, 219, 251];
  for(let row=0;row<pool.height;row++){
    for(let column=0;column<pool.width;column++){
      const distance=Math.hypot(column-radius,row-radius);
      if(distance>=radius-3)continue;
      const offset=(row*pool.width+column)*4;
      const blueSeparation=Math.min(data[offset+1],data[offset+2])-data[offset];
      // Fade near the shore and leave the warm rocks and green moss untouched.
      const strength=0.52*Math.min(1,(radius-3-distance)/12)*Math.max(0,Math.min(1,(blueSeparation-25)/35));
      for(let channel=0;channel<3;channel++){
        data[offset+channel]+=(waterBlue[channel]-data[offset+channel])*strength;
      }
    }
  }
  art.putImageData(pool,x-radius,y-radius);
  if(selectedMap==='oasis')paintArena();
  if(!shopPanel.hidden&&!document.querySelector('#map-skins').hidden)renderMapShop();
};
oasisFrame.src='oasis-arena.webp?v=4';
const oasisGrass = [[7,21,15],[9,53,13],[5,81,17],[23,89,12],[87,17,14],[93,39,18],[96,65,13],[89,84,16],[76,94,12]];
const oasisGrassUrl='oasis-tumbleweed.webp?v=1';
const oasisTumbleweed = new Image();
oasisTumbleweed.onload=()=>{
  if(!shopPanel.hidden&&!document.querySelector('#map-skins').hidden)renderMapShop();
};
oasisTumbleweed.src=oasisGrassUrl;
const oasisApp=document.querySelector('.app');
oasisApp.style.setProperty('--oasis-grass',oasisGrass.map(([x,y,size])=>
  `url("${oasisGrassUrl}") ${x}% ${y}% / ${size}px ${size}px no-repeat`).join(','));

const eagleSprite = new Image();
eagleSprite.onload = () => { const panel=document.querySelector('#shop-panel'); if(panel && !panel.hidden)renderShop(); };
eagleSprite.src = 'eagle-skin.png?v=1';
const monkeySprite = new Image();
monkeySprite.onload = () => { const panel=document.querySelector('#shop-panel'); if(panel && !panel.hidden)renderShop(); };
monkeySprite.src = 'monkey-skin-v4.webp?v=1';
const appleSprite = new Image();
appleSprite.onload = () => { const panel=document.querySelector('#shop-panel'); if(panel && !panel.hidden)renderShop(); };
appleSprite.src = 'apple-skin.webp?v=1';
const raccoonSprite = new Image(), chickSprite = new Image();
for (const sprite of [raccoonSprite, chickSprite]) sprite.onload = () => { const panel=document.querySelector('#shop-panel'); if(panel && !panel.hidden)renderShop(); };
raccoonSprite.src = 'raccoon-skin.webp?v=1';
chickSprite.src = 'chick-skin.webp?v=1';
const sharkSprite = new Image();
sharkSprite.onload = () => { const panel=document.querySelector('#shop-panel'); if(panel && !panel.hidden)renderShop(); };
sharkSprite.src = 'shark-skin.png?v=1';
let eagleFootprints=[], eagleStepDistance=0, eagleStepSide=1;
let state = 'menu', player, bulls = [], elapsed = 0, spawn = 1, wave = 9, sprintSpawn = 6, nextRush = 20, last = 0, best = 0;
const CLOCK_WAVE_START=20, CLOCK_WAVE_INTERVAL=.30;
let clockWave=null, clockWaveStarted=false, greenWaveActive=false;
try { best = Number(localStorage.getItem('ole-best')) || 0; } catch {}
const format = t => String(Math.floor(t/60)).padStart(2,'0') + ':' + String(Math.floor(t%60)).padStart(2,'0');
bestEl.textContent = format(best);
const skins = [
  {id:'classic', name:'클래식 투우사', color:'#252b2a', accent:'#e9b94f', cape:'#c94135', price:0, icon:'🎩'},
  {id:'rose', name:'장미 투우사', color:'#a93e4b', accent:'#ffd4ae', cape:'#ef826c', price:30, icon:'🌹'},
  {id:'ocean', name:'푸른 투우사', color:'#236b70', accent:'#e9bd58', cape:'#55a8a0', price:60, icon:'🪶'},
  {id:'royal', name:'왕실 투우사', color:'#62447d', accent:'#f5cd68', cape:'#a677b5', price:100, icon:'👑'},
  {id:'cow', name:'얼룩 투우사', color:'#eadbc2', accent:'#815749', cape:'#70a79c', price:150, icon:'🐮'},
  {id:'frog', name:'청개구리 투우사', color:'#096541', accent:'#e6dc96', cape:'#16865c', price:150, icon:'🐸'},
  {id:'cat', name:'치즈냥 투우사', color:'#db9a48', accent:'#f5d39b', cape:'#c77643', price:150, icon:'🐱'},
  {id:'shark', name:'상어 투우사', color:'#26354e', accent:'#d6d7d1', cape:'#72859b', price:200, icon:'🦈'},
  {id:'apple', name:'사과투우사', color:'#c73543', accent:'#f8e7cb', cape:'#7c9c43', price:200, icon:'🍎'},
  {id:'capybara', name:'카피바라 투우사', color:'#79513b', accent:'#e0c186', cape:'#49643c', price:200, icon:'🌿'},
  {id:'pig', name:'돼지 후드 투우사', color:'#9d3d4d', accent:'#f9dfbd', cape:'#c95c70', price:50, icon:'🐷'},
  {id:'dino', name:'티라노 후드 투우사', color:'#267e72', accent:'#d4edce', cape:'#4ba99a', price:300, icon:'🦖'},
  {id:'raccoon', name:'너구리 후드 투우사', color:'#817878', accent:'#f4dfbd', cape:'#4d877a', price:350, icon:'🦝'},
  {id:'chick', name:'달걀 병아리 투우사', color:'#d48e00', accent:'#ffe6bd', cape:'#c86d00', price:350, icon:'🐥'},
  {id:'monkey', name:'바나나 원숭이 투우사', color:'#ba7538', accent:'#f9d89d', cape:'#b9761b', price:400, icon:'🐵'},
  {id:'eagle', name:'독수리 투우사', color:'#29191d', accent:'#e6ae45', cape:'#a72931', price:700, limited:true, icon:'🦅'},
  {id:'starlight', name:'별빛 투우사', color:'#f8efdc', accent:'#e4b544', cape:'#1d3264', champion:true}
];
let wallet=0, owned=['classic'], selected='classic', eagleRemaining=null, eagleStockRequest=0;
try {
  const saved=JSON.parse(localStorage.getItem(localStorage.getItem('ole-shop-imported-by')?'ole-guest-shop-v2':'ole-shop') || '{}');
  if(Number.isFinite(saved.wallet)) wallet=Math.max(0,Math.floor(saved.wallet));
  if(Array.isArray(saved.owned)) owned=skins.filter(s=>s.id==='classic'||saved.owned.includes(s.id)).map(s=>s.id);
  if(owned.includes(saved.selected) && saved.selected!=='starlight') selected=saved.selected;
} catch {}
window.addEventListener('champion-entitlement',()=>{if(!shopUser&&selected==='starlight'&&!window.rankingBackend?.hasChampion){selected='classic';}if(window.rankingBackend?.hasChampion&&!shopUser){try{const saved=JSON.parse(localStorage.getItem('ole-shop')||'{}');if(saved.selected==='starlight')selected='starlight';}catch{}}if(!shopPanel.hidden)renderShop();});
let shopUser=null, shopReady=Promise.resolve(), shopGeneration=0;
function applyShop(data){wallet=data.coins;owned=data.owned;selected=data.selected;ownedMaps=data.owned_maps||['classic'];selectedMap=ownedMaps.includes(data.selected_map)?data.selected_map:'classic';paintArena();refreshCoins();if(!shopPanel.hidden){renderShop();renderMapShop();}}
window.addEventListener('shop-session',e=>{
  const userId=e.detail.userId;if(userId===shopUser)return;
  shopUser=userId;const generation=++shopGeneration;
  if(!userId){let guest={};try{guest=JSON.parse(localStorage.getItem(localStorage.getItem('ole-shop-imported-by')?'ole-guest-shop-v2':'ole-shop')||'{}');}catch{}wallet=Number.isSafeInteger(guest.wallet)&&guest.wallet>=0?guest.wallet:0;owned=skins.filter(s=>s.id==='classic'||(Array.isArray(guest.owned)&&guest.owned.includes(s.id)&&!s.champion)).map(s=>s.id);selected=owned.includes(guest.selected)?guest.selected:'classic';loadGuestMaps();paintArena();refreshCoins();if(!shopPanel.hidden)renderShop();return;}
  shopReady=(async()=>{
    let data=await window.rankingBackend.getShop();
    if(!data.legacy_imported){
      let legacy={};try{const claimed=localStorage.getItem('ole-shop-imported-by');if(!claimed||claimed===userId){legacy=JSON.parse(localStorage.getItem('ole-shop')||'{}');localStorage.setItem('ole-shop-imported-by',userId);}}catch{}
      const coins=Number.isSafeInteger(legacy.wallet)&&legacy.wallet>=0&&legacy.wallet<=10000000?legacy.wallet:0;
      data=await window.rankingBackend.importShop(coins,Array.isArray(legacy.owned)?legacy.owned:['classic'],legacy.selected||'classic');
      try{localStorage.setItem('ole-shop-imported-by',userId);}catch{}
    }
    if(generation===shopGeneration)applyShop(data);
  })();shopReady.catch(err=>window.rankingBackend.note('코인 정보를 불러오지 못했어요: '+err.message));
});
function saveShop(){if(shopUser)return;try{localStorage.setItem(localStorage.getItem('ole-shop-imported-by')?'ole-guest-shop-v2':'ole-shop',JSON.stringify({wallet,owned,selected}));}catch{}}
function updateDoubleCoinNotice(){document.querySelector('#double-coin-notice').hidden=Date.now()>=Date.parse('2026-11-13T12:02:00+09:00');}
updateDoubleCoinNotice();setInterval(updateDoubleCoinNotice,1000);
function refreshCoins(){document.querySelectorAll('.coins').forEach(el=>el.textContent=wallet);}
async function refreshEagleRemaining(){
  const request=++eagleStockRequest;
  if(!window.rankingBackend?.getEagleRemaining)return;
  try{const count=await window.rankingBackend.getEagleRemaining();if(request===eagleStockRequest)eagleRemaining=Number.isInteger(count)&&count>=0&&count<=2?count:null;}
  catch{if(request===eagleStockRequest)eagleRemaining=null;}
  if(request===eagleStockRequest&&!shopPanel.hidden)renderShop();
}
function renderMapShop(){
  const list=document.querySelector('#map-skins');list.replaceChildren();
  for(const map of mapSkins){
    const card=document.createElement('article');card.className='skin map-skin';
    const preview=document.createElement('div');preview.className='map-preview';
    const image=document.createElement('canvas');image.width=800;image.height=800;
    image.setAttribute('aria-label',map.name+' 미리보기');paintArena(map.id,image);preview.append(image);
    const name=document.createElement('h3');name.textContent=map.name;
    const price=document.createElement('p');price.textContent=map.price?'◉ '+map.price:'기본 경기장';
    const button=document.createElement('button');button.textContent=selectedMap===map.id?'적용 중':ownedMaps.includes(map.id)?'적용하기':'◉ '+map.price+' 구매';button.disabled=selectedMap===map.id;
    button.addEventListener('click',async()=>{
      if(shopUser){try{button.disabled=true;await shopReady;applyShop(await window.rankingBackend.chooseMap(map.id));document.querySelector('#shop-note').textContent=map.name+' 적용 완료!';}catch(e){document.querySelector('#shop-note').textContent=e.message;renderMapShop();}return;}
      if(!ownedMaps.includes(map.id)){if(wallet<map.price){document.querySelector('#shop-note').textContent='코인이 부족해요. 게임에서 코인을 모아보세요!';return;}wallet-=map.price;ownedMaps.push(map.id);saveShop();}
      selectedMap=map.id;saveGuestMaps();paintArena();refreshCoins();renderMapShop();document.querySelector('#shop-note').textContent=map.name+' 적용 완료!';
    });
    card.append(preview,name,price,button);list.append(card);
  }
}
function setShopCategory(category){
  const isMap=category==='map';
  document.querySelector('#skins').hidden=isMap;document.querySelector('#map-skins').hidden=!isMap;
  document.querySelector('#character-tab').setAttribute('aria-pressed',String(!isMap));
  document.querySelector('#map-tab').setAttribute('aria-pressed',String(isMap));
  if(isMap)renderMapShop();
}
document.querySelector('#character-tab').addEventListener('click',()=>setShopCategory('character'));
document.querySelector('#map-tab').addEventListener('click',()=>setShopCategory('map'));
function renderShop(){
  refreshCoins();
  const list=document.querySelector('#skins');list.replaceChildren();
  [...skins].sort((a,b)=>(a.champion?Infinity:a.price)-(b.champion?Infinity:b.price)).forEach(skin=>{
    const card=document.createElement('article');card.className='skin';
    const preview=document.createElement('div');preview.className='skin-preview';preview.style.setProperty('--skin',skin.color);const portrait=document.createElement('canvas');portrait.width=240;portrait.height=240;portrait.setAttribute('aria-label',skin.name+' 미리보기');preview.append(portrait);drawCharacter(portrait.getContext('2d'),skin,120,126,4);
    const name=document.createElement('h3');name.textContent=skin.name;
    const soldOut=skin.limited && eagleRemaining===0 && !owned.includes(skin.id);
    const desc=document.createElement('p');desc.textContent=soldOut?'◉ '+skin.price:skin.champion ? (window.rankingBackend?.hasChampion ? '🏆 1등 한정판 보유' : Date.now()>=Date.parse('2026-11-26T17:00:00+09:00') ? '' : '🏆 랭킹 1등 한정 보상') : skin.limited ? '남은 수량: '+(eagleRemaining===null?'-':eagleRemaining+'개') : skin.price ? '◉ '+skin.price : '기본 스킨';
    const button=document.createElement('button');
    button.textContent=selected===skin.id?'착용 중':soldOut?'한정판':skin.champion?(window.rankingBackend?.hasChampion?'착용하기':Date.now()>=Date.parse('2026-11-26T17:00:00+09:00')?'한정판':'1등 보상 잠김'):owned.includes(skin.id)?'착용하기':'◉ '+skin.price+' 구매';
    button.disabled=selected===skin.id || soldOut || (skin.champion && !window.rankingBackend?.hasChampion);
    button.addEventListener('click',async()=>{
      if(skin.limited&&!shopUser){document.querySelector('#shop-note').textContent='한정 스킨은 로그인 후 구매할 수 있어요.';return;}
      if(shopUser){try{button.disabled=true;await shopReady;applyShop(await window.rankingBackend.chooseSkin(skin.id));if(skin.limited)refreshEagleRemaining();document.querySelector('#shop-note').textContent=skin.name+' 착용 완료!';}catch(e){document.querySelector('#shop-note').textContent=e.message;renderShop();if(skin.limited)refreshEagleRemaining();}return;}
      if(skin.champion && !window.rankingBackend?.hasChampion)return;
      if(!skin.champion && !owned.includes(skin.id)){
        if(wallet<skin.price){document.querySelector('#shop-note').textContent='코인이 부족해요. 게임에서 코인을 모아보세요!';return;}
        wallet-=skin.price;owned.push(skin.id);
      }
      selected=skin.id;saveShop();renderShop();document.querySelector('#shop-note').textContent=skin.name+' 착용 완료!';
    });
    card.append(preview,name,desc,button);list.append(card);
  });
}
const hud=document.querySelector('#hud'), shopPanel=document.querySelector('#shop-panel'), mainPanel=document.querySelector('#main-panel'), menuReturn=document.querySelector('#menu-return');
function menu(){document.querySelector('.mascot').textContent='🐂';state='menu';keys.clear();bulls=[];eagleFootprints=[];eagleStepDistance=0;player={x:400,y:300,angle:0};hud.hidden=true;overlay.hidden=false;shopPanel.hidden=true;mainPanel.hidden=false;document.querySelector('#overlay-kicker').textContent='WELCOME TO THE ARENA';document.querySelector('#overlay-title').innerHTML='황소를 <em>피하라!</em>';document.querySelector('#overlay-text').textContent='달려오는 황소를 피해 살아남으세요!';action.innerHTML='게임 시작 <span>↗</span>';document.querySelector('#overlay-hint').textContent='방향키 / WASD 이동 · P / Esc 일시정지';document.querySelector('#shop-open').hidden=false;document.querySelector('#ranking-open').hidden=false;document.querySelector('#settings-open').hidden=false;menuReturn.hidden=true;refreshCoins();}
document.querySelector('#shop-open').addEventListener('click',()=>{mainPanel.hidden=true;shopPanel.hidden=false;document.querySelector('#shop-note').textContent='마음에 드는 의상을 골라보세요.';renderShop();refreshEagleRemaining();window.rankingBackend?.refresh().catch(e=>window.rankingBackend.note('보상 확인 실패: '+e.message));});
window.addEventListener('eagle-stock-ready',()=>{if(!shopPanel.hidden)refreshEagleRemaining();});
window.addEventListener('ranking-deadline-passed',()=>{if(!shopPanel.hidden){renderShop();refreshEagleRemaining();window.rankingBackend?.refresh().catch(e=>window.rankingBackend.note('보상 확인 실패: '+e.message));}});
document.querySelector('#shop-back').addEventListener('click',menu);
menuReturn.addEventListener('click',menu);
document.querySelector('#pause').addEventListener('click',pause);
document.querySelector('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{}});
refreshCoins();
let rankingRunPromise = null, rankingFinishPromise = Promise.resolve(), starting = false;
async function start(){ if(starting)return; starting=true; action.disabled=true; try { await rankingFinishPromise; if(shopUser)await shopReady; const id=window.rankingBackend ? await window.rankingBackend.start() : null;if(shopUser&&!id)throw new Error('설정에서 닉네임을 먼저 정해 주세요.');rankingRunPromise=id?Promise.resolve(id):null; } catch(e) { window.rankingBackend?.note('게임을 시작하지 못했어요: '+e.message); rankingRunPromise=null; return; } finally { starting=false; action.disabled=false; } player={x:400,y:300,angle:0}; bulls=[]; eagleFootprints=[]; eagleStepDistance=0; eagleStepSide=1; elapsed=0; spawn=1; wave=9; sprintSpawn=6; nextRush=20; clockWave=null; clockWaveStarted=false; greenWaveActive=false; keys.clear(); state='playing'; overlay.hidden=true; hud.hidden=false; timeEl.textContent=format(0); last=performance.now(); }
function show(kicker,title,html,button,icon){document.querySelector('#overlay-kicker').textContent=kicker;document.querySelector('#overlay-title').textContent=title;document.querySelector('#overlay-text').innerHTML=html;document.querySelector('.mascot').textContent=icon;document.querySelector('#shop-open').hidden=true;document.querySelector('#ranking-open').hidden=true;document.querySelector('#settings-open').hidden=true;menuReturn.hidden=false;action.innerHTML=button+' <span>↗</span>';document.querySelector('#overlay-hint').textContent=state==='paused'?'P 또는 Esc로 계속하기':state==='over'?'Enter 또는 스페이스바로 다시 시작':'방향키 또는 WASD로 이동';overlay.hidden=false;}
function pause(){if(state==='playing'){state='paused';keys.clear();show('TAKE A BREATH','일시정지','잠시 쉬었다가 다시 도전하세요.','계속하기','☕');}else if(state==='paused'){state='playing';overlay.hidden=true;last=performance.now();}}
action.addEventListener('click',()=>state==='paused'?pause():start());
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLElement&&(e.target.isContentEditable||e.target.matches('input, textarea, select')))return;const k=e.key.toLowerCase();if(state==='over'&&(k==='enter'||k===' ')){e.preventDefault();if(!e.repeat)start();return;}if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','p','escape'].includes(k))e.preventDefault();if((k==='p'||k==='escape')&&!e.repeat){pause();return;}if(!e.repeat){keys.delete(k);keys.add(k);}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();if(state==='playing')pause();});
function makeBull(a=Math.random()*Math.PI*2, type='normal', options={}){
  const dist=radius+60, x=center.x+Math.cos(a)*dist,y=center.y+Math.sin(a)*dist;
  const target=options.aimCenter?center:player, angle=Math.atan2(target.y-y,target.x-x);
  const pathLength=-2*((x-center.x)*Math.cos(angle)+(y-center.y)*Math.sin(angle));
  const speed=type==='normal'?(elapsed>=60?360:350):type==='rush'?350:350+Math.min(Math.floor(elapsed/30)*10,90);
  bulls.push({x,y,angle,type,speed,fake:type!=='sprint'&&Math.random()<Math.min(.20+elapsed/600,.35),phase:0,travel:0,stopAt:150+Math.random()*120,wait:0,boostAt:pathLength*(options.clockWave ? .05+Math.random()*.09 : .08+Math.random()*.27),boosted:false,clockWave:!!options.clockWave});
}
function gameOver(){if(state!=='playing')return;state='over';const finalMs=Math.floor(elapsed*1000);const run=rankingRunPromise;rankingRunPromise=null;if(run)rankingFinishPromise=run.then(async id=>{await window.rankingBackend.finish(id,finalMs);if(id&&shopUser)applyShop(await window.rankingBackend.getShop());}).catch(e=>window.rankingBackend.note('기록 또는 코인 저장 실패: '+e.message));const baseReward=elapsed<20?0:elapsed<25?2:elapsed<50?5:elapsed<70?8:15+Math.floor((elapsed-70)/10);const eventTime=Date.now(),doubleCoins=eventTime>=Date.parse('2026-11-13T11:32:00+09:00')&&eventTime<Date.parse('2026-11-13T12:02:00+09:00');const reward=doubleCoins&&elapsed>=20&&elapsed<25?1:baseReward*(doubleCoins?2:1);if(!shopUser){wallet+=reward;saveShop();refreshCoins();}if(elapsed>best){best=elapsed;try{localStorage.setItem('ole-best',String(best));}catch{}}bestEl.textContent=format(best);show('THE SHOW IS OVER','아쉽지만 게임 오버!', '이번 기록 <strong>'+format(elapsed)+'</strong> &nbsp; · &nbsp; 최고 기록 <strong>'+format(best)+'</strong><br>획득 코인 <strong>◉ '+reward+'</strong>', '다시 시작','🐂');}
function update(dt){elapsed+=dt;timeEl.textContent=format(elapsed);let dx=0,dy=0;for(const key of [...keys].reverse()){if(key==='w'||key==='arrowup'){dy=-1;break;}if(key==='s'||key==='arrowdown'){dy=1;break;}if(key==='a'||key==='arrowleft'){dx=-1;break;}if(key==='d'||key==='arrowright'){dx=1;break;}}const stick=window.joystick;if(stick&&stick.active&&(stick.x||stick.y)){dx=stick.x;dy=stick.y;}const previousX=player.x,previousY=player.y;if(dx||dy){player.x+=dx*235*dt;player.y+=dy*235*dt;player.angle=Math.atan2(dy,dx)-Math.PI/2;}let px=player.x-center.x,py=player.y-center.y,dist=Math.hypot(px,py),limit=radius-15;if(dist>limit){player.x=center.x+px/dist*limit;player.y=center.y+py/dist*limit;}
// Eagle prints use actual distance travelled, so standing against a wall leaves no trail.
for(const print of eagleFootprints)print.age+=dt;
eagleFootprints=eagleFootprints.filter(print=>print.age<2);
const moved=Math.hypot(player.x-previousX,player.y-previousY);
if(selected==='eagle'&&moved>0){eagleStepDistance+=moved;if(eagleStepDistance>=24){eagleStepDistance%=24;const direction=Math.atan2(player.y-previousY,player.x-previousX);eagleFootprints.push({x:player.x-Math.sin(direction)*eagleStepSide*5,y:player.y+Math.cos(direction)*eagleStepSide*5,angle:direction,age:0});eagleStepSide*=-1;}}
// At 20 seconds the twelve white bulls sweep around the clock.
if(!clockWaveStarted && elapsed>=CLOCK_WAVE_START){
  clockWaveStarted=true;
  clockWave={start:Math.floor(Math.random()*12),direction:Math.random()<.5?1:-1,emitted:0};
  // Three additional white bulls enter from the same top or bottom edge,
  // in parallel lanes, and charge vertically across the arena.
  const side=Math.random()<.5?-1:1, dist=radius+60;
  for(const offset of [-65,0,65]){
    const edgeY=side*Math.sqrt(dist*dist-offset*offset);
    makeBull(Math.atan2(edgeY,offset),'sprint',{clockWave:true,verticalWave:true});
    const bull=bulls[bulls.length-1];
    bull.angle=side<0?Math.PI/2:-Math.PI/2;
    bull.boostAt=2*Math.abs(edgeY)*(.05+Math.random()*.09);
  }
}
const clockWaveWasActive=!!clockWave;
if(clockWave){
  while(clockWave.emitted<12 && elapsed>=CLOCK_WAVE_START+clockWave.emitted*CLOCK_WAVE_INTERVAL){
    const hour=(clockWave.start+clockWave.direction*clockWave.emitted+24)%12;
    const a=-Math.PI/2+hour*Math.PI/6;
    makeBull(a,'sprint',{clockWave:true,aimCenter:hour%2===0});
    clockWave.emitted++;
  }
  if(clockWave.emitted===12){clockWave=null;sprintSpawn=6;}
}
// The 20-second green rush is replaced by the white wave. At 40 seconds,
// choose once between the original green rush and the unchanged yellow spiral.
if(elapsed>=nextRush){
  const at=nextRush;
  if(at!==20){
    const green=at===40 ? Math.random()<.5 : (at/20)%2===1;
    if(green){
      const direction=Math.random()*Math.PI*2;
      for(let i=0;i<5;i++)makeBull(direction+i*Math.PI*2/5,'rush');
      greenWaveActive=true;
    }else{
      const a=Math.random()*Math.PI*2, r=radius-23;
      bulls.push({type:'spiral',x:center.x+Math.cos(a)*r,y:center.y+Math.sin(a)*r,angle:a+Math.PI/2,startAngle:a,direction:1,age:0});
    }
  }
  nextRush+=20;
  spawn=2.5;wave=5;
}
// While the clock sequence is active, do not add ordinary white bulls.
if(!clockWaveWasActive){sprintSpawn-=dt;if(sprintSpawn<=0){makeBull(Math.random()*Math.PI*2,'sprint');sprintSpawn=Math.max(3,6-Math.floor(elapsed/30))+Math.random()*3;}}
// Green-pattern bulls may overlap with white bulls, but not newly spawned normal bulls.
if(greenWaveActive && !bulls.some(b=>b.type==='rush'&&!b.finished))greenWaveActive=false;
const rushSoon=nextRush-elapsed<=2;
if(!rushSoon&&!greenWaveActive){
  spawn-=dt;if(spawn<=0){makeBull();spawn=Math.max(.55,1.4-elapsed/150)+(Math.random()*.25);}
  wave-=dt;if(wave<=0){const direction=Math.random()*Math.PI*2;const count=elapsed<45?2:3;for(let i=0;i<count;i++)makeBull(direction+i*Math.PI*2/count);wave=10+Math.random()*5;}
}
for(const b of bulls){
if(b.type==='spiral'){
  b.age+=dt;
  if(b.age<0)continue;
  const progress=Math.min(b.age/5,1), distanceFromMidpoint=Math.abs(1-2*progress);
  // Move through the center faster while keeping the path continuous.
  const r=(radius-23)*distanceFromMidpoint*(2-distanceFromMidpoint);
  // Increase angular speed near the center while keeping a continuous path.
  const rotation=progress-.6*Math.sin(progress*Math.PI*2)/(Math.PI*2), a=b.startAngle+b.direction*rotation*Math.PI*6;
  const x=center.x+Math.cos(a)*r,y=center.y+Math.sin(a)*r;
  if(x!==b.x||y!==b.y)b.angle=Math.atan2(y-b.y,x-b.x);
  b.x=x;b.y=y;
  if(progress>=1){b.finished=true;continue;}
  if(Math.hypot(player.x-b.x,player.y-b.y)<29){gameOver();break;}
  continue;
}
if(b.phase===1){b.wait-=dt;b.angle=Math.atan2(player.y-b.y,player.x-b.x);if(b.wait<=0)b.phase=2;}else{if(b.type==='sprint'&&!b.boosted&&b.travel>=b.boostAt)b.boosted=true;let move=(b.type==='sprint'?(b.boosted?b.speed*(b.clockWave?1.7:1.4):(b.clockWave?160:125)):b.speed)*dt;b.x+=Math.cos(b.angle)*move;b.y+=Math.sin(b.angle)*move;b.travel+=move;if(b.fake&&b.phase===0&&b.travel>b.stopAt){b.phase=1;b.wait=.20;}}
const bx=b.x-center.x,by=b.y-center.y,distance=Math.hypot(bx,by);
if(distance<radius-23)b.entered=true;
// Bulls approach from outside; remove them only when leaving the arena.
if(b.entered&&distance>=radius-23&&bx*Math.cos(b.angle)+by*Math.sin(b.angle)>0){b.finished=true;continue;}
if(Math.hypot(player.x-b.x,player.y-b.y)<29){gameOver();break;}}
bulls=bulls.filter(b=>!b.finished&&Math.hypot(b.x-center.x,b.y-center.y)<radius+100);
}
function circle(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
// The architecture is static, so paint it once rather than on every frame.
const arenaArt=document.createElement('canvas');arenaArt.width=800;arenaArt.height=800;
function paintArena(mapId=selectedMap,target=arenaArt){
  const c=target.getContext('2d');
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,800,800);
  if(target===arenaArt){
    const app=document.querySelector('.app');
    app.classList.toggle('christmas-map',mapId==='christmas');
    app.classList.toggle('oasis-map',mapId==='oasis');
  }
  if(mapId==='oasis'){
    if(target!==arenaArt){
      c.fillStyle='#ebc58d';c.fillRect(0,0,800,800);
      if(oasisTumbleweed.naturalWidth){
        for(const [x,y,size] of oasisGrass){
          c.drawImage(oasisTumbleweed,(800-size)*x/100,(800-size)*y/100,size,size);
        }
      }
    }
    if(oasisFrame.naturalWidth){
      // Align the sprite's waterline with the scaled play radius.
      const scale=220/oasisPool.radius;
      c.save();
      // A centered, soft outline follows the transparent outer silhouette.
      c.shadowColor='rgba(91, 70, 43, 0.68)';
      c.shadowBlur=2.5;
      c.drawImage(oasisArt,400-oasisPool.x*scale,400-oasisPool.y*scale,oasisArt.width*scale,oasisArt.height*scale);
      c.restore();
      return;
    }
  }
  if(mapId==='christmas' && target!==arenaArt){
    c.fillStyle='#853c3f';c.fillRect(0,0,800,800);
    c.fillStyle='#405a3d';
    for(let x=-900;x<1700;x+=400){c.beginPath();c.moveTo(x,0);c.lineTo(x+200,0);c.lineTo(x-360,800);c.lineTo(x-560,800);c.closePath();c.fill();}
  }
  c.translate(0,100);
  // Concentric elliptical walls and radial passages form a top-down amphitheatre.
  const oval=(rx,ry,color)=>{c.beginPath();c.ellipse(400,300,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();};
  oval(360,360,'#796a59');oval(355,355,'#e4d1ae');oval(347,347,'#a5947d');
  oval(340,340,'#eee0c3');oval(334,334,'#80715e');oval(328,328,'#d3bf9c');
  // Stone divisions between the outer arcade's bays.
  for(let i=0;i<48;i++){
    const a=i*Math.PI*2/48,cs=Math.cos(a),sn=Math.sin(a);
    c.strokeStyle='#81553e';c.lineWidth=3;c.beginPath();c.moveTo(400+334*cs,300+334*sn);c.lineTo(400+355*cs,300+355*sn);c.stroke();
    c.fillStyle='#634333';c.beginPath();c.ellipse(400+345*cs,300+345*sn,3.2,2.5,a,0,Math.PI*2);c.fill();
  }
  // Seating tiers follow the perimeter; radial aisles connect to the arcade.
  for(const [rx,ry,color] of [[325,325,'#a79781'],[315,315,'#e4d1ae'],[305,305,'#a79781'],[295,295,'#e4d1ae'],[285,285,'#a79781']])oval(rx,ry,color);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,cs=Math.cos(a),sn=Math.sin(a);
    c.strokeStyle='#f0d3a1';c.lineWidth=i%6===0?7:3;c.beginPath();c.moveTo(400+270*cs,300+270*sn);c.lineTo(400+334*cs,300+334*sn);c.stroke();
  }
  const disk=(r,color)=>{c.beginPath();c.arc(400,300,r,0,Math.PI*2);c.fillStyle=color;c.fill();};
  disk(269,'#6b4234');disk(266,'#e2bd89');
  // Each spectator has a head, hair, shoulders and arms, facing the arena.
  const clothes=['#8e5146','#657c73','#cf9b66','#ece0ca','#795b73','#4d6170'];
  const skin=['#eac39e','#bc815e','#8c5a43','#f2d0ad'];
  for(let row=0;row<3;row++)for(let i=0;i<78;i++){
    const a=(i+(row%2)*.5)*Math.PI*2/78,rx=282+row*14,ry=282+row*14;
    if(Math.abs(Math.sin(a*12))<.13)continue;
    c.save();c.translate(400+Math.cos(a)*rx,300+Math.sin(a)*ry);c.rotate(a+Math.PI/2);c.scale(1.7,1.7);
    c.strokeStyle=clothes[(i+row*3)%clothes.length];c.lineWidth=2;c.lineCap='round';
    c.beginPath();c.moveTo(-4,3);c.lineTo(0,1);c.lineTo(4,3);c.stroke();
    c.fillStyle=clothes[(i+row*3)%clothes.length];c.beginPath();c.ellipse(0,2,3,3.2,0,0,Math.PI*2);c.fill();
    c.fillStyle=skin[(i*3+row)%skin.length];c.beginPath();c.arc(0,-1.5,2.2,0,Math.PI*2);c.fill();
    c.fillStyle=i%3?'#503d35':'#a17b5c';c.beginPath();c.arc(0,-2.4,2.2,Math.PI,Math.PI*2);c.fill();c.restore();
  }
  disk(267,'#6f4535');disk(263,'#e9c894');disk(258,'#a96043');disk(255,'#eacb94');
  c.fillStyle='#eacb94';c.beginPath();c.arc(400,300,255,0,Math.PI*2);c.fill();
  c.strokeStyle='#c99866';c.lineWidth=2;c.beginPath();c.arc(400,300,245,0,Math.PI*2);c.stroke();
  // Radial stone joints and red banners echo the arena's Roman architecture.
  for(let i=0;i<24;i++){const a=i*Math.PI/12;c.save();c.translate(400+Math.cos(a)*261,300+Math.sin(a)*261);c.rotate(a);c.fillStyle='#f8dfb0';c.fillRect(-2,-2,8,4);c.restore();}
  if(mapId==='christmas')paintChristmas(c);
}
function paintChristmasFallback(c){
  const cx=400,cy=300,white='#fff6e6';
  // Snow is placed over the existing stadium artwork, retaining its audience.
  c.save();c.lineCap='round';
  for(const [r,width,count] of [[355,11,34]]){
    c.strokeStyle=white;c.lineWidth=width;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count+(r%7)*.02;
      c.beginPath();c.arc(cx,cy,r,a,a+.055+(i%3)*.012);c.stroke();
    }
  }
  // Fir trees sit tightly against the outer wall and stay outside the play area.
  function tree(x,y,size){
    c.save();c.translate(x,y);c.scale(size,size);
    c.fillStyle='#745034';c.fillRect(-2.2,10,4.4,4);
    c.fillStyle='#345937';
    for(const [yy,rx,ry] of [[6,12,6],[1,10,6],[-5,7.5,6],[-11,4.8,5]]){
      c.beginPath();c.ellipse(0,yy,rx,ry,0,0,Math.PI*2);c.fill();
    }
    c.fillStyle=white;
    for(const [yy,rx,ry] of [[4,10.8,2.4],[-2,8.7,2.1],[-8,6.4,2],[-13,4,1.8]]){
      c.beginPath();c.ellipse(0,yy,rx,ry,0,0,Math.PI*2);c.fill();
    }
    for(const [x,y,col] of [[-6,7,'#cb5141'],[5,5,'#e5b854'],[-4,0,'#cf5948'],[4,-5,'#d5ad53']]){
      c.beginPath();c.arc(x,y,1.1,0,Math.PI*2);c.fillStyle=col;c.fill();
    }
    c.restore();
  }
  function candy(x,y,size){
    c.save();c.translate(x,y);c.scale(size,size);c.lineCap='round';
    c.beginPath();c.moveTo(4,9);c.lineTo(4,-5);c.bezierCurveTo(4,-11,-5,-11,-5,-5);
    c.strokeStyle='#fff7e8';c.lineWidth=4.5;c.stroke();
    c.strokeStyle='#bd4a3b';c.lineWidth=4.6;c.setLineDash([3,4]);c.stroke();c.restore();
  }
  for(let i=0;i<20;i++){
    const a=(i/20)*Math.PI*2-Math.PI/2,r=361;
    const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;
    tree(x,y,i%5===0?2.0:1.75);
  }
  for(let i=0;i<8;i++){
    const a=(i/8)*Math.PI*2-Math.PI/2+Math.PI/20,r=355;
    candy(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1.05);
  }
  c.restore();
}

function paintChristmas(c){
  c.save();
  // Soft, irregular snow patches scattered within the field, away from the crowd.
  c.fillStyle='#fff8ec';c.globalAlpha=.46;
  const patches=[[-155,-108,1.05],[-38,-166,.8],[116,-138,1.0],[168,-20,.7],[-94,-38,.65],[35,-72,.65],[-159,47,.85],[103,56,.8],[-52,103,.8],[147,137,.65],[-109,151,.7],[12,178,.8]];
  for(const [x,y,scale] of patches){
    c.save();c.translate(400+x,300+y);c.scale(scale,scale);c.beginPath();
    c.ellipse(-6,1,7,2.4,0,0,Math.PI*2);c.ellipse(1,-1,9,3.3,0,0,Math.PI*2);c.ellipse(8,1,5,2.0,0,0,Math.PI*2);c.fill();
    c.restore();
  }
  c.globalAlpha=1;
  // Keep the original audience unobscured; the frame decorates the outer wall only.
  if(christmasFrame.complete && christmasFrame.naturalWidth)c.drawImage(christmasFrame,0,-100,800,800);
  else paintChristmasFallback(c);
  c.restore();
}

paintArena();
// Draw in the bull's rotated coordinate system so the hat follows every heading.
function drawChristmasBullHat(){
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  ctx.fillStyle='#b92931';ctx.strokeStyle='#782329';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.moveTo(7,-9);ctx.quadraticCurveTo(-3,-10,-11,-6);ctx.quadraticCurveTo(-16,-3,-16,2);ctx.quadraticCurveTo(-10,-2,-6,2);ctx.quadraticCurveTo(0,8,7,9);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff8e9';ctx.strokeStyle='#d8cbbc';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(5,-10,4.5,20,2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(-16,3,3.4,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.restore();
}
// The Christmas replacement occupies the normal bull's existing footprint.
function drawRudolph(b){
  ctx.save();ctx.globalAlpha=.2;circle(-12,15,18,'#805338');ctx.globalAlpha=1;
  ctx.fillStyle=b.phase===1?'#9d693f':'#99501e';ctx.beginPath();ctx.ellipse(-5,0,22,16,0,0,Math.PI*2);ctx.fill();
  // A darker neck and red collar keep the head distinct from the body.
  ctx.fillStyle='#773b1d';ctx.beginPath();ctx.ellipse(6,0,8,14,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#c5262e';ctx.beginPath();ctx.ellipse(7,0,5.5,13,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=b.phase===1?'#ba8152':'#b96a28';ctx.beginPath();ctx.ellipse(12,0,11,11.5,0,0,Math.PI*2);ctx.fill();
  // Rounded branching antlers remain within the original horn span.
  for(const side of [-1,1]){
    ctx.save();ctx.scale(1,side);ctx.strokeStyle='#7d3d1e';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(10,9);ctx.lineTo(9,19);ctx.moveTo(9,16);ctx.lineTo(4,20);ctx.moveTo(9,16);ctx.lineTo(14,20);ctx.stroke();
    ctx.strokeStyle='#e8b77c';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(10,10);ctx.lineTo(9,19);ctx.moveTo(9,16);ctx.lineTo(4,20);ctx.moveTo(9,16);ctx.lineTo(14,20);ctx.stroke();ctx.restore();
  }
  ctx.fillStyle='#f2d5a6';ctx.beginPath();ctx.ellipse(20,0,7,8,0,0,Math.PI*2);ctx.fill();
  circle(17,-4,1.5,'#402719');circle(17,4,1.5,'#402719');circle(25,0,4.2,'#d31e29');circle(26,-1.1,1.1,'#fff4e3');
  circle(2,13,4,'#d79820');circle(2,12.5,3.1,'#ffbc35');ctx.strokeStyle='#a96816';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(0,13);ctx.lineTo(4,13);ctx.stroke();
  if(b.phase===1){ctx.fillStyle='#fff5d8';ctx.font='bold 18px sans-serif';ctx.fillText('!',-10,-25);}
  ctx.restore();
}
function draw(){ctx.clearRect(0,0,800,800);ctx.drawImage(arenaArt,0,0);ctx.save();
if(selectedMap==='oasis'&&oasisFrame.naturalWidth){ctx.translate(400,400);ctx.scale(oasisScale,oasisScale);ctx.translate(-400,-400);}
ctx.translate(0,100);
if(!player)player={x:400,y:300,angle:0};
for(const print of eagleFootprints){ctx.save();ctx.translate(print.x,print.y);ctx.rotate(print.angle);ctx.globalAlpha=.7*(1-print.age/2);ctx.strokeStyle='#704037';ctx.lineWidth=1.8;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(5,0);ctx.moveTo(-1,0);ctx.lineTo(4,-5);ctx.moveTo(-1,0);ctx.lineTo(4,5);ctx.stroke();ctx.restore();}
for(const b of bulls){if(b.type==='spiral'&&b.age<0)continue;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);
if(b.type==='spiral'){
  ctx.globalAlpha=.2;circle(-12,15,18,'#805338');ctx.globalAlpha=1;
  ctx.strokeStyle='#fff0d1';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(4,-12);ctx.quadraticCurveTo(13,-25,20,-19);ctx.moveTo(4,12);ctx.quadraticCurveTo(13,25,20,19);ctx.stroke();
  ctx.fillStyle='#bc5e1a';ctx.beginPath();ctx.ellipse(-5,0,23,17,0,0,Math.PI*2);ctx.fill();
  for(const [x,y,r] of [[-18,-9,7],[-18,8,7],[-9,-12,7],[-9,12,7],[0,-9,7],[0,9,7],[8,0,9]])circle(x,y,r,'#e68a25');
  circle(14,0,11,'#d5781e');circle(20,0,6,'#efb27b');
  ctx.fillStyle='#f17a79';ctx.beginPath();ctx.ellipse(26,0,5,3,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a84e17';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-16,-4);ctx.quadraticCurveTo(-10,0,-14,5);ctx.moveTo(-4,-6);ctx.quadraticCurveTo(1,0,-4,6);ctx.stroke();
  drawChristmasBullHat();ctx.restore();continue;
}
if(b.type==='normal'){
  if(selectedMap==='christmas'){drawRudolph(b);ctx.restore();continue;}
  ctx.globalAlpha=.2;circle(-12,15,18,'#805338');ctx.globalAlpha=1;
  ctx.fillStyle=b.phase===1?'#65514b':'#393331';ctx.beginPath();ctx.ellipse(-4,0,23,17,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#724d42';ctx.beginPath();ctx.ellipse(11,0,14,14,0,0,Math.PI*2);ctx.fill();
  for(const side of [-1,1]){
    ctx.save();ctx.scale(1,side);ctx.fillStyle='#fff0d1';ctx.beginPath();ctx.moveTo(5,10);ctx.quadraticCurveTo(3,19,11,23);ctx.quadraticCurveTo(8,17,15,13);ctx.quadraticCurveTo(13,9,5,10);ctx.fill();ctx.restore();
  }
  circle(14,-6,2.8,'#e8c7a7');circle(14,6,2.8,'#e8c7a7');circle(14,-6,2.1,'#4b3029');circle(14,6,2.1,'#4b3029');circle(14.5,-6.6,.6,'#fff4de');circle(14.5,5.4,.6,'#fff4de');
  ctx.fillStyle='#d78964';ctx.beginPath();ctx.ellipse(23,0,6.5,7,0,0,Math.PI*2);ctx.fill();circle(23,-2.6,1,'#754c40');circle(23,2.6,1,'#754c40');
  if(b.phase===1){ctx.fillStyle='#fff5d8';ctx.font='bold 18px sans-serif';ctx.fillText('!',-10,-25);}
  drawChristmasBullHat();ctx.restore();continue;
}
ctx.globalAlpha=.2;circle(-12,15,18,'#805338');ctx.globalAlpha=1;ctx.strokeStyle='#fff0d1';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(5,-13);ctx.lineTo(15,-22);ctx.lineTo(18,-13);ctx.moveTo(5,13);ctx.lineTo(15,22);ctx.lineTo(18,13);ctx.stroke();ctx.fillStyle=b.type==='sprint'?'#f3e2c8':b.phase===1?'#65514b':'#393331';ctx.beginPath();ctx.ellipse(-4,0,23,17,0,0,Math.PI*2);ctx.fill();
if(b.type==='rush'){ctx.fillStyle='#287a79';ctx.fillRect(-21,-12,25,24);ctx.strokeStyle='#e9b94f';ctx.lineWidth=2;ctx.strokeRect(-20,-11,23,22);ctx.fillStyle='#e9b94f';ctx.font='bold 14px sans-serif';ctx.fillText('✦',-15,5);}
if(b.type==='sprint'){circle(-12,-7,7,'#97654f');circle(-2,8,5,'#97654f');circle(7,-12,4,'#d45b45');circle(7,-12,2,'#f7ce60');}
circle(15,0,13,b.type==='sprint'?'#f3e2c8':'#4b403b');circle(22,0,7,'#d78964');circle(15,-6,2,'#241c19');circle(15,6,2,'#241c19');if(b.phase===1){ctx.fillStyle='#fff5d8';ctx.font='bold 18px sans-serif';ctx.fillText('!',-10,-25);}drawChristmasBullHat();ctx.restore();}
ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);drawCharacter(ctx,skins.find(s=>s.id===selected)||skins[0],0,0,1);ctx.restore();ctx.restore();}
function drawCharacter(c,skin,x,y,scale){
  if(skin.id==='monkey' && monkeySprite.complete && monkeySprite.naturalWidth){
    c.save();c.translate(x,y);c.scale(scale,scale);
    c.fillStyle='#76533b55';c.beginPath();c.ellipse(0,14,17,6,0,0,Math.PI*2);c.fill();
    c.drawImage(monkeySprite,180,80,930,990,-23,-25,46,49);
    c.restore();return;
  }

  if(skin.id==='apple' && appleSprite.complete && appleSprite.naturalWidth){
    c.save();c.translate(x,y);c.scale(scale,scale);
    c.fillStyle='#76533b55';c.beginPath();c.ellipse(0,14,17,6,0,0,Math.PI*2);c.fill();
    c.drawImage(appleSprite,285,90,800,940,-22,-25,44,51);
    c.restore();return;
  }

  if(skin.id==='raccoon' || skin.id==='chick'){
    const sprite=skin.id==='raccoon'?raccoonSprite:chickSprite;
    if(sprite.complete && sprite.naturalWidth){
      c.save();c.translate(x,y);c.scale(scale,scale);
      c.fillStyle='#76533b55';c.beginPath();c.ellipse(0,14,17,6,0,0,Math.PI*2);c.fill();
      if(skin.id==='raccoon') c.drawImage(sprite,300,55,880,880,-25,-25,50,50);
      else c.drawImage(sprite,350,50,850,880,-24,-25,48,50);
      c.restore();return;
    }
  }

  if(skin.id==='shark' && sharkSprite.complete && sharkSprite.naturalWidth){
    c.save();c.translate(x,y);c.scale(scale,scale);
    c.fillStyle='#76533b55';c.beginPath();c.ellipse(0,14,17,6,0,0,Math.PI*2);c.fill();
    c.drawImage(sharkSprite,802,52,562,585,-24,-24,48,50);c.restore();return;
  }
  if(skin.id==='eagle' && eagleSprite.complete && eagleSprite.naturalWidth){
    c.save();c.translate(x,y);c.scale(scale,scale);
    c.fillStyle='#76533b55';c.beginPath();c.ellipse(0,14,17,6,0,0,Math.PI*2);c.fill();
    c.drawImage(eagleSprite,139,88,1105,1111,-25,-24,50,50);c.restore();return;
  }
  c.save();c.translate(x,y);c.scale(scale,scale);
  const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();};
  const oval=(x,y,rx,ry,color)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();};
  const line=(color,width,points)=>{c.beginPath();c.moveTo(...points[0]);for(const point of points.slice(1))c.lineTo(...point);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();};
  oval(0,14,17,6,'#76533b55');
  c.fillStyle=skin.cape;c.beginPath();c.moveTo(9,2);c.quadraticCurveTo(19,1,23,9);c.lineTo(18,20);c.quadraticCurveTo(10,18,7,13);c.closePath();c.fill();
  line(skin.accent,1,[[12,15],[18,17],[21,10]]);
  if(skin.id==='rose'){dot(17,11,2.8,'#f8bdaf');dot(17,11,1.2,'#bd4653');line('#6b8a65',1,[[16,14],[13,16]]);}
  if(skin.id==='ocean'){line('#d6ece0',1.4,[[12,10],[15,8],[18,10],[21,8]]);line('#d6ece0',1.4,[[12,13],[15,11],[18,13],[20,12]]);}
  if(skin.id==='royal'){dot(16,11,2,'#f5d77c');line('#f5d77c',1,[[16,7],[16,15]]);line('#f5d77c',1,[[12,11],[20,11]]);}
  if(skin.id==='cow'){oval(16,10,3,2,'#486d61');oval(13,15,2,1.5,'#486d61');}
  if(skin.id==='shark'){line('#e8e9db',1.4,[[11,10],[14,8],[17,10],[20,8]]);line('#e8e9db',1,[[12,14],[15,12],[18,14],[20,12]]);}
  if(skin.id==='capybara'){line('#d6c37f',1,[[12,15],[19,7]]);oval(15,10,1.2,2,'#c4cb7e');oval(18,9,1.2,2,'#c4cb7e');}
  if(skin.id==='eagle'){line('#edbc63',1.5,[[11,13],[14,16],[16,12],[18,14],[20,10]]);}
  if(skin.id==='starlight'){line('#f8d36f',1,[[16,6],[16,14]]);line('#f8d36f',1,[[13,10],[19,10]]);dot(20,13,.8,'#f8d36f');}
  oval(-8,11,5,7,'#2d2523');oval(8,11,5,7,'#2d2523');
  oval(0,6,14,12,skin.color);dot(-12,5,4,skin.color);dot(12,5,4,skin.color);
  line(skin.accent,2,[[-10,6],[-6,11],[0,13],[6,11],[10,6]]);
  dot(-7,7,1.4,skin.accent);dot(7,7,1.4,skin.accent);
  if(skin.id==='classic'){line('#e9b94f',1,[[-8,9],[-5,7]]);line('#e9b94f',1,[[8,9],[5,7]]);}
  if(skin.id==='rose'){dot(-10,6,2.1,'#f4b8ab');dot(10,6,2.1,'#f4b8ab');}
  if(skin.id==='ocean'){line('#87d2c4',1.5,[[-10,8],[-7,6],[-4,8]]);line('#87d2c4',1.5,[[4,8],[7,6],[10,8]]);}
  if(skin.id==='royal'){dot(-10,6,2,'#f5cd68');dot(10,6,2,'#f5cd68');dot(0,12,1.5,'#f5cd68');}
  if(skin.id==='cow'){oval(-8,8,3,2,'#815749');oval(8,6,2.5,2,'#815749');}
  if(skin.id==='starlight'){line('#d9aa39',1,[[-10,8],[-7,9],[-5,10]]);line('#d9aa39',1,[[10,8],[7,9],[5,10]]);dot(0,12,2,'#e2ad35');}
  if(skin.id==='pig'||skin.id==='dino')oval(0,-3,14,13,skin.id==='pig'?'#ed8790':'#318d7d');
  oval(0,0,10,9,'#e9b185');dot(-3,2,1.2,'#332823');dot(3,2,1.2,'#332823');
  if(skin.id==='pig'||skin.id==='dino'){
    const pig=skin.id==='pig';
    if(pig){dot(-10,-14,4,'#f3a2a5');dot(10,-14,4,'#f3a2a5');}
    else{oval(11,-13,3,3,'#81c8aa');oval(13,-8,3,3,'#81c8aa');}
    oval(0,-12,13,7,pig?'#ed8790':'#318d7d');
    if(pig){oval(0,-13,5,3,'#f6abb0');dot(-1.7,-13,0.8,'#8a4650');dot(1.7,-13,0.8,'#8a4650');oval(8,-18,3,2,'#aa3c50');oval(12,-18,3,2,'#aa3c50');dot(10,-18,1.3,'#d05d6b');}
    else{dot(-6,-15,1.1,'#254b3c');dot(6,-15,1.1,'#254b3c');dot(-2,-12,.7,'#254b3c');dot(2,-12,.7,'#254b3c');c.fillStyle='#fff1d5';for(let x=-8;x<=8;x+=4){c.beginPath();c.moveTo(x,-6);c.lineTo(x+2,-3.5);c.lineTo(x+4,-6);c.closePath();c.fill();}}
  }else if(skin.id==='cow'){
    oval(0,-7,13,10,'#f6e7cd');oval(-11,-8,5,4,'#765044');oval(10,-9,5,4,'#765044');
    line('#e6b85e',3,[[-10,-13],[-12,-19],[-8,-15]]);line('#e6b85e',3,[[10,-13],[12,-19],[8,-15]]);
    dot(-5,-11,2.8,'#815749');dot(4,-8,2.4,'#815749');line('#4e9b92',3,[[-7,8],[0,10],[7,8]]);
  }else{
    oval(-10,-8,7,7,skin.color);oval(10,-8,7,7,skin.color);oval(0,-10,13,9,skin.color);
    c.strokeStyle=skin.accent;c.lineWidth=1.6;c.beginPath();c.ellipse(0,-10,11,7,0,0,Math.PI*2);c.stroke();
    if(skin.id==='eagle'){
      // Layered crimson feathers and a low eagle mask match the selected concept.
      for(const side of [-1,1]){c.save();c.scale(side,1);
        for(const [color,x,y,rx,ry,angle] of [['#7e202a',15,-13,8,3.2,-.55],['#b02c33',16,-9,8,3,-.35],['#6f1a24',15,-5,7,3,-.1]]){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();}
        c.fillStyle='#a72931';c.beginPath();c.ellipse(12,8,3,5,-.8,0,Math.PI*2);c.fill();c.restore();}
      oval(0,-7,13,9,'#631b25');
      c.fillStyle='#fff0d8';for(const side of [-1,1]){c.save();c.scale(side,1);c.beginPath();c.moveTo(3,-10);c.lineTo(9,-12);c.quadraticCurveTo(8,-8,5,-8);c.closePath();c.fill();c.restore();}
      c.fillStyle='#e6ae45';c.beginPath();c.moveTo(0,-22);c.lineTo(3,-17);c.lineTo(7,-19);c.lineTo(6,-15);c.lineTo(0,-12);c.lineTo(-6,-15);c.lineTo(-7,-19);c.lineTo(-3,-17);c.closePath();c.fill();
      c.fillStyle='#e6ae45';c.beginPath();c.moveTo(-3,-7);c.quadraticCurveTo(0,-11,3,-7);c.lineTo(0,-2);c.closePath();c.fill();
    }
    if(skin.id==='shark'){
      c.fillStyle='#a6b6c5';c.beginPath();c.moveTo(-3,-17);c.quadraticCurveTo(0,-24,6,-25);c.quadraticCurveTo(3,-20,6,-16);c.closePath();c.fill();
      dot(-5,-11,1.1,'#f2eee0');line('#dae3e2',1,[[5,-14],[6,-12],[6,-10]]);line('#dae3e2',1,[[8,-14],[9,-12],[9,-10]]);
    }
    if(skin.id==='capybara'){
      dot(-9,-16,3,'#79513b');dot(9,-16,3,'#79513b');oval(0,-10,4,2.8,'#b88961');dot(-1.3,-10.5,.7,'#503629');dot(1.3,-10.5,.7,'#503629');line('#503629',.7,[[0,-9],[0,-7.5]]);
      c.save();c.translate(10,-17);c.rotate(-.7);oval(0,0,4,2,'#8aa365');line('#49643c',.7,[[-3,0],[3,0]]);c.restore();
    }
    if(skin.id==='frog'){
      // The large, simple eyes from concept 1 and the little cheek marks from 3.
      for(const side of [-1,1]){
        dot(side*7,-17,4.5,'#075334');dot(side*7,-17,3.6,'#fff3ce');dot(side*7,-17,1.25,'#302a21');
        line('#ee8d86',1.25,[[side*9,-9],[side*10,-7.7]]);
        line('#ee8d86',1.25,[[side*11,-9.4],[side*12,-8.1]]);
      }
      // Concept 4's small gold crown sits between the frog eyes.
      c.fillStyle='#eeb02a';c.beginPath();c.moveTo(-4,-18);c.lineTo(-5,-23);c.lineTo(-2,-21);c.lineTo(0,-25);c.lineTo(2,-21);c.lineTo(5,-23);c.lineTo(4,-18);c.closePath();c.fill();
      dot(-5,-23,.7,'#eeb02a');dot(0,-25,.7,'#eeb02a');dot(5,-23,.7,'#eeb02a');dot(0,-20,1,'#7faa55');
    }
    if(skin.id==='cat'){
      for(const side of [-1,1]){c.save();c.scale(side,1);c.fillStyle='#b77739';c.beginPath();c.moveTo(4,-16);c.lineTo(8,-23);c.lineTo(12,-14);c.closePath();c.fill();c.fillStyle='#f5c3a5';c.beginPath();c.moveTo(6,-17);c.lineTo(8,-21);c.lineTo(10,-16);c.closePath();c.fill();c.restore();}
      line('#aa6e35',1.5,[[-4,-16],[-3,-12]]);line('#aa6e35',1.5,[[0,-17],[0,-12]]);line('#aa6e35',1.5,[[4,-16],[3,-12]]);dot(0,12,2.3,'#e8b949');dot(0,12,.7,'#805327');
    }
    if(skin.id==='starlight'){
      // Ivory wings, golden laurels, crescent and a blue star.
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.fillStyle='#fff7e6';c.strokeStyle='#c5912d';c.lineWidth=1;
        c.beginPath();c.moveTo(10,-10);c.quadraticCurveTo(18,-11,20,-20);c.quadraticCurveTo(24,-14,20,-10);c.quadraticCurveTo(22,-6,17,-6);c.lineTo(11,-7);c.closePath();c.fill();c.stroke();
        line('#c99a31',1,[[5,-7],[9,-10],[10,-15]]);oval(7,-9,1.6,2.2,'#e7bb4d');oval(9,-12,1.5,2,'#e7bb4d');c.restore();
      }
      dot(0,-12,4.4,'#e6b942');dot(1.5,-13.1,3.6,skin.color);
      c.fillStyle='#244e8e';c.beginPath();c.moveTo(0,-17);c.lineTo(1.5,-13.4);c.lineTo(4.3,-12);c.lineTo(1.5,-10.6);c.lineTo(0,-7.8);c.lineTo(-1.5,-10.6);c.lineTo(-4.3,-12);c.lineTo(-1.5,-13.4);c.closePath();c.fill();
    }
    if(skin.id==='rose'){dot(9,-14,4,'#f1a1a5');dot(9,-14,2,'#ca4456');dot(5,-16,2,'#639066');}
    if(skin.id==='ocean'){c.fillStyle='#f5dc9d';c.beginPath();c.moveTo(3,-14);c.quadraticCurveTo(2,-25,13,-24);c.quadraticCurveTo(8,-18,7,-13);c.fill();line('#79b4ad',1,[[5,-15],[10,-22]]);}
    if(skin.id==='royal'){c.fillStyle='#f1c75b';c.beginPath();c.moveTo(-7,-15);c.lineTo(-8,-21);c.lineTo(-3,-18);c.lineTo(0,-23);c.lineTo(3,-18);c.lineTo(8,-21);c.lineTo(7,-15);c.closePath();c.fill();dot(0,-18,1.4,'#bd668f');}
  }
  c.restore();
}
window.drawRankingSkin=(canvas,id)=>{const skin=skins.find(s=>s.id===id)||skins[0];drawCharacter(canvas.getContext('2d'),skin,40,42,1.25);};
function frame(now){let dt=Math.min((now-last)/1000,.05);last=now;if(state==='playing')update(dt);draw();requestAnimationFrame(frame);}requestAnimationFrame(frame);



