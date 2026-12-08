import {bindPreview} from './se-preview.mjs';
import {encodeWAV} from './audio.mjs';
import {save} from './download.mjs';
import {decodeReference, limits, readRecipe, renderSE, sourceHash, timing} from './se.mjs';

const $ = id => document.getElementById(id);
const canvas = $('timeline'), endMs = 840;
let reference, adopted, baseline, edited, rendered, selectedHandle;
const report = text => { $('message').textContent = text; };

const stop = bindPreview(letter => letter === 'A' ? renderSE(reference, baseline) : rendered, report);

async function asset(path) {
  const response = await fetch(new URL('../examples/se/'+path, import.meta.url));
  if (!response.ok) throw Error(path+' を読み込めませんでした。');
  return response;
}

function draw() {
  if (!rendered) return;
  const {width, height} = canvas.getBoundingClientRect(), scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  const x = ms => ms/endMs*width;
  g.font = '12px system-ui';
  for (let ms=0; ms<endMs; ms+=100) {
    g.fillStyle='#425161'; g.fillRect(x(ms),18,1,59);
    g.fillStyle='#c2cfdb'; g.fillText(ms+'',x(ms)+3,14);
  }
  const framesPerPixel = endMs*rendered.sampleRate/(1000*width);
  const offset = Math.round(timing.lead*rendered.sampleRate/1000);
  g.fillStyle='#8bd3bb';
  for(let px=0; px<width; px++){
    let peak=0;
    const first=offset+Math.floor(px*framesPerPixel);
    const last=Math.min(rendered.left.length,offset+Math.ceil((px+1)*framesPerPixel));
    for(let i=first;i<last;i++) peak=Math.max(peak,Math.abs(rendered.left[i]),Math.abs(rendered.right[i]));
    if(peak) g.fillRect(px,49-26*peak,1,Math.max(1,52*peak));
  }
  const before=[0,62,119,172];
  g.fillStyle='#dbe6ee';
  before.forEach((ms,i)=>g.fillText(i===0?'ズ':'バ',x(ms)+1,90));
  function handle(ms,y,label,color) {
    const pos=x(ms);
    g.fillStyle=color; g.fillRect(pos-1,74,2,y-74); g.fillRect(pos-4,y-4,8,8);
    g.fillText(label,Math.min(width-g.measureText(label).width-4,pos+7),y+4);
  }
  handle(timing.fourth+edited.fourthDurationMs,115,'四打目の終わり','#8bd3bb');
  handle(edited.impactAtMs,148,'ドンッ','#efb772');
}

function update(recipe) {
  stop();
  edited = readRecipe(recipe);
  rendered = renderSE(reference, edited);
  for (const key of Object.keys(limits)) $(key).value = edited[key];
  const gap = edited.impactAtMs - timing.fourth - edited.fourthDurationMs;
  const timingText = gap < 0 ? '四打目との重なり '+(-gap)+' ms' : '四打目からの間 '+gap+' ms';
  const peakText = rendered.peak>1 ? '上限を超えたサンプルがあります。音量を下げてください。' :
      'ピーク '+(20*Math.log10(rendered.peak)).toFixed(1)+' dBFS';
  $('metrics').textContent = timingText+' ／ '+peakText;
  draw();
}
for (const key of Object.keys(limits)) {
  const input=$(key);
  input.addEventListener('input',()=>{
    if (!input.value || !input.validity.valid) return;
    update({...edited, [key]:input.valueAsNumber});
    report('編集版 B を更新しました。');
  });
  input.addEventListener('change',()=>{input.value=edited[key];});
}
function pointer(event) {
  const rect=canvas.getBoundingClientRect();
  return {ms:(event.clientX-rect.left)*endMs/rect.width,y:event.clientY-rect.top};
}
canvas.addEventListener('pointerdown',event=>{
  if(!edited) return;
  const {ms,y}=pointer(event);
  if(y<93) return;
  const isFourth=y<132;
  const pos=isFourth ? timing.fourth+edited.fourthDurationMs : edited.impactAtMs;
  const dx=(ms-pos)*canvas.clientWidth/endMs;
  if(dx < -18 || dx > (isFourth ? 100 : 55)) return;
  selectedHandle={key:isFourth?'fourthDurationMs':'impactAtMs',start:ms,initial:pos-(isFourth?timing.fourth:0)};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(!selectedHandle) return;
  const {key,start,initial}=selectedHandle, [min,max]=limits[key];
  update({...edited,[key]:Math.max(min,Math.min(max,Math.round(initial+pointer(event).ms-start)))});
  report('編集版 B を更新しました。');
});
canvas.addEventListener('lostpointercapture',()=>{selectedHandle=null;});
new ResizeObserver(draw).observe(canvas);

$('saveJson').onclick=()=>save(JSON.stringify(edited,null,2)+'\n','critical-edit.se.json','application/json');
$('saveWav').onclick=()=>save(encodeWAV(rendered),'critical-edit.wav','audio/wav');
const imports={A:0,B:0};
function setBaseline(recipe,name){
  stop(); baseline=recipe; $('baseline').textContent='比較元 A　'+name;
}
for(const target of ['A','B']) {
  const input=$('open'+target);
  input.onchange=async()=>{
    const file=input.files[0], id=++imports[target];
    input.value='';
    if(!file)return;
    try{
      if(file.size>65536)throw Error('原稿が大きすぎます。');
      const recipe=readRecipe(JSON.parse(await file.text()));
      if(id!==imports[target])return;
      if(target==='A')setBaseline(recipe,file.name);
      else update(recipe);
      report(target+' に原稿を開きました。');
    }catch(error){if(id===imports[target])report('読込失敗　'+error.message);}
  };
}
$('resetA').onclick=()=>{imports.A++;setBaseline(adopted,'ADV 採用第4版');report('比較元を戻しました。');};
try {
  const [bytes,json]=await Promise.all([asset('critical-v4.wav').then(r=>r.arrayBuffer()),asset('critical-v4.json').then(r=>r.json())]);
  if(crypto.subtle){
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
    if(digest!==sourceHash)throw Error('採用版WAVの照合に失敗しました。');
  }
  reference=decodeReference(bytes); adopted=readRecipe(json);
  setBaseline(adopted,'ADV 採用第4版'); update(adopted);
  for(const id of ['editControls','listenControls','fileControls'])$(id).disabled=false;
  report('採用第4版を A と B に読み込みました。');
} catch(error){report(error.message);}
