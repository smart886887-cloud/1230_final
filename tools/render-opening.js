/* Original animated prologue renderer. Requires Node.js, @napi-rs/canvas, FFmpeg and a CJK font.
 * Run from the game folder: node tools/render-opening.js
 * Pre-rendered assets/opening.mp4 is already included; the game itself requires no renderer tools.
 */
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas');
const {spawn}=require('child_process');
const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
const W=960,H=540,FPS=24,DURATION=31.5;
const output=process.argv[2]||path.join(ROOT,'assets/opening.mp4');
const fontPath=process.env.CJK_FONT||'/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';
const boldPath=process.env.CJK_BOLD_FONT||'/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc';
GlobalFonts.registerFromPath(fontPath,'FulongCJK');
GlobalFonts.registerFromPath(boldPath,'FulongBold');
const canvas=createCanvas(W,H),c=canvas.getContext('2d');
const roles=['guide','hint_npc','bento','tourist','mechanic','music_festival','lighthouse'];
const sprites={};
const P={ink:'#213c47',dark:'#1f4350',teal:'#2c6e72',cream:'#fff2d5',gold:'#ffd17a',sand:'#e6c28a',green:'#508e70'};
const clamp=(a,min=0,max=1)=>Math.max(min,Math.min(max,a));
const mix=(a,b,u)=>a+(b-a)*clamp(u);
const ease=u=>{u=clamp(u);return u*u*(3-2*u)};
const out=u=>1-Math.pow(1-clamp(u),3);
function alpha(a,fn){c.save();c.globalAlpha*=clamp(a);fn();c.restore();}
function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function poly(points,color){c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));c.closePath();c.fill()}
function line(points,color,width=2){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));c.stroke()}
function ellipse(x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
function round(x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function ring(x,y,r,col,width=2){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()}
function grad(x0,y0,x1,y1,colors){const g=c.createLinearGradient(x0,y0,x1,y1);colors.forEach(([p,v])=>g.addColorStop(p,v));return g}
function text(s,x,y,size=24,color=P.cream,align='left',bold=false){
 c.font=(bold?'bold ':'')+size+'px '+(bold?'FulongBold':'FulongCJK')+', "Noto Sans CJK TC", sans-serif';
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);
}
function grain(seed,x,y,w,h,count,color){for(let i=0;i<count;i++){let n=Math.sin(i*127.1+seed)*43758.5453,u=n-Math.floor(n);n=Math.sin(i*311.7+seed)*75842.67;let v=n-Math.floor(n);box(Math.floor(x+u*w),Math.floor(y+v*h),i%4?2:4,1,color)}}
function cloud(x,y,s,opacity=.65){alpha(opacity,()=>{ellipse(x,y,37*s,12*s,'#fff6de');ellipse(x+24*s,y-6*s,29*s,17*s,'#fff6de');ellipse(x+49*s,y,38*s,11*s,'#fff6de');box(x-30*s,y,108*s,4*s,'#fff6de')})}
function birds(time,x=580,y=88,n=4){for(let i=0;i<n;i++){let xx=((x+i*48+time*23)%1060)-50,yy=y+Math.sin(i*1.5+time)*13+i*8;let flap=Math.sin(time*7+i)*5;line([[xx-9,yy-flap],[xx,yy],[xx+9,yy-flap]],'#56777c',1.8)}}
function mountains(time,sunset=false){
 const sky=grad(0,0,0,340,sunset?[[0,'#424c79'],[.48,'#cf877a'],[1,'#ffe0a2']]:[[0,'#86c9d8'],[.58,'#cde9e2'],[1,'#fbe3ac']]);box(0,0,W,H,sky);
 ellipse(sunset?750:750,sunset?172:94,51,51,sunset?'#ffce89':'#fff6cf');
 cloud(70+time*6,75,1.2,.75);cloud(455+time*3,47,.92,.6);cloud(820+time*4,135,1,.5);
 poly([[0,238],[105,192],[165,203],[260,145],[320,164],[389,138],[493,210],[560,183],[655,227],[727,194],[840,210],[960,171],[960,345],[0,345]],sunset?'#6d7790':'#7eaaa3');
 poly([[0,246],[90,239],[191,195],[275,226],[355,190],[430,227],[500,218],[588,261],[666,216],[753,233],[839,203],[960,245],[960,350],[0,350]],sunset?'#526c77':'#568e83');
 poly([[0,282],[112,255],[221,278],[315,236],[410,274],[522,254],[649,280],[775,247],[960,261],[960,370],[0,370]],sunset?'#355e63':'#467f71');
}
function sea(time,y=281,sunset=false){
 box(0,y,W,H-y,grad(0,y,0,H,sunset?[[0,'#629798'],[1,'#204e60']]:[[0,'#81c2ba'],[1,'#348c94']]));
 for(let i=0;i<43;i++){const x=((i*79+Math.sin(time*.8+i)*23)%1000)-20,yy=y+8+(i*53)%(H-y-20);const len=30+(i*19)%68;line([[x,yy],[x+len,yy]],i%3===0?'rgba(242,242,184,.48)':'rgba(213,248,235,.23)',i%4===0?3:1.8)}
}
function wave(time,y=360,col='#dbf1d6',ampl=5){
 c.strokeStyle=col;c.lineWidth=3;c.beginPath();for(let x=0;x<=W;x+=8){let yy=y+Math.sin(x*.035+time*2)*ampl+(Math.sin(x*.01-time)*3);x===0?c.moveTo(x,yy):c.lineTo(x,yy)}c.stroke();
}
function palm(x,y,s,time){
 c.save();c.translate(x,y);c.scale(s,s);line([[0,0],[10,-38],[7,-83],[0,-122]],'#765943',9);
 line([[2,-5],[12,-39],[8,-84],[1,-120]],'#ab8357',3);
 for(let i=0;i<6;i++){c.save();c.translate(1,-122);c.rotate((i-2.5)*.5+Math.sin(time*1.6+i)*.04);poly([[0,0],[-7,-14],[-20,-24],[-41,-28],[-75,-17],[-57,-9],[-29,-7],[-11,1]],i%2?'#4a916a':'#2f795e');c.restore()}
 ellipse(0,-120,8,8,'#77563d');c.restore();
}
function shrub(x,y,s=1){ellipse(x,y,18*s,11*s,'#3b7966');ellipse(x+13*s,y-6*s,15*s,15*s,'#508f70');ellipse(x-11*s,y-5*s,13*s,12*s,'#67997a')}
function label(s,x,y){round(x-55,y-15,110,29,8,'rgba(28,58,64,.85)');text(s,x,y,16,'#fff1d2','center',true)}
function letterbox(){box(0,0,W,15,'#183942');box(0,H-15,W,15,'#183942')}
function subtitles(speaker,lines,time){
 const a=ease(time/.35);alpha(a,()=>{round(31,421,898,98,13,'rgba(19,43,49,.94)');
 box(47,438,4,61,'#ffd382');text(speaker,61,444,15,'#ffd382','left',true);
 lines.forEach((str,i)=>text(str,61,470+27*i,21,'#fffaf0','left',false))})
}
function glint(x,y,r,opacity=1){alpha(opacity,()=>{poly([[x,y-r],[x+r*.22,y-r*.22],[x+r,y],[x+r*.22,y+r*.22],[x,y+r],[x-r*.22,y+r*.22],[x-r,y],[x-r*.22,y-r*.22]],'#fff0b6')})}
function sprite(role,x,foot,height,time,moving=false,flip=false){
 const r=sprites[role],frame=r.frames[Math.floor(time*(moving?9:5))%8],b=r.bounds;
 const ratio=b.w/b.h,w=height*ratio;
 ellipse(x,foot-1,w*.36,Math.max(3,height*.035),'rgba(27,49,47,.24)');
 c.save();c.translate(x,foot);if(flip)c.scale(-1,1);c.imageSmoothingEnabled=true;
 c.drawImage(frame,b.x,b.y,b.w,b.h,-w/2,-height,w,height);c.restore();
}
function trainCar(x,y,w,isEngine=false){
 // Rounded old coastal passenger train, axle and body details.
 round(x+10,y+73,w-20,18,5,'#2c444d');for(let j of [29,w-30]){ellipse(x+j,y+88,13,13,'#293940');ellipse(x+j,y+88,6,6,'#9baba5')}
 round(x,y,w,77,12,'#f5ead0');round(x+1,y+1,w-2,13,7,'#558b92');box(x+2,y+53,w-4,14,'#e7a755');box(x+10,y+69,w-20,5,'#3a6f75');
 for(let i=0;i<4;i++){let xx=x+16+i*((w-35)/4);round(xx,y+20,(w-45)/4,27,4,'#335b69');box(xx+3,y+23,(w-45)/4-6,4,'#8ec1c6');if(i%2===0)poly([[xx+4,y+26],[xx+13,y+22],[xx+24,y+22],[xx+8,y+45]],'rgba(234,250,244,.22)')}
 if(isEngine){round(x+w-24,y+18,19,34,7,'#315763');ellipse(x+w-8,y+57,4,4,'#ffedaf');box(x+w-6,y+65,6,7,'#c27e4d')}
}
function stationScene(t){
 mountains(t);sea(t,290);
 // Station buildings on an elevated platform, layered hills, station board.
 box(0,308,W,112,'#ccb28c');box(0,308,W,8,'#eee0b5');box(0,367,W,8,'#97785b');
 for(let x=0;x<W;x+=41){box(x,371,18,2,'#b59a74');box(x+20,400,10,2,'#ad9372')}
 for(let i=0;i<80;i++){let x=i*13;box(x,382,4,28,'#7a6656')}
 box(0,390,W,6,'#466064');box(0,404,W,6,'#466064');
 // Vintage station facade behind track
 box(86,197,382,111,'#dfbe8c');box(98,207,360,98,'#eee3c4');poly([[66,202],[111,152],[434,152],[487,202]],'#427e78');poly([[111,152],[434,152],[447,161],[101,161]],'#5d9b8d');box(79,202,401,10,'#285f64');
 for(let i=0;i<5;i++){const x=116+i*68;round(x,225,40,45,4,'#769e9b');box(x+17,225,4,45,'#f6e6be');box(x,245,40,4,'#f6e6be')}
 box(99,278,362,8,'#b58d68');round(204,176,145,29,5,'#fff1cd');text('福隆車站',276,190,19,P.dark,'center',true);
 for(let x of [75,487]){box(x,207,6,101,'#5e8172');shrub(x+14,305,1)}
 // Track-side sign
 box(760,228,6,76,'#456c69');round(716,222,103,32,4,'#2c686e');text('福隆',768,238,19,'#fff3ce','center',true);
 palm(922,305,.77,t);birds(t,500,95,5);
 const travel=out(t/4.6),front=mix(-115,811,travel); // three cars travel from left into platform
 for(let i=2;i>=0;i--)trainCar(front-229-i*225,289,222,i===0);
 box(0,414,W,126,'#d0bd95');box(0,414,W,4,'#fae5ad');grain(23,0,419,W,105,150,'rgba(130,100,68,.14)');
 // Moving glints on foreground edge
 for(let i=0;i<3;i++)glint(585+i*65,277+Math.sin(i+t)*8,5,.4+.4*Math.sin(t*2+i)**2);
 subtitles('旁白',['初夏的清晨，列車緩緩駛入福隆。','帶著好奇心的你，踏上了海風相伴的旅程。'],t);
}
function promenade(t){
 mountains(t);sea(t,273);
 wave(t,325,'#cce7d3');wave(t+.9,338,'#e4efcf');
 poly([[0,351],[960,341],[960,540],[0,540]],'#e5c597');box(0,367,W,123,'#e4c598');grain(5,0,365,W,137,230,'rgba(121,92,63,.15)');
 // Wooden pier railing and tile joints behind characters
 for(let i=0;i<15;i++){let x=i*72;box(x,320,7,53,'#a17c55');box(x+2,323,2,44,'#d4b284')}
 box(0,333,W,7,'#9d7950');box(0,355,W,5,'#b08a5d');
 palm(94,372,1.4,t);palm(911,375,1.07,t);
 shrub(122,372,.9);shrub(870,368,1.1);birds(t,430,103,3);
 // Wayfinding sign on shoreline.
 box(760,211,6,136,'#987450');round(698,229,129,31,6,'#fff0c8');text('福隆海岸',763,244,18,P.dark,'center',true);
 const walk=ease(t/3.4),gx=mix(802,483,walk);
 sprite('hint_npc',344,402,193,t,false,false);
 sprite('guide',gx,405,190,t,t<3.4,false);
 // A notebook is exchanged; its path clearly moves from the NPC towards the protagonist.
 if(t>2.9&&t<4.4){
  const u=ease((t-2.9)/1.2),x=mix(374,452,u),y=mix(332,330,u)-Math.sin(u*Math.PI)*23;
  c.save();c.globalAlpha=clamp((4.4-t)/.35);
  c.save();c.translate(x,y);c.rotate(mix(-.20,.12,u));round(-27,-20,54,42,4,'#c48150');round(-22,-18,48,38,3,'#f6e3b7');box(-25,-18,5,38,'#956448');line([[-11,-6],[16,-6]],'#9b7f58',2);line([[-11,3],[10,3]],'#9b7f58',2);glint(27,-23,11,Math.sin(u*Math.PI));c.restore();c.restore();
 }
 if(t<3)subtitles('提示路人',['歡迎來到福隆！這是一本還沒完成的旅行手冊。','裡面藏著五個景點的故事，等著你一一發現。'],t);
 else subtitles('嚮導',['原來如此！我會沿著島上的路線出發，','尋找關主、完成挑戰，讓手冊重新留下完整的紀錄。'],Math.max(.4,t-3));
}
function stampIcon(i,x,y,s=1,col='#4d756d'){
 c.save();c.translate(x,y);c.scale(s,s);c.strokeStyle=col;c.fillStyle=col;
 if(i===0){round(-14,-15,28,27,4,col);box(-9,-10,8,7,'#f9edd0');box(2,-10,7,7,'#f9edd0');ellipse(-8,13,3,3,col);ellipse(8,13,3,3,col);line([[-12,18],[12,18]],col,2)}
 if(i===1){ellipse(0,5,17,5,col);line([[-15,-2],[-3,-7],[8,-2],[15,-5]],col,3);line([[0,3],[0,-18]],col,3);poly([[0,-17],[-14,-2],[14,-2]],col)}
 if(i===2){c.beginPath();c.arc(0,5,15,Math.PI,0);c.lineTo(15,15);c.lineTo(-15,15);c.closePath();c.fill();round(-8,0,16,15,6,'#f9edd0')}
 if(i===3){line([[2,12],[2,-15],[14,-12],[14,-5],[2,-8]],col,4);ellipse(-3,12,8,5,col)}
 if(i===4){poly([[-9,15],[-6,-6],[6,-6],[9,15]],col);box(-9,-10,18,5,col);poly([[-12,-10],[0,-20],[12,-10]],col);line([[-17,-5],[-28,0]],col,2);line([[17,-5],[28,0]],col,2)}
 c.restore()
}
function journal(t){
 box(0,0,W,H,grad(0,0,W,H,[[0,'#3b7d7a'],[.55,'#436b71'],[1,'#234a5a']]));
 for(let i=0;i<24;i++){const x=30+(i*87)%900,y=30+(i*113)%390;glint(x,y,3+2*(i%3),.18+.36*(.5+.5*Math.sin(t*1.5+i)))}
 const open=ease(t/.95),cx=480,cy=215;
 c.save();c.translate(cx,cy);c.rotate(-.015*Math.sin(t));c.scale(.68+.32*open,.72+.28*open);
 ellipse(0,154,345,22,'rgba(13,37,40,.32)');
 round(-305,-153,610,311,14,'#9d6849');round(-296,-146,592,297,12,'#cb9a68');
 round(-287,-145,282,293,10,'#fcf0d2');round(5,-145,282,293,10,'#fff3d6');
 box(-5,-140,10,283,'#d1b68c');line([[0,-138],[0,145]],'#9f845f',2);
 // Animated paper unfolding over binding.
 if(open<.99){c.save();c.globalAlpha=1-open;poly([[0,-145],[mix(5,287,open),-125],[mix(5,287,open),141],[0,148]],'#e2c99b');c.restore()}
 text('福隆島探險紀錄',-144,-106,23,P.dark,'center',true);
 text('五枚知識印章',145,-107,23,P.dark,'center',true);
 // Draw map and dotted island route as decorative map, not real-world geography.
 poly([[-248,-38],[-228,-68],[-166,-73],[-148,-89],[-105,-66],[-73,-74],[-42,-49],[-51,-17],[-31,16],[-78,44],[-121,27],[-155,57],[-216,40],[-247,9]],'#b0c99b');
 poly([[-245,-35],[-219,-60],[-185,-59],[-153,-74],[-111,-65],[-92,-48],[-65,-52],[-51,-37],[-62,-12],[-83,12],[-109,8],[-153,39],[-198,30],[-228,10]],'#8fb889');
 line([[-220,-18],[-168,-44],[-118,6],[-75,-33],[-51,1]],'#fff4d4',5);
 const marks=[[-220,-18],[-168,-44],[-118,6],[-75,-33],[-51,1]];
 marks.forEach((p,i)=>{const a=ease((t-.75-i*.16)/.4);alpha(a,()=>{ellipse(p[0],p[1],8,8,'#d79b58');ring(p[0],p[1],9,'#fff0c2',2)})});
 text('循著線索，探索島上的故事。',-144,89,14,'#6b8067','center');
 const names=['車站','海灘','隧道','音樂祭','燈塔'],coords=[[87,-43],[210,-43],[87,40],[210,40],[148,112]];
 coords.forEach(([x,y],i)=>{const a=ease((t-.5-i*.32)/.45);alpha(a,()=>{ring(x,y,29,'#b5a17e',1.6);ring(x,y,24,'#d9c5a0',1.1);stampIcon(i,x,y,.72,'#7a9780');text(names[i],x,y+37,13,'#766749','center',true);if(t>1.2+i*.32&&t<2.1+i*.32)glint(x+22,y-25,11,1-(t-(1.2+i*.32))/.9)})});
 c.restore();
 subtitles('提示路人',['每個景點有五道知識題，整座島共二十五道挑戰。','先向提示路人取得線索，再從關主手上贏得印章！'],t);
}
function postcard(t){
 // Each scenic cut has continuous environmental motion and its own original NPC animation.
 let k=Math.min(3,Math.floor(t/1.8)),u=t-k*1.8;
 if(k===0){
  mountains(u);sea(u,250);wave(u,346,'#e9efd0');wave(u+1,358,'#fff3d0');
  poly([[0,365],[960,340],[960,540],[0,540]],'#f2d59d');grain(8,0,365,W,150,140,'rgba(138,104,61,.18)');
  // foreground sand sculpture castle
  for(const [x,w,h] of [[145,65,70],[218,79,110],[301,60,79]]){
   box(x,370-h,w,h,'#cda56e');box(x+6,370-h+6,w-12,h-12,'#e6bf84');for(let j=0;j<4;j++)box(x+3+j*(w-5)/4,370-h-12,11,14,'#e7c28c');
   round(x+w/2-8,370-26,16,26,7,'#b18a5d');box(x+9,370-h+19,8,14,'#b28b5e');
  }
  palm(77,350,1.2,u);palm(912,351,1.1,u);birds(u,535,90,4);sprite('tourist',682,408,176,u);label('福隆海灘',685,208);
 } else if(k===1){
  mountains(u);poly([[0,162],[170,108],[345,186],[493,100],[688,178],[960,106],[960,540],[0,540]],'#6f9783');poly([[0,229],[222,205],[425,141],[591,191],[960,195],[960,540],[0,540]],'#528573');
  // masonry tunnel with deep shadow and glow inside
  c.save();c.translate(390,244);c.fillStyle='#b5a28b';c.beginPath();c.arc(0,0,133,Math.PI,0);c.lineTo(133,137);c.lineTo(-133,137);c.closePath();c.fill();c.fillStyle='#334e53';c.beginPath();c.arc(0,0,96,Math.PI,0);c.lineTo(96,137);c.lineTo(-96,137);c.closePath();c.fill();for(let i=0;i<17;i++){let angle=Math.PI+(i/16)*Math.PI;line([[Math.cos(angle)*103,Math.sin(angle)*103],[Math.cos(angle)*132,Math.sin(angle)*132]],'#e4d1b5',2)}c.restore();
  box(0,381,W,159,'#b2a58d');poly([[330,382],[450,382],[815,540],[120,540]],'#d6c3a2');round(332,137,117,30,3,'#f4e7c6');text('制天險',390,152,19,P.dark,'center',true);for(let i=0;i<4;i++){let xx=354+i*24;ellipse(xx,260+(i%2)*3,4,4,'#fce0a2')}
  // Animated bicycle wheel rotation as mechanic stands nearby
  const bx=548+u*47,by=387;for(let xx of [bx,bx+59]){ring(xx,by,24,'#36545b',3);for(let i=0;i<5;i++){let a=i*Math.PI*2/5-u*4;line([[xx,by],[xx+22*Math.cos(a),by+22*Math.sin(a)]],'#61817b',1)}}line([[bx,by],[bx+20,by-42],[bx+59,by],[bx+32,by-6],[bx,by],[bx+48,by-40]],'#d58b50',4);
  sprite('mechanic',190,408,174,u);label('舊草嶺隧道',190,213);
 } else if(k===2){
  mountains(u,true);sea(u,270,true);box(0,361,W,179,'#c5ae91');grain(19,0,370,W,150,190,'rgba(114,81,60,.2)');
  // concert pavilion with dynamic light rays, moving musical notes.
  poly([[32,147],[205,95],[398,147]],'#604c73');box(48,148,333,209,'#453c5d');box(66,169,295,181,'#655677');box(90,197,245,148,'#343c54');
  for(let i=0;i<5;i++){let x=113+i*50;ellipse(x,184,7,7,i%2?'#f3ad8b':'#ffe0a7');alpha(.20,()=>poly([[x,185],[x-80+Math.sin(u*3+i)*51,352],[x+75+Math.sin(u*3+i)*51,352]],i%2?'#f29f9a':'#ffd77e'))}
  for(let x of [72,305]){round(x,294,49,58,5,'#263747');ellipse(x+25,325,17,18,'#71828b');ellipse(x+25,325,8,9,'#374e57')}
  for(let i=0;i<8;i++){const x=445+i*52,y=267+Math.sin(i+u*3)*32-u*12;alpha(.55,()=>stampIcon(3,x,y,.55,i%2?'#ffdc95':'#f2adb2'))}
  sprite('music_festival',658,407,185,u);label('海洋音樂祭',659,210);
 } else {
  mountains(u,true);sea(u,254,true);wave(u,341,'#d8e2bd');
  poly([[0,391],[100,323],[213,339],[350,290],[490,318],[634,286],[742,332],[960,305],[960,540],[0,540]],'#739580');
  poly([[0,425],[135,371],[289,391],[430,343],[597,366],[749,338],[960,368],[960,540],[0,540]],'#546e6b');
  const lx=729;poly([[lx-42,345],[lx-31,171],[lx+31,171],[lx+42,345]],'#f6ebcb');box(lx-38,170,76,11,'#658c89');box(lx-29,133,58,41,'#466b73');box(lx-21,138,42,28,'#ffdc93');poly([[lx-38,133],[lx,101],[lx+38,133]],'#a86d50');round(lx-11,306,22,39,7,'#54746f');for(let i=0;i<2;i++)round(lx-6,208+i*37,12,21,3,'#94aca2');
  alpha(.29+.09*Math.sin(u*3),()=>poly([[lx,151],[mix(17,280,Math.sin(u*.9)*.5+.5),75],[mix(17,280,Math.sin(u*.9)*.5+.5),245]],'#ffe5a4'));
  ellipse(lx,151,16,17,'#ffedb9');sprite('lighthouse',305,407,176,u);label('燈塔觀景台',305,218);
 }
 // Rapid but readable scenic montage labels; continuous dialogue remains constant.
 subtitles('旁白',['海灘、隧道、音樂祭、燈塔……五個故事，五種探索。','從每一次提問出發，把地方知識收進你的手冊。'],Math.max(.4,t));
}
function finale(t){
 mountains(t,true);sea(t,267,true);wave(t,337,'#cae4c9');
 // Coastal viewpoint and distant lighthouse beam.
 poly([[0,392],[137,336],[318,365],[513,329],[650,355],[960,318],[960,540],[0,540]],'#526f68');
 poly([[0,420],[184,383],[350,411],[544,375],[763,399],[960,366],[960,540],[0,540]],'#b4a17d');
 palm(80,398,1.18,t);shrub(127,398);birds(t,570,96,3);
 const lx=794;poly([[lx-25,336],[lx-17,207],[lx+17,207],[lx+25,336]],'#f5e9c5');box(lx-22,204,44,8,'#577a78');box(lx-16,182,32,22,'#ffe1a2');poly([[lx-23,182],[lx,165],[lx+23,182]],'#aa7654');alpha(.23,()=>poly([[lx,192],[340+Math.sin(t)*95,120],[340+Math.sin(t)*95,258]],'#fff0b1'));
 const h=190,gx=mix(128,294,ease(t/2.3));sprite('guide',gx,413,h,t,t<2.3,true);
 for(let i=0;i<5;i++){const a=ease((t-.7-i*.17)/.45);alpha(a,()=>{const x=395+i*67,y=285+Math.sin(t*2+i)*5;ellipse(x,y,24,24,'#f8e7b5');ring(x,y,24,'#c49e58',2);stampIcon(i,x,y,.78,'#527a71');glint(x+19,y-18,6,.75)})}
 if(t>2.2){alpha(ease((t-2.2)/.6),()=>{box(0,0,W,H,grad(0,0,W,H,[[0,'rgba(17,45,53,.50)'],[1,'rgba(17,45,53,.03)']]));text('福隆島',W/2,100,55,'#fff5d8','center',true);text('知 識 集 章 探 險',W/2,164,28,'#ffdf8e','center',true);line([[360,191],[600,191]],'#f4d89b',2);text('你的冒險，就此展開。',W/2,220,23,'#fff5d8','center')})}
 subtitles('旁白',['風景之外，還有值得被理解的故事。','準備好成為福隆島的知識探險家了嗎？'],t);
}
const scenes=[
 {start:0,end:5.8,draw:stationScene},
 {start:5.8,end:12.1,draw:promenade},
 {start:12.1,end:18.1,draw:journal},
 {start:18.1,end:25.3,draw:postcard},
 {start:25.3,end:DURATION,draw:finale}
];
function render(time){
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);c.globalAlpha=1;const scene=scenes.find(s=>time<s.end)||scenes[4],t=time-scene.start;
 scene.draw(t);letterbox();
 // Short cinematic fades only between chapters (no slide cards).
 const fade=Math.max(clamp(1-t/.28),clamp(1-(scene.end-time)/.24));
 if(fade>0)alpha(fade,()=>box(0,0,W,H,'#183a44'));
}
async function loadSprites(){
 for(const role of roles){
  const frames=[];let bound={x:9999,y:9999,right:0,bottom:0};
  for(let i=1;i<=8;i++){const img=await loadImage(path.join(ROOT,'characters',role,String(i).padStart(2,'0')+'.png'));frames.push(img);const s=createCanvas(img.width,img.height),ctx=s.getContext('2d');ctx.drawImage(img,0,0);let d=ctx.getImageData(0,0,img.width,img.height).data;
   for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){if(d[(y*img.width+x)*4+3]>40){bound.x=Math.min(bound.x,x);bound.y=Math.min(bound.y,y);bound.right=Math.max(bound.right,x+1);bound.bottom=Math.max(bound.bottom,y+1)}}
  }
  bound.w=bound.right-bound.x;bound.h=bound.bottom-bound.y;sprites[role]={frames,bounds:bound};
 }
}
async function main(){
 await loadSprites();
 if(process.env.PREVIEW_DIR){fs.mkdirSync(process.env.PREVIEW_DIR,{recursive:true});for(const t of [3.8,8.0,11.2,16.2,19.3,20.7,22.3,24.2,29.1]){render(t);fs.writeFileSync(path.join(process.env.PREVIEW_DIR,'shot-'+t+'.png'),canvas.toBuffer('image/png'))}if(process.env.PREVIEW_ONLY)return;}
 const args=['-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-r',String(FPS),'-i','pipe:0','-i',path.join(ROOT,'assets','island-theme.mp3'),'-map','0:v','-map','1:a','-t',String(DURATION),'-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-af','volume=0.85,afade=t=out:st=30.3:d=1.2','-movflags','+faststart',output];
 const ff=spawn('ffmpeg',args,{stdio:['pipe','inherit','inherit']});
 const end=new Promise((res,rej)=>{ff.on('exit',code=>code===0?res():rej(Error('FFmpeg exit '+code)));ff.on('error',rej)});
 ff.stdin.on('error',err=>console.error('Video encoder:',err.message));
 for(let i=0;i<Math.round(DURATION*FPS);i++){render(i/FPS);const bytes=canvas.data();if(bytes.length!==W*H*4)throw Error('Unexpected pixel length');if(!ff.stdin.write(bytes))await new Promise(res=>ff.stdin.once('drain',res));if(i%120===0)console.log('Rendered',i,'frames')}
 ff.stdin.end();await end;console.log('Created',output);
}
main().catch(err=>{console.error(err);process.exitCode=1});
