// 原創像素島嶼：圖片作底圖、道路與入口使用一致的像素座標，人物跟隨攝影機。
const pixelWorld=(()=>{
  const W=1536,H=1024,STEP=12;
  const locs=[
    {id:0,x:461,y:320,name:'福隆車站',icon:'🚉'},
    {id:1,x:770,y:820,name:'福隆海灘',icon:'🌊'},
    {id:2,x:1115,y:325,name:'舊草嶺隧道',icon:'🚲'},
    {id:3,x:375,y:718,name:'海岸音樂祭',icon:'♫'},
    {id:4,x:1302,y:678,name:'燈塔觀景台',icon:'✦'}
  ];
  const nodes={
    plaza:[754,491],pNW:[670,447],stationB:[600,372],stationA:[563,316],station:[461,320],
    pNE:[875,449],tunnelA:[983,381],tunnelB:[1062,332],tunnel:[1115,325],
    left:[642,508],shops:[575,532],shops2:[390,529],shops3:[230,535],
    stageA:[616,559],stageB:[557,586],stageC:[541,650],stageD:[498,708],festival:[375,718],
    pierA:[337,753],pierB:[288,801],pierC:[247,842],pier:[153,851],
    centralDown:[757,567],stairsA:[756,708],stairsB:[758,768],beach:[770,820],shore:[756,866],
    right:[882,535],right2:[994,559],right3:[1080,601],right4:[1111,649],right5:[1174,671],right6:[1232,692],light:[1302,678]
  };
  const roads=[
    ['plaza','pNW',35],['pNW','stationB',24],['stationB','stationA',26],['stationA','station',23],
    ['plaza','pNE',37],['pNE','tunnelA',27],['tunnelA','tunnelB',30],['tunnelB','tunnel',24],
    ['plaza','left',32],['left','shops',24],['shops','shops2',14],['shops2','shops3',13],
    ['left','stageA',23],['stageA','stageB',15],['stageB','stageC',10],['stageC','stageD',17],['stageD','festival',18],
    ['festival','pierA',17],['pierA','pierB',15],['pierB','pierC',14],['pierC','pier',12],
    ['plaza','centralDown',36],['centralDown','stairsA',28],['stairsA','stairsB',25],['stairsB','beach',31],['beach','shore',28],
    ['plaza','right',32],['right','right2',24],['right2','right3',21],['right3','right4',14],['right4','right5',15],['right5','right6',14],['right6','light',16]
  ].map(([a,b,r])=>({a:nodes[a],b:nodes[b],r}));
  // Open paved areas, beach and dock. No crossing on generated roofs or open ocean.
  const polygons=[
    [[310,299],[640,300],[641,329],[581,345],[526,345],[306,330]],
    [[672,438],[823,418],[901,469],[892,520],[831,541],[675,535],[620,509]],
    [[1027,310],[1170,309],[1172,351],[1100,366],[1035,359]],
    [[260,701],[492,697],[508,726],[426,749],[320,746],[262,730]],
    [[76,841],[260,839],[258,867],[76,867]],
    [[512,799],[596,782],[713,780],[817,779],[965,786],[1066,805],[1114,850],[1081,870],[943,858],[796,867],[615,882],[500,872]]
  ];
  const obstacles=[
    // umbrellas, loungers and posts within broad sandy walking space.
    [598,792,46,42],[665,775,46,42],[922,791,45,44],[1002,801,46,37],
    [728,719,13,22],[811,719,13,22]
  ];
  let canvas,ctx,map,oceanPattern,ready=false,p={x:753,y:493,dir:'down',frame:0,walking:false,mode:'walk'};
  let profile={nickname:'福隆旅人',shirtColor:'#bd7752',hairColor:'#3c414d',hatColor:'#d6af70',hasBackpack:true,hasHat:true,hasPet:true};
  let mode='follow',view={scale:1,ox:0,oy:0},center={x:753,y:493},elapsed=0,route=[],pendingTarget=null;
  const MIN_ZOOM=65,MAX_ZOOM=160,ZOOM_STEP=10;
  const zoomByMode={follow:100,overview:100};
  let tagHits=[];
  const keys=new Set(),touches=new Map();
  const ambient=[
    {a:[605,527],b:[426,527],phase:.8,shirtColor:'#b8a157',hairColor:'#4d3c3d',pantsColor:'#586b77',hasHat:false,kind:'worker'},
    {a:[856,499],b:[926,537],phase:1.8,shirtColor:'#6ea9a0',hairColor:'#67474c',pantsColor:'#4b5d68',hasHat:true,hatColor:'#ddc58b',kind:'tourist'},
    {a:[437,726],b:[317,726],phase:2.3,shirtColor:'#bd79a0',hairColor:'#59485b',pantsColor:'#627a86',hasHat:false,kind:'musician'},
    {a:[1090,342],b:[1031,355],phase:4.7,shirtColor:'#a5b49b',hairColor:'#5e5050',pantsColor:'#43586a',hasHat:true,hatColor:'#b98f5f',kind:'worker'}
  ];
  function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
  function pointIn(x,y,points){let hit=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
  function segDist(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-f*dx,y-a[1]-f*dy)}
  function walkable(x,y){
    if(obstacles.some(([ox,oy,w,h])=>Math.abs(x-ox)<w/2&&Math.abs(y-oy)<h/2))return false;
    return roads.some(r=>segDist(x,y,r.a,r.b)<=r.r)||polygons.some(poly=>pointIn(x,y,poly));
  }
  const cols=Math.floor(W/STEP)+1,rows=Math.floor(H/STEP)+1;
  const pass=new Uint8Array(cols*rows);
  for(let gy=0;gy<rows;gy++)for(let gx=0;gx<cols;gx++)pass[gy*cols+gx]=walkable(gx*STEP,gy*STEP)?1:0;
  function connected(x,y,tx,ty){
    const steps=Math.max(1,Math.ceil(Math.hypot(tx-x,ty-y)/2));
    for(let i=0;i<=steps;i++){const f=i/steps;if(!walkable(x+(tx-x)*f,y+(ty-y)*f))return false;}
    return true;
  }
  function nearestGrid(x,y,maxRadius=8,requireConnection=false){
    const gx=Math.round(x/STEP),gy=Math.round(y/STEP);let best=-1,d=Infinity;
    for(let iy=Math.max(0,gy-maxRadius);iy<=Math.min(rows-1,gy+maxRadius);iy++)for(let ix=Math.max(0,gx-maxRadius);ix<=Math.min(cols-1,gx+maxRadius);ix++){
      const id=iy*cols+ix;if(!pass[id])continue;const nd=(x-ix*STEP)**2+(y-iy*STEP)**2;
      if(nd<d&&(!requireConnection||connected(x,y,ix*STEP,iy*STEP))){d=nd;best=id;}
    }return best;
  }
  function findPath(x,y,tx,ty){
    const start=nearestGrid(x,y,4,true),end=nearestGrid(tx,ty,7,walkable(tx,ty));if(start<0||end<0)return [];
    const prev=new Int32Array(pass.length).fill(-1),queue=[start];prev[start]=start;
    for(let q=0;q<queue.length&&prev[end]===-1;q++){
      const id=queue[q],a=id%cols,b=Math.floor(id/cols);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
        const nx=a+dx,ny=b+dy;if(nx<0||ny<0||nx>=cols||ny>=rows)continue;
        const next=ny*cols+nx;if(!pass[next]||prev[next]>=0)continue;
        if(dx&&dy&&(!pass[b*cols+nx]||!pass[ny*cols+a]))continue;
        if(!connected(a*STEP,b*STEP,nx*STEP,ny*STEP))continue;
        prev[next]=id;queue.push(next);
      }
    }
    if(prev[end]===-1)return [];
    const path=[];for(let i=end;i!==start;i=prev[i])path.push({x:(i%cols)*STEP,y:Math.floor(i/cols)*STEP});
    path.reverse();
    const startPoint={x:(start%cols)*STEP,y:Math.floor(start/cols)*STEP};
    if(Math.hypot(x-startPoint.x,y-startPoint.y)>.1)path.unshift(startPoint);
    if(walkable(tx,ty)&&connected((end%cols)*STEP,Math.floor(end/cols)*STEP,tx,ty))path.push({x:tx,y:ty});
    return path;
  }
  function mount(){
    canvas=document.createElement('canvas');canvas.id='pixel-world-canvas';canvas.setAttribute('aria-label','福隆島像素地圖，可使用方向鍵探索');canvas.tabIndex=0;
    document.body.prepend(canvas);ctx=canvas.getContext('2d');map=new Image();map.onload=()=>{ready=true;buildOceanPattern();draw()};map.onerror=()=>showActionToast('島嶼圖片未能載入，請檢查 assets/pixel-island.png');map.src='assets/pixel-island.png';
    window.addEventListener('resize',resize);
    canvas.addEventListener('pointerdown',e=>{
      if(!canExploreWorld()||e.button!==0)return;
      const rect=canvas.getBoundingClientRect(),sx=e.clientX-rect.left,sy=e.clientY-rect.top,x=(sx-view.ox)/view.scale,y=(sy-view.oy)/view.scale;
      const hit=[...tagHits].reverse().find(t=>sx>=t.x&&sx<=t.x+t.w&&sy>=t.y&&sy<=t.y+t.h);
      if(hit?.loc.kind){approachTarget(hit.loc);return;}
      // Click a visible NPC sprite or task item, or a compact map label.
      const target=worldTargets().find(t=>Math.abs(x-t.x)<(t.kind==='resident'?16:12)&&y>=t.y-(t.kind==='resident'?46:18)&&y<=t.y+10);
      if(target){approachTarget(target);return;}
      const station=hit&&Number.isInteger(hit.loc.id)?locs[hit.loc.id]:locs.find(l=>Math.hypot(x-l.x,y-l.y)<29);
      if(station){if(dist(p,station)<53){openQuizModal(stampStations[station.id]);return;}moveTo(station.x,station.y);return;}
      moveTo(x,y);
    });
    canvas.addEventListener('wheel',e=>{if(!canExploreWorld()||!e.deltaY)return;e.preventDefault();adjustZoom(e.deltaY>0?-1:1);},{passive:false});
    resize();
  }
  function resize(){if(!canvas)return;const dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(window.innerWidth*dpr);canvas.height=Math.round(window.innerHeight*dpr);draw();}
  function setProfile(newProfile){profile={...profile,...newProfile};draw()}
  function syncZoomControls(){
    const value=document.getElementById('map-zoom-value'),minus=document.getElementById('map-zoom-out'),plus=document.getElementById('map-zoom-in');
    if(value)value.textContent=zoomByMode[mode]+'%';
    if(minus)minus.disabled=zoomByMode[mode]<=MIN_ZOOM;
    if(plus)plus.disabled=zoomByMode[mode]>=MAX_ZOOM;
  }
  function setMode(m){mode=m==='overview'?'overview':'follow';center={x:p.x,y:p.y};syncZoomControls();draw();}
  function adjustZoom(direction){zoomByMode[mode]=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,zoomByMode[mode]+Math.sign(direction)*ZOOM_STEP));syncZoomControls();draw();}
  function resetZoom(){zoomByMode[mode]=100;center={x:p.x,y:p.y};syncZoomControls();draw();}
  function buildOceanPattern(){
    // Mirror only the map's open-water corner (not the island) for seamless coastal extension.
    const tile=document.createElement('canvas');tile.width=256;tile.height=128;
    const tc=tile.getContext('2d');tc.imageSmoothingEnabled=false;
    for(let row=0;row<2;row++)for(let col=0;col<2;col++){
      tc.save();tc.translate(col?256:0,row?128:0);tc.scale(col?-1:1,row?-1:1);
      tc.drawImage(map,0,0,128,64,0,0,128,64);tc.restore();
    }
    oceanPattern=ctx.createPattern(tile,'repeat');
  }
  function clearInput(cancel=true){keys.clear();touches.clear();if(cancel){route=[];pendingTarget=null;}p.walking=false;}
  function keyDown(key){keys.add(key);route=[];pendingTarget=null;}
  function keyUp(key){keys.delete(key)}
  function touchDown(id,dir){touches.set(id,dir);route=[];pendingTarget=null;}
  function touchUp(id){touches.delete(id)}
  function moveTo(x,y){
    pendingTarget=null;
    if(!walkable(x,y)&&nearestGrid(x,y,5)<0){showActionToast('請點選道路或景點入口');return false;}
    route=findPath(p.x,p.y,x,y);if(!route.length){showActionToast('請沿著道路前往景點');return false;}return true;
  }
  function nearestStation(){return locs.map(l=>({l,d:dist(p,l)})).sort((a,b)=>a.d-b.d)[0]}
  function worldTargets(){return [...residentQuests.getTargets(),...sideGames.games.map(g=>({...g,marker:sideGames.records[g.id]?.won?'✓':'＋'}))];}
  function targetInteraction(t){return t.kind==='minigame'?sideGames.start(t.id):residentQuests.interact(t);}
  function nearestTarget(){return worldTargets().map(t=>({t,d:dist(p,t)})).sort((a,b)=>a.d-b.d)[0];}
  const targetRadius=t=>t.kind==='resident'?42:t.kind==='minigame'?38:32;
  function approachTarget(t){
    if(!canExploreWorld()||!t)return false;
    const target=worldTargets().find(a=>a.id===t.id&&a.kind===t.kind);if(!target)return false;
    if(dist(p,target)<=targetRadius(target)){clearInput(true);return targetInteraction(target);}
    if(moveTo(target.x,target.y)){pendingTarget=target;return true;}return false;
  }
  function interactNearby(){
    const n=nearestTarget();if(n&&n.d<=targetRadius(n.t)){clearInput(true);return targetInteraction(n.t);}
    return false;
  }
  function checkContact(){
    for(const loc of locs){const d=dist(p,loc);if(d>66)contactLatch.delete(loc.id);if(d<31&&!contactLatch.has(loc.id)&&!stampStations[loc.id].completed){contactLatch.add(loc.id);openQuizModal(stampStations[loc.id]);return}}
  }
  function setDirection(dx,dy){if(Math.abs(dx)>Math.abs(dy))p.dir=dx<0?'left':'right';else if(Math.abs(dy)>0.01)p.dir=dy<0?'up':'down';}
  function update(dt,allowed){
    elapsed+=dt;if(!allowed){p.walking=false;return;}
    const previous={x:p.x,y:p.y};
    let dx=0,dy=0;const dirs={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};
    [...keys].forEach(k=>{if(dirs[k]){dx+=dirs[k][0];dy+=dirs[k][1]}});
    [...touches.values()].forEach(v=>{dx+=v[0];dy+=v[1]});
    const speed=132;
    if(!dx&&!dy&&route.length){
      const next=route[0],rx=next.x-p.x,ry=next.y-p.y,d=Math.hypot(rx,ry);
      if(d<speed*dt+1){p.x=next.x;p.y=next.y;route.shift();setDirection(rx,ry);}
      else {dx=rx/d;dy=ry/d;}
    }
    if(dx||dy){const len=Math.hypot(dx,dy);dx/=len;dy/=len;setDirection(dx,dy);const nx=p.x+dx*speed*dt,ny=p.y+dy*speed*dt;
      if(walkable(nx,ny)){p.x=nx;p.y=ny}else{if(walkable(nx,p.y))p.x=nx;if(walkable(p.x,ny))p.y=ny;}
    }
    p.walking=dist(p,previous)>.05;p.frame=p.walking?Math.floor(elapsed*10)%3:0;
    gameUI.recordWalk(dist(p,previous)/20);
    if(pendingTarget&&dist(p,pendingTarget)<=targetRadius(pendingTarget)){const t=pendingTarget;clearInput(true);targetInteraction(t);return;}
    if(pendingTarget&&!route.length){pendingTarget=null;showActionToast('請再靠近任務目標，按 E 互動。');}
    // An explicit resident auto-route must not accidentally force entry into a quiz.
    if(!pendingTarget)checkContact();
  }
  function nearAction(){
    const n=nearestTarget(),ns=nearestStation();
    if(n&&n.d<=targetRadius(n.t))return n.t.name+' · E '+(n.t.kind==='resident'?'對話':n.t.kind==='minigame'?'進入小遊戲':'互動');
    if(pendingTarget)return '前往 '+pendingTarget.name+'…';
    if(ns.d<85)return ns.l.name+' · E 進入景點';
    return '探索島嶼 · E 互動 / J 委託 / G 小遊戲';
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  const fontFamily='"Fulong Pixel","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
  function nameplate(scale,ox,oy,vw,vh){
    const nickname=String(profile.nickname||'福隆旅人').slice(0,12);
    const sx=Math.round(p.x*scale+ox),sy=Math.round((p.y-34*1.55+2)*scale+oy)-7;
    ctx.font='14px '+fontFamily;
    const w=Math.ceil(ctx.measureText(nickname).width)+12,h=22;
    return {x:Math.round(sx-w/2),y:sy-h,w,h,sx,sy,nickname,visible:sx>=0&&sx<=vw&&sy>=h&&sy<=vh+30};
  }
  function drawNameplate(n){
    if(!n.visible)return;
    ctx.save();rect(n.x+2,n.y+3,n.w,n.h,'#171718');
    rect(n.x,n.y,n.w,n.h,'#fffdf5');ctx.strokeStyle='#171718';ctx.lineWidth=2;ctx.strokeRect(n.x+1,n.y+1,n.w-2,n.h-2);
    ctx.fillStyle='#161616';ctx.font='14px '+fontFamily;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n.nickname,n.sx,n.y+n.h/2+.5);
    ctx.fillStyle='#171718';ctx.fillRect(n.sx-1,n.sy,3,3);ctx.restore();
  }
  function drawTag(loc,done,scale,ox,oy,name,vw,vh){
    // Screen-space labels remain compact when the map zooms.
    const sx=Math.round(loc.x*scale+ox),sy=Math.round((loc.y-(loc.kind==='resident'?46:loc.kind==='task'?16:13))*scale+oy);
    if(sx<-55||sy<-20||sx>vw+55||sy>vh+40)return;
    ctx.save();
    const label=(loc.kind?loc.marker+' ':done?'✓ ':'')+loc.name;
    ctx.font=(mode==='overview'?12:13)+'px '+fontFamily;
    const w=Math.ceil(ctx.measureText(label).width)+10,h=20;
    let x=Math.round(sx-w/2),y=sy-h-5;
    if(name.visible&&x<name.x+name.w+4&&x+w>name.x-4&&y<name.y+name.h+4&&y+h>name.y-4)y=name.y-h-6;
    // Nearby labels can be very close at a low map scale; keep them distinct.
    for(let i=0;i<4;i++){const collision=tagHits.find(t=>x<t.x+t.w+3&&x+w>t.x-3&&y<t.y+t.h+3&&y+h>t.y-3);if(!collision)break;y=collision.y-h-4;}
    const color=loc.kind==='task'?'#ffeaa9':loc.kind==='resident'?'#fffdf4':loc.kind==='minigame'?'#f5dda2':done?'#dcebcf':'#fffdf6';
    rect(x+2,y+2,w,h,'#181818');rect(x,y,w,h,color);
    ctx.strokeStyle='#181818';ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,w-2,h-2);
    ctx.fillStyle=loc.kind==='resident'&&loc.status==='new'?'#b6382d':'#141414';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x+w/2,y+h/2+.5);
    ctx.fillStyle='#181818';ctx.fillRect(Math.round(x+w/2)-1,y+h,3,3);
    tagHits.push({x,y,w,h:h+3,loc});ctx.restore();
  }
  function drawTaskItem(t){
    ctx.save();ctx.translate(Math.round(t.x),Math.round(t.y));ctx.fillStyle='rgba(23,48,48,.35)';ctx.beginPath();ctx.ellipse(0,1,10,4,0,0,Math.PI*2);ctx.fill();
    ctx.translate(0,Math.round(Math.sin(elapsed*3+t.x)*1.5));
    const b=(x,y,w,h,col)=>rect(x,y,w,h,col);
    if(t.item==='observe'){b(-7,-14,14,14,'#374950');b(-5,-12,10,10,'#efd29a');b(-3,-10,6,2,'#6d887c');b(-2,-5,4,2,'#6d887c');}
    else if(t.item==='bottle'){b(-3,-17,6,4,'#375862');b(-5,-13,10,13,'#355765');b(-3,-11,6,9,'#a2d7c4');b(-3,-8,6,3,'#ecdfac');}
    else if(t.item==='cup'){b(-6,-12,12,13,'#515b63');b(-4,-10,8,9,'#e7d7b0');b(-5,-13,10,3,'#d39c78');}
    else if(t.item==='poster'){b(-7,-12,14,9,'#524c50');b(-5,-10,10,5,'#f3dc9e');b(-1,-11,3,7,'#be6d59');}
    else {b(-8,-11,16,11,'#525863');b(-6,-9,12,7,'#f2deaa');b(-3,-7,6,1,'#b57b63');b(-3,-5,4,1,'#7e9b92');}
    ctx.strokeStyle='rgba(255,225,139,'+(.5+Math.sin(elapsed*3)*.25)+')';ctx.lineWidth=1.5;ctx.strokeRect(-10,-20,20,22);ctx.restore();
  }
  function draw(dt=1/60){
    if(!canvas||!ctx)return;
    const dpr=Math.min(2,window.devicePixelRatio||1),vw=canvas.width/dpr,vh=canvas.height/dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=false;rect(0,0,vw,vh,'#027e82');
    const fit=Math.min(vw/W,vh/H),cover=Math.max(vw/W,vh/H);
    const scale=(mode==='overview'?fit:Math.max(1.08,cover*1.78))*(zoomByMode[mode]/100);
    if(mode==='follow'){
      // Time-based damping, no edge clamp: even near the coast the camera follows.
      const blend=1-Math.exp(-12*Math.max(0,dt));center.x+=(p.x-center.x)*blend;center.y+=(p.y-center.y)*blend;
    }else center={x:W/2,y:H/2};
    const ox=vw/2-center.x*scale,oy=vh/2-center.y*scale;
    view={scale,ox,oy};
    ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
    ctx.fillStyle=oceanPattern||'#027e82';ctx.fillRect(-ox/scale-1,-oy/scale-1,vw/scale+2,vh/scale+2);
    if(ready)ctx.drawImage(map,0,0,W,H);
    else {rect(0,0,W,H,'#2a7580');for(const r of roads){ctx.strokeStyle='#d8bb8b';ctx.lineWidth=r.r*2;ctx.beginPath();ctx.moveTo(...r.a);ctx.lineTo(...r.b);ctx.stroke();}}
    // Animated foam / water ripples only where ocean is visible, and a faint lighthouse glow.
    ctx.strokeStyle='rgba(198,244,214,.48)';ctx.lineWidth=2;
    for(let i=0;i<22;i++){const x=450+i*30,y=924+(i*23)%64+Math.sin(elapsed*2.1+i)*4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+13+(i%3)*4,y);ctx.stroke();}
    const lamp=0.16+.08*Math.sin(elapsed*2);ctx.fillStyle='rgba(255,225,126,'+lamp+')';ctx.beginPath();ctx.arc(1363,478,19,0,Math.PI*2);ctx.fill();
    if(route.length&&p.mode==='walk'){const end=route[route.length-1];ctx.strokeStyle='#f8e5a2';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(end.x,end.y,7+Math.sin(elapsed*4)*2,5,0,0,Math.PI*2);ctx.stroke();}
    // Original coastal residents stand on reachable paths and face the nearby player.
    const targets=worldTargets(),people=[];
    for(const n of ambient.slice(0,2)){const progress=(Math.sin(elapsed*.32+n.phase)+1)/2,x=n.a[0]+(n.b[0]-n.a[0])*progress,y=n.a[1]+(n.b[1]-n.a[1])*progress;people.push({x,y,n,dir:Math.cos(elapsed*.32+n.phase)*(n.b[0]-n.a[0])<0?'left':'right',frame:Math.floor(elapsed*7+n.phase)%3,scale:1.15});}
    for(const n of targets.filter(t=>t.kind==='resident')){
      const dx=p.x-n.x,dy=p.y-n.y,dir=dist(p,n)<85?(Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down')):'down';
      people.push({x:n.x,y:n.y,n:n.profile,dir,frame:0,scale:1.34});
    }
    for(const t of targets.filter(t=>t.kind==='task'))drawTaskItem(t);
    for(const t of targets.filter(t=>t.kind==='minigame')){rect(t.x-7,t.y-16,14,12,'#181818');rect(t.x-5,t.y-14,10,8,'#f5d88b');rect(t.x-1,t.y-12,2,4,'#402e2b');rect(t.x-3,t.y-10,6,2,'#402e2b');rect(t.x-1,t.y-4,2,5,'#181818');}
    people.sort((a,b)=>a.y-b.y);
    const drawNpc=n=>pixelArt.drawPerson(ctx,n.x,n.y,n.n,n.dir,n.frame,n.scale);
    people.filter(n=>n.y<p.y).forEach(drawNpc);
    if(profile.hasPet)pixelArt.pet(ctx,p.x,p.y,p.dir,elapsed);
    pixelArt.drawPerson(ctx,p.x,p.y,profile,p.dir,p.walking?p.frame:0,1.55,true);
    people.filter(n=>n.y>=p.y).forEach(drawNpc);
    // Time of day affects the world only; black-white UI remains high contrast.
    const day=islandClock.sample();
    ctx.fillStyle=day.shade;ctx.fillRect(-ox/scale-1,-oy/scale-1,vw/scale+2,vh/scale+2);
    if(day.light>.015){
      const lights=[[625,438,44],[707,476,38],[855,491,43],[538,503,38],[423,507,36],[570,303,31],[1009,323,32],[1110,308,34],[377,665,48],[1232,677,32],[1363,478,72],[153,841,32]];
      ctx.save();ctx.globalCompositeOperation='screen';
      for(const [x,y,r] of lights){const glow=ctx.createRadialGradient(x,y,1,x,y,r);glow.addColorStop(0,'rgba(255,201,101,'+(day.light*.74)+')');glow.addColorStop(.35,'rgba(255,167,70,'+(day.light*.24)+')');glow.addColorStop(1,'rgba(255,171,76,0)');ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);}
      ctx.restore();
    }
    ctx.restore();
    tagHits=[];
    const name=nameplate(scale,ox,oy,vw,vh);
    for(const loc of locs)drawTag(loc,stampStations[loc.id]?.completed,scale,ox,oy,name,vw,vh);
    for(const t of targets)drawTag(t,false,scale,ox,oy,name,vw,vh);
    drawNameplate(name);
    const context=document.getElementById('pixel-context');if(context&&context.textContent!==nearAction())context.textContent=nearAction();
    const pos=document.getElementById('pixel-mode');if(pos)pos.textContent='步行';
  }
  function teleportForReset(){p.mode='walk';p.x=753;p.y=493;center={x:p.x,y:p.y};clearInput(true)}
  return {mount,setProfile,setMode,resetZoom,adjustZoom,syncZoomControls,clearInput,keyDown,keyUp,touchDown,touchUp,moveTo,update,draw,walkable,findPath,nearestStation,nearestTarget,approachTarget,interactNearby,teleportForReset,
    locations:locs, get player(){return p;},get view(){return view;},get zoomPercent(){return zoomByMode[mode];},get cameraMode(){return mode}};
})();
