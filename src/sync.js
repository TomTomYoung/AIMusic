// DotEditor events are in project time. The transient is in clip time.
(()=>{
  const line=el('timeline'),sprite=el('sprite'),g=sprite.getContext('2d');
  let hits=[{ms:300,frame:5,type:'命中',name:'練習'}],picture,drag,run,cache;
  const hit=()=>hits[el('hits').selectedIndex],length=()=>clock(clip.duration);
  const mark=()=>Math.min(length(),Math.max(0,Number(el('strike').value)||0));
  function bounds(){
    const start=hit().ms-mark(),first=Math.min(0,start),last=Math.max(start+length(),hits.at(-1).ms+160,hit().ms+(24-(hit().frame||0))*40);
    return {start,first,last};
  }
  function paint(time){
    const frame=(hit().frame||0)+Math.floor((time-hit().ms)/40),flash=time>=hit().ms&&time<hit().ms+90;
    g.fillStyle=flash?'#ffcf76':'#091922';g.fillRect(0,0,168,168);g.imageSmoothingEnabled=false;
    if(picture&&frame>=0&&frame<24){
      const cols=Math.min(24,Math.max(1,Math.floor(Number(el('columns').value)||24)));
      const w=picture.width/cols,h=picture.height/Math.ceil(24/cols),s=168/Math.max(w,h);
      g.drawImage(picture,frame%cols*w,Math.floor(frame/cols)*h,w,h,84-w*s/2,84-h*s/2,w*s,h*s);
    }else if(!picture){
      g.fillStyle='#67c8bc';g.fillRect(102,63,32,44);
      g.fillStyle='#f07c6c';g.fillRect(78-Math.min(64,Math.abs(time-hit().ms)*.26),74,24,22);
      g.fillStyle=flash?'#23171a':'#fff';g.font='bold 18px system-ui';g.textAlign='center';g.fillText(flash?'命中':Math.round(time)+' ms',84,140);
    }
  }
  function drawSync(time=hit().ms){
    const {g,w,h}=surface(line),{start,first,last}=drag?.bounds||bounds(),scale=w/(last-first);
    const x=t=>(t-first)*scale,wide=Math.ceil(length()*scale);
    if(!cache||cache.buf!==clip||cache.width!==wide){
      cache=document.createElement('canvas');cache.width=wide;cache.height=h;cache.buf=clip;
      peaks(cache.getContext('2d'),clip,0,wide,40,h-63,'#65dac6');
    }
    g.drawImage(cache,x(start),0);g.font='13px system-ui';
    for(const row of hits){
      g.fillStyle=row===hit()?'#ffce82':'#7989a0';g.fillRect(x(row.ms),22,2,h-42);
    }
    g.fillStyle='#ffce82';g.fillText('命中 '+hit().ms+' ms',Math.max(3,Math.min(w-122,x(hit().ms)-12)),16);
    g.fillStyle='#99bddd';g.fillText(Math.round(first)+' ms',3,h-5);g.fillText(Math.round(last)+' ms',w-80,h-5);
    g.fillStyle='#f2929f';g.fillRect(x(start+mark())-2,25,5,12);
    if(run){g.fillStyle='#fff';g.fillRect(x(time),18,1,h-18)}
    paint(time);
    el('offset').value='音の開始 '+Number((hit().ms-mark()).toFixed(4))+' ms'+(hit().ms<mark()?'（演出より先に再生）':'');
    el('audioName').textContent=el('source').textContent;
  }
  function reset(){
    stop();drag=null;el('strike').max=length();el('strike').value=mark();drawSync();
  }
  function populate(){
    el('hits').replaceChildren(...hits.map((h,i)=>new Option((i+1)+' ／ '+(h.name||'命中')+' '+h.ms+' ms',i)));
    reset();
  }
  function peak(){
    let best=0,pos=0;
    for(let c=0;c<clip.numberOfChannels;c++){
      const d=clip.getChannelData(c);
      for(let i=0;i<d.length;i++)if(Math.abs(d[i])>best){best=Math.abs(d[i]);pos=i}
    }
    el('strike').value=clock(pos/clip.sampleRate);reset();
  }
  async function play(){
    reset();const serial=playing;ctx ||= new AudioContext();await ctx.resume();if(serial!==playing)return;
    const {start,first,last}=bounds(),node=ctx.createBufferSource(),baseTime=ctx.currentTime+.04;
    node.buffer=clip;node.connect(ctx.destination);run=node;
    node.start(baseTime+(start-first)/1000);
    el('preview').textContent='▶ 先頭へ';
    function tick(){
      if(run!==node)return;
      const time=first+1000*(ctx.currentTime-baseTime);
      if(time>=last)return stop();
      drawSync(time);requestAnimationFrame(tick);
    }tick();
  }
  document.addEventListener('wave-stop',()=>{
    if(run){run.stop();run.disconnect();run=null;el('preview').textContent='▶ 同期再生';drawSync()}
  });
  document.addEventListener('audio-edit',peak);
  line.onpointerdown=e=>{
    const resume=!!run;stop();line.setPointerCapture(e.pointerId);drag={bounds:bounds(),resume};line.onpointermove(e);
  };
  line.onpointermove=e=>{
    if(!drag)return;
    const {first,last,start}=drag.bounds;
    el('strike').value=Math.max(0,Math.min(length(),first+e.offsetX/line.clientWidth*(last-first)-start)).toFixed(2);
    drawSync();
  };
  line.onpointerup=line.onpointercancel=()=>{const resume=drag?.resume;reset();if(resume)play()};
  for(const [id,target] of [['json','events'],['picture','strip'],['audio','file']])el(id).onclick=()=>el(target).click();
  el('events').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    try{
      if(f.size>4000000)throw Error();
      const obj=JSON.parse(await f.text()),list=(obj.events||obj).filter(h=>h?.type==='命中');
      if(!list.length||list.length>2000||list.some(h=>!Number.isFinite(h.ms)||h.ms<0||h.ms>3600000||(h.frame!=null&&(!Number.isInteger(h.frame)||h.frame<0||h.frame>=24))))throw Error();
      hits=list.sort((a,b)=>a.ms-b.ms);populate();
      if(obj.format==='AIMusic-sync-1'){el('hits').selectedIndex=hits[obj.index]?Number(obj.index):0;el('strike').value=obj.strikeMs;reset()}
      el('syncMsg').textContent=f.name+' ／ 命中 '+hits.length+' 件。'+(obj.audio?'対応音源 '+obj.audio+' を別途開いてください。':'');
    }catch{el('syncMsg').textContent='命中と時刻 ms を含む events.json を選んでください。'}
  };
  el('strip').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    try{const next=await createImageBitmap(f);picture?.close();picture=next;reset();el('syncMsg').textContent=f.name+' ／ コマの列数を指定してください。'}
    catch{el('syncMsg').textContent='コマ絵が読めません。'}
  };
  el('clearStrip').onclick=()=>{picture?.close();picture=null;reset()};
  el('saveSync').onclick=()=>download(new Blob([JSON.stringify({format:'AIMusic-sync-1',events:hits,index:el('hits').selectedIndex,
    strikeMs:mark(),startMs:bounds().start,audio:el('source').textContent},null,2)],{type:'application/json'}),'sync.json');
  el('auto').onclick=peak;el('preview').onclick=play;el('halt').onclick=stop;
  el('hits').onchange=el('columns').onchange=el('strike').onchange=reset;
  populate();new ResizeObserver(()=>drawSync()).observe(line);
})();
