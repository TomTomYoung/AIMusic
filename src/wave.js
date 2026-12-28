'use strict';
const el=id=>document.getElementById(id);
const inform=(text,error=false)=>{el('msg').textContent=text;el('msg').classList.toggle('error',error)};
let original,clip,edit,playback,ctx,token=0,playing=0,anchor=null;
const past=[],future=[];
const clock=(seconds)=>Number((seconds*1000).toFixed(4));
function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function encode(audio,start,end){
  const count=audio.numberOfChannels,size=(end-start)*count*2;
  const bytes=new ArrayBuffer(44+size),v=new DataView(bytes);
  const txt=(n,t)=>[...t].forEach((c,i)=>v.setUint8(n+i,c.charCodeAt(0)));
  const u=(n,x)=>v.setUint32(n,x,true),s=(n,x)=>v.setUint16(n,x,true);
  txt(0,'RIFF');u(4,size+36);txt(8,'WAVEfmt ');u(16,16);s(20,1);s(22,count);
  u(24,audio.sampleRate);u(28,audio.sampleRate*count*2);s(32,count*2);s(34,16);txt(36,'data');u(40,size);
  for(let j=0;j<count;j++){
    const data=audio.getChannelData(j);
    for(let i=start;i<end;i++)v.setInt16(44+((i-start)*count+j)*2,Math.max(-32768,Math.min(32767,Math.round(data[i]*32768))),true);
  }
  return new Blob([bytes],{type:'audio/wav'});
}
async function loadWave(file){
  const id=++token;
  if(!file)return;
  try{
    if(file.size>128*1024*1024)throw Error('128 MiB 以下のWAVを選んでください。');
    const bytes=await file.arrayBuffer(),v=new DataView(bytes);
    if(bytes.byteLength<44||v.getUint32(0)!==0x52494646||v.getUint32(8)!==0x57415645)throw Error('RIFF形式のWAVを選んでください。');
    let rate=0;
    for(let i=12;i+16<=bytes.byteLength;i+=8+v.getUint32(i+4,true)+(v.getUint32(i+4,true)%2)){
      if(v.getUint32(i)===0x666d7420){rate=v.getUint32(i+12,true);break}
    }
    if(rate<8000||rate>96000)throw Error('8～96 kHz のWAVを選んでください。');
    const audio=await new OfflineAudioContext(1,1,rate).decodeAudioData(bytes);
    if(audio.numberOfChannels>2)throw Error('モノラルまたはステレオの素材を選んでください。');
    if(id===token)setSource(audio,file.name);
  }catch(e){if(id===token)inform('読込失敗。'+e.message,true)}
}
function setSource(buffer,name){
  stop();original=buffer;el('source').textContent=name;
  past.length=future.length=0;
  edit={start:0,end:buffer.length,fades:[],a:0,b:buffer.length};
  render();inform('波形をドラッグ、または開始と終了を入力してください。');
}
function change(fn){
  past.push(structuredClone(edit));if(past.length>60)past.shift();future.length=0;fn();render();
}
function restore(from,to){
  if(!from.length)return;
  to.push(edit);edit=from.pop();render();
}
function render(){
  stop();
  const {start,end,fades}=edit;
  clip=new AudioBuffer({numberOfChannels:original.numberOfChannels,length:end-start,sampleRate:original.sampleRate});
  for(let c=0;c<clip.numberOfChannels;c++){
    const out=clip.getChannelData(c);out.set(original.getChannelData(c).subarray(start,end));
    for(const f of fades){
      for(let i=Math.max(f.a,start);i<Math.min(f.b,end);i++){
        if(i-f.a<f.left)out[i-start]*=(i-f.a)/Math.max(1,f.left-1);
        if(f.b-1-i<f.right)out[i-start]*=(f.b-1-i)/Math.max(1,f.right-1);
      }
    }
  }
  el('info').textContent=clip.sampleRate+' Hz ／ '+clip.numberOfChannels+' ch ／ '+clock(clip.duration)+' ms';
  el('undo').disabled=!past.length;el('redo').disabled=!future.length;
  range(edit.a,edit.b);document.dispatchEvent(new Event('audio-edit'));
}
function range(a,b){
  stop();
  edit.a=Math.max(0,Math.min(clip.length-1,Math.round(a)));
  edit.b=Math.max(edit.a+1,Math.min(clip.length,Math.round(b)));
  for(const k of ['a','b'])el(k).value=clock(edit[k]/clip.sampleRate);
  el('duration').value=clock((edit.b-edit.a)/clip.sampleRate)+' ms';
  draw();
}
function surface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=devicePixelRatio||1;
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  const g=canvas.getContext('2d');g.scale(d,d);
  return {g,w,h};
}
function peaks(g,buf,x,width,y,h,color){
  g.fillStyle=color;
  for(let c=0;c<buf.numberOfChannels;c++){
    const samples=buf.getChannelData(c),scale=h/(2*buf.numberOfChannels),mid=y+scale*(1+2*c);
    for(let p=0;p<width;p++){
      const a=Math.floor(p*buf.length/width),b=Math.min(buf.length,Math.ceil((p+1)*buf.length/width));
      let lo=0,hi=0;
      for(let i=a;i<b;i++){lo=Math.min(lo,samples[i]);hi=Math.max(hi,samples[i])}
      g.fillRect(x+p,mid-hi*scale,1,Math.max(1,(hi-lo)*scale));
    }
  }
}
let base=document.createElement('canvas');
function draw(){
  if(!clip)return;
  const {g,w,h}=surface(el('wave'));
  if(base.width!==el('wave').width||base.height!==el('wave').height||base.buffer!==clip){
    base.width=el('wave').width;base.height=el('wave').height;base.buffer=clip;
    const b=base.getContext('2d');b.scale(devicePixelRatio,devicePixelRatio);
    peaks(b,clip,0,w,24,h-28,'#6fdcca');
  }
  const x=edit.a*w/clip.length,r=edit.b*w/clip.length;
  g.fillStyle='#264766';g.fillRect(x,0,r-x,h);
  g.drawImage(base,0,0,w,h);g.fillStyle='#ffce82';
  g.fillRect(x,0,2,h);g.fillRect(r-2,0,2,h);
  g.font='12px system-ui';g.fillStyle='#c7d4e5';
  for(let i=0;i<5;i++)g.fillText(Math.round(i*clip.duration*200)+' ms',w*i/5+4,16);
}
function stop(){
  ++playing;
  if(playback){playback.onended=null;playback.stop();playback.disconnect();playback=null}
  el('play').textContent='▶ 選択を再生';
  document.dispatchEvent(new Event('wave-stop'));
}
async function listen(){
  stop();const serial=playing;ctx ||=new AudioContext();await ctx.resume();if(serial!==playing)return;
  const p=playback=ctx.createBufferSource(),a=edit.a/clip.sampleRate,b=edit.b/clip.sampleRate;
  p.buffer=clip;p.connect(ctx.destination);p.loop=el('loop').checked;p.loopStart=a;p.loopEnd=b;
  const t=ctx.currentTime;
  p.onended=()=>{if(playback===p){playback=null;p.disconnect();el('play').textContent='▶ 選択を再生';draw()}};
  if(p.loop)p.start(0,a);else p.start(0,a,b-a);
  el('play').textContent='再生中 ／ 先頭へ';
  function tick(){
    if(playback!==p)return;
    draw();const canvas=el('wave'),g=canvas.getContext('2d');
    g.fillStyle='#fff';g.fillRect((a+(ctx.currentTime-t)%(b-a))*canvas.clientWidth/clip.duration,0,2,canvas.clientHeight);
    requestAnimationFrame(tick);
  }tick();
}
el('open').onclick=()=>el('file').click();
el('file').onchange=e=>{loadWave(e.target.files[0]);e.target.value=''};
document.ondragover=e=>e.preventDefault();
document.ondrop=e=>{e.preventDefault();loadWave(e.dataTransfer.files[0])};
const wave=el('wave'),pos=e=>clip.length*e.offsetX/wave.clientWidth;
wave.onpointerdown=e=>{wave.setPointerCapture(e.pointerId);anchor=pos(e)};
wave.onpointermove=e=>{if(anchor!==null)range(Math.min(anchor,pos(e)),Math.max(anchor,pos(e)))};
wave.onpointerup=e=>{wave.onpointermove(e);anchor=null};wave.onpointercancel=()=>anchor=null;
for(const k of ['a','b'])el(k).onchange=()=>{
  const a=el('a').valueAsNumber,b=el('b').valueAsNumber;
  if(!(a>=0&&a<b&&b<=clock(clip.duration))){inform('開始と終了を音の長さの範囲で指定してください。',true);range(edit.a,edit.b);return}
  range(a*clip.sampleRate/1000,b*clip.sampleRate/1000);inform('範囲を変更しました。')
};
el('all').onclick=()=>range(0,clip.length);
el('play').onclick=listen;el('stop').onclick=()=>{stop();draw()};
el('loop').onchange=()=>{if(playback)listen()};
el('undo').onclick=()=>restore(past,future);el('redo').onclick=()=>restore(future,past);
el('reset').onclick=()=>change(()=>edit={start:0,end:original.length,fades:[],a:0,b:original.length});
el('trim').onclick=()=>change(()=>{edit.end=edit.start+edit.b;edit.start+=edit.a;edit.b-=edit.a;edit.a=0});
el('fade').onclick=()=>{
  const left=Math.round(el('fi').valueAsNumber*clip.sampleRate/1000),right=Math.round(el('fo').valueAsNumber*clip.sampleRate/1000);
  if(!(left>=0&&right>=0&&left+right>0&&left+right<=edit.b-edit.a))return inform('フェードの合計を選択範囲内にしてください。',true);
  change(()=>edit.fades.push({a:edit.start+edit.a,b:edit.start+edit.b,left,right}));
  inform('選択範囲にフェードを適用しました。')
};
el('export').onclick=()=>download(encode(clip,edit.a,edit.b),el('source').textContent.replace(/\.wav$/i,'')+'-edit.wav');
new ResizeObserver(draw).observe(wave);
const sample=new AudioBuffer({length:48000,sampleRate:48000,numberOfChannels:1});
for(let i=0;i<48000;i++){
  const t=i/48000-.08;
  if(t>=0)sample.getChannelData(0)[i]=.55*Math.sin(2800*t)*Math.exp(-11*t);
}
setSource(sample,'練習用の打音.wav');

// Only an editor launched for a battle can return a selected region.
(() => {
  const embedded = window.BATTLE_EMBED === true && window.parent !== window;
  const host = embedded ? window.parent : window.opener;
  if (!embedded && (!host || !/^https?:$/.test(location.protocol) || !new URLSearchParams(location.search).has('battle'))) return;
  const origin = embedded ? host.origin : location.origin;
  const target = origin === 'null' ? '*' : origin;
  const button = document.createElement('button');
  button.id = 'battleReturn';
  button.className = 'primary';
  button.textContent = '選択を演出へ戻す';
  button.disabled = true;
  el('open').before(button);
  button.onclick = async () => {
    if (host.closed) return inform('演出スタジオが閉じています。WAV 保存を使ってください。', true);
    stop();
    const bytes = new Uint8Array(await encode(clip, edit.a, edit.b).arrayBuffer());
    host.postMessage({type:'battle-wave', bytes}, target, [bytes.buffer]);
  };
  addEventListener('message', async e => {
    if (e.source !== host || e.origin !== origin) return;
    if (e.data?.type === 'battle-ok') inform('演出スタジオへ反映しました。');
    if (e.data?.type !== 'battle-load' || !button.disabled) return;
    const before = original;
    await loadWave(new File([e.data.text], 'battle.wav', {type:'audio/wav'}));
    if (original !== before) button.disabled = false;
  });
  host.postMessage({type:'battle-ready'}, target);
})();
