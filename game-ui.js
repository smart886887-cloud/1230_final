// 像素島：音樂、音效、每關生命值、進度、成就與結算統計。
const gameUI = (() => {
  const STORAGE_KEY='fulong-island-pixel-v3';
  const stationQuestionCounts=FULONG_QUIZ_STATIONS.map(station=>station.questions.length);
  const stationCount=stationQuestionCounts.length;
  const stationComplete=(i)=>progress.answers[i]===stationQuestionCounts[i];
  const safeClamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const stationNames=['福隆車站','福隆海灘','舊草嶺隧道','福隆音樂祭','燈塔觀景台'];
  const stationIcons=['🚉','🏖️','🚲','🎵','🌟'];
  const stored=(()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')||{};}catch{return {};}})();
  // 保留上個像素版的知識關卡進度與設定，舊休閒活動不再列入本版成就。
  const oldSettings=(()=>{try{return JSON.parse(localStorage.getItem('fulong-island-advanced-v2')||localStorage.getItem('fulong-island-final-v1')||'{}')?.settings||{};}catch{return {};}})();
  const raw=stored.settings||oldSettings, rawProgress=stored.progress||{};
  residentQuests.restore(rawProgress.localQuests);
  sideGames.restore(rawProgress.sideGames);
  const validVolume=typeof raw.volume==='number' && Number.isFinite(raw.volume)?safeClamp(raw.volume,0,1):.45;
  const MAX_HEARTS=3;
  const settings={dayMode:['auto','day','dusk','night'].includes(raw.dayMode)?raw.dayMode:'auto',volume:validVolume,music:raw.music!==false,camera:raw.camera==='overview'?'overview':'follow',sfx:raw.sfx!==false,sfxVolume:typeof raw.sfxVolume==='number'&&Number.isFinite(raw.sfxVolume)?safeClamp(raw.sfxVolume,0,1):.7};
  islandClock.setMode(settings.dayMode);
  const progress={answers:stationQuestionCounts.map((count,i)=>safeClamp(Math.floor(Number(rawProgress.answers?.[i])||0),0,count)),
    hintIds:Array.from(new Set(Array.isArray(rawProgress.hintIds)?rawProgress.hintIds.filter(n=>Number.isInteger(n)&&n>=0&&n<stationCount):[])),
    walked:safeClamp(Number(rawProgress.walked)||0,0,5),
    hearts:stationQuestionCounts.map((_,i)=>Number.isFinite(rawProgress.hearts?.[i])?safeClamp(Math.floor(rawProgress.hearts[i]),0,MAX_HEARTS):MAX_HEARTS),
    stats:{correct:Math.max(0,Math.floor(Number(rawProgress.stats?.correct)||0)), wrong:Math.max(0,Math.floor(Number(rawProgress.stats?.wrong)||0)), retries:Math.max(0,Math.floor(Number(rawProgress.stats?.retries)||0))}};
  const trophies=[
    {id:'walker',icon:'🥾',title:'初次探險',desc:'在像素島嶼上累計探索 5 個移動單位。',test:()=>progress.walked>=5,progress:()=>Math.min(5,Math.floor(progress.walked))+' / 5'},
    {id:'hint',icon:'💬',title:'好奇旅人',desc:'向任何一位提示路人取得線索。',test:()=>progress.hintIds.length>=1,progress:()=>Math.min(1,progress.hintIds.length)+' / 1'},
    ...stationNames.map((name,i)=>({id:'station-'+i,icon:stationIcons[i],title:name+'達人',desc:'答對此景點全部 '+stationQuestionCounts[i]+' 題。',test:()=>stationComplete(i),progress:()=>progress.answers[i]+' / '+stationQuestionCounts[i]})),
    {id:'resident-first',icon:'💬',title:'街坊初相識',desc:'接受第一件居民委託。',test:()=>residentQuests.accepted()>=1,progress:()=>Math.min(1,residentQuests.accepted())+' / 1'},
    {id:'resident-helper',icon:'✦',title:'島嶼好幫手',desc:'完成第一件居民委託並領取紀念章。',test:()=>residentQuests.count()>=1,progress:()=>Math.min(1,residentQuests.count())+' / 1'},
    {id:'resident-all',icon:'🏅',title:'福隆暖心旅人',desc:'完成所有五位居民的委託。',test:()=>residentQuests.count()===residentQuests.quests.length,progress:()=>residentQuests.count()+' / '+residentQuests.quests.length},
    {id:'mini-bento',icon:'🍱',title:'便當打包達人',desc:'完成三張鐵路便當訂單。',test:()=>Boolean(sideGames.records.bento?.won),progress:()=>sideGames.records.bento?.won?'1 / 1':'0 / 1'},
    {id:'mini-bike',icon:'🚲',title:'隧道探險家',desc:'收集至少三枚路線章並抵達隧道出口。',test:()=>Boolean(sideGames.records.bike?.won),progress:()=>sideGames.records.bike?.won?'1 / 1':'0 / 1'},
    {id:'all',icon:'🏆',title:'福隆全島探險家',desc:'收集 '+stationCount+' 個景點印章，完成 '+TOTAL_QUIZ_QUESTIONS+' 道知識挑戰。',test:()=>stationQuestionCounts.every((_,i)=>stationComplete(i)),progress:()=>stationQuestionCounts.filter((_,i)=>stationComplete(i)).length+' / '+stationCount}
  ];
  let unlocked=new Set(trophies.filter(t=>t.test()).map(t=>t.id));
  let panel,toolbar,toast,audio,cues={},ui={},menuPage=null,mounted=false,active=false,toastTimer=null;
  let lastSaved=0,previousFocus=null;
  function save() {
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({settings,progress:{...progress,localQuests:residentQuests.snapshot(),sideGames:sideGames.snapshot()}}));}catch{/* 不支援本機儲存時仍可在目前遊戲中使用。 */}
  }
  function notifyAchievements() {
    const newly=trophies.filter(t=>t.test()&&!unlocked.has(t.id));
    if(!newly.length)return;
    newly.forEach(t=>unlocked.add(t.id));
    save();
    if(toast) {
      toast.textContent=newly.length===1?'🏆 成就解鎖：'+newly[0].title:'🏆 已解鎖 '+newly.map(t=>t.title).join('、');
      toast.classList.add('show');clearTimeout(toastTimer);
      toastTimer=setTimeout(()=>toast.classList.remove('show'),4200);
    }
    if(menuPage==='achievements')renderTrophies();
    updateCount();
  }
  function updateCount(){
    if(ui.trophyCount)ui.trophyCount.textContent=unlocked.size+' / '+trophies.length;
    const result=document.getElementById('game-result-open');if(result)result.hidden=!summary().completed;
    const label=document.getElementById('game-toolbar-count');
    if(label)label.textContent=unlocked.size+'/'+trophies.length;
  }
  function loadProgress(){
    // 只有全部題目都答對的景點才恢復完成印章。部分作答也會保留。
    stampStations.forEach((station,i)=>{
      station.answeredCount=progress.answers[i]||0;
      if(station.answeredCount>=station.questions.length)markStampStationCompleted(station.id);
    });
  }
  function saveProgress(){
    if(Array.isArray(stampStations)){
      stampStations.forEach(station=>{progress.answers[station.id]=safeClamp(Math.floor(Number(station.answeredCount)||0),0,station.questions.length);});
    }
    save();notifyAchievements();
  }
  function recordHint(id){
    if(!progress.hintIds.includes(id)){progress.hintIds.push(id);save();notifyAchievements();}
  }
  function recordWalk(distance){
    if(progress.walked>=5 || !Number.isFinite(distance)||distance<=0)return;
    progress.walked=Math.min(5,progress.walked+distance);
    const now=Date.now();
    if(now-lastSaved>3000||progress.walked>=5){lastSaved=now;save();}
    notifyAchievements();
  }

  function hearts(id){return progress.hearts[id]??MAX_HEARTS;}
  function playCue(type){
    const cue=cues[type];if(!settings.sfx||settings.sfxVolume<=0||!cue)return;
    try{cue.volume=settings.sfxVolume;cue.currentTime=0;const result=cue.play();if(result?.catch)result.catch(()=>{});}catch{}
  }
  function recordAnswer(id,correct){
    if(progress.hearts[id]<=0)return 0;
    if(correct){progress.stats.correct++;playCue('correct');}
    else{progress.stats.wrong++;progress.hearts[id]=Math.max(0,hearts(id)-1);playCue('wrong');}
    save();updateStampProgressUI();return hearts(id);
  }
  function retryStation(id){
    const st=stampStations[id];if(!st||st.completed)return false;
    st.answeredCount=0;progress.answers[id]=0;progress.hearts[id]=MAX_HEARTS;progress.stats.retries++;
    saveProgress();updateStampProgressUI();return true;
  }
  function recordQuestChange(){save();notifyAchievements();}
  function recordMiniChange(){save();notifyAchievements();}
  function summary(){
    const solved=progress.answers.filter((n,i)=>n===stationQuestionCounts[i]).length;
    const correct=progress.stats.correct,wrong=progress.stats.wrong,total=correct+wrong;
    const title=wrong===0&&progress.stats.retries===0?'海島知識傳奇':wrong<=5&&progress.stats.retries===0?'福隆探索達人':'堅持不懈的海岸嚮導';
    return {solved,correctFinal:progress.answers.reduce((a,b)=>a+b,0),correct,wrong,retries:progress.stats.retries,quests:residentQuests.count(),minis:sideGames.count(),accuracy:total?Math.round(correct/total*100):0,hearts:progress.hearts.slice(),title,completed:solved===stationCount};
  }
  function mount(){
    if(mounted)return;
    mounted=true;
    toolbar=document.createElement('nav');
    toolbar.id='game-toolbar';toolbar.hidden=true;toolbar.setAttribute('aria-label','遊戲選單');
    toolbar.innerHTML=`
      <button id="game-camera-toggle" class="game-top-btn" type="button">跟隨</button>
      <button id="game-result-open" class="game-top-btn" type="button" hidden>旅程結算</button>
      <button id="game-achievement-open" class="game-top-btn" type="button">🏆 成就 <span id="game-toolbar-count"></span></button>
      <button id="game-settings-open" class="game-top-btn" type="button">⚙ 設定</button>`;
    document.body.appendChild(toolbar);
    panel=document.createElement('section');panel.id='game-menu';
    panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
    panel.setAttribute('aria-label','遊戲選單');panel.setAttribute('aria-hidden','true');
    panel.innerHTML=`
      <div class="game-menu-card">
        <header class="game-menu-head">
          <div><div class="game-menu-kicker">福隆島探險</div><h2 id="game-menu-title">遊戲設定</h2></div>
          <button type="button" class="game-menu-close" id="game-menu-close" aria-label="關閉選單">×</button>
        </header>
        <div class="game-menu-tabs">
          <button type="button" id="game-tab-settings">⚙ 遊戲設定</button>
          <button type="button" id="game-tab-achievements">🏆 成就收藏</button>
        </div>
        <div id="game-settings-page" class="game-menu-page">
          <div class="game-setting-row">
            <div><strong>背景音樂</strong><div class="game-setting-detail">海岸探險純音樂，循環播放</div></div>
            <label class="game-toggle"><input id="game-music-enabled" type="checkbox" aria-label="啟用背景音樂"><span></span></label>
          </div>
          <div class="game-setting-row game-volume-row">
            <div><label for="game-volume"><strong>音樂音量</strong></label><div id="game-volume-value" class="game-setting-detail"></div></div>
            <input id="game-volume" type="range" min="0" max="100" step="1" aria-label="背景音樂音量">
          </div>
          <div class="game-setting-row"><div><strong>答題音效</strong><div class="game-setting-detail">正確提示與錯誤扣心聲</div></div><label class="game-toggle"><input id="game-sfx-enabled" type="checkbox" aria-label="啟用答題音效"><span></span></label></div>
          <div class="game-setting-row"><div><label for="game-sfx-volume"><strong>音效音量</strong></label><div id="game-sfx-value" class="game-setting-detail"></div></div><input id="game-sfx-volume" type="range" min="0" max="100" step="1" aria-label="答題音效音量"></div>
          <div class="game-setting-row">
            <div><strong>播放狀態</strong><div id="game-music-status" class="game-setting-detail" aria-live="polite"></div></div>
            <button id="game-music-retry" class="game-outline-btn" type="button">播放音樂</button>
          </div>
          <div class="game-setting-row">
            <div><strong>全螢幕顯示</strong><div class="game-setting-detail">由瀏覽器切換顯示模式</div></div>
            <button id="game-fullscreen" class="game-outline-btn" type="button">進入全螢幕</button>
          </div>
          <div class="game-setting-row">
            <div><strong>地圖視角</strong><div class="game-setting-detail">切換角色跟隨與全島地圖</div></div>
            <select id="game-camera-mode" aria-label="地圖視角"><option value="follow">角色跟隨</option><option value="overview">全島地圖</option></select>
          </div>
          <div class="game-setting-row">
            <div><strong>島嶼日夜</strong><div class="game-setting-detail">探索時每三分鐘一循環，也可固定時段</div></div>
            <select id="game-day-mode" aria-label="日夜變化"><option value="auto">自動循環</option><option value="day">固定白天</option><option value="dusk">固定黃昏</option><option value="night">固定夜晚</option></select>
          </div>
          <div class="game-setting-row">
            <div><strong>重新開始旅程</strong><div id="game-reset-detail" class="game-setting-detail">清除本機集章、提示、居民委託、小遊戲與成就</div></div>
            <button id="game-reset-progress" class="game-outline-btn game-danger-btn" type="button">重置進度</button>
          </div>
          <div class="game-help">方向鍵或 WASD 移動，點擊道路自動尋路；E 居民／目標／景點互動，J 居民委託手冊，G 小遊戲。V 切換全島／跟隨，B 重置縮放。</div>
          <p id="game-setting-status" class="game-setting-detail" role="status"></p>
        </div>
        <div id="game-achievements-page" class="game-menu-page" hidden>
          <div class="game-trophy-overview">
            <span>已收藏獎盃</span><strong id="game-trophy-count"></strong>
          </div>
          <div id="game-trophy-list" class="game-trophy-grid"></div>
        </div>
        <button id="game-menu-resume" class="game-resume-btn" type="button">返回遊戲</button>
      </div>`;
    document.body.appendChild(panel);
    toast=document.createElement('div');toast.id='game-achievement-toast';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');
    document.body.appendChild(toast);
    const el=id=>document.getElementById(id);
    ui={title:el('game-menu-title'),close:el('game-menu-close'),resume:el('game-menu-resume'),
      settingsTab:el('game-tab-settings'),achievementsTab:el('game-tab-achievements'),
      settingsPage:el('game-settings-page'),achievementsPage:el('game-achievements-page'),
      enabled:el('game-music-enabled'),volume:el('game-volume'),volValue:el('game-volume-value'),sfxEnabled:el('game-sfx-enabled'),sfxVolume:el('game-sfx-volume'),sfxValue:el('game-sfx-value'),
      musicStatus:el('game-music-status'),retry:el('game-music-retry'),fullscreen:el('game-fullscreen'),
      dayMode:el('game-day-mode'),camera:el('game-camera-mode'),cameraBtn:el('game-camera-toggle'),status:el('game-setting-status'),
      trophyCount:el('game-trophy-count'),trophyList:el('game-trophy-list'),reset:el('game-reset-progress'),resetDetail:el('game-reset-detail')};
    // HTMLAudioElement 從檔案播放，不依賴網路或外部音源。
    audio=document.createElement('audio');audio.src='assets/island-theme.mp3';audio.loop=true;audio.preload='auto';
    audio.volume=settings.volume;audio.setAttribute('aria-hidden','true');
    document.body.appendChild(audio);
    for(const type of ['correct','wrong']){const cue=document.createElement('audio');cue.src='assets/answer-'+type+'.wav';cue.preload='auto';cue.setAttribute('aria-hidden','true');document.body.appendChild(cue);cues[type]=cue;}
    audio.addEventListener('play',refreshMusic);audio.addEventListener('pause',refreshMusic);
    audio.addEventListener('error',()=>{ui.musicStatus.textContent='無法載入音樂檔案';});
    el('game-result-open').addEventListener('click',()=>showResultScreen());
    el('game-settings-open').addEventListener('click',()=>open('settings'));
    el('game-achievement-open').addEventListener('click',()=>open('achievements'));
    ui.cameraBtn.addEventListener('click',()=>setCameraModeValue(settings.camera==='follow'?'overview':'follow'));
    ui.close.addEventListener('click',close);ui.resume.addEventListener('click',close);
    ui.settingsTab.addEventListener('click',()=>showPage('settings'));
    ui.achievementsTab.addEventListener('click',()=>showPage('achievements'));
    ui.enabled.addEventListener('change',()=>{
      settings.music=ui.enabled.checked;save();
      if(settings.music)playMusic();else{audio.pause();refreshMusic();}
    });
    ui.volume.addEventListener('input',()=>{
      settings.volume=safeClamp(Number(ui.volume.value)/100,0,1);audio.volume=settings.volume;
      ui.volValue.textContent=Math.round(settings.volume*100)+'%';save();refreshMusic();
    });
    ui.sfxEnabled.addEventListener('change',()=>{settings.sfx=ui.sfxEnabled.checked;save();});
    ui.sfxVolume.addEventListener('input',()=>{settings.sfxVolume=safeClamp(Number(ui.sfxVolume.value)/100,0,1);ui.sfxValue.textContent=Math.round(settings.sfxVolume*100)+'%';save();});
    ui.retry.addEventListener('click',()=>{settings.music=true;ui.enabled.checked=true;save();playMusic();});
    ui.camera.addEventListener('change',()=>setCameraModeValue(ui.camera.value));
    ui.dayMode.addEventListener('change',()=>{settings.dayMode=ui.dayMode.value;islandClock.setMode(settings.dayMode);save();refreshWorldHUD();});
    ui.fullscreen.addEventListener('click',toggleFullscreen);
    ui.reset.addEventListener('click',resetProgress);
    document.addEventListener('fullscreenchange',refreshFullscreen);
    document.addEventListener('webkitfullscreenchange',refreshFullscreen);
    window.addEventListener('pagehide',save);
    refreshSettings();updateCount();
  }
  function refreshMusic(){
    if(!audio||!ui.musicStatus)return;
    ui.musicStatus.textContent=!settings.music?'已關閉':audio.paused?'尚未播放，可按播放音樂':settings.volume===0?'播放中（音量為 0）':'播放中';
  }
  function playMusic(){
    if(!active||!audio||!settings.music)return;
    audio.volume=settings.volume;
    try{
      const r=audio.play();
      if(r&&typeof r.catch==='function')r.catch(()=>{if(settings.music)ui.musicStatus.textContent='瀏覽器尚未允許播放，請點播放音樂。';});
    }catch{ui.musicStatus.textContent='無法自動播放，請點播放音樂。';}
    refreshMusic();
  }
  function refreshSettings(){
    ui.enabled.checked=settings.music;ui.volume.value=String(Math.round(settings.volume*100));
    ui.volValue.textContent=Math.round(settings.volume*100)+'%';ui.camera.value=settings.camera;ui.dayMode.value=settings.dayMode;
    ui.sfxEnabled.checked=settings.sfx;ui.sfxVolume.value=String(Math.round(settings.sfxVolume*100));ui.sfxValue.textContent=Math.round(settings.sfxVolume*100)+'%';
    ui.cameraBtn.textContent=settings.camera==='follow'?'◎ 跟隨':'▧ 全島';
    ui.cameraBtn.title='切換視角 (V)';ui.cameraBtn.setAttribute('aria-label','目前視角：'+(settings.camera==='follow'?'角色跟隨':'全島地圖')+'，點擊切換');
    ui.reset.disabled=Boolean(activeQuizStation);
    ui.resetDetail.textContent=activeQuizStation?'返回島嶼後即可重置進度':'清除本機集章、提示、居民委託、小遊戲與成就';
    refreshFullscreen();refreshMusic();
  }
  function fullscreenElement(){return document.fullscreenElement||document.webkitFullscreenElement;}
  function refreshFullscreen(){if(ui.fullscreen)ui.fullscreen.textContent=fullscreenElement()?'離開全螢幕':'進入全螢幕';}
  async function toggleFullscreen(){
    ui.status.textContent='';
    try{
      if(fullscreenElement()){
        const exit=document.exitFullscreen||document.webkitExitFullscreen;
        if(!exit)throw Error('unsupported');
        await exit.call(document);
      }else{
        const request=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
        if(!request)throw Error('unsupported');
        await request.call(document.documentElement);
      }
    }catch{ui.status.textContent='這個瀏覽器／頁面不支援全螢幕，或尚未允許此操作。';}
    refreshFullscreen();
  }
  function resetProgress(){
    if(activeQuizStation||transitioning||residentQuests.isOpen||sideGames.isOpen)return;
    if(!window.confirm('確定重新開始？這會清除目前瀏覽器的五個集章、答題、居民委託、小遊戲紀錄及所有獎盃，音量與視角設定會保留。'))return;
    progress.answers.fill(0);progress.hintIds=[];progress.walked=0;progress.hearts.fill(MAX_HEARTS);progress.stats={correct:0,wrong:0,retries:0};residentQuests.reset();sideGames.reset();islandClock.reset();unlocked.clear();
    stampStations.forEach(station=>{station.answeredCount=0;station.completed=false;});
    contactLatch.clear();
    pixelWorld.teleportForReset();
    const pos=pixelWorld.player;
    pixelWorld.locations.forEach(l=>{if(Math.hypot(pos.x-l.x,pos.y-l.y)<66)contactLatch.add(l.id);});
    updateStampProgressUI();updateCount();save();
    ui.status.textContent='已重置旅程進度。';
    toast.classList.remove('show');
  }
  function setCameraModeValue(mode){
    if(mode!=='overview'&&mode!=='follow')return;
    settings.camera=mode;save();
    if(typeof setCameraMode==='function')setCameraMode(mode,true);
    if(mounted)refreshSettings();
  }
  function renderTrophies(){
    ui.trophyList.innerHTML='';
    trophies.forEach(t=>{
      const done=unlocked.has(t.id);
      const card=document.createElement('article');card.className='game-trophy'+(done?' earned':'');
      const badge=document.createElement('div');badge.className='game-trophy-badge';badge.textContent=done?t.icon:'🔒';
      const title=document.createElement('h3');title.textContent=t.title;
      const detail=document.createElement('p');detail.textContent=t.desc;
      const status=document.createElement('span');status.className='game-trophy-state';status.textContent=done?'✓ 已取得':t.progress();
      card.appendChild(badge);card.appendChild(title);card.appendChild(detail);card.appendChild(status);
      ui.trophyList.appendChild(card);
    });
    updateCount();
  }
  function showPage(page){
    menuPage=page==='achievements'?'achievements':'settings';
    const achievements=menuPage==='achievements';
    ui.title.textContent=achievements?'成就收藏':'遊戲設定';
    ui.settingsPage.hidden=achievements;ui.achievementsPage.hidden=!achievements;
    ui.settingsTab.classList.toggle('active',!achievements);ui.achievementsTab.classList.toggle('active',achievements);
    ui.settingsTab.setAttribute('aria-pressed',String(!achievements));ui.achievementsTab.setAttribute('aria-pressed',String(achievements));
    if(achievements)renderTrophies();else refreshSettings();
  }
  function open(page){
    if(!mounted||!active||transitioning||residentQuests.isOpen||sideGames.isOpen)return;
    previousFocus=document.activeElement;
    if(typeof clearWorldInput==='function')clearWorldInput(true);
    if(typeof level2D!=='undefined')level2D.pauseControls();
    isDragging=false;
    showPage(page);panel.classList.add('is-open');panel.setAttribute('aria-hidden','false');
    ui.close.focus({preventScroll:true});
  }
  function close(){
    if(!menuPage)return false;
    menuPage=null;panel.classList.remove('is-open');panel.setAttribute('aria-hidden','true');
    if(typeof clearWorldInput==='function')clearWorldInput(false);
    if(typeof level2D!=='undefined')level2D.pauseControls();
    if(previousFocus&&typeof previousFocus.focus==='function'&&document.contains(previousFocus))previousFocus.focus({preventScroll:true});
    return true;
  }
  function activate(){active=true;toolbar.hidden=false;refreshSettings();playMusic();}
  function setLevelContext(inLevel){if(toolbar)toolbar.hidden=!active||inLevel;}
  return {mount,activate,open,close,loadProgress,saveProgress,recordHint,recordWalk,setLevelContext,setCameraModeValue,recordAnswer,retryStation,hearts,MAX_HEARTS,recordQuestChange,recordMiniChange,summary,
    get audioPreferences(){return {music:settings.music,volume:settings.volume};},
    get isOpen(){return menuPage!==null;},get cameraMode(){return settings.camera;}};
})();
