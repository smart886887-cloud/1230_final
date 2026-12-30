// 兩個原創獨立小關卡：鐵路便當、隧道單車。支線可重玩，獨立於知識題與生命值。
const sideGames=(()=>{
  const games=[
    {id:'bento',kind:'minigame',name:'便當工坊',title:'鐵路便當打包',area:'車站外商店',x:563,y:316,marker:'＋',description:'依照三張訂單順序打包便當，挑選正確配菜。'},
    {id:'bike',kind:'minigame',name:'單車入口',title:'草嶺隧道單車探險',area:'隧道外步道',x:1062,y:332,marker:'＋',description:'騎過像素隧道，避開路障、收集路線章，抵達出口。'}
  ];
  const foods=[
    {id:'rice',name:'白飯',color:'#f9edd4'},{id:'pork',name:'排骨',color:'#a96039'},{id:'egg',name:'滷蛋',color:'#d7975f'},
    {id:'veg',name:'青菜',color:'#6b9b4e'},{id:'tofu',name:'豆干',color:'#bc854d'},{id:'radish',name:'醃蘿蔔',color:'#edd26c'}
  ];
  const orders=[['rice','pork','veg'],['rice','egg','tofu'],['rice','pork','radish']];
  const DISTANCE=1500,SPEED=58,PLAYER_X=78,LANES=[145,169,193];
  const course=[
    {d:120,lane:1,type:'stamp'},{d:220,lane:1,type:'cone'},{d:300,lane:0,type:'stamp'},
    {d:385,lane:0,type:'puddle'},{d:470,lane:2,type:'stamp'},{d:560,lane:2,type:'cone'},
    {d:650,lane:1,type:'stamp'},{d:730,lane:0,type:'cone'},{d:815,lane:1,type:'puddle'},
    {d:890,lane:2,type:'stamp'},{d:1000,lane:2,type:'cone'},{d:1090,lane:0,type:'stamp'},
    {d:1170,lane:1,type:'cone'},{d:1290,lane:1,type:'stamp'},{d:1380,lane:0,type:'puddle'}
  ];
  let records={},page=null,root,menu,scene,ui={},current=null,state=null,previousFocus=null;
  const game=id=>games.find(g=>g.id===id);
  const food=id=>foods.find(f=>f.id===id);
  function restore(raw={}){
    records={};for(const g of games){const v=raw?.[g.id];if(v?.won===true){
      const n=(x,max)=>Math.min(max,Math.max(0,Number.isFinite(x)?x:0));
      records[g.id]={won:true,seconds:n(v.seconds,99999),mistakes:n(v.mistakes,99999),stamps:n(v.stamps,7),hearts:n(v.hearts,3)};
    }}
  }
  restore();
  function snapshot(){return JSON.parse(JSON.stringify(records));}
  const count=()=>games.filter(g=>records[g.id]?.won).length;
  function reset(){records={};}
  function create(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;}
  function button(text,callback,cls='mini-btn'){const b=create('button',cls,text);b.type='button';b.addEventListener('click',callback);return b;}
  function mount(){
    menu=document.createElement('section');menu.id='mini-menu';menu.setAttribute('role','dialog');menu.setAttribute('aria-modal','true');menu.setAttribute('aria-hidden','true');menu.setAttribute('aria-labelledby','mini-menu-title');
    menu.innerHTML=`<div class="mini-menu-card pixel-panel"><header class="mini-header"><h2 id="mini-menu-title">島嶼小遊戲</h2><button id="mini-menu-close" type="button" aria-label="關閉">×</button></header><div id="mini-game-list"></div></div>`;document.body.appendChild(menu);
    scene=document.createElement('section');scene.id='sidegame-scene';scene.setAttribute('aria-hidden','true');scene.setAttribute('aria-label','獨立小遊戲場景');
    scene.innerHTML=`<div class="mini-scene-shell"><header class="mini-stage-header pixel-panel"><div><span id="mini-kicker">島嶼小遊戲</span><h1 id="mini-title"></h1></div><button id="mini-exit" type="button" class="mini-btn">返回島嶼</button></header>
      <div id="mini-status" class="mini-status pixel-panel"></div><div class="mini-stage-wrap pixel-panel"><canvas id="mini-canvas" width="384" height="216" aria-label="小遊戲場景"></canvas>
      <div id="mini-finish" hidden class="mini-finish pixel-panel"><h2 id="mini-finish-title"></h2><p id="mini-finish-text"></p><div class="mini-finish-buttons"><button id="mini-retry" type="button" class="mini-btn">再玩一次</button><button id="mini-finish-exit" class="mini-btn primary" type="button">返回島嶼</button></div></div></div>
      <div id="mini-controls" class="mini-controls pixel-panel"></div><div id="mini-feedback" role="status">準備開始</div></div>`;
    document.body.appendChild(scene);
    const el=id=>document.getElementById(id);
    ui={list:el('mini-game-list'),close:el('mini-menu-close'),canvas:el('mini-canvas'),title:el('mini-title'),kicker:el('mini-kicker'),status:el('mini-status'),controls:el('mini-controls'),feedback:el('mini-feedback'),finish:el('mini-finish'),finishTitle:el('mini-finish-title'),finishText:el('mini-finish-text'),exit:el('mini-exit')};
    ui.ctx=ui.canvas.getContext('2d');ui.ctx.imageSmoothingEnabled=false;
    ui.close.addEventListener('click',closeMenu);
    menu.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const buttons=[...menu.querySelectorAll('button:not([disabled])')];if(!buttons.length)return;const i=buttons.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();buttons.at(-1).focus()}else if(!e.shiftKey&&(i<0||i===buttons.length-1)){e.preventDefault();buttons[0].focus()}});
    ui.exit.addEventListener('click',exit);el('mini-finish-exit').addEventListener('click',exit);
    el('mini-retry').addEventListener('click',()=>{if(page==='scene'&&!transitioning)begin(current.id)});
  }
  function renderMenu(){
    ui.list.replaceChildren();
    for(const g of games){
      const card=create('article','mini-menu-item');const preview=document.createElement('canvas');preview.width=120;preview.height=68;preview.className='mini-preview';
      const c=preview.getContext('2d');c.save();c.scale(120/384,68/216);g.id==='bento'?drawKitchen(c,0,[]):drawTunnel(c,{distance:0,visualLane:1,lane:1,hearts:3,stamps:0,objects:new Set(),hit:0,time:0});c.restore();
      const info=create('div','mini-menu-info');info.appendChild(create('h3','',g.title));info.appendChild(create('p','',g.description));info.appendChild(create('small','',records[g.id]?.won?'✓ 已完成，可重玩':'尚未挑戰'));
      card.appendChild(preview);card.appendChild(info);card.appendChild(button('進入',()=>{closeMenu();start(g.id)},'mini-btn primary'));ui.list.appendChild(card);
    }
  }
  function openMenu(){if(!canExploreWorld()||!menu)return false;previousFocus=document.activeElement;clearWorldInput(true);page='menu';renderMenu();menu.classList.add('is-open');menu.setAttribute('aria-hidden','false');ui.close.focus({preventScroll:true});return true;}
  function closeMenu(){if(page!=='menu')return false;page=null;menu.classList.remove('is-open');menu.setAttribute('aria-hidden','true');if(previousFocus&&document.contains(previousFocus))previousFocus.focus({preventScroll:true});previousFocus=null;return true;}
  function start(id){
    if(!game(id)||!canExploreWorld())return false;
    clearWorldInput(true);
    return transitionScene(()=>{
      page='scene';current=game(id);document.body.classList.add('in-sidegame');scene.classList.add('is-open');scene.setAttribute('aria-hidden','false');gameUI.setLevelContext(true);begin(id);
    },'前往 '+game(id).title,()=>ui.exit.focus({preventScroll:true}));
  }
  function exit(){
    if(page==='menu')return closeMenu();
    if(page!=='scene'||transitioning)return false;
    return transitionScene(()=>{
      page=null;current=null;state=null;scene.classList.remove('is-open');scene.setAttribute('aria-hidden','true');document.body.classList.remove('in-sidegame');gameUI.setLevelContext(false);pixelWorld.locations.forEach(l=>{if(Math.hypot(pixelWorld.player.x-l.x,pixelWorld.player.y-l.y)<66)contactLatch.add(l.id)});updateStampProgressUI();
    },'返回福隆島',()=>document.getElementById('pixel-world-canvas')?.focus({preventScroll:true}));
  }
  function begin(id){
    current=game(id);if(!current)return false;
    ui.title.textContent=current.title;ui.kicker.textContent=current.area;ui.finish.hidden=true;ui.controls.replaceChildren();
    if(id==='bento'){
      state={id,time:0,round:0,packed:[],mistakes:0,finished:false,feedback:'依照訂單順序點選食材。'};
      const instruction=create('div','mini-instruction','依序點選食材（1–6 鍵也可以）');ui.controls.appendChild(instruction);
      const tray=create('div','food-grid');foods.forEach((f,i)=>{const tile=button('',()=>pick(f.id),'food-btn');tile.setAttribute('aria-label',f.name);const cv=document.createElement('canvas');cv.width=44;cv.height=34;drawFood(cv.getContext('2d'),22,17,f.id,1.35);
        tile.appendChild(cv);tile.appendChild(create('span','',f.name));tile.appendChild(create('small','',String(i+1)));tray.appendChild(tile);});ui.controls.appendChild(tray);
    }else{
      state={id,time:0,distance:0,lane:1,visualLane:1,hearts:3,stamps:0,objects:new Set(),hit:0,finished:false,feedback:'用 ↑ ↓ 或觸控按鈕切換車道，收集路線章。'};
      ui.controls.appendChild(create('div','mini-instruction','切換三條車道，避開路障，取得至少 3 枚路線章。'));
      const row=create('div','bike-controls');row.appendChild(button('↑ 上方車道',()=>turn(-1)));row.appendChild(button('↓ 下方車道',()=>turn(1)));ui.controls.appendChild(row);
    }
    refresh();draw();return true;
  }
  function pick(id){
    if(page!=='scene'||transitioning||!state||state.id!=='bento'||state.finished)return false;
    const order=orders[state.round],expected=order[state.packed.length];
    if(expected===id){state.packed.push(id);state.feedback='✓ 放入'+food(id).name;
      if(state.packed.length===order.length){state.round++;state.packed=[];if(state.round===orders.length){finish(true);return true;}state.feedback='便當打包完成！準備下一張訂單。';}}
    else {state.mistakes++;state.feedback='這一格需要'+food(expected).name+'，再試一次。';}
    refresh();draw();return true;
  }
  function turn(dir){
    if(page!=='scene'||transitioning||!state||state.id!=='bike'||state.finished)return false;
    state.lane=Math.max(0,Math.min(2,state.lane+Math.sign(dir)));return true;
  }
  function handleKey(e){
    if(page==='menu'&&e.key==='Escape'){e.preventDefault();closeMenu();return true;}
    if(page!=='scene')return false;
    const k=e.key.toLowerCase();
    if(k==='escape'){e.preventDefault();exit();return true;}
    if(state?.id==='bento'&&/^[1-6]$/.test(k)&&!e.repeat){e.preventDefault();pick(foods[Number(k)-1].id);}
    if(state?.id==='bike'&&['arrowup','arrowdown','w','s'].includes(k)){e.preventDefault();if(!e.repeat)turn(k==='arrowup'||k==='w'?-1:1);}
    return true;
  }
  function update(dt){
    if(page!=='scene'||!state||state.finished||transitioning)return;
    dt=Math.max(0,Math.min(.1,dt));state.time+=dt;
    if(state.id==='bike'){
      const previous=state.distance;
      state.distance=Math.min(DISTANCE,state.distance+SPEED*dt);
      state.visualLane+=(state.lane-state.visualLane)*(1-Math.exp(-15*dt));state.hit=Math.max(0,state.hit-dt);
      course.forEach((o,i)=>{
        if(state.objects.has(i)||previous>o.d+14)return;
        if(state.distance>=o.d-10&&state.distance<=o.d+14&&state.lane===o.lane){
          state.objects.add(i);
          if(o.type==='stamp'){state.stamps++;state.feedback='收集到路線章！';}
          else if(state.hit<=0){state.hearts--;state.hit=.85;state.feedback='碰到路障，扣一顆小遊戲生命。';}
        }else if(state.distance>o.d+14)state.objects.add(i);
      });
      if(state.hearts<=0){finish(false);return;}
      if(state.distance>=DISTANCE){finish(state.stamps>=3);return;}
    }
    refresh();draw();
  }
  function finish(won){
    state.finished=true;
    const val={won:true,seconds:Math.round(state.time),mistakes:state.mistakes||0,stamps:state.stamps||0,hearts:state.hearts||0};
    if(won){
      const old=records[current.id],better=!old||(current.id==='bento'?(val.mistakes<old.mistakes||val.mistakes===old.mistakes&&val.seconds<old.seconds):(val.stamps>old.stamps||val.stamps===old.stamps&&val.hearts>old.hearts));
      if(better)records[current.id]=val;
      gameUI.recordMiniChange();showActionToast('完成「'+current.title+'」！');
    }
    ui.finish.hidden=false;ui.finishTitle.textContent=won?'挑戰成功！':'再接再厲！';ui.finishText.textContent=current.id==='bento'?'三份便當已完成 · '+Math.round(state.time)+' 秒 · 誤選 '+state.mistakes+' 次':(state.hearts<=0?'小遊戲生命用完。':won?'順利抵達出口。':'已抵達出口，再收集一些路線章吧！')+' 路線章 '+state.stamps+' / 3';
    state.feedback=won?'已記錄最佳成績，可重新挑戰。':'可重新挑戰，不影響主線生命值。';refresh();draw();
  }
  function refresh(){
    if(!state)return;
    if(state.id==='bento'){
      const next=state.finished?[]:orders[state.round].map((id,i)=>i<state.packed.length?'✓ '+food(id).name:food(id).name);
      const text='訂單 '+Math.min(state.round+1,3)+' / 3'+(next.length?'｜'+next.join(' → '):'｜全部完成')+'｜已裝盒 '+state.round+' / 3｜誤選 '+state.mistakes;
      if(ui.status.textContent!==text)ui.status.textContent=text;
    }else{
      const text='路程 '+Math.round(state.distance/DISTANCE*100)+'%｜路線章 '+state.stamps+' / 3｜生命 '+('♥'.repeat(Math.max(0,state.hearts)))+('♡'.repeat(3-Math.max(0,state.hearts)));
      if(ui.status.textContent!==text)ui.status.textContent=text;
    }
    if(ui.feedback.textContent!==state.feedback)ui.feedback.textContent=state.feedback;
  }
  function fill(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
  function poly(c,pts,col){c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));c.closePath();c.fill();}
  function drawFood(c,x,y,id,scale=1){
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale);
    const b=(a,d,w,h,col)=>fill(c,a,d,w,h,col);
    if(id==='rice'){poly(c,[[-12,6],[-13,0],[-8,-7],[2,-10],[11,-7],[14,1],[11,8],[-9,9]],'#776957');poly(c,[[-11,4],[-10,-1],[-6,-6],[2,-8],[10,-5],[12,2],[9,7],[-9,7]],'#fff2d4');for(let i=0;i<9;i++)b(-7+i%5*4,-4+Math.floor(i/5)*6,2,1,'#d8c8a5');}
    else if(id==='pork'){poly(c,[[-14,-2],[-10,-8],[6,-8],[15,-3],[13,7],[1,10],[-11,6]],'#583c33');poly(c,[[-12,-2],[-8,-6],[6,-6],[12,-2],[10,5],[0,8],[-10,4]],'#a96039');for(let i=0;i<4;i++)b(-9+i*5,-4+i%2,3,2,'#d99454');b(-3,2,7,2,'#744934');}
    else if(id==='egg'){poly(c,[[-8,-10],[4,-10],[10,-4],[10,5],[4,10],[-6,9],[-10,3],[-10,-4]],'#684834');poly(c,[[-6,-8],[3,-8],[8,-3],[8,4],[3,8],[-5,7],[-8,2],[-8,-3]],'#dcab75');b(-3,-5,8,11,'#fff0cf');b(-1,-2,5,6,'#ebb854');}
    else if(id==='veg'){for(let i=0;i<7;i++){const a=-13+i*4,d=(i*7)%8-6;b(a,d,6,12,'#3d6b45');b(a+1,d,4,7,i%2?'#a7bd63':'#74a24f');b(a+2,d+6,2,7,'#c1c77e');}}
    else if(id==='tofu'){for(let i=0;i<3;i++){const a=-12+i*8,d=i%2*4-6;b(a,d,9,12,'#624735');b(a+1,d+1,7,9,'#bd854c');b(a+2,d+2,5,3,'#e3bc73');}}
    else {for(let i=0;i<3;i++){const a=-12+i*8,d=i%2*4-6;b(a,d,9,10,'#aa8f44');b(a+1,d+1,7,7,'#ead36f');b(a+2,d+2,4,2,'#f9ed9e');}}
    c.restore();
  }
  function drawKitchen(c,round,packed){
    fill(c,0,0,384,216,'#e4cfab');fill(c,0,0,384,98,'#8da9a1');
    for(let y=0;y<99;y+=19)for(let x=0;x<384;x+=24){fill(c,x+(y%38?12:0),y,23,18,(x+y)%3===0?'#a6bcb0':'#c6cfb2');}
    // Bright retro shop window and railway scenery.
    fill(c,22,10,116,66,'#343e40');fill(c,27,15,106,54,'#80bdcc');fill(c,27,48,106,21,'#5f9870');poly(c,[[28,52],[63,29],[86,45],[113,32],[133,47],[133,68],[27,68]],'#6b9c81');fill(c,78,15,5,54,'#3b5253');fill(c,22,69,120,6,'#775a43');fill(c,34,25,13,5,'#f9e6be');
    // Shelf with jars and order tags.
    fill(c,208,13,154,8,'#55494a');fill(c,218,21,20,28,'#425c57');fill(c,220,26,16,20,'#d0b66b');fill(c,244,25,20,23,'#a86642');fill(c,246,29,16,14,'#dfb27c');fill(c,270,18,18,31,'#649783');fill(c,272,23,14,22,'#a3c69d');fill(c,299,24,22,25,'#a16b4f');fill(c,301,30,18,16,'#dfca8d');fill(c,327,22,23,27,'#507176');fill(c,329,26,19,19,'#e7dbb5');fill(c,208,49,154,7,'#55494a');
    // Original chef sprite, stainless counter and wooden lunch tray.
    pixelArt.drawPerson(c,177,111,{shirtColor:'#b3674e',hairColor:'#4a4140',hasHat:true,hatColor:'#f0e6c8',kind:'worker'},'down',0,1.8);
    fill(c,0,104,384,112,'#536b68');fill(c,0,99,384,10,'#263e40');fill(c,0,109,384,90,'#a5bdb1');fill(c,0,198,384,18,'#435a58');
    for(let i=0;i<8;i++){fill(c,0,114+i*11,384,1,'#8da69c');}
    // Three clearly separated lunch compartments.
    fill(c,87,114,210,81,'#303b3e');fill(c,91,118,202,73,'#a65e43');fill(c,96,122,192,65,'#efd3a0');for(let i=0;i<3;i++){fill(c,99+i*63,125,60,59,'#77694e');fill(c,102+i*63,128,54,53,'#fff2cf');if(packed[i])drawFood(c,129+i*63,154,packed[i],1.75);else{fill(c,124+i*63,152,10,2,'#d0b890');fill(c,128+i*63,148,2,10,'#d0b890');}}
    for(let i=0;i<Math.min(round,3);i++){fill(c,13,119+i*23,48,20,'#3d4c4a');fill(c,16,122+i*23,42,14,'#d7aa70');fill(c,19,125+i*23,36,3,'#f3d5aa');}
    fill(c,321,135,44,8,'#594f44');fill(c,321,138,44,3,'#e8d7b6');fill(c,322,147,42,3,'#8a6248');
  }
  function drawTunnel(c,s){
    const d=s.distance||0,shift=Math.round(d*.45);fill(c,0,0,384,216,'#172430');
    // Layered weathered brick walls and moving warm lanterns.
    fill(c,0,18,384,106,'#414854');for(let row=0;row<7;row++)for(let i=-2;i<16;i++){
      const x=i*28-(shift%28)+(row%2?14:0),y=18+row*15;fill(c,x,y,27,14,(row+i)%3===0?'#515764':'#454e59');fill(c,x+2,y+2,24,2,'#616672');
    }
    fill(c,0,0,384,13,'#202c37');fill(c,0,13,384,4,'#343e48');fill(c,0,124,384,4,'#222e37');fill(c,0,128,384,88,'#66716c');
    for(let i=-2;i<7;i++){const x=i*90-(Math.round(d*.7)%90);fill(c,x,24,5,75,'#283640');fill(c,x+5,27,3,67,'#697079');fill(c,x+12,42,14,17,'#26343e');fill(c,x+15,45,8,11,'#f4cd82');
      c.save();const glow=c.createRadialGradient(x+19,53,2,x+19,53,38);glow.addColorStop(0,'rgba(255,208,120,.38)');glow.addColorStop(1,'rgba(255,208,120,0)');c.fillStyle=glow;c.fillRect(x-20,15,80,80);c.restore();}
    for(let y of [156,181])for(let i=-1;i<12;i++)fill(c,i*38-(Math.round(d)%38),y,18,2,'#d1c7a5');
    fill(c,0,210,384,6,'#374c4e');for(let i=-1;i<18;i++){const x=i*24-(Math.round(d)%24);fill(c,x,208,12,2,'#a6a88a');}
    // Exit arch gradually becomes visible at the end of the route.
    const endX=PLAYER_X+(DISTANCE-d);if(endX<384){fill(c,endX-9,23,19,102,'#28363e');fill(c,endX,28,13,94,'#e2d4a4');fill(c,endX+3,33,10,87,'#91c4be');fill(c,endX-3,128,6,82,'#f0e0b6');}
    for(let i=0;i<course.length;i++){const o=course[i];if(s.objects?.has(i))continue;const x=PLAYER_X+o.d-d,y=LANES[o.lane];if(x<-18||x>402)continue;
      if(o.type==='stamp'){fill(c,x-7,y-18,14,16,'#463d36');fill(c,x-5,y-16,10,12,'#f0c66c');fill(c,x-3,y-14,6,8,'#ffecb0');fill(c,x-1,y-12,2,4,'#9a7740');}
      else if(o.type==='cone'){poly(c,[[x-9,y],[x-5,y-5],[x-3,y-17],[x+3,y-17],[x+5,y-5],[x+9,y]],'#5b4438');poly(c,[[x-6,y-2],[x-3,y-14],[x+3,y-14],[x+6,y-2]],'#cb7c45');fill(c,x-4,y-8,8,3,'#f1d19a');}
      else {fill(c,x-14,y-4,28,6,'#354d5c');fill(c,x-10,y-6,18,5,'#7396a4');fill(c,x-6,y-4,8,2,'#b4c4c4');}
    }
    const y=LANES[0]+(LANES[1]-LANES[0])*(s.visualLane??1);
    // Compact original bicycle sprite and guide rider.
    c.save();if(s.hit>0&&Math.floor((s.time||0)*12)%2)c.globalAlpha=.4;
    for(const x of [PLAYER_X-12,PLAYER_X+12]){fill(c,x-6,y-9,12,12,'#29373c');fill(c,x-4,y-7,8,8,'#a0a9a5');fill(c,x-2,y-5,4,4,'#475a62');}
    poly(c,[[PLAYER_X-12,y-3],[PLAYER_X-2,y-15],[PLAYER_X+8,y-4],[PLAYER_X-12,y-3]],'#bd6d4c');fill(c,PLAYER_X-1,y-14,12,3,'#b96b4b');fill(c,PLAYER_X+8,y-16,3,12,'#354b53');
    pixelArt.drawPerson(c,PLAYER_X-1,y-8,{shirtColor:'#ba7751',hairColor:'#3b4349',hatColor:'#d7ba78',hasHat:true,hasBackpack:true},'right',Math.floor((s.time||0)*8)%3,.85,false);c.restore();
  }
  function draw(){
    if(!state||!ui.ctx)return;
    const c=ui.ctx;c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;
    if(state.id==='bento')drawKitchen(c,state.round,state.packed);
    else drawTunnel(c,state);
  }
  return {games,foods,orders,course,restore,snapshot,count,reset,mount,openMenu,closeMenu,start,exit,begin,pick,turn,handleKey,update,draw,get isOpen(){return page!==null},get playing(){return page==='scene'},get state(){return state},get records(){return snapshot()}};
})();
