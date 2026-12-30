// Open the rendered animated film, then return to the existing character setup.
// The film's audio is independent from the in-game background track and adopts saved volume settings.
const storyIntro = (() => {
  let root, video, ui, open=false, closing=false, started=false, onFinish, getAudioPreferences;
  let reducedMotion=false;
  const $=id=>document.getElementById(id);
  const formatTime=n=>{n=Math.max(0,Math.floor(Number(n)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};

  function mount(finish, audioPreferences) {
    if(root)return;
    onFinish=finish;getAudioPreferences=audioPreferences;
    reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root=document.createElement('section');
    root.id='story-intro';
    root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');
    root.setAttribute('aria-labelledby','story-film-name');
    root.setAttribute('aria-hidden','false');
    root.innerHTML=`
      <header class="film-header">
        <div><div class="film-kicker">序章</div><h1 id="story-film-name">福隆島探險 · 未完成的旅行手冊</h1></div>
        <button id="story-skip" class="film-btn film-quiet" type="button">跳過動畫 »</button>
      </header>
      <div class="film-screen">
        <video id="story-video" aria-label="福隆島開場動畫，內含繁體中文字幕和背景音樂" preload="auto" playsinline poster="assets/opening-poster.jpg">
          <source src="assets/opening.mp4" type="video/mp4">
        </video>
        <div id="film-start" class="film-start">
          <button id="film-play" class="film-btn film-main" type="button">▶ 播放開場動畫</button>
          <p>約 32 秒 · 動畫與背景音樂</p>
        </div>
      </div>
      <footer class="film-footer">
        <div class="film-controls">
          <button id="film-toggle" class="film-btn film-quiet" type="button" disabled>暫停</button>
          <button id="film-replay" class="film-btn film-quiet" type="button" disabled>從頭播放</button>
          <button id="film-mute" class="film-btn film-quiet" type="button">關閉聲音</button>
        </div>
        <div class="film-timeline">
          <progress id="film-progress" max="31.5" value="0" aria-label="開場動畫播放進度"></progress>
          <span id="film-time">0:00 / 0:31</span>
        </div>
        <p id="film-status" role="status" class="film-status" aria-live="polite"></p>
      </footer>`;
    document.body.appendChild(root);
    video=$('story-video');
    ui={start:$('film-start'),play:$('film-play'),toggle:$('film-toggle'),replay:$('film-replay'),mute:$('film-mute'),skip:$('story-skip'),
      progress:$('film-progress'),time:$('film-time'),status:$('film-status')};
    const audio=getAudioPreferences?getAudioPreferences():{volume:.45,music:true};
    video.volume=Math.max(0,Math.min(1,Number.isFinite(audio.volume)?audio.volume:.45));
    video.muted=audio.music===false||video.volume===0;
    refreshSound();

    ui.play.addEventListener('click',()=>play());
    ui.toggle.addEventListener('click',()=>video.paused?play():video.pause());
    ui.replay.addEventListener('click',()=>{video.currentTime=0;play();});
    ui.mute.addEventListener('click',()=>{
      if(video.volume===0) return;
      video.muted=!video.muted;
      refreshSound();
    });
    ui.skip.addEventListener('click',finishStory);
    video.addEventListener('loadedmetadata',refreshTime);
    video.addEventListener('durationchange',refreshTime);
    video.addEventListener('timeupdate',refreshTime);
    video.addEventListener('play',()=>{
      if(closing||!open){video.pause();return;}
      started=true;ui.start.hidden=true;ui.toggle.disabled=false;ui.replay.disabled=false;
      ui.toggle.textContent='暫停';ui.status.textContent='';
      if(document.activeElement===ui.play)ui.toggle.focus({preventScroll:true});
    });
    video.addEventListener('pause',()=>{if(started&&!closing)ui.toggle.textContent='繼續播放'});
    video.addEventListener('volumechange',refreshSound);
    video.addEventListener('ended',finishStory);
    video.addEventListener('error',()=>showError('無法載入開場動畫，請確認 assets/opening.mp4 存在，也可直接跳過。'));
    document.addEventListener('keydown',handleKey);
    open=true;
    document.body.classList.add('story-active');
    root.classList.add('is-open');
    ui.play.focus({preventScroll:true});
  }

  function refreshTime() {
    if(!video||!ui)return;
    const total=Number.isFinite(video.duration)&&video.duration>0?video.duration:31.5;
    ui.progress.max=total;
    ui.progress.value=Math.min(video.currentTime||0,total);
    ui.time.textContent=formatTime(video.currentTime)+' / '+formatTime(total);
  }
  function refreshSound(){
    ui.mute.disabled=video.volume===0;
    ui.mute.textContent=video.volume===0?'遊戲音量為 0%':video.muted?'開啟聲音':'關閉聲音';
  }
  function showError(message){
    if(closing||!open)return;
    ui.status.textContent=message;
    if(!started){ui.start.hidden=false;ui.play.textContent='重試播放';ui.play.focus({preventScroll:true});}
    else ui.toggle.textContent='繼續播放';
  }
  function play(){
    if(!open||closing)return;
    ui.status.textContent='';
    // This is called directly by a button, satisfying the browser's user-gesture media policy.
    try{
      if(video.error&&typeof video.load==='function')video.load();
      const result=video.play();
      if(result&&typeof result.catch==='function')result.catch(()=>showError('瀏覽器暫時無法播放影片，請重試或跳過。'));
    }catch{showError('無法播放影片，可直接跳過。');}
  }
  function finishStory(){
    if(!open||closing)return;
    closing=true;video.pause();root.classList.add('is-closing');
    [ui.play,ui.toggle,ui.replay,ui.mute,ui.skip].forEach(el=>el.disabled=true);
    setTimeout(()=>{
      open=false;closing=false;
      root.classList.remove('is-open','is-closing');root.setAttribute('aria-hidden','true');
      document.body.classList.remove('story-active');document.removeEventListener('keydown',handleKey);
      if(onFinish)onFinish();
    },reducedMotion?0:380);
  }
  function handleKey(event){
    if(!open||closing)return;
    if(event.key==='Escape'){event.preventDefault();if(!event.repeat)finishStory();}
    else if(event.key==='Tab'){
      const buttons=[ui.skip,ui.play,ui.toggle,ui.replay,ui.mute].filter(btn=>!btn.disabled&&(btn!==ui.play||!ui.start.hidden));
      const current=buttons.indexOf(document.activeElement);
      const next=event.shiftKey?(current<=0?buttons.length-1:current-1):(current<0||current>=buttons.length-1?0:current+1);
      event.preventDefault();buttons[next].focus({preventScroll:true});
    }
    else if(event.code==='Space'&&document.activeElement?.tagName!=='BUTTON'){
      event.preventDefault();if(!event.repeat){if(video.paused)play();else video.pause();}
    }
  }
  return {mount,get isOpen(){return open;}};
})();
