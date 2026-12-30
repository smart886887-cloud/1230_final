// 原創像素人物：每個方向、走路三幀以低解析畫布繪製；角色可自選衣服與髮色。
const pixelArt=(()=>{
  const cache=new Map();
  const ink='#25313b',shadow='#172932';
  function tint(hex,f){
    if(typeof hex==='number')hex='#'+hex.toString(16).padStart(6,'0');
    const n=parseInt(String(hex).replace('#',''),16);
    const v=[(n>>16)&255,(n>>8)&255,n&255].map(x=>Math.max(0,Math.min(255,Math.round(x*f))));
    return '#'+v.map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  function color(v,fallback){if(typeof v==='number')return '#'+v.toString(16).padStart(6,'0');return v||fallback;}
  function make(profile,dir,frame){
    const shirt=color(profile.shirtColor,'#c9784b'),hair=color(profile.hairColor,'#454045'),hat=color(profile.hatColor,'#d5a86b'),pants=color(profile.pantsColor,'#4d6b79');
    const key=[shirt,hair,hat,pants,!!profile.hasHat,!!profile.hasBackpack,dir,frame,profile.kind||''].join('|');
    if(cache.has(key))return cache.get(key);
    const cv=document.createElement('canvas');cv.width=24;cv.height=34;const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
    const b=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
    const poly=(pts,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(...pts[0]);pts.slice(1).forEach(p=>c.lineTo(...p));c.closePath();c.fill()};
    const side=dir==='left'||dir==='right',back=dir==='up';
    const bob=frame===1?1:0;
    // Dark stepped outline, hair, cheek shadows and three-tone clothes.
    const legA=frame===1?2:frame===2?-1:0,legB=-legA;
    b(7,24,5,7+legA,ink);b(12,24,5,7+legB,ink);
    b(8,24,3,6+legA,pants);b(13,24,3,6+legB,tint(pants,.72));
    b(7,29+legA,5,3,ink);b(12,29+legB,6,3,ink);
    b(8,29+legA,4,1,'#d7c7a3');b(13,29+legB,4,1,'#b6a687');
    c.save();c.translate(0,-bob);
    poly([[7,15],[17,15],[20,18],[20,23],[17,23],[17,27],[7,27],[7,24],[4,24],[4,19]],ink);
    b(8,16,8,10,shirt);b(8,24,8,3,tint(shirt,.68));b(8,17,3,5,tint(shirt,1.2));b(5,19,3,4,tint(shirt,.8));b(16,18,3,5,shirt);
    if(!back){b(5,22,3,3,'#d29b73');b(16,22,3,3,'#f1c091');b(11,16,2,10,tint(shirt,.7));b(10,19,1,2,'#f3d6a2');}
    if(profile.hasBackpack){
      if(back){b(7,17,10,10,ink);b(8,18,8,8,'#8f704f');b(9,19,6,3,'#c19661');b(9,24,6,2,'#b28758');b(11,22,2,1,'#e3c37f')}
      else if(side){b(16,17,5,10,ink);b(17,18,3,8,'#a17b52');b(17,19,3,2,'#d4b483')}
      else{b(7,16,2,9,'#a07c55');b(15,16,2,9,'#805c43')}
    }
    // Head outline and thick, original hairstyle.
    poly([[8,4],[16,4],[16,5],[19,5],[19,8],[20,8],[20,14],[17,17],[8,17],[5,14],[5,8],[7,8],[7,5]],ink);
    b(7,7,11,8,hair);b(8,6,8,2,tint(hair,1.28));b(6,9,3,5,tint(hair,.77));
    if(back){b(7,8,11,7,hair);b(9,13,7,3,tint(hair,.67));b(9,15,6,1,'#ce9875');}
    else if(side){b(8,9,8,6,'#edb48c');b(7,10,3,3,'#c58c70');b(8,8,5,3,hair);b(14,10,2,5,'#f7c598');b(15,11,1,2,ink);b(15,14,3,1,'#b87b65');b(9,14,5,2,'#d29c76');}
    else {b(7,9,12,5,'#f0bc91');b(8,13,10,2,'#d79b73');b(9,15,8,1,'#f5c699');b(7,9,3,3,hair);b(9,8,5,2,hair);b(15,8,4,2,hair);b(10,11,1,2,ink);b(15,11,1,2,ink);b(9,13,2,1,'#dd9b80');b(15,13,2,1,'#dd9b80');b(12,14,2,1,'#a66656');}
    if(profile.hasHat){
      poly([[9,1],[15,1],[17,3],[17,6],[21,6],[22,8],[21,10],[3,10],[2,8],[3,6],[7,6],[7,3]],ink);
      b(9,2,6,1,tint(hat,1.3));b(8,3,8,4,hat);b(8,5,8,2,tint(hat,.70));b(4,7,16,2,hat);b(6,7,12,1,tint(hat,1.18));b(5,9,14,1,tint(hat,.62));
    }
    if(profile.kind==='worker')b(10,19,4,2,'#ece4b9');
    if(profile.kind==='musician'){b(4,11,2,3,'#d7b26b');b(18,9,2,5,'#d7b26b');}
    c.restore();
    cache.set(key,cv);return cv;
  }
  function drawPerson(ctx,x,y,profile,dir='down',frame=0,scale=1.7,shadowOn=true){
    if(shadowOn){ctx.fillStyle='rgba(24,43,43,.32)';ctx.beginPath();ctx.ellipse(x,y-2,9*scale,3.6*scale,0,0,Math.PI*2);ctx.fill();}
    const sprite=make(profile,dir,frame),w=24*scale,h=34*scale;
    ctx.save();ctx.translate(Math.round(x),Math.round(y));if(dir==='left')ctx.scale(-1,1);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(sprite,-w/2,-h+2,w,h);ctx.restore();
  }
  function pet(ctx,x,y,dir,phase){
    const b=(a,d,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(a,d,w,h)};
    x+=dir==='left'?23:-23;y+=2+Math.round(Math.sin(phase*8)*1.4);
    ctx.save();ctx.translate(Math.round(x),Math.round(y));
    b(-11,-9,19,10,'#34454c');b(-9,-10,14,9,'#f2e0b9');b(-8,-11,7,3,'#ac835c');b(4,-17,8,11,'#34454c');b(5,-15,6,8,'#f7e7c8');b(7,-13,2,2,'#44404b');b(10,-11,4,3,'#b99858');b(-8,0,3,4,'#5b6258');b(2,0,3,4,'#5b6258');ctx.restore();
  }
  return {drawPerson,pet,make};
})();
