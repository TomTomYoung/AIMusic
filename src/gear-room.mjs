import {gearPCM,mixGear} from './gear-mix.mjs';
import {encodeWAV} from './audio.mjs';

const audioPath = key => './assets/'+key;
async function getAsset(path) {
  const response = await fetch(audioPath(path));
  if (!response.ok) throw Error('ファイルを読み込めません。');
  return path.endsWith('.json') ? response.json() : response.arrayBuffer();
}

const $ = id => document.getElementById(id);
const sounds = new Map(), samples = new Map();
const monitor = new Audio();
let active, request = 0, volume = .55, muted = false;
function stop() {
  request++;
  if (active) {
    active.pause();
    if (active.readyState) active.currentTime=0;
    active=null;
  }
}
function clear() {
  stop();
  for (const id of ['wav','recipe']) {
    const a = $(id);
    if (a.hasAttribute('href')) URL.revokeObjectURL(a.href);
    a.removeAttribute('href');
    a.hidden=true;
  }
  $('status').textContent='再生すると、音と再生成用の設定を保存できます。';
}
function attach(id, data, name, type) {
  const a = $(id);
  a.href=URL.createObjectURL(new Blob([data],{type}));
  a.download=name;
  a.hidden=false;
}
function addSource({id,name,group,folder,credit}) {
  const article = $('clip').content.firstElementChild.cloneNode(true);
  const audio=article.querySelector('audio'), link=article.querySelector('a');
  const path=folder+'/'+id+'.wav';
  sounds.set(id,{name,group,article,audio,path});
  article.querySelector('h3').textContent=name;
  article.querySelector('p').textContent=[group,id,credit].filter(Boolean).join('　');
  audio.src=link.href=audioPath(path);
  audio.setAttribute('aria-label',name);
  audio.volume=volume;
  link.download=id+'.wav';
  link.setAttribute('aria-label',name+'のWAVを保存');
  audio.onplay=()=>{
    if (audio.paused) return;
    if (active!==audio) stop();
    active=audio;
  };
  audio.onvolumechange=()=>{
    if (volume===audio.volume && muted===audio.muted) return;
    volume=audio.volume;
    muted=audio.muted;
    for (const s of sounds.values()) {
      if (s.audio.volume!==volume) s.audio.volume=volume;
      if (s.audio.muted!==muted) s.audio.muted=muted;
    }
    monitor.volume=volume;
    monitor.muted=muted;
  };
  $('sounds').append(article);
}
function filter() {
  stop();
  let n=0;
  for (const item of sounds.values()) {
    item.article.hidden=!!$('group').value && item.group!==$('group').value;
    if (!item.article.hidden) n++;
  }
  $('total').textContent=n+'点';
}
function show(scene) {
  clear();
  $('detail').textContent=scene.detail;
  $('layers').replaceChildren();
  const edited=structuredClone(scene);
  for (const layer of edited.layers) {
    const line=$('track').content.firstElementChild.cloneNode(true);
    const [enabled,delay,gain]=line.querySelectorAll('input');
    line.querySelector('span').textContent=sounds.get(layer.source).name;
    delay.value=layer.delayMs;
    gain.value=Math.round(layer.gain*100);
    const update=()=>{
      clear();
      layer.delayMs=delay.valueAsNumber;
      layer.gain=enabled.checked ? gain.valueAsNumber/100 : 0;
      delay.disabled=gain.disabled=!enabled.checked;
      line.querySelector('output').textContent=Math.round(layer.gain*100)+'%';
    };
    line.oninput=update;
    $('layers').append(line);
    update();
  }
  $('listen').onclick=()=>play(edited);
}
async function play(edited) {
  clear();
  const invalid=$('layers').querySelector('input:invalid');
  if (invalid) return invalid.reportValidity();
  const ticket=request;
  const scene=structuredClone(edited);
  scene.layers=scene.layers.filter(x=>x.gain>0);
  if (!scene.layers.length) {
    $('status').textContent='音を一つ以上有効にしてください。';
    return;
  }
  $('status').textContent='音を組み立てています。';
  try {
    await Promise.all(scene.layers.map(async ({source})=>{
      if (!samples.has(source)) samples.set(source,gearPCM(await getAsset(sounds.get(source).path)));
    }));
    if (ticket!==request) return;
    const pcm=mixGear(scene.layers,samples);
    const spec={model:'aimusic-gear-scenes/1',sampleRate:32000,scenes:[scene]};
    attach('recipe',JSON.stringify(spec,null,2),scene.id+'.json','application/json');
    attach('wav',encodeWAV(pcm,1),scene.id+'.wav','audio/wav');
    monitor.src=$('wav').href;
    monitor.volume=volume;
    monitor.muted=muted;
    active=monitor;
    await monitor.play();
    if (ticket===request) $('status').textContent=(pcm.left.length/pcm.sampleRate).toFixed(2)+'秒の音を作りました。';
  } catch (e) {
    if (ticket===request) $('status').textContent='作成または再生に失敗しました。'+e.message;
  }
}
async function init() {
  const [bank,scenes]=await Promise.all(['gear/sources.json','gear/scenes.json'].map(getAsset));
  for (const s of bank.sounds) addSource({...s,folder:'gear',credit:bank.packages[s.package].author});
  for (const [id,[folder,name]] of Object.entries(scenes.extras)) addSource({id,folder,name,group:'既存の素材'});
  for (const group of new Set([...sounds.values()].map(s=>s.group))) $('group').add(new Option(group,group));
  for (const scene of scenes.scenes) $('scene').add(new Option(scene.name,scene.id));
  $('scene').onchange=$('reset').onclick=()=>show(scenes.scenes[$('scene').selectedIndex]);
  $('stop').onclick=()=>{stop();$('status').textContent='停止しました。'};
  $('group').onchange=filter;
  filter();
  show(scenes.scenes[0]);
  $('scene').disabled=$('reset').disabled=$('listen').disabled=false;
}
init().catch(e=>{$('status').textContent='素材を開けませんでした。'+e.message;});
