// 福隆島像素版主流程：原創 2D 斜俯視地圖、既有關卡、劇情影片、遊戲 HUD 和結算。
let gameStarted=false, activeQuizStation=null, transitioning=false, isDragging=false, resultsOpen=false;
const contactLatch=new Set();
const stampStations=FULONG_QUIZ_STATIONS.map(q=>({...q,answeredCount:0,completed:false}));
const playerConfig={nickname:'福隆旅人',shirtColor:'#bd7752',hairColor:'#3b414c',hatColor:'#d4ad72',hasHat:true,hasBackpack:true,hasPet:true};
const stamps=['車站','海灘','隧道','音樂祭','燈塔'];
const stampMarks=['🚉','🌊','🚲','♫','✦'];
const shirtColors=[['陶磚橘','#bd7752'],['海風藍','#517f92'],['松葉綠','#608d71'],['奶油黃','#c9a357'],['莓紅','#b36d85'],['夜灰','#626879']];
const hairColors=[['墨灰','#3b414c'],['栗棕','#78563e'],['暖黑','#302d36'],['橄欖棕','#6d6245'],['灰銀','#9a9691'],['磚紅','#8d4b43']];
const $=id=>document.getElementById(id);
function clearWorldInput(cancel=true){pixelWorld.clearInput(cancel);document.querySelectorAll('.world-direction-btn.pressed').forEach(b=>b.classList.remove('pressed'))}
function setCameraMode(mode){pixelWorld.setMode(mode);}
function canExploreWorld(){return gameStarted&&!transitioning&&!activeQuizStation&&!gameUI.isOpen&&!resultsOpen&&!residentQuests.isOpen&&!sideGames.isOpen;}
function markStampStationCompleted(id){const st=stampStations[id];if(st)st.completed=true;}
function renderHearts(el,count,max=3){
  if(!el)return;
  if(el.dataset.hearts===String(count))return;
  el.dataset.hearts=String(count);el.setAttribute('aria-label','生命值 '+count+' / '+max);el.innerHTML='';
  const label=document.createElement('span');label.className='life-label';label.textContent='生命';el.appendChild(label);
  for(let i=0;i<max;i++){const h=document.createElement('span');h.className='pixel-heart'+(i<count?' full':' empty');h.setAttribute('aria-hidden','true');el.appendChild(h);}
  const n=document.createElement('span');n.className='life-count';n.textContent=count+'/'+max;el.appendChild(n);
}
function showActionToast(msg){
  const el=$('player-action-toast');if(!el)return;el.textContent=msg;el.classList.add('show');clearTimeout(el._timer);el._timer=setTimeout(()=>el.classList.remove('show'),3000);
}
function updateStampProgressUI(){
  const slots=$('stamp-check-slots');if(!slots)return;
  slots.innerHTML='';const done=stampStations.filter(s=>s.completed).length;
  stampStations.forEach((s,i)=>{const el=document.createElement('div');el.className='stamp-check-slot'+(s.completed?' checked':'');el.title=stamps[i]+(s.completed?' 已完成':' 未完成');el.innerHTML='<span>'+stampMarks[i]+'</span><small>'+stamps[i]+'</small>';slots.appendChild(el);});
  $('stamp-progress-count').textContent=done+' / '+stampStations.length;
  $('hud-mini-count').textContent=done+'/'+stampStations.length;
  $('stamp-answers-count').textContent=stampStations.reduce((n,s)=>n+s.answeredCount,0)+' / '+TOTAL_QUIZ_QUESTIONS+' 題';
  const title=$('pixel-player-title');const stats=gameUI.summary();title.textContent=stats.completed?stats.title:'海岸見習嚮導';
  refreshWorldHUD();
}
function refreshWorldHUD(){
  const ns=pixelWorld.nearestStation();if(!ns)return;
  const life=$('world-hearts'),near=$('world-life-label');
  if(near){const st=stampStations[ns.l.id];near.textContent=st.completed?'已集章：'+stamps[ns.l.id]:stamps[ns.l.id]+'關卡生命';renderHearts(life,gameUI.hearts(ns.l.id),gameUI.MAX_HEARTS);}
  const quest=$('pixel-quest-count');if(quest)quest.textContent=residentQuests.count()+'/'+residentQuests.quests.length;
  const count=$('quest-nav-count');if(count)count.textContent=residentQuests.count()+'/'+residentQuests.quests.length;
  const clock=$('world-clock');if(clock){const now=islandClock.sample();clock.textContent=now.time+' · '+now.label;clock.dataset.phase=now.label;}
  const mini=$('mini-nav-count');if(mini)mini.textContent=sideGames.count()+'/'+sideGames.games.length;
}
function transitionScene(change,label,after){
  if(transitioning)return false;
  transitioning=true;clearWorldInput(true);
  const c=$('scene-transition');$('transition-caption').textContent=label;c.classList.add('is-active');
  const time=window.matchMedia('(prefers-reduced-motion: reduce)').matches?30:380;
  setTimeout(()=>{change();c.classList.remove('is-active');setTimeout(()=>{transitioning=false;if(after)after();},time)},time);
  return true;
}
function openQuizModal(station){
  if(!station||!canExploreWorld()||pixelWorld.player.mode!=='walk')return;
  if(station.completed){showActionToast('「'+stamps[station.id]+'」印章已收藏！');return;}
  activeQuizStation=station;contactLatch.add(station.id);clearWorldInput(true);level2D.prepare(station);
  transitionScene(()=>{document.body.classList.add('in-level');level2D.show();gameUI.setLevelContext(true);},'前往 '+LEVEL_CONFIG[station.id].label,()=>level2D.focusStage());
}
function closeQuizModal(){
  if(!activeQuizStation||transitioning)return;
  const station=activeQuizStation;
  transitionScene(()=>{level2D.hide();gameUI.setLevelContext(false);document.body.classList.remove('in-level');},'返回福隆島',()=>{
    activeQuizStation=null;updateStampProgressUI();
    if(station.completed){if(stampStations.every(s=>s.completed)){showResultScreen();}else showActionToast('「'+stamps[station.id]+'」集章成功！');}
  });
}
function triggerNearbyQuiz(){
  if(!canExploreWorld())return;
  if(pixelWorld.interactNearby())return;
  const ns=pixelWorld.nearestStation();
  if(pixelWorld.player.mode!=='walk'||!ns||ns.d>85){showActionToast('靠近居民或景點，按 E 互動；按 J 查看委託。');return;}
  openQuizModal(stampStations[ns.l.id]);
}
function previewAvatar(canvas,scale=2){
  if(!canvas)return;
  const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.imageSmoothingEnabled=false;
  pixelArt.drawPerson(c,canvas.width/2,canvas.height-5,playerConfig,'down',0,scale,false);
}
// Layout preferences are deliberately separate from saved quiz progress and camera zoom.
function mountHudLayout(){
  const panel=$('stamp-progress-panel'),body=$('hud-collection-body'),minus=$('hud-size-down'),plus=$('hud-size-up'),value=$('hud-size-value'),collapse=$('hud-collapse');
  const key='fulong-island-pixel-layout-v1';let stored={};
  try{stored=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
  let size=Number.isFinite(stored.size)?Math.max(70,Math.min(120,stored.size)):(window.innerWidth<=650?80:90);
  let collapsed=stored.collapsed===true;
  function apply(save=false){
    panel.style.setProperty('--hud-scale',String(size/100));
    panel.classList.toggle('hud-collapsed',collapsed);body.hidden=collapsed;
    collapse.setAttribute('aria-expanded',String(!collapsed));collapse.title=collapsed?'展開旅記':'收合旅記';collapse.setAttribute('aria-label',collapse.title);collapse.textContent=collapsed?'▾':'▴';
    value.textContent=size+'%';minus.disabled=size<=70;plus.disabled=size>=120;
    if(save)try{localStorage.setItem(key,JSON.stringify({size,collapsed}));}catch{}
  }
  minus.addEventListener('click',()=>{size=Math.max(70,size-10);apply(true)});
  plus.addEventListener('click',()=>{size=Math.min(120,size+10);apply(true)});
  value.addEventListener('click',()=>{size=window.innerWidth<=650?80:90;apply(true)});
  collapse.addEventListener('click',()=>{collapsed=!collapsed;apply(true)});
  apply();
}
function createUI(){
  const shell=document.createElement('div');shell.id='pixel-hud';shell.innerHTML=`
    <section id="stamp-progress-panel" class="pixel-panel" aria-label="旅程進度">
      <header class="hud-collection-head">
        <strong class="hud-collection-title"><span class="hud-mark">✦</span>旅記 <small id="hud-mini-count">0/5</small></strong>
        <div class="hud-size-controls" aria-label="旅記視窗縮放">
          <button id="hud-size-down" type="button" aria-label="縮小旅記視窗" title="縮小旅記視窗">−</button>
          <button id="hud-size-value" type="button" aria-label="恢復旅記視窗大小" title="恢復預設大小">90%</button>
          <button id="hud-size-up" type="button" aria-label="放大旅記視窗" title="放大旅記視窗">+</button>
          <button id="hud-collapse" type="button" aria-controls="hud-collection-body" aria-expanded="true" aria-label="收合旅記" title="收合旅記">▴</button>
        </div>
      </header>
      <div id="hud-collection-body">
      <div class="pixel-profile"><canvas id="hud-avatar" width="52" height="64"></canvas><div><strong id="pixel-player-name">福隆旅人</strong><small id="pixel-player-title">海岸見習嚮導</small></div><span class="pixel-mode-chip" id="pixel-mode">步行</span></div>
      <div class="pixel-stamp-heading"><span>旅行印章</span><b id="stamp-progress-count">0 / 5</b></div>
      <div id="stamp-check-slots"></div>
      <div class="pixel-stamp-footer"><span id="stamp-answers-count">0 / 25 題</span><span class="quest-chip" title="已完成居民委託">委託 <b id="pixel-quest-count">0/5</b></span></div>
      <div class="pixel-clock-row"><span>島嶼時間</span><b id="world-clock">09:00 · 白天</b></div>
      <div class="pixel-world-life"><small id="world-life-label">關卡生命</small><div id="world-hearts" class="life-strip"></div></div>
      </div>
    </section>
    <div id="map-zoom-controls" aria-label="地圖縮放">
      <span class="map-zoom-label">地圖</span>
      <button id="map-zoom-out" type="button" aria-label="縮小地圖" title="縮小地圖 (-)">−</button>
      <button id="map-zoom-value" type="button" aria-label="重置地圖縮放" title="重置縮放 (B)">100%</button>
      <button id="map-zoom-in" type="button" aria-label="放大地圖" title="放大地圖 (+)">+</button>
    </div>
    <div id="pixel-context" class="pixel-context">探索島嶼 · E 互動 / J 委託手冊</div>
    <div id="player-action-bar" aria-label="島嶼互動">
      <button id="btn-quiz" class="world-action-btn" type="button"><kbd>E</kbd><span>互動</span></button>
      <button id="btn-quests" class="world-action-btn" type="button"><kbd>J</kbd><span>居民委託 <small id="quest-nav-count">0/5</small></span></button>
      <button id="btn-minigames" class="world-action-btn" type="button"><kbd>G</kbd><span>小遊戲 <small id="mini-nav-count">0/2</small></span></button>
    </div>
    <div id="world-direction-pad" aria-label="移動方向">
      <button class="world-direction-btn world-up" data-dir="up" type="button" aria-label="向上">↑</button>
      <button class="world-direction-btn world-left" data-dir="left" type="button" aria-label="向左">←</button>
      <button class="world-direction-btn world-down" data-dir="down" type="button" aria-label="向下">↓</button>
      <button class="world-direction-btn world-right" data-dir="right" type="button" aria-label="向右">→</button>
    </div>
    <div id="player-hud-tip">方向鍵移動 · E 互動 · J 任務 · G 小遊戲 · V 視角</div>
    <div id="player-action-toast" role="status" aria-live="polite"></div>`;
  document.body.appendChild(shell);
  mountHudLayout();
  $('map-zoom-out').addEventListener('click',()=>{if(canExploreWorld())pixelWorld.adjustZoom(-1)});
  $('map-zoom-in').addEventListener('click',()=>{if(canExploreWorld())pixelWorld.adjustZoom(1)});
  $('map-zoom-value').addEventListener('click',()=>{if(canExploreWorld())pixelWorld.resetZoom()});
  pixelWorld.syncZoomControls();
  const curtain=document.createElement('div');curtain.id='scene-transition';curtain.setAttribute('aria-hidden','true');curtain.innerHTML='<div class="transition-wave"></div><div id="transition-caption"></div>';document.body.appendChild(curtain);
  const setup=document.createElement('section');setup.id='player-setup-overlay';setup.style.display='none';setup.setAttribute('role','dialog');setup.setAttribute('aria-modal','true');setup.setAttribute('aria-label','建立旅人角色');
  setup.innerHTML=`
    <div id="player-setup-card" class="pixel-panel">
      <header class="setup-top"><div class="pixel-brand"><span class="brand-mark">✦</span><div>福隆島 <small>像素旅記</small></div></div><h1>準備出發</h1><p>建立你的海岸嚮導</p></header>
      <div class="setup-body">
        <div class="avatar-display"><canvas id="setup-avatar" width="126" height="154" aria-label="角色預覽"></canvas><span id="setup-preview-name">福隆旅人</span></div>
        <div class="setup-fields">
          <label class="setup-label" for="player-nickname-input">旅人暱稱</label><input id="player-nickname-input" type="text" maxlength="12" value="福隆旅人" autocomplete="off">
          <div class="setup-label">衣服顏色</div><div class="swatch-group" id="shirt-swatches"></div>
          <div class="setup-label">頭髮顏色</div><div class="swatch-group" id="hair-swatches"></div>
          <div class="setup-label">裝備與夥伴</div><div class="toggle-grid">
            <label><input id="opt-hat" type="checkbox" checked> 帽子</label><label><input id="opt-backpack" type="checkbox" checked> 背包</label>
            <label><input id="opt-pet" type="checkbox" checked> 小夥伴</label>
          </div>
        </div>
      </div>
      <button id="start-adventure-btn" class="pixel-primary" type="button">開始冒險 <span>▶</span></button>
    </div>`;
  document.body.appendChild(setup);
  function renderSwatches(id,prop,list){
    const target=$(id);list.forEach(([label,value])=>{const b=document.createElement('button');b.type='button';b.className='color-swatch-btn'+(playerConfig[prop]===value?' active':'');b.style.backgroundColor=value;b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(playerConfig[prop]===value));
      b.addEventListener('click',()=>{playerConfig[prop]=value;target.querySelectorAll('button').forEach(el=>{el.classList.remove('active');el.setAttribute('aria-pressed','false');});b.classList.add('active');b.setAttribute('aria-pressed','true');previewAvatar($('setup-avatar'),4.1);pixelWorld.setProfile(playerConfig);});target.appendChild(b);});
  }
  renderSwatches('shirt-swatches','shirtColor',shirtColors);renderSwatches('hair-swatches','hairColor',hairColors);
  for(const [id,prop] of [['opt-hat','hasHat'],['opt-backpack','hasBackpack'],['opt-pet','hasPet']]){
    $(id).addEventListener('change',()=>{playerConfig[prop]=$(id).checked;previewAvatar($('setup-avatar'),4.1);pixelWorld.setProfile(playerConfig);});
  }
  $('player-nickname-input').addEventListener('input',()=>{$('setup-preview-name').textContent=$('player-nickname-input').value.trim()||'福隆旅人'});
  $('start-adventure-btn').addEventListener('click',()=>{
    playerConfig.nickname=$('player-nickname-input').value.trim()||'福隆旅人';pixelWorld.setProfile(playerConfig);previewAvatar($('hud-avatar'),1.75);
    $('pixel-player-name').textContent=playerConfig.nickname;setup.style.display='none';gameStarted=true;document.body.classList.add('game-active');
    setCameraMode(gameUI.cameraMode);gameUI.activate();updateStampProgressUI();clearWorldInput(true);showActionToast('歡迎來到福隆島！找尋景點與頭頂有 ! 的居民。');
    try{$('pixel-world-canvas').focus({preventScroll:true})}catch{}
  });
  $('btn-quiz').addEventListener('click',triggerNearbyQuiz);
  $('btn-quests').addEventListener('click',()=>{if(canExploreWorld())residentQuests.journal()});
  $('btn-minigames').addEventListener('click',()=>{if(canExploreWorld())sideGames.openMenu()});
  const vectors={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  $('world-direction-pad').querySelectorAll('button').forEach(b=>{
    b.addEventListener('pointerdown',e=>{if(!canExploreWorld())return;e.preventDefault();pixelWorld.touchDown(e.pointerId,vectors[b.dataset.dir]);b.classList.add('pressed');if(b.setPointerCapture)b.setPointerCapture(e.pointerId);});
    const stop=e=>{pixelWorld.touchUp(e.pointerId);b.classList.remove('pressed')};['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,stop));
  });
  previewAvatar($('setup-avatar'),4.1);previewAvatar($('hud-avatar'),1.75);updateStampProgressUI();
  createResult();
}
function createResult(){
  const overlay=document.createElement('section');overlay.id='result-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','result-title');overlay.setAttribute('aria-hidden','true');
  overlay.innerHTML=`
    <div class="result-card pixel-panel">
      <div class="result-hero">
        <span class="result-celebrate" aria-hidden="true">✦</span><div class="result-kicker">旅程完成</div>
        <h1 id="result-title">福隆探索達人</h1><p id="result-player"></p>
      </div>
      <div class="result-stamps" id="result-stamps"></div>
      <div class="result-stats">
        <div><span>景點集章</span><strong id="result-solved">5 / 5</strong></div>
        <div><span>知識題完成</span><strong id="result-answers">25 / 25</strong></div>
        <div><span>作答正確率</span><strong id="result-accuracy">100%</strong></div>
        <div><span>答錯次數</span><strong id="result-wrong">0</strong></div>
        <div><span>重試次數</span><strong id="result-retries">0</strong></div>
        <div><span>居民委託</span><strong id="result-quests">0/5</strong></div>
      </div>
      <p class="result-note"><span id="result-minis"></span> · 五個景點的故事已收進旅行手冊。你仍然可以回到島上認識居民、完成支線委託、體驗兩個小遊戲並收藏紀念章。</p>
      <button id="result-close" class="pixel-primary" type="button">繼續自由探索 ▶</button>
    </div>`;document.body.appendChild(overlay);
  $('result-close').addEventListener('click',closeResult);
}
function showResultScreen(){
  const stats=gameUI.summary();if(!stats.completed||transitioning||activeQuizStation||resultsOpen||residentQuests.isOpen||sideGames.isOpen)return;
  if(gameUI.isOpen)gameUI.close();resultsOpen=true;clearWorldInput(true);
  $('result-title').textContent=stats.title;$('result-player').textContent=playerConfig.nickname+'，恭喜完成福隆島的知識旅程！';
  $('result-solved').textContent=stats.solved+' / 5';$('result-answers').textContent=stats.correctFinal+' / '+TOTAL_QUIZ_QUESTIONS;$('result-accuracy').textContent=stats.accuracy+'%';$('result-wrong').textContent=stats.wrong;$('result-retries').textContent=stats.retries;$('result-quests').textContent=stats.quests+' / '+residentQuests.quests.length;$('result-minis').textContent='小遊戲 '+stats.minis+' / '+sideGames.games.length;
  $('result-stamps').innerHTML='';stamps.forEach((name,i)=>{const slot=document.createElement('div');slot.className='result-stamp';slot.innerHTML='<b>'+stampMarks[i]+'</b><span>'+name+'</span>'; $('result-stamps').appendChild(slot);});
  $('result-overlay').classList.add('is-open');$('result-overlay').setAttribute('aria-hidden','false');$('result-close').focus({preventScroll:true});
}
function closeResult(){resultsOpen=false;$('result-overlay').classList.remove('is-open');$('result-overlay').setAttribute('aria-hidden','true');clearWorldInput(true);}
function registerEvents(){
  const moves=new Set(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d']);
  window.addEventListener('keydown',e=>{
    if(!gameStarted||storyIntro.isOpen)return;
    if(sideGames.isOpen){sideGames.handleKey(e);return;}
    if(e.key==='Escape'){if(residentQuests.isOpen){e.preventDefault();residentQuests.close();return;}if(resultsOpen){e.preventDefault();closeResult();return;}if(gameUI.isOpen){e.preventDefault();gameUI.close();return;}if(activeQuizStation){e.preventDefault();if(!level2D.dismissHint())closeQuizModal();return;}}
    if(e.ctrlKey||e.metaKey||e.altKey||!canExploreWorld()||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
    const k=e.key.toLowerCase();if(moves.has(k)){e.preventDefault();pixelWorld.keyDown(k);return;}if(e.repeat)return;
    if(k==='e'){e.preventDefault();triggerNearbyQuiz();}else if(k==='j'){e.preventDefault();residentQuests.journal();}else if(k==='g'){e.preventDefault();sideGames.openMenu();}
    else if(k==='v')gameUI.setCameraModeValue(pixelWorld.cameraMode==='follow'?'overview':'follow');else if(k==='b')pixelWorld.resetZoom();else if(k==='+'||k==='='){e.preventDefault();pixelWorld.adjustZoom(1);}else if(k==='-'){e.preventDefault();pixelWorld.adjustZoom(-1);}
  });
  window.addEventListener('keyup',e=>pixelWorld.keyUp(e.key.toLowerCase()));
  window.addEventListener('blur',()=>clearWorldInput(false));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearWorldInput(false);});
}
let lastFrameTime=null,lastHud=0;
function animate(now=performance.now()){
  requestAnimationFrame(animate);const dt=lastFrameTime===null?1/60:Math.max(0,Math.min(.05,(now-lastFrameTime)/1000));lastFrameTime=now;
  if(sideGames.playing)sideGames.update(dt);
  else if(activeQuizStation)level2D.update(now,!transitioning&&!gameUI.isOpen);
  else if(!storyIntro.isOpen){const allowed=canExploreWorld();islandClock.update(dt,allowed);pixelWorld.update(dt,allowed);pixelWorld.draw(dt);if(now-lastHud>250){lastHud=now;refreshWorldHUD();}}
}
function init(){
  document.fonts?.load('12px "Fulong Pixel"').then(()=>pixelWorld.draw()).catch(()=>{});
  pixelWorld.mount();gameUI.loadProgress();createUI();residentQuests.mount();sideGames.mount();level2D.mount();gameUI.mount();registerEvents();
  storyIntro.mount(()=>{$('player-setup-overlay').style.display='flex';$('player-nickname-input').focus({preventScroll:true});},()=>gameUI.audioPreferences);
  animate();
}
init();
