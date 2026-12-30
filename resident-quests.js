// 原創居民支線：五位居民、五件委託、可重開的任務手冊與進度存檔。
// 所有故事與居民皆為遊戲內虛構設計。
const residentQuests=(()=>{
  const residents=[
    {id:'rong',name:'阿榮',role:'便當店老闆',area:'中央商店街',x:575,y:532,profile:{shirtColor:'#b9654f',hairColor:'#5b4840',pantsColor:'#586c6d',hasHat:true,hatColor:'#e4c38c',kind:'worker'}},
    {id:'qing',name:'小晴',role:'車站站務員',area:'車站外步道',x:600,y:372,profile:{shirtColor:'#557d90',hairColor:'#3b414d',pantsColor:'#43556a',hasHat:true,hatColor:'#637d88',kind:'worker'}},
    {id:'hai',name:'阿海',role:'海岸志工',area:'海灘東側',x:878,y:842,profile:{shirtColor:'#699d85',hairColor:'#5b4439',pantsColor:'#677b72',hasHat:true,hatColor:'#d9b970',hasBackpack:true}},
    {id:'cen',name:'小岑',role:'音樂祭籌備員',area:'音樂祭外步道',x:498,y:708,profile:{shirtColor:'#b1769e',hairColor:'#544556',pantsColor:'#596579',hasHat:false,kind:'musician'}},
    {id:'ming',name:'明叔',role:'燈塔巡守員',area:'燈塔前山路',x:1174,y:671,profile:{shirtColor:'#a59067',hairColor:'#a9a59a',pantsColor:'#4b6771',hasHat:true,hatColor:'#668983',hasBackpack:true}}
  ].map(n=>({...n,kind:'resident'}));
  const quests=[
    {id:'lunch',owner:'rong',title:'一份暖心便當',intro:'小晴今天在車站值班，還沒空來拿便當。可以幫我把這份便當送過去嗎？',after:'便當送到了！車站有了熱騰騰的午餐，多謝你替街坊跑這一趟。',reward:'暖心便當紀念章',icon:'▣',steps:[{id:'lunch-deliver',resident:'qing',name:'把便當交給小晴',text:'咦，是阿榮的便當！太好了，謝謝你。麻煩幫我跟他說一聲我收到了。',button:'交付便當'}]},
    {id:'ticket',owner:'qing',title:'消失的紀念車票',intro:'我整理車站的小展覽時，不見了一張紀念車票。早上經過中央廣場，能替我看看嗎？',after:'就是這張！我會把它放回小展覽，讓旅客看見我們的鐵道回憶。',reward:'鐵道回憶紀念章',icon:'▤',steps:[{id:'ticket-pick',x:790,y:495,name:'紀念車票',area:'中央廣場',item:'ticket',text:'找到一張印著島嶼圖案的舊車票。',button:'拾起車票'}]},
    {id:'coast',owner:'hai',title:'一起守護海岸',intro:'海灘有三件被風吹散的小垃圾：紙杯、空瓶和包裝紙。能幫我撿起來，讓沙灘乾乾淨淨嗎？',after:'三件垃圾都收好了！謝謝你一起照顧這片海岸，讓下一位旅人也能享受美麗的沙灘。',reward:'海岸守護紀念章',icon:'✿',steps:[
      {id:'coast-cup',x:538,y:847,name:'紙杯',area:'西側沙灘',item:'cup',text:'沙上有一個空紙杯。',button:'拾起紙杯'},
      {id:'coast-bottle',x:835,y:852,name:'空瓶',area:'中央沙灘',item:'bottle',text:'找到被風吹來的空瓶。',button:'拾起空瓶'},
      {id:'coast-paper',x:1067,y:834,name:'包裝紙',area:'東側沙灘',item:'paper',text:'沙灘上還有一張包裝紙。',button:'拾起包裝紙'}]},
    {id:'poster',owner:'cen',title:'找回海風海報',intro:'音樂祭的宣傳海報不見了！我記得搬物資時經過商店街西側，可不可以幫忙找找？',after:'太好了！海報找回來了，今晚的音樂祭就能順利準備。這枚紀念章送給你。',reward:'海風旋律紀念章',icon:'♫',steps:[{id:'poster-pick',x:390,y:529,name:'音樂祭海報',area:'商店街西側',item:'poster',text:'找到一卷綁著緞帶的音樂祭海報！',button:'拾起海報'}]},
    {id:'watch',owner:'ming',title:'島嶼巡查筆記',intro:'我正在整理今天的海岸巡查紀錄。請到碼頭和東側山路的觀察點，記下看見的風景，再回來分享。',after:'你記下了碼頭與山路的風景！島上的每個角落都值得好好認識，感謝你完成巡查筆記。',reward:'海風巡守紀念章',icon:'✦',steps:[
      {id:'watch-pier',x:153,y:851,name:'碼頭觀察點',area:'西南碼頭',item:'observe',text:'木棧道旁聽見海浪，港口的景色已記錄在筆記中。',button:'記錄碼頭'},
      {id:'watch-hill',x:1080,y:601,name:'山路觀察點',area:'島嶼東側山路',item:'observe',text:'沿著山路望向湛藍海面，把這幅風景寫進筆記。',button:'記錄山路'}]}
  ];
  const byResident=id=>residents.find(n=>n.id===id),byQuest=id=>quests.find(q=>q.id===id);
  const state={};let root=null,ui={},previousFocus=null,page=null;
  const statusText={new:'尚未接受',active:'進行中',ready:'待回報',done:'已完成'};
  function restore(raw={}){
    for(const q of quests){const data=raw?.[q.id],validIds=q.steps.map(s=>s.id),collected=Array.isArray(data?.collected)?[...new Set(data.collected.filter(id=>validIds.includes(id)))]:[];
      let status=['new','active','ready','done'].includes(data?.status)?data.status:'new';
      if(status==='new')collected.length=0;
      else if(status==='done'&&collected.length!==validIds.length)status='active';
      if(status!=='new'&&status!=='done')status=collected.length===validIds.length?'ready':'active';
      state[q.id]={status,collected};
    }
  }
  restore();
  function snapshot(){return Object.fromEntries(quests.map(q=>[q.id,{status:state[q.id].status,collected:[...state[q.id].collected]}]));}
  function count(){return quests.filter(q=>state[q.id].status==='done').length;}
  function accepted(){return quests.filter(q=>state[q.id].status!=='new').length;}
  function changed(){gameUI.recordQuestChange();refreshWorldHUD();}
  function accept(id){const st=state[id];if(!st||st.status!=='new')return false;st.status='active';changed();return true;}
  function collect(id,stepId){const st=state[id],q=byQuest(id);if(!q||st.status!=='active'||!q.steps.some(s=>s.id===stepId)||st.collected.includes(stepId))return false;
    st.collected.push(stepId);if(st.collected.length===q.steps.length)st.status='ready';changed();return true;
  }
  function finish(id){const st=state[id],q=byQuest(id);if(!q||st.status!=='ready')return false;st.status='done';changed();showActionToast('✦ 獲得「'+q.reward+'」！');return true;}
  function reset(){restore();if(page)close();}
  function stepPoint(s,q){return s.resident?byResident(s.resident):{...s,kind:'task',questId:q.id};}
  function getTargets(){
    const people=residents.map(n=>{
      const st=state[quests.find(q=>q.owner===n.id).id];
      const delivery=quests.some(q=>state[q.id].status==='active'&&q.steps.some(s=>s.resident===n.id&&!state[q.id].collected.includes(s.id)));
      return {...n,marker:delivery?'◆':{new:'!',active:'…',ready:'?',done:'✓'}[st.status],status:st.status};
    });
    const objects=quests.flatMap(q=>state[q.id].status==='active'?q.steps.filter(s=>!s.resident&&!state[q.id].collected.includes(s.id)).map(s=>({...s,kind:'task',questId:q.id,marker:'◆'})):[]);
    return [...people,...objects];
  }
  function targetForQuest(q){
    const st=state[q.id];
    if(st.status==='done')return null;
    return st.status==='active'?stepPoint(q.steps.find(s=>!st.collected.includes(s.id)),q):byResident(q.owner);
  }
  function objective(q){
    const st=state[q.id],owner=byResident(q.owner);
    if(st.status==='new')return '找'+owner.name+'（'+owner.area+'）接受委託';
    if(st.status==='done')return q.reward+' 已收藏';
    if(st.status==='ready')return '向'+owner.name+'回報';
    return q.steps.filter(s=>!st.collected.includes(s.id)).map(s=>s.name+'（'+(s.resident?byResident(s.resident).area:s.area)+'）').join('、');
  }
  function mount(){
    root=document.createElement('section');root.id='resident-modal';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-hidden','true');root.setAttribute('aria-labelledby','resident-title');
    root.innerHTML=`<div class="resident-card pixel-panel"><header class="resident-header"><div><span id="resident-kicker">島嶼居民</span><h2 id="resident-title">居民對話</h2></div><button id="resident-close" type="button" aria-label="關閉">×</button></header><div id="resident-content"></div><footer id="resident-actions"></footer></div>`;
    document.body.appendChild(root);ui={kicker:document.getElementById('resident-kicker'),title:document.getElementById('resident-title'),content:document.getElementById('resident-content'),actions:document.getElementById('resident-actions'),close:document.getElementById('resident-close')};
    ui.close.addEventListener('click',close);
    root.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const list=[...root.querySelectorAll('button:not([disabled])')];if(!list.length)return;const i=list.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();list.at(-1).focus()}else if(!e.shiftKey&&(i<0||i===list.length-1)){e.preventDefault();list[0].focus()}});
  }
  function open(which,title,kicker){
    if(!root||(!page&&!canExploreWorld()))return false;
    if(!page)previousFocus=document.activeElement;
    clearWorldInput(true);page=which;root.classList.add('is-open');root.setAttribute('aria-hidden','false');ui.title.textContent=title;ui.kicker.textContent=kicker;
    ui.content.replaceChildren();ui.actions.replaceChildren();ui.close.focus({preventScroll:true});return true;
  }
  function close(){
    if(!page)return false;page=null;root.classList.remove('is-open');root.setAttribute('aria-hidden','true');clearWorldInput(true);
    if(previousFocus&&document.contains(previousFocus))previousFocus.focus({preventScroll:true});previousFocus=null;return true;
  }
  function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!=null)el.textContent=text;return el;}
  function button(text,action,primary=false){const el=node('button','resident-btn'+(primary?' primary':''),text);el.type='button';el.addEventListener('click',action);return el;}
  function speech(n,lines){
    const row=node('div','resident-speech');const portrait=document.createElement('canvas');portrait.width=88;portrait.height=100;portrait.className='resident-portrait';portrait.setAttribute('aria-label',n.name+'像素角色');
    pixelArt.drawPerson(portrait.getContext('2d'),44,94,n.profile,'down',0,2.7,false);row.appendChild(portrait);
    const bubble=node('div','resident-bubble');for(const line of lines)bubble.appendChild(node('p','',line));row.appendChild(bubble);ui.content.appendChild(row);
  }
  function questDialogue(n,extra){
    if(!open('dialog',n.name+'｜'+n.role,n.area))return;
    const q=quests.find(q=>q.owner===n.id),st=state[q.id];
    const messages={new:q.intro,active:'還在找嗎？'+objective(q)+'。慢慢來，沿著道路走就好。',ready:'你把委託做完了嗎？讓我看看！',done:q.after};
    speech(n,[...(extra?[extra]:[]),messages[st.status]]);
    ui.content.appendChild(node('div','resident-quest-line',q.title+' · '+statusText[st.status]+' · '+st.collected.length+'/'+q.steps.length));
    if(st.status==='new')ui.actions.appendChild(button('接受委託',()=>{if(accept(q.id))showActionToast('已接受「'+q.title+'」');close()},true));
    if(st.status==='ready')ui.actions.appendChild(button('回報並領取紀念章',()=>{if(finish(q.id))questDialogue(n,'任務完成！已收藏 '+q.reward+'。')},true));
    for(const other of quests.filter(a=>state[a.id].status==='active')){
      for(const step of other.steps.filter(s=>s.resident===n.id&&!state[other.id].collected.includes(s.id))){
        ui.content.appendChild(node('div','resident-quest-line','支線：'+other.title+' · '+step.name));
        ui.actions.appendChild(button(step.button,()=>{if(collect(other.id,step.id))questDialogue(n,step.text+'（回找'+byResident(other.owner).name+'）')},true));
      }
    }
    ui.actions.appendChild(button(st.status==='new'?'稍後再來':'結束對話',close));
  }
  function objectDialogue(target){
    const q=byQuest(target.questId),step=q?.steps.find(s=>s.id===target.id);
    if(!q||!step||state[q.id].status!=='active'||state[q.id].collected.includes(step.id)||!open('dialog',step.name,q.title))return;
    ui.content.appendChild(node('p','resident-object-text',step.text));ui.content.appendChild(node('p','resident-quest-line','目前進度 '+state[q.id].collected.length+'/'+q.steps.length));
    ui.actions.appendChild(button(step.button,()=>{if(collect(q.id,step.id)){showActionToast(state[q.id].status==='ready'?'委託目標完成！回找'+byResident(q.owner).name:step.button+'成功');close()}},true));
    ui.actions.appendChild(button('稍後再來',close));
  }
  function interact(target){
    if(!target||Math.hypot(pixelWorld.player.x-target.x,pixelWorld.player.y-target.y)>(target.kind==='resident'?42:32))return false;
    if(target.kind==='resident')questDialogue(byResident(target.id));
    else objectDialogue(target);
    return true;
  }
  function journal(){
    if(!open('journal','居民委託手冊','完成 '+count()+' / '+quests.length+' 件'))return false;
    const list=node('div','resident-list');
    for(const q of quests){
      const st=state[q.id],card=node('article','resident-task '+st.status),head=node('div','resident-task-head');
      head.appendChild(node('span','resident-task-icon',q.icon));const info=node('div','resident-task-info');info.appendChild(node('h3','',q.title));info.appendChild(node('small','',byResident(q.owner).name+' · '+byResident(q.owner).area));head.appendChild(info);head.appendChild(node('span','resident-status '+st.status,statusText[st.status]));card.appendChild(head);
      card.appendChild(node('p','resident-objective',objective(q)));
      const progress=node('div','resident-task-progress');progress.appendChild(node('span','','目標 '+st.collected.length+'/'+q.steps.length));
      if(st.status==='done')progress.appendChild(node('span','resident-reward','✦ '+q.reward));
      else progress.appendChild(button('前往目標',()=>{const t=targetForQuest(q);close();if(t)pixelWorld.approachTarget(t)},false));
      card.appendChild(progress);list.appendChild(card);
    }
    ui.content.appendChild(list);ui.actions.appendChild(button('返回島嶼',close,true));return true;
  }
  return {residents,quests,getTargets,byResident,objective,targetForQuest,restore,snapshot,count,accepted,reset,mount,interact,journal,close,accept,collect,finish,get isOpen(){return page!==null}};
})();
