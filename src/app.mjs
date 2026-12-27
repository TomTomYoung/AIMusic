import { RECORDED_INSTRUMENTS } from './recorded-samples.mjs';
import { createAgent } from './agent.mjs';
import { save } from './download.mjs';
import { blankProject,newTrack,validateProject,totalTicks,PPQ,INSTRUMENTS,MusicError } from './core.mjs';
import { compose } from './compose.mjs';
import {studyFromURL} from './study.mjs';
import {pitchName, visibleBars, fitPitch, playbackFrames, paintRoll} from './roll.mjs';
import { encodeWAV, renderProjectPCM } from './audio.mjs';
const $=id=>document.getElementById(id),uid=prefix=>`${prefix}-${crypto.randomUUID()}`;
const STORAGE='aimusic.project.v1';let trackId=null,noteId=null,drag=null,dirty=false,worker=null,pendingReject=null;
let context=null,source=null,gain=null,playEpoch=0,playOffset=0,playDuration=0,playing=false,playLoop=false,frame=0,playToken=0;
const status=(message,error=false)=>{ $('status').textContent=message;$('status').classList.toggle('error',error); };
const fail=e=>status(`${e.code||'ERROR'}: ${e.message}`,true);
const published = location.pathname.includes('/apps/AIMusic/');
$('resources').hidden = published;
$('published').hidden = !published;
let nodeScore=null;
if(new URLSearchParams(location.search).get('from')==='nodes'){
  try{nodeScore=validateProject(JSON.parse(sessionStorage.getItem('aimusic.fromNodes')));}catch{}
}
const study = nodeScore || studyFromURL(location.search);
let initial = study || compose(), storageError=null;
if (study) {
  $('autosave').checked = false;
  $('storageStatus').textContent = nodeScore?'ノードから開いた楽譜です。音響処理は含みません。自動保存は停止中です。':'聴き比べ用の曲です。保存中の曲を保護するため自動保存は停止中です。';
} else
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
  score=agent.getProject();
  stop();cancelRender();drag=null;dirty=true;
  $('waveform').getContext('2d').clearRect(0,0,1000,90);
  $('audioReport').textContent='変更後の曲を再生すると波形と音量を表示します。';
  saveLocal();refresh();status('編集しました。再生し直すと音に反映されます。');
}});
window.musicAgent=agent;
const current=()=>{const s=agent.getState();return{projectId:s.projectId,expectedRevision:s.revision};};
const batch=(commands,ctx=current())=>agent.applyBatch({...ctx,operationId:uid('op'),commands});
const track=()=>score.tracks.find(t=>t.id===trackId);
const note=()=>track()?.notes.find(n=>n.id===noteId);
function saveLocal(){if(!$('autosave').checked)return;try{localStorage.setItem(STORAGE,JSON.stringify(agent.getProject()));$('storageStatus').textContent='このブラウザへ保存済みです。GitHubへは送信していません。';}catch(e){$('storageStatus').textContent='ブラウザ保存に失敗しました。原稿JSONを書き出してください。';}}
const stem=()=>agent.getProject().id;
let preview = null, previewToken = 0;
function stopPreview() {
  previewToken++;
  if (preview) { preview.stop(); preview.disconnect(); preview = null; }
}
function stop() {
  playToken++;
  playing = false;
  stopPreview();
  if (source) {
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }
  cancelAnimationFrame(frame);
  $('play').textContent = '▶ 再生';
  $('listen').textContent = '区間再生';
  $('clock').textContent = '00:00 / '+clock(agent.getState().seconds);
  highlightBar(0);
  drawRoll();
}
async function activateAudio() {
  if (!context || context.state === 'closed') {
    context = new AudioContext();
    gain = context.createGain();
    gain.connect(context.destination);
  }
  gain.gain.value = Number($('monitor').value);
  await context.resume();
  checkAudio();
}
function bufferSource(pcm, [first, end] = [0, pcm.left.length]) {
  const buffer = context.createBuffer(2, end-first, pcm.sampleRate);
  buffer.copyToChannel(pcm.left.subarray(first,end),0);
  buffer.copyToChannel(pcm.right.subarray(first,end),1);
  const node = context.createBufferSource();
  node.buffer = buffer;
  node.connect(gain);
  return node;
}
async function audition(pitch, velocity) {
  const t = track();
  if (!t || playing) return;
  stopPreview();
  const token = previewToken;
  await activateAudio();
  if (token !== previewToken) return;
  const p = blankProject('preview');
  p.bars = 1;
  p.master = score.master;
  p.tracks = [{...t, solo:false, mute:false, notes:[{id:'key',pitch,start:0,duration:270,velocity}]}];
  const pcm = await renderProjectPCM(p,{sampleRate:22050,mode:'tail'});
  if (token !== previewToken || playing) return;
  preview = bufferSource(pcm);
  preview.onended = () => { if (token === previewToken) preview = null; };
  preview.start();
  status(INSTRUMENTS[t.instrument].name+' · '+pitchName(pitch)+' · 強さ '+velocity+' の試聴');
}

const options=()=>({sampleRate:Number($('sampleRate').value),mode:$('renderMode').value});
function drawWave(pcm){const c=$('waveform'),x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.strokeStyle='#8bd3bb';x.beginPath();
  const step=Math.max(1,Math.floor(pcm.left.length/c.width));for(let j=0;j<c.width;j++){let max=0;for(let i=j*step;i<Math.min(pcm.left.length,(j+1)*step);i++)max=Math.max(max,Math.abs(pcm.left[i]),Math.abs(pcm.right[i]));x.moveTo(j,45-max*43);x.lineTo(j,45+max*43);}x.stroke();
  const r=pcm.report;$('audioReport').textContent=`${r.seconds.toFixed(2)}秒 · ${pcm.sampleRate.toLocaleString()} Hz · ${r.notes}音 · peak ${r.peak.toFixed(3)} · RMS ${r.rms.toFixed(3)} · limiter ${r.limiterGain.toFixed(3)}${r.silent?' · 無音です':''}`;
}
async function play(section = false) {
  stop();
  const token = playToken;
  const region = section ? geometry() : null;
  playLoop = $('loop').checked;
  await activateAudio();
  if (token !== playToken) return;
  status('音声を生成しています…');
  const pcm = await agent.render({...options(),mode:playLoop || section ? 'loop' : 'tail'});
  if (token !== playToken) return;
  stopPreview();
  drawWave(pcm);
  const bounds = region ? playbackFrames(score,region,pcm.sampleRate) : undefined;
  source = bufferSource(pcm, bounds);
  source.loop = playLoop;
  playDuration = source.buffer.duration;
  playOffset = region ? region.start/PPQ*60/score.tempo : 0;
  playEpoch = context.currentTime+.025;
  source.start(playEpoch);
  playing = true;
  $(section?'listen':'play').textContent = section ? '区間再生中' : '▶ 再生中';
  source.onended = () => { stop(); status('再生が終わりました。'); };
  const tick = () => {
    if (!playing) return;
    const elapsed = Math.max(0,context.currentTime-playEpoch);
    const pos = playLoop ? elapsed%playDuration : Math.min(elapsed,playDuration);
    $('clock').textContent = clock(pos)+' / '+clock(playDuration);
    const seconds = pos+playOffset;
    const bar = Math.min(score.bars,1+Math.floor(seconds*score.tempo/60/score.beatsPerBar));
    const g = geometry();
    if (!drag && !region && (bar<g.bar || bar>=g.bar+g.bars)) {
      const size = Number($('pageSize').value);
      setPage(1+Math.floor((bar-1)/size)*size);
    }
    highlightBar(bar);
    drawRoll(seconds);
    frame = requestAnimationFrame(tick);
  };
  tick();
  status(region ? '第'+region.bar+'〜'+(region.bar+region.bars-1)+'小節を試聴中です。書き出しは全曲です。' : '全曲を再生中です。');
}

function checkAudio(){if(context.state!=='running')throw new MusicError('AUDIO_SUSPENDED','ブラウザが再生を許可していません。再生ボタンをもう一度押してください');}
const clock=seconds=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;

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
    main.onclick=()=>selectTrack(t.id);
    const actions=document.createElement('div');actions.className='track-actions';for(const [key,label]of[['mute','M'],['solo','S']]){const btn=document.createElement('button');btn.textContent=label;btn.classList.toggle('active',t[key]);btn.setAttribute('aria-label',`${t.name} ${key}`);btn.setAttribute('aria-pressed',String(t[key]));btn.onclick=()=>attempt(()=>batch([{type:'track.update',trackId:t.id,changes:{[key]:!t[key]}}]));actions.append(btn);}card.append(main,actions);return card;
  }));
  const t=track();$('rollTitle').textContent=t?.name??'トラックを追加してください';$('noteCount').textContent=`${t?.notes.length??0} NOTES`;
  for(const[k,v]of Object.entries({trackName:t?.name??'',instrument:t?.instrument??'pluck',volume:t?.volume??.55,pan:t?.pan??0}))$(k).value=v;
  for(const k of['applyTrack','removeTrack'])$(k).disabled=!t;
  updateInstrumentHint();
  updateView();updateInspector();drawRoll();
}
function updateInspector(){
  const n=note();
  $('erase').disabled=!n;
  $('selection').textContent=n ? pitchName(n.pitch)+' · 強さ '+n.velocity : '';
  $('selectedNote').textContent=n?`${pitchName(n.pitch)} · 強さ ${n.velocity} · ${n.duration/PPQ}拍`:'音符を選んでください。';for(const[k,v]of Object.entries({pitch:n?.pitch??60,velocity:n?.velocity??96,start:(n?.start??0)/PPQ,duration:(n?.duration??240)/PPQ}))$(k).value=v;for(const k of['applyNote','deleteNote','duplicateNote'])$(k).disabled=!n;}
const canvas = $('pianoRoll');
const compact = matchMedia('(max-width:720px)');
let score = initial, activeTrack = null, lastBar = 0;
let width, height, left, rows, row;
const top = 26;
function geometry() {
  return {p:score, width, height, left, top, rows, row,
    ...visibleBars(score,Number($('viewBar').value),Number($('pageSize').value)),
    low:Number($('range').value), snap:Number($('snap').value)};
}
function drawRoll(seconds=null) {
  paintRoll(canvas, geometry(), track(), noteId, drag, seconds);
}
function point(e) {
  const r=canvas.getBoundingClientRect(), g=geometry();
  const x=(e.clientX-r.left)*width/r.width, y=(e.clientY-r.top)*height/r.height;
  return {...g,x,y,tick:g.start+(x-left)/(width-left)*g.span,
    pitch:g.low+rows-1-Math.floor((y-top)/row)};
}
function resize() {
  width = Math.max(1,Math.round(canvas.getBoundingClientRect().width));
  height = top + rows*row;
  const ratio = Math.min(3,window.devicePixelRatio || 1);
  canvas.width = Math.round(width*ratio);
  canvas.height = Math.round(height*ratio);
  canvas.style.height = height+'px';
  drag = null;
  drawRoll();
}
function layout() {
  const small = compact.matches;
  left = small ? 39 : 48;
  const pitches = track()?.notes.map(n=>n.pitch) ?? [];
  const span = pitches.length ? Math.max(...pitches)-Math.min(...pitches)+1 : 0;
  rows = small ? Math.max(17, Math.min(25,span)) : 25;
  row = small ? Math.min(19,Math.floor(360/rows)) : 16;
  if (activeTrack===null) $('pageSize').value = small ? '1' : '2';
  const options = [];
  for (let i=21; i<=109-rows; i++) {
    options.push(new Option(pitchName(i)+'–'+pitchName(i+rows-1),i));
  }
  $('range').replaceChildren(...options);
  $('range').value = fitPitch(track(),rows);
  resize();
}
function highlightBar(number) {
  if (number===lastBar) return;
  const buttons = $('timeline').children;
  buttons[lastBar-1]?.classList.remove('current');
  buttons[number-1]?.classList.add('current');
  lastBar = number;
}
function setPage(first) {
  const g = visibleBars(score,first,Number($('pageSize').value));
  $('viewBar').value = g.bar;
  $('previous').disabled = g.bar===1;
  $('next').disabled = g.bar+g.bars>score.bars;
  for (const [i,b] of Array.from($('timeline').children).entries()) {
    b.setAttribute('aria-pressed',String(i+1>=g.bar && i+1<g.bar+g.bars));
  }
}
function navigate(first) {
  stop();
  drag = null;
  setPage(first);
  drawRoll();
  status('表示中の小節だけを聴くには「区間再生」を押します。');
}
function selectTrack(id) {
  stopPreview();
  trackId = id;
  noteId = null;
  drag = null;
  refresh();
}
function updateView() {
  const t = track();
  const key = [score.id,trackId,t?.instrument].join('/');
  if (key!==activeTrack) { layout(); }
  activeTrack = key;
  $('song').textContent = score.title;
  $('summary').textContent = score.tempo+' BPM · '+score.beatsPerBar+'/4 · '+score.bars+'小節';
  $('barCount').textContent = '/ '+score.bars+'小節';
  $('trackSelect').replaceChildren(...score.tracks.map(t=>new Option(t.name,t.id)));
  $('trackSelect').value = trackId;
  for (const key of ['mute','solo']) {
    $(key).disabled = !t;
    $(key).setAttribute('aria-pressed',String(!!t?.[key]));
  }
  const timeline = $('timeline');
  timeline.style.setProperty('--bars',Math.min(score.bars,compact.matches ? 8 : 16));
  if (timeline.children.length!==score.bars) {
    lastBar = 0;
    timeline.replaceChildren(...Array.from({length:score.bars},(_,i)=>{
      const b = document.createElement('button');
      b.textContent = i+1;
      b.setAttribute('aria-label','第'+(i+1)+'小節から表示');
      b.onclick = () => navigate(i+1);
      return b;
    }));
  }
  setPage(Number($('viewBar').value));
}
$('trackSelect').onchange = e => selectTrack(e.target.value);
for (const key of ['mute','solo']) {
  $(key).onclick = () => attempt(()=>batch([{type:'track.update',trackId,changes:{[key]:!track()[key]}}]));
}
$('previous').onclick = () => navigate(geometry().bar-Number($('pageSize').value));
$('next').onclick = () => navigate(geometry().bar+geometry().bars);
compact.onchange = () => { stop(); activeTrack=null; updateView(); };
new ResizeObserver(resize).observe(canvas);

function hit(p){return [...(track()?.notes??[])].reverse().find(n=>p.pitch===n.pitch&&p.tick>=n.start&&p.tick<n.start+n.duration);}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!track()||drag)return;
  const p=point(e);
  if(p.y<top||p.y>=height||p.tick>=totalTicks(p.p))return;
  const drum=INSTRUMENTS[track().instrument].drum;
  if(p.x<left){
    if(!drum || p.pitch===drum) attempt(()=>audition(p.pitch,96));
    return;
  }
  canvas.focus({preventScroll:true});
  const old=hit(p);
  if(!old&&drum&&p.pitch!==drum){status(`この打楽器は音高${drum}の行に描いてください。`);return;}
  if(p.pitch<21||p.pitch>108)return;
  const start=Math.max(0,Math.floor(p.tick/p.snap)*p.snap),n=old?{...old}:{id:uid('n'),pitch:p.pitch,start,duration:Math.min(p.snap,totalTicks(p.p)-start),velocity:96};
  noteId=n.id;drag={note:n,old:old?{...old}:null,mode:old?(old.start+old.duration-p.tick<p.span*7/(width-left)?'resize':'move'):'add',pointer:e.pointerId,origin:p,ctx:current(),trackId};
  canvas.setPointerCapture(e.pointerId);updateInspector();drawRoll();
});
canvas.addEventListener('pointermove',e=>{
  if(drag?.pointer!==e.pointerId)return;const p=point(e),{note:n,old,origin,mode}=drag;
  if(Math.hypot(p.x-origin.x,p.y-origin.y)<4){if(old)Object.assign(n,old);drawRoll();return;}
  if(mode==='move'){n.start=Math.max(0,Math.min(totalTicks(p.p)-n.duration,old.start+Math.round((p.tick-origin.tick)/p.snap)*p.snap));n.pitch=INSTRUMENTS[track().instrument].drum||Math.max(21,Math.min(108,old.pitch+p.pitch-origin.pitch));}
  else n.duration=Math.max(1,Math.min(totalTicks(p.p)-n.start,Math.max(p.snap,Math.ceil((p.tick-n.start)/p.snap)*p.snap)));
  drawRoll();
});
canvas.addEventListener('pointerup',e=>{if(drag?.pointer!==e.pointerId)return;const d=drag;drag=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);attempt(()=>{
  if(d.old&&JSON.stringify(d.old)===JSON.stringify(d.note))return audition(d.note.pitch,d.note.velocity);
  const {id,...changes}=d.note;batch([d.old?{type:'note.update',trackId:d.trackId,noteId:id,changes}:{type:'notes.add',trackId:d.trackId,notes:[d.note]}],d.ctx);
  return audition(d.note.pitch,d.note.velocity);
});drawRoll();updateInspector();});
for(const type of['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(drag?.pointer===e.pointerId){drag=null;drawRoll();updateInspector();}});
canvas.addEventListener('contextmenu',e=>{e.preventDefault();const p=point(e);if(p.x<left || p.y<top)return;const n=hit(p);if(n)attempt(()=>batch([{type:'notes.remove',trackId,noteIds:[n.id]}]));});
async function attempt(f){try{await f();}catch(e){if(e.code!=='RENDER_CANCELLED')fail(e);}}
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
bind('play',()=>play());bind('listen',()=>play(true));bind('stop',()=>{stop();cancelRender();status('停止しました。');});$('monitor').oninput=()=>{if(gain)gain.gain.value=Number($('monitor').value);};$('loop').onchange=()=>{stop();};
bind('applyScore',()=>batch([{type:'project.update',changes:{title:$('title').value,tempo:Number($('tempo').value),beatsPerBar:Number($('meter').value),bars:Number($('bars').value),master:Number($('master').value)}}]));
bind('addTrack',()=>{const t=newTrack(uid('track'),`トラック ${agent.getProject().tracks.length+1}`);batch([{type:'track.add',track:t}]);trackId=t.id;noteId=null;refresh();});
bind('applyTrack',()=>batch([{type:'track.update',trackId,changes:{name:$('trackName').value,instrument:$('instrument').value,volume:Number($('volume').value),pan:Number($('pan').value)}}]));
bind('removeTrack',()=>{if(confirm('このトラックと音符を削除しますか？ Undoで戻せます。'))batch([{type:'track.remove',trackId}]);});
bind('applyNote',()=>batch([{type:'note.update',trackId,noteId,changes:{pitch:Number($('pitch').value),velocity:Number($('velocity').value),start:Math.round(Number($('start').value)*PPQ),duration:Math.round(Number($('duration').value)*PPQ)}}]));
const deleteNote=()=>{if(note())batch([{type:'notes.remove',trackId,noteIds:[noteId]}]);};bind('deleteNote',deleteNote);bind('erase',deleteNote);
bind('duplicateNote',()=>{const n=note();if(n)batch([{type:'notes.add',trackId,notes:[{...n,id:uid('n'),start:n.start+n.duration}]}]);});
bind('undo',()=>agent.undo(current()));bind('redo',()=>agent.redo(current()));
for(const key of ['range','snap']) $(key).onchange=()=>{drag=null;drawRoll();};
for(const key of ['viewBar','pageSize']) $(key).onchange=()=>navigate(Number($('viewBar').value));
document.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();attempt(()=>e.shiftKey?agent.redo(current()):agent.undo(current()));}else if(e.key==='Delete'&&e.target===canvas){e.preventDefault();attempt(deleteNote);}});
function replace(p){if(dirty&&!confirm('現在の曲を置き換えますか？必要なら原稿JSONを書き出してから進めてください。'))return;agent.replaceProject({...current(),replace:true,project:p});noteId=null;trackId=null;activeTrack=null;setPage(1);refresh();}
bind('generate',()=>replace(compose({theme:$('theme').value,seed:Number($('seed').value),bars:Number($('genBars').value)})));
bind('newSong',()=>{const p=blankProject(uid('song'));p.tracks=[newTrack('melody')];replace(p);});
$('autosave').onchange=()=>{
  if ((study || storageError) && $('autosave').checked &&
      !confirm('この曲でブラウザの保存済み原稿を上書きしますか？')) {
    $('autosave').checked=false;
    return;
  }
  saveLocal();if(!$('autosave').checked)$('storageStatus').textContent='自動保存は停止中です。保存済み原稿は削除していません。';};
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
refresh();
if(nodeScore)status('ノードから演奏情報を開きました。自動保存は停止中です。');
else if(study)status('「雨あがり」強さ '+study.tracks[0].notes[0].velocity+' · 試作用のため自動保存は停止中です。');
else if(storageError)status('保存済みデータを読み込めませんでした。元データを保護するため自動保存を停止しています。',true);else status('準備できました。再生ボタンで曲を試聴できます。');
