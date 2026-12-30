// 虛構的遊戲時間：每三分鐘探索時間為一晝夜。對話、關卡、選單暫停時間。
const islandClock=(()=>{
  const CYCLE_SECONDS=180;
  let hour=9,mode='auto';
  const stops=[
    {h:0,r:15,g:27,b:66,a:.66,light:1},{h:5,r:24,g:41,b:79,a:.56,light:.9},
    {h:6.5,r:237,g:155,b:91,a:.22,light:.32},{h:9,r:255,g:239,b:178,a:.015,light:0},
    {h:16,r:255,g:231,b:167,a:.03,light:0},{h:18,r:219,g:102,b:65,a:.28,light:.42},
    {h:20,r:18,g:31,b:78,a:.61,light:.94},{h:24,r:15,g:27,b:66,a:.66,light:1}
  ];
  const fixed={day:12,dusk:18,night:22};
  function setMode(m){mode=['auto','day','dusk','night'].includes(m)?m:'auto';}
  function update(dt,allowed){if(mode==='auto'&&allowed&&dt>0)hour=(hour+dt*24/CYCLE_SECONDS)%24;}
  function sample(){
    const h=mode==='auto'?hour:fixed[mode];
    const a=stops.findLast(s=>s.h<=h)||stops[0],b=stops.find(s=>s.h>h)||stops.at(-1),f=(h-a.h)/(b.h-a.h||1);
    const mix=k=>a[k]+(b[k]-a[k])*f;
    const label=h<5||h>=20?'夜晚':h<8?'清晨':h<17?'白天':'黃昏';
    const minutes=Math.floor(h*60)%1440,time=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
    return {hour:h,label,time,shade:`rgba(${Math.round(mix('r'))},${Math.round(mix('g'))},${Math.round(mix('b'))},${mix('a')})`,light:mix('light')};
  }
  function reset(){hour=9;}
  return {setMode,update,sample,reset,get mode(){return mode},CYCLE_SECONDS};
})();
