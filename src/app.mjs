import { RECORDED_INSTRUMENTS } from './recorded-samples.mjs';
import { createAgent } from './agent.mjs';
import { save } from './download.mjs';
import { blankProject,newTrack,validateProject,totalTicks,PPQ,INSTRUMENTS,MusicError } from './core.mjs';
import { compose } from './compose.mjs';
import { encodeWAV } from './audio.mjs';
const $=id=>document.getElementById(id),uid=prefix=>`${prefix}-${crypto.randomUUID()}`;
const STORAGE='aimusic.project.v1';let trackId=null,noteId=null,drag=null,dirty=false,worker=null,pendingReject=null;
let context=null,source=null,gain=null,playEpoch=0,playOffset=0,playDuration=0,playing=false,playLoop=false,frame=0,playToken=0;
const status=(message,error=false)=>{ $('status').textContent=message;$('status').classList.toggle('error',error); };
const fail=e=>status(`${e.code||'ERROR'}: ${e.message}`,true);
let initial=compose(),storageError=null;
try { const saved=localStorage.getItem(STORAGE);if(saved)initial=validateProject(JSON.parse(saved)); } catch(e){storageError=e;$('autosave').checked=false;}
function cancelRender(){if(worker){worker.terminate();worker=null;pendingReject?.(new MusicError('RENDER_CANCELLED','音声生成を中止しました'));pendingReject=null;}}
function workerRender(project,options) {
  cancelRender();return new Promise((resolve,reject)=>{
    pendingReject=reject;worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{worker.terminate();worker=null;pendingReject=null;data.error?reject(new MusicError(data.error.code,data.error.message)):resolve(data);};
    worker.onerror=()=>{worker?.terminate();worker=null;pendingReject=null;reject(new MusicError('WORKER_FAILED','音声Workerを読み込めません。HTTPで開いてください'));};
    worker.postMessage({id:1,project,options});
  });
}
const agent=createAgent({project:initial,renderer:workerRender,onChange:()=>{
  stop();cancelRender();drag=null;dirty=true;saveLocal();refresh();status('編集しました。再生し直すと音に反映されます。');
}});
window.musicAgent=agent;
const current=()=>{const s=agent.getState();return{projectId:s.projectId,expectedRevision:s.revision};};
const batch=(commands,ctx=current())=>agent.applyBatch({...ctx,operationId:uid('op'),commands});
const track=()=>agent.getProject().tracks.find(t=>t.id===trackId);
const note=()=>track()?.notes.find(n=>n.id===noteId);
function saveLocal(){if(!$('autosave').checked)return;try{localStorage.setItem(STORAGE,JSON.stringify(agent.getProject()));$('storageStatus').textContent='このブラウザへ保存済みです。GitHubへは送信していません。';}catch(e){$('storageStatus').textContent='ブラウザ保存に失敗しました。原稿JSONを書き出してください。';}}
const stem=()=>agent.getProject().id;
function stop(){playToken++;playing=false;if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}cancelAnimationFrame(frame);$('play').textContent='▶ 再生';drawRoll();}
const options=()=>({sampleRate:Number($('sampleRate').value),mode:$('renderMode').value});
function drawWave(pcm){const c=$('waveform'),x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.strokeStyle='#8bd3bb';x.beginPath();
  const step=Math.max(1,Math.floor(pcm.left.length/c.width));for(let j=0;j<c.width;j++){let max=0;for(let i=j*step;i<Math.min(pcm.left.length,(j+1)*step);i++)max=Math.max(max,Math.abs(pcm.left[i]),Math.abs(pcm.right[i]));x.moveTo(j,45-max*43);x.lineTo(j,45+max*43);}x.stroke();
  const r=pcm.report;$('audioReport').textContent=`${r.seconds.toFixed(2)}秒 · ${pcm.sampleRate.toLocaleString()} Hz · ${r.notes}音 · peak ${r.peak.toFixed(3)} · RMS ${r.rms.toFixed(3)} · limiter ${r.limiterGain.toFixed(3)}${r.silent?' · 無音です':''}`;
}
async function play(){
  stop();const token=playToken;
  context??=new AudioContext();gain??=context.createGain();gain.gain.value=Number($('monitor').value);gain.disconnect();gain.connect(context.destination);
  await context.resume();checkAudio();status('音声を生成しています…');
  const pcm=await agent.render({...options(),mode:$('loop').checked?'loop':'tail'});if(token!==playToken)return;
  drawWave(pcm);const b=context.createBuffer(2,pcm.left.length,pcm.sampleRate);b.copyToChannel(pcm.left,0);b.copyToChannel(pcm.right,1);
  source=context.createBufferSource();source.buffer=b;playLoop=$('loop').checked;source.loop=playLoop;source.connect(gain);
  playDuration=b.duration;playOffset=0;playEpoch=context.currentTime+.025;source.start(playEpoch);playing=true;$('play').textContent='▶ 再生中';
  source.onended=()=>{playing=false;$('play').textContent='▶ 再生';cancelAnimationFrame(frame);drawRoll();};
  const tick=()=>{if(!playing)return;const seconds=Math.max(0,context.currentTime-playEpoch)+playOffset;const pos=playLoop?seconds%playDuration:Math.min(seconds,playDuration);$('clock').textContent=`${clock(pos)} / ${clock(playDuration)}`;drawRoll(pos);frame=requestAnimationFrame(tick);};tick();status('再生中です。音が大きい場合は試聴音量を下げてください。');
}
function checkAudio(){if(context.state!=='running')throw new MusicError('AUDIO_SUSPENDED','ブラウザが再生を許可していません。再生ボタンをもう一度押してください');}
const clock=seconds=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
const pitchName=p=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12]+(Math.floor(p/12)-1);
function updateInstrumentHint() {
  const id = $('instrument').value;
  const {drum} = INSTRUMENTS[id];
  const samples = RECORDED_INSTRUMENTS[id];
  const hint = $('instrumentHint');
  if (drum) {
    hint.textContent = '固定の打楽器です。' + pitchName(drum) + '（MIDI ' + drum + '）の行で鳴らせます。';
  } else if (samples) {
    const roots = [...new Set(samples.takes.map(take => take.root))];
    hint.textContent = '原速の鍵盤　' + roots.map(n => pitchName(n) + '（' + n + '）').join('、');
  } else {
    hint.textContent = '';
  }
}

function refresh(){
  const p=agent.getProject(),s=agent.getState();if(!p.tracks.some(t=>t.id===trackId)){trackId=p.tracks[0]?.id??null;noteId=null;}
  $('title').value=p.title;$('tempo').value=p.tempo;$('meter').value=p.beatsPerBar;$('bars').value=p.bars;$('master').value=p.master;
  $('viewBar').max=p.bars;$('viewBar').value=Math.min(p.bars,Math.max(1,Number($('viewBar').value)||1));$('revision').textContent=`REV ${s.revision}`;
  $('undo').disabled=!s.canUndo;$('redo').disabled=!s.canRedo;$('clock').textContent=`00:00 / ${clock(s.seconds)}`;
  $('trackList').replaceChildren(...p.tracks.map(t=>{
    const card=document.createElement('div');card.className='track'+(t.id===trackId?' selected':'');
    const main=document.createElement('button');main.className='track-main';const name=document.createElement('b'),sub=document.createElement('small');name.textContent=t.name;sub.textContent=`${INSTRUMENTS[t.instrument].name} · ${t.notes.length} notes`;main.append(name,sub);
    main.onclick=()=>{trackId=t.id;noteId=null;drag=null;if(!INSTRUMENTS[t.instrument].drum && $('range').value==='24')$('range').value='48';refresh();};
    const actions=document.createElement('div');actions.className='track-actions';for(const [key,label]of[['mute','M'],['solo','S']]){const btn=document.createElement('button');btn.textContent=label;btn.classList.toggle('active',t[key]);btn.setAttribute('aria-label',`${t.name} ${key}`);btn.setAttribute('aria-pressed',String(t[key]));btn.onclick=()=>attempt(()=>batch([{type:'track.update',trackId:t.id,changes:{[key]:!t[key]}}]));actions.append(btn);}card.append(main,actions);return card;
  }));
  const t=track();$('rollTitle').textContent=t?.name??'トラックを追加してください';$('noteCount').textContent=`${t?.notes.length??0} NOTES`;
  for(const[k,v]of Object.entries({trackName:t?.name??'',instrument:t?.instrument??'pluck',volume:t?.volume??.55,pan:t?.pan??0}))$(k).value=v;
  for(const k of['applyTrack','removeTrack'])$(k).disabled=!t;
  const drum = INSTRUMENTS[t?.instrument]?.drum;
  if (drum && (drum < Number($('range').value) || drum >= Number($('range').value) + 36)) {
    $('range').value = drum < 60 ? '24' : '48';
  }
  updateInstrumentHint();
  updateInspector();drawRoll();
}
function updateInspector(){const n=note();$('selectedNote').textContent=n?`${pitchName(n.pitch)} · ${n.id}`:'音符を選んでください。';for(const[k,v]of Object.entries({pitch:n?.pitch??60,velocity:n?.velocity??96,start:(n?.start??0)/PPQ,duration:(n?.duration??240)/PPQ}))$(k).value=v;for(const k of['applyNote','deleteNote','duplicateNote'])$(k).disabled=!n;}
const canvas=$('pianoRoll'),WIDTH=1050,HEIGHT=468,LEFT=62,TOP=30,ROW=12;
function geometry(){const p=agent.getProject(),start=(Number($('viewBar').value)-1)*p.beatsPerBar*PPQ;return{p,start,span:4*p.beatsPerBar*PPQ,low:Number($('range').value),snap:Number($('snap').value)};}
function drawRoll(seconds=null){
  const x=canvas.getContext('2d'),g=geometry(),t=track();x.clearRect(0,0,WIDTH,HEIGHT);x.fillStyle='#101a25';x.fillRect(0,0,WIDTH,HEIGHT);
  const drum = INSTRUMENTS[t?.instrument]?.drum;
  for (let r = 0; r < 36; r++) {
    const pitch = g.low + 35 - r, y = TOP + r * ROW;
    const black = [1,3,6,8,10].includes(pitch % 12);
    x.fillStyle = pitch === drum ? '#284a46' : black ? '#141e2a' : '#1b2835';
    x.fillRect(LEFT, y, WIDTH - LEFT, ROW);
    x.fillStyle = black ? '#101722' : '#273545';
    x.fillRect(0, y, LEFT, ROW);
    if (pitch % 12 === 0 || pitch === drum) {
      x.fillStyle = pitch === drum ? '#95efd4' : '#b2c0ce';
      x.font = '10px monospace';
      x.fillText(pitch === drum ? pitchName(pitch) + ' ' + pitch : pitchName(pitch), 5, y + 10);
    }
    x.strokeStyle = '#2b3948';
    x.beginPath();
    x.moveTo(LEFT, y + .5);
    x.lineTo(WIDTH, y + .5);
    x.stroke();
  }
  for(let tick=0;tick<=g.span;tick+=g.snap){const at=LEFT+tick/g.span*(WIDTH-LEFT),bar=tick%(g.p.beatsPerBar*PPQ)===0;x.strokeStyle=bar?'#536679':tick%PPQ===0?'#374b5c':'#243343';x.beginPath();x.moveTo(at+.5,TOP);x.lineTo(at+.5,HEIGHT);x.stroke();if(bar){x.fillStyle='#afc3d2';x.font='11px monospace';x.fillText(String(Math.floor((g.start+tick)/(g.p.beatsPerBar*PPQ))+1),at+5,19);}}
  const past=LEFT+(totalTicks(g.p)-g.start)/g.span*(WIDTH-LEFT);if(past<WIDTH){x.fillStyle='#0c111dcc';x.fillRect(Math.max(LEFT,past),TOP,WIDTH,HEIGHT);}
  const draw=n=>{const y=TOP+(g.low+35-n.pitch)*ROW,at=LEFT+(n.start-g.start)/g.span*(WIDTH-LEFT),w=n.duration/g.span*(WIDTH-LEFT);if(y<TOP||y>=TOP+36*ROW||at+w<LEFT||at>WIDTH)return;x.save();x.beginPath();x.rect(LEFT,TOP,WIDTH-LEFT,HEIGHT-TOP);x.clip();x.fillStyle=n.id===noteId?'#efb772':'#73bca9';x.globalAlpha=(drag&&n.id===noteId)?0.7:0.48+n.velocity/254;x.fillRect(at+1,y+1,Math.max(2,w-2),ROW-2);x.fillStyle='#14222c';x.globalAlpha=1;if(w>30){x.font='9px monospace';x.fillText(pitchName(n.pitch),at+4,y+9);}x.restore();};
  for(const n of t?.notes??[])if(!drag||n.id!==drag.note.id)draw(n);if(drag)draw(drag.note);
  if(seconds!==null){const tick=seconds*g.p.tempo/60*PPQ,at=LEFT+(tick-g.start)/g.span*(WIDTH-LEFT);if(at>=LEFT&&at<=WIDTH){x.strokeStyle='#efb772';x.lineWidth=2;x.beginPath();x.moveTo(at,0);x.lineTo(at,HEIGHT);x.stroke();x.lineWidth=1;}}
}
function point(e){const r=canvas.getBoundingClientRect(),g=geometry(),x=(e.clientX-r.left)*WIDTH/r.width,y=(e.clientY-r.top)*HEIGHT/r.height;return{...g,x,y,tick:g.start+(x-LEFT)/(WIDTH-LEFT)*g.span,pitch:g.low+35-Math.floor((y-TOP)/ROW)};}
function hit(p){return [...(track()?.notes??[])].reverse().find(n=>p.pitch===n.pitch&&p.tick>=n.start&&p.tick<n.start+n.duration);}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!track())return;const p=point(e);if(p.x<LEFT||p.y<TOP||p.y>=TOP+36*ROW||p.tick>=totalTicks(p.p))return;
  canvas.focus();const old=hit(p),drum=INSTRUMENTS[track().instrument].drum;
  if(!old&&drum&&p.pitch!==drum){status(`この打楽器は音高${drum}の行に描いてください。`);return;}
  if(p.pitch<21||p.pitch>108)return;
  const start=Math.max(0,Math.floor(p.tick/p.snap)*p.snap),n=old?{...old}:{id:uid('n'),pitch:p.pitch,start,duration:Math.min(p.snap,totalTicks(p.p)-start),velocity:96};
  noteId=n.id;drag={note:n,old:old?{...old}:null,mode:old?(old.start+old.duration-p.tick<p.span*7/(WIDTH-LEFT)?'resize':'move'):'add',origin:p,ctx:current(),trackId};
  canvas.setPointerCapture(e.pointerId);updateInspector();drawRoll();
});
canvas.addEventListener('pointermove',e=>{
  if(!drag)return;const p=point(e),{note:n,old,origin,mode}=drag;
  if(mode==='move'){n.start=Math.max(0,Math.min(totalTicks(p.p)-n.duration,old.start+Math.round((p.tick-origin.tick)/p.snap)*p.snap));n.pitch=INSTRUMENTS[track().instrument].drum||Math.max(21,Math.min(108,old.pitch+p.pitch-origin.pitch));}
  else n.duration=Math.max(1,Math.min(totalTicks(p.p)-n.start,Math.max(p.snap,Math.ceil((p.tick-n.start)/p.snap)*p.snap)));
  drawRoll();
});
canvas.addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);attempt(()=>{
  if(d.old&&JSON.stringify(d.old)===JSON.stringify(d.note)){updateInspector();drawRoll();return;}
  const {id,...changes}=d.note;batch([d.old?{type:'note.update',trackId:d.trackId,noteId:id,changes}:{type:'notes.add',trackId:d.trackId,notes:[d.note]}],d.ctx);
});drawRoll();updateInspector();});
for(const type of['pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null;drawRoll();});
canvas.addEventListener('contextmenu',e=>{e.preventDefault();const n=hit(point(e));if(n)attempt(()=>batch([{type:'notes.remove',trackId,noteIds:[n.id]}]));});
async function attempt(f){try{await f();}catch(e){fail(e);}}
const bind=(name,f)=>$(name).addEventListener('click',()=>attempt(f));
const instrumentGroups = new Map();
for (const [id, instrument] of Object.entries(INSTRUMENTS)) {
  const family = instrument.family ?? (RECORDED_INSTRUMENTS[id] ? '鐘・鍵盤・リズムの実録' : '合成音');
  if (!instrumentGroups.has(family)) {
    const group = document.createElement('optgroup');
    group.label = family;
    $('instrument').append(group);
    instrumentGroups.set(family, group);
  }
  instrumentGroups.get(family).append(new Option(instrument.name, id));
}
$('instrument').onchange = updateInstrumentHint;
bind('play',play);bind('stop',()=>{stop();cancelRender();status('停止しました。');});$('monitor').oninput=()=>{if(gain)gain.gain.value=Number($('monitor').value);};$('loop').onchange=()=>{stop();};
bind('applyScore',()=>batch([{type:'project.update',changes:{title:$('title').value,tempo:Number($('tempo').value),beatsPerBar:Number($('meter').value),bars:Number($('bars').value),master:Number($('master').value)}}]));
bind('addTrack',()=>{const t=newTrack(uid('track'),`トラック ${agent.getProject().tracks.length+1}`);batch([{type:'track.add',track:t}]);trackId=t.id;noteId=null;refresh();});
bind('applyTrack',()=>batch([{type:'track.update',trackId,changes:{name:$('trackName').value,instrument:$('instrument').value,volume:Number($('volume').value),pan:Number($('pan').value)}}]));
bind('removeTrack',()=>{if(confirm('このトラックと音符を削除しますか？ Undoで戻せます。'))batch([{type:'track.remove',trackId}]);});
bind('applyNote',()=>batch([{type:'note.update',trackId,noteId,changes:{pitch:Number($('pitch').value),velocity:Number($('velocity').value),start:Math.round(Number($('start').value)*PPQ),duration:Math.round(Number($('duration').value)*PPQ)}}]));
const deleteNote=()=>{if(note())batch([{type:'notes.remove',trackId,noteIds:[noteId]}]);};bind('deleteNote',deleteNote);
bind('duplicateNote',()=>{const n=note();if(n)batch([{type:'notes.add',trackId,notes:[{...n,id:uid('n'),start:n.start+n.duration}]}]);});
bind('undo',()=>agent.undo(current()));bind('redo',()=>agent.redo(current()));
for(const key of['range','snap','viewBar'])$(key).onchange=()=>{drag=null;if(key==='viewBar'){const max=agent.getProject().bars;$('viewBar').value=Math.min(max,Math.max(1,Math.trunc(Number($('viewBar').value))||1));}drawRoll();};
document.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();attempt(()=>e.shiftKey?agent.redo(current()):agent.undo(current()));}else if(e.key==='Delete'&&e.target===canvas){e.preventDefault();attempt(deleteNote);}});
function replace(p){if(dirty&&!confirm('現在の曲を置き換えますか？必要なら原稿JSONを書き出してから進めてください。'))return;agent.replaceProject({...current(),replace:true,project:p});noteId=null;trackId=null;refresh();}
bind('generate',()=>replace(compose({theme:$('theme').value,seed:Number($('seed').value),bars:Number($('genBars').value)})));
bind('newSong',()=>{const p=blankProject(uid('song'));p.tracks=[newTrack('melody')];replace(p);});
$('autosave').onchange=()=>{saveLocal();if(!$('autosave').checked)$('storageStatus').textContent='自動保存は停止中です。保存済み原稿は削除していません。';};
bind('saveProject',()=>{save(JSON.stringify(agent.getProject(),null,2),`${stem()}.music.json`,'application/json');dirty=false;status('原稿JSONを書き出しました。');});
$('openProject').onchange=()=>attempt(async()=>{const file=$('openProject').files[0];if(!file)return;if(file.size>2000000)throw new MusicError('RESOURCE_LIMIT','JSONは2MBまでです');const p=JSON.parse(await file.text());replace(validateProject(p));$('openProject').value='';});
bind('saveMidi',()=>{save(agent.exportMIDI().bytes,`${stem()}.mid`,'audio/midi');status('MIDIを書き出しました。再生音は読み込み先の音源によって変わります。');});
bind('saveWav',async()=>{status('WAV用の音声を生成しています…');const pcm=await agent.render(options());drawWave(pcm);save(encodeWAV(pcm),`${stem()}-${pcm.report.mode}.wav`,'audio/wav');status('WAVを書き出しました。');});
bind('analyze',async()=>{status('音声を検証しています…');const pcm=await agent.render(options());drawWave(pcm);$('agentResult').textContent=JSON.stringify(pcm.report,null,2);status('音声の生成・数値検査が完了しました。');});
bind('showProject',()=>{$('jsonConsole').value=JSON.stringify(agent.getProject(),null,2);});
bind('showBatch',()=>{$('jsonConsole').value=JSON.stringify({...current(),operationId:uid('op'),commands:[{type:'project.update',changes:{tempo:112}}]},null,2);});
bind('runJson',()=>{const raw=$('jsonConsole').value;if(raw.length>2000000)throw new MusicError('RESOURCE_LIMIT','JSONは2MBまでです');const input=JSON.parse(raw);let result;
  if(input.format==='aimusic-project'){replace(input);result=agent.getState();}
  else if(input.format==='aimusic-job'){if(dirty&&!confirm('ジョブの原稿で現在の曲を置き換えますか？'))return;result=agent.runJob({...current(),replace:true,job:input});}
  else result=agent.applyBatch(input);$('agentResult').textContent=JSON.stringify(result,null,2);
});
bind('saveJob',()=>save(JSON.stringify({format:'aimusic-job',version:1,project:agent.getProject(),batches:[],render:options()},null,2),`${stem()}.job.json`,'application/json'));
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});window.addEventListener('pagehide',()=>{stop();cancelRender();context?.close();});
refresh();if(storageError)status('保存済みデータを読み込めませんでした。元データを保護するため自動保存を停止しています。',true);else status('準備できました。再生ボタンで曲を試聴できます。');
