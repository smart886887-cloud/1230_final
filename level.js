// 2D 關卡：背景、角色動作圖、操作、NPC 碰撞及每關多題的問答流程。
// 與 index.html 放在同一層的 JPG 會依照下方檔名自動載入。
const LEVEL_CONFIG = {
  0: { file:'station.jpg', theme:'station', label:'福隆火車站', npc:'bento', npcName:'便當店老闆' },
  1: { file:'beach.jpg', theme:'beach', label:'福隆海水浴場', npc:'tourist', npcName:'海灘旅客' },
  2: { file:'tunnel.jpg', theme:'tunnel', label:'舊草嶺隧道', npc:'mechanic', npcName:'單車技師' },
  3: { file:'音樂祭.jpg', theme:'festival', label:'福隆海岸音樂祭', npc:'music_festival', npcName:'音樂祭關主' },
  4: { file:'燈塔.jpg', theme:'lighthouse', label:'燈塔觀景台', npc:'lighthouse', npcName:'燈塔關主' }
};

const level2D = (() => {
  const NPC_X = 0.19;
  const HINT_X = 0.51;
  const HINT_ROLE = 'hint_npc';
  // 新圖（320×460）與原圖（300×220）的透明邊不同；新角色使用直式圖比例。
  const TALL_ROLES = new Set(['hint_npc','music_festival','lighthouse']);
  // 以參考圖不透明區的半寬估算碰撞，而非透明 PNG 外框。
  const BODY_HALF_WIDTH = {guide:.279,bento:.245,mechanic:.255,tourist:.235,
    hint_npc:.205,music_festival:.175,lighthouse:.215};
  const PLAYER_START_X = 0.81;
  const SPRITE_COUNT = 8;
  const frameURL = (role, frame) => 'characters/' + role + '/' + String(frame).padStart(2,'0') + '.png';
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  let state = null;
  let root = null;
  let ui = {};
  // 預載圖片：原始 PNG 保留透明背景，不需要每次移動才重新下載。
  const imageCache = [];
  const keys = new Set();
  const pressedButtons = new Map();
  const moveLeft = new Set(['arrowleft','a']);
  const moveRight = new Set(['arrowright','d']);

  function clearControls() {
    keys.clear();
    pressedButtons.clear();
    if (state) state.targetX = null;
    if (ui.left) ui.left.classList.remove('pressed');
    if (ui.right) ui.right.classList.remove('pressed');
  }

  function isWalkable() {
    return Boolean(state && root && root.classList.contains('is-open') &&
      !transitioning && !gameUI.isOpen && state.phase === 'walk');
  }

  function mount() {
    if (root) return;
    root = document.createElement('section');
    root.id = 'level-2d';
    root.setAttribute('aria-hidden','true');
    root.setAttribute('aria-label','福隆知識關卡');
    root.innerHTML = `
      <div id="level-stage" tabindex="-1">
        <div id="level-background" aria-hidden="true"></div>
        <div id="level-floor" aria-hidden="true"></div>
        <header id="level-hud">
          <div class="level-location">
            <div id="level-station-number"></div>
            <h1 id="level-title"></h1>
          </div>
          <div class="level-hud-right">
            <div id="level-question-progress" aria-live="polite"></div>
            <div id="level-hearts" class="life-strip" aria-live="polite"></div>
            <button id="level-return" type="button">返回島嶼</button>
            <div class="level-menu-buttons">
              <button id="level-achievements" type="button">🏆 成就</button>
              <button id="level-settings" type="button">⚙ 設定</button>
            </div>
          </div>
        </header>
        <div id="level-npc" class="level-sprite">
          <div class="sprite-shadow"></div>
          <img id="level-npc-image" alt="" draggable="false">
          <div id="level-npc-bubble" class="level-talk-bubble">靠近我就可以開始挑戰！</div>
          <div id="level-npc-name" class="sprite-name"></div>
        </div>
        <div id="level-hint-npc" class="level-sprite sprite-tall">
          <div class="sprite-shadow"></div>
          <img id="level-hint-image" alt="提示路人" draggable="false">
          <div id="level-hint-bubble" class="level-talk-bubble">需要提示嗎？</div>
          <div class="sprite-name">提示路人</div>
        </div>
        <div id="level-guide" class="level-sprite">
          <div class="sprite-shadow"></div>
          <img id="level-guide-image" alt="嚮導" draggable="false">
          <div id="level-guide-name" class="sprite-name">嚮導 · 你</div>
        </div>
        <div id="level-controls">
          <button id="level-left" class="level-move-button" type="button" aria-label="向左移動">← <span>A</span></button>
          <div id="level-instruction">使用 ← → 或 A / D 移動<br>碰到路人取得提示 · 再找關主</div>
          <button id="level-right" class="level-move-button" type="button" aria-label="向右移動"><span>D</span> →</button>
        </div>
      </div>
      <div id="level-hint-modal" role="dialog" aria-modal="true" aria-labelledby="level-hint-title" aria-hidden="true">
        <div id="level-hint-card">
          <div class="hint-speaker">提示路人</div>
          <h2 id="level-hint-title"></h2>
          <div id="level-hint-list"></div>
          <button id="level-hint-close" type="button">繼續探索 →</button>
        </div>
      </div>
      <div id="fulong-quiz-modal" role="dialog" aria-modal="true" aria-labelledby="quiz-question-text" aria-hidden="true">
        <div id="fulong-quiz-card">
          <div id="quiz-station-title"></div>
          <div id="quiz-npc-label"></div>
          <div id="quiz-hearts" class="life-strip" aria-live="polite"></div>
          <h2 id="quiz-question-text"></h2>
          <div id="quiz-options-box"></div>
          <div id="quiz-feedback-box" class="quiz-feedback" role="status" aria-live="polite"></div>
          <div class="level-quiz-actions">
            <button id="close-quiz-btn" type="button">返回島嶼</button>
            <button id="next-question-btn" type="button" hidden>下一題</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(root);
    const el = id => document.getElementById(id);
    ui = {
      stage:el('level-stage'), background:el('level-background'), title:el('level-title'),
      stationNumber:el('level-station-number'), progress:el('level-question-progress'),hearts:el('level-hearts'),quizHearts:el('quiz-hearts'),
      return:el('level-return'), npc:el('level-npc'), guide:el('level-guide'),
      npcImage:el('level-npc-image'), guideImage:el('level-guide-image'),
      npcName:el('level-npc-name'), bubble:el('level-npc-bubble'),
      hintNpc:el('level-hint-npc'), hintImage:el('level-hint-image'),
      hintBubble:el('level-hint-bubble'), hintModal:el('level-hint-modal'),
      hintTitle:el('level-hint-title'), hintList:el('level-hint-list'), hintClose:el('level-hint-close'),
      left:el('level-left'), right:el('level-right'), instruction:el('level-instruction'),
      quiz:el('fulong-quiz-modal'), quizLabel:el('quiz-station-title'), quizNPC:el('quiz-npc-label'),
      question:el('quiz-question-text'), options:el('quiz-options-box'), feedback:el('quiz-feedback-box'),
      exitQuiz:el('close-quiz-btn'), next:el('next-question-btn')
    };
    ui.return.addEventListener('click', () => closeQuizModal());
    el('level-achievements').addEventListener('click',()=>gameUI.open('achievements'));
    el('level-settings').addEventListener('click',()=>gameUI.open('settings'));
    ui.hintClose.addEventListener('click', dismissHint);
    ui.exitQuiz.addEventListener('click', () => closeQuizModal());
    ui.next.addEventListener('click', () => {
      if (!state || transitioning || !state.answerLocked) return;
      if (state.phase === 'finished') closeQuizModal();
      else if(state.phase==='failed'){if(gameUI.retryStation(state.station.id)){state.phase='quiz';updateProgress();renderQuestion();}}
      else renderQuestion();
    });

    // 滑鼠或手機直接點擊場景可行走到點選的位置（仍然必須實際走到 NPC）。
    ui.stage.addEventListener('pointerdown', e => {
      if (!isWalkable() || e.target.closest('button') || e.target.closest('#level-hud')) return;
      if (e.button !== undefined && e.button !== 0) return;
      const r = ui.stage.getBoundingClientRect();
      if (r.width > 0) {
        clearControls();
        state.targetX = clamp((e.clientX - r.left)/r.width,0.07,0.93);
      }
    });

    // 觸控／滑鼠按住左右方向按鈕，鬆開即停止。
    [[ui.left,-1],[ui.right,1]].forEach(([button,dir]) => {
      button.addEventListener('pointerdown', e => {
        if (!isWalkable()) return;
        e.preventDefault();
        state.targetX = null;
        pressedButtons.set(e.pointerId,dir);
        button.classList.add('pressed');
        if (button.setPointerCapture) button.setPointerCapture(e.pointerId);
      });
      const release = e => {
        pressedButtons.delete(e.pointerId);
        button.classList.remove('pressed');
      };
      ['pointerup','pointercancel','lostpointercapture'].forEach(type => button.addEventListener(type,release));
      // 鍵盤及輔助技術以 click 啟動時，讓角色向該方向走一小段。
      button.addEventListener('click', e => {
        if (e.detail !== 0 || !isWalkable()) return;
        state.targetX = clamp(state.x + dir * .16,.07,.93);
      });
    });
    window.addEventListener('keydown', e => {
      if (!isWalkable()) return;
      const key = e.key.toLowerCase();
      if (!moveLeft.has(key) && !moveRight.has(key)) return;
      e.preventDefault();
      state.targetX = null;
      keys.add(key);
    });
    window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur',clearControls);
    document.addEventListener('visibilitychange', () => { if(document.hidden) clearControls(); });

    ['guide','bento','mechanic','tourist','hint_npc','music_festival','lighthouse'].forEach(role => {
      for(let i=1;i<=SPRITE_COUNT;i++){
        const img = new Image();
        img.src = frameURL(role,i);
        imageCache.push(img);
      }
    });
    Object.values(LEVEL_CONFIG).forEach(config => {
      const img = new Image();
      img.onerror = () => console.warn('未找到關卡背景：' + config.file + '，使用預設背景色。');
      img.src = config.file;
      imageCache.push(img);
    });
  }

  function spriteFrame(img,role,frame) {
    const url=frameURL(role,frame);
    if(img.dataset.frame===url) return;
    img.dataset.frame=url;
    img.src=url;
  }

  function updateProgress() {
    if(!state) return;
    ui.progress.textContent = '已答對 ' + state.station.answeredCount + ' / ' + state.station.questions.length;
    renderHearts(ui.hearts,gameUI.hearts(state.station.id),gameUI.MAX_HEARTS);
    renderHearts(ui.quizHearts,gameUI.hearts(state.station.id),gameUI.MAX_HEARTS);
  }

  function positionSprites() {
    ui.npc.style.left = (NPC_X*100)+'%';
    ui.hintNpc.style.left = (HINT_X*100)+'%';
    ui.guide.style.left = (state.x*100)+'%';
    // 原始嚮導圖片朝向左側；向右行走時翻轉，保留人物完整動作。
    ui.guideImage.style.transform = state.direction > 0 ? 'scaleX(-1)' : 'scaleX(1)';
  }

  function prepare(station) {
    const config = LEVEL_CONFIG[station.id];
    station.answeredCount = clamp(Number(station.answeredCount)||0,0,station.questions.length);
    state = {station,config,x:PLAYER_START_X,direction:-1,targetX:null,
      phase:'walk',lastTime:null,walkTime:0,npcTime:0,answerLocked:false,hintLatched:false};
    clearControls();
    root.dataset.theme = config.theme;
    ui.background.style.backgroundImage = 'url("' + new URL(config.file,document.baseURI).href + '")';
    ui.title.textContent = config.label;
    ui.stationNumber.textContent = '景點 ' + (station.id+1) + ' / ' + stampStations.length;
    ui.npcName.textContent = config.npcName;
    document.getElementById('level-guide-name').textContent=playerConfig.nickname;
    ui.npcImage.alt = config.npcName;
    if(TALL_ROLES.has(config.npc)) ui.npc.classList.add('sprite-tall');
    else ui.npc.classList.remove('sprite-tall');
    ui.hintBubble.textContent = '需要提示嗎？';
    ui.hintModal.classList.remove('is-open');
    ui.hintModal.setAttribute('aria-hidden','true');
    ui.bubble.textContent = '靠近我就可以開始挑戰！';
    ui.instruction.innerHTML = '使用 ← → 或 A / D 移動<br>碰到路人取得提示 · 再找關主';
    ui.quiz.classList.remove('is-open');
    ui.quiz.setAttribute('aria-hidden','true');
    spriteFrame(ui.guideImage,'guide',1);
    spriteFrame(ui.npcImage,config.npc,1);
    spriteFrame(ui.hintImage,HINT_ROLE,1);
    positionSprites();
    updateProgress();
  }

  function show() {
    root.classList.add('is-open');
    root.setAttribute('aria-hidden','false');
  }
  function focusStage() { if(root.classList.contains('is-open')) ui.stage.focus({preventScroll:true}); }
  function hide() {
    clearControls();
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden','true');
    ui.quiz.classList.remove('is-open');
    ui.quiz.setAttribute('aria-hidden','true');
    ui.hintModal.classList.remove('is-open');
    ui.hintModal.setAttribute('aria-hidden','true');
    state = null;
  }

  function getMovement() {
    let dir = 0;
    for(const key of keys) {
      if(moveLeft.has(key)) { dir -= 1; break; }
    }
    for(const key of keys) {
      if(moveRight.has(key)) { dir += 1; break; }
    }
    const dirs = [...pressedButtons.values()];
    if(dirs.includes(-1)) dir -= 1;
    if(dirs.includes(1)) dir += 1;
    return Math.sign(dir);
  }

  function update(now, allowed) {
    if(!state || !root.classList.contains('is-open')) return;
    const dt = state.lastTime===null ? 0 : clamp((now-state.lastTime)/1000,0,0.05);
    state.lastTime = now;
    if(!allowed) return;
    state.npcTime += dt;
    // NPC 播放點頭／打招呼的 8 幀連續動作。
    const npcFrame = 1 + Math.floor(state.npcTime * 5) % SPRITE_COUNT;
    spriteFrame(ui.npcImage,state.config.npc,npcFrame);
    spriteFrame(ui.hintImage,HINT_ROLE,1 + Math.floor((state.npcTime+.6)*5)%SPRITE_COUNT);
    if(state.phase!=='walk') return;
    let dir = getMovement();
    const previousX = state.x;
    const speed = .22; // 每秒走畫面寬度的 22%，與畫面更新率無關。
    if(dir!==0) {
      state.targetX = null;
      state.x = clamp(state.x + dir*speed*dt,.07,.93);
    } else if(state.targetX!==null) {
      let distance = state.targetX-state.x;
      const travel = Math.min(Math.abs(distance),speed*dt);
      dir = Math.sign(distance);
      state.x = clamp(state.x+dir*travel,.07,.93);
      if(Math.abs(state.targetX-state.x)<.001) state.targetX=null;
    }
    if(Math.abs(state.x-previousX)>.00001) {
      state.direction=dir;
      state.walkTime+=dt;
      spriteFrame(ui.guideImage,'guide',1+Math.floor(state.walkTime*10)%SPRITE_COUNT);
    } else {
      state.walkTime=0;
      spriteFrame(ui.guideImage,'guide',1);
    }
    positionSprites();

    // 碰撞使用實際顯示圖高度與各角色不透明區半寬。
    // 提示路人碰撞後暫時鎖定，走出感應區再回來才會重新觸發。
    const stageWidth = ui.stage.getBoundingClientRect().width;
    const guideHeight = ui.guideImage.getBoundingClientRect().height;
    if(stageWidth<=0 || guideHeight<=0) return;
    const guideHalf = guideHeight * BODY_HALF_WIDTH.guide;
    const distanceFor = (img,role) => clamp(
      (guideHalf + img.getBoundingClientRect().height * BODY_HALF_WIDTH[role]) / stageWidth,
      .035,.30
    );
    const hintDistance=distanceFor(ui.hintImage,HINT_ROLE);
    const npcDistance=distanceFor(ui.npcImage,state.config.npc);
    if(state.hintLatched && Math.abs(state.x-HINT_X)>hintDistance+.025) {
      state.hintLatched=false;
    }
    const moved=Math.abs(state.x-previousX)>.00001;
    if(!moved) return;

    // 同一幀最多開一個對話，按角色行進方向找最先碰到的 NPC。
    const contacts=[];
    if(!state.hintLatched && Math.abs(state.x-HINT_X)<=hintDistance) {
      contacts.push({x:HINT_X,r:hintDistance,action:startHint});
    }
    if(Math.abs(state.x-NPC_X)<=npcDistance) {
      contacts.push({x:NPC_X,r:npcDistance,action:startQuiz});
    }
    if(contacts.length) {
      contacts.sort((a,b) => Math.abs(previousX-a.x)-Math.abs(previousX-b.x));
      const hit=contacts[0];
      // 停在接觸點，避免碰撞時穿進 NPC；若調整視窗造成重疊，不額外瞬移。
      if(Math.abs(previousX-hit.x)>hit.r) {
        state.x=previousX>=hit.x?hit.x+hit.r:hit.x-hit.r;
      }
      positionSprites();
      hit.action();
    }
  }

  // 提示路人：顯示本關所有題目的線索，不標示正解選項，不直接作答或計入進度。
  function startHint() {
    if(!state || state.phase!=='walk' || transitioning) return;
    state.hintLatched=true;
    state.phase='hint';
    gameUI.recordHint(state.station.id);
    clearControls();
    ui.hintTitle.textContent=state.config.label+' · '+state.station.questions.length+' 道闖關提示';
    ui.hintList.innerHTML='';
    state.station.questions.forEach((q,index)=>{
      const item=document.createElement('div');
      item.className='level-hint-item';
      const label=document.createElement('strong');
      label.textContent='第 '+(index+1)+' 題提示';
      const detail=document.createElement('p');
      detail.textContent=q.hint;
      item.appendChild(label);
      item.appendChild(detail);
      ui.hintList.appendChild(item);
    });
    ui.hintModal.classList.add('is-open');
    ui.hintModal.setAttribute('aria-hidden','false');
    ui.hintClose.focus({preventScroll:true});
  }

  function dismissHint() {
    if(!state || state.phase!=='hint' || transitioning) return false;
    ui.hintModal.classList.remove('is-open');
    ui.hintModal.setAttribute('aria-hidden','true');
    state.phase='walk';
    clearControls();
    ui.hintBubble.textContent='加油！去挑戰關主吧';
    focusStage();
    return true;
  }

  // 碰到 NPC 才開啟題目。問答期間停止角色操作。
  function startQuiz() {
    if(!state || state.phase!=='walk' || transitioning) return;
    state.phase='quiz';
    clearControls();
    ui.bubble.textContent='準備好接受挑戰了嗎？';
    ui.quiz.classList.add('is-open');
    ui.quiz.setAttribute('aria-hidden','false');
    renderQuestion();
  }

  function showExhausted(){
    if(!state)return;
    state.answerLocked=true;state.phase='failed';updateProgress();
    ui.quizLabel.textContent=state.config.label+' · 挑戰暫停';ui.quizNPC.textContent=state.config.npcName;
    ui.question.textContent='生命值用完了！';
    ui.options.innerHTML='';
    ui.feedback.className='quiz-feedback wrong';
    ui.feedback.textContent='別擔心，重新挑戰本關會恢復 3 顆心並從第一題開始；其他已取得的印章不會消失。';
    ui.next.hidden=false;ui.next.textContent='重新挑戰本關';
    ui.exitQuiz.hidden=false;ui.exitQuiz.textContent='先回島上休息';
    ui.next.focus({preventScroll:true});
  }

  function renderQuestion() {
    const station=state.station;
    updateProgress();
    if(gameUI.hearts(station.id)<=0){showExhausted();return;}
    const q=station.questions[station.answeredCount];
    if(!q) return;
    state.answerLocked=false;
    ui.quizLabel.textContent = state.config.label + ' · 第 ' + (station.answeredCount+1) + ' / ' + station.questions.length + ' 題';
    ui.quizNPC.textContent = state.config.npcName;
    ui.question.textContent = q.question;
    ui.options.innerHTML='';
    ui.feedback.textContent='';
    ui.feedback.className='quiz-feedback';
    ui.next.hidden=true;
    ui.exitQuiz.textContent='稍後再答 · 返回島嶼';
    q.options.forEach((option,idx) => {
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='quiz-option-btn';
      btn.textContent='ABCD'[idx]+'. '+option;
      btn.addEventListener('click',() => {
        if(!state || state.answerLocked || state.phase!=='quiz' || transitioning || btn.disabled) return;
        if(idx!==q.answerIndex) {
          btn.classList.add('is-wrong');
          btn.disabled=true;
          ui.feedback.className='quiz-feedback wrong';
          const remaining=gameUI.recordAnswer(station.id,false);updateProgress();
          if(remaining===0){showExhausted();return;}
          ui.feedback.textContent='✗ 答錯了，失去 1 顆心！剩餘 '+remaining+' 顆心，再試試其他選項吧。';
          return;
        }
        state.answerLocked=true;
        station.answeredCount+=1;
        gameUI.recordAnswer(station.id,true);
        ui.options.querySelectorAll('button').forEach(b=>b.disabled=true);
        btn.classList.add('is-correct');
        ui.feedback.className='quiz-feedback correct';
        updateProgress();
        ui.next.hidden=false;
        if(station.answeredCount===station.questions.length) {
          // 只有全部題目答對才取得該景點印章。
          markStampStationCompleted(station.id);
          updateStampProgressUI();
          state.phase='finished';
          ui.feedback.textContent='✓ '+station.questions.length+' 題全部答對！恭喜獲得景點印章。'+(q.explanation?'\n知識解析：'+q.explanation:'');
          ui.next.textContent='完成 · 返回島嶼';
          ui.exitQuiz.hidden=true;
          ui.bubble.textContent='恭喜完成我的挑戰！';
        } else {
          ui.feedback.textContent='✓ 答對了！接著挑戰第 '+(station.answeredCount+1)+' 題。'+(q.explanation?'\n知識解析：'+q.explanation:'');
          ui.next.textContent='下一題 →';
        }
        gameUI.saveProgress();
        ui.next.focus({preventScroll:true});
      });
      ui.options.appendChild(btn);
    });
    ui.exitQuiz.hidden=false;
    if(ui.options.firstElementChild) ui.options.firstElementChild.focus({preventScroll:true});
  }

  return {mount,prepare,show,hide,update,focusStage,dismissHint,pauseControls:clearControls,
    get visible(){return Boolean(root && root.classList.contains('is-open'));}};
})();
