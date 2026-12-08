import {encodeWAV} from './audio.mjs';
import {save} from './download.mjs';
import {bindPreview} from './se-preview.mjs';
import {pitches,renderInstrument} from './se-instruments.mjs';
import {choices,contacts,decodeContact,describe,initialRecipe,readLabRecipe,renderContact} from './se-lab-model.mjs';

const $ = id=>document.getElementById(id);
const report = text=>{ $('message').textContent=text; };
const references = new Map(), drafts = new Map();
const historyPrefix = 'aimusic.se-lab.v1.';
let edit, audioB, audioA, baselineRecipe, manifest, importTicket = 0;
const stop = bindPreview(letter=>letter === 'A' ? audioA : audioB,report,'比較元 A');

function render(recipe) {
  return recipe.source === 'instrument' ? renderInstrument(recipe) : renderContact(references.get(recipe.source),recipe);
}
function update(next) {
  stop();
  edit = readLabRecipe(next);
  audioB = render(edit);
  drafts.set(edit.source,edit);
  const synth = edit.source === 'instrument';
  $('source').value = edit.source;
  $('instrumentControls').hidden = !synth;
  $('contactControls').hidden = synth;
  $('sourceLinks').hidden = synth;
  if (synth) {
    for (const key of ['weapon','stroke','material']) $(key).value = edit[key];
    for (const button of $('keys').children) button.setAttribute('aria-pressed',String(edit.pitch === button.value));
    $('usage').textContent = 'ドから高いドまで、鍵を押すと同じ奏法と材質で武器の音高が変わります。相手の材質には固有の響きが残ります。';
  } else {
    const item = contacts[edit.source];
    $('phrase').textContent = item.phrase;
    $('usage').textContent = 'ADVでの使用先　'+item.use+'。'+item.event+'から後の音を420 Hzで低域と高域に分けて調整します。';
    $('catalogLinks').replaceChildren();
    for (const [id,label] of Object.entries(item.historyPages)) {
      const link = document.createElement('a');
      link.href = 'https://tomtomyoung.github.io/adv/asset-library.html#history='+id;
      link.textContent = '素材リストの履歴（'+label+'）';
      $('catalogLinks').append(link);
    }
    $('onsetLabel').textContent = item.event+'の開始（ms）';
    [$('onsetMs').min,$('onsetMs').max] = item.range;
    for (const key of ['onsetMs','bodyDb','edgeDb']) $(key).value = edit[key];
    $('sourceLink').href = 'https://github.com/'+manifest.repository+'/blob/'+manifest.revision+'/'+manifest.recordings[edit.source].sourcePath;
  }
  let peak = audioB.peak;
  if (peak === undefined) {
    peak = 0;
    for (const x of audioB.left) peak = Math.max(peak,Math.abs(x));
  }
  $('metrics').textContent = describe(edit)+'　｜　'+Math.round(1000*audioB.left.length/audioB.sampleRate)+' ms　｜　ピーク '+
    (20*Math.log10(peak)).toFixed(1)+' dBFS'+(peak>1?'（出力上限を超えています）':'');
}

function savedVersions(source) {
  const result = [];
  // One key per revision so saving in another tab cannot overwrite earlier recipes.
  for (let i=0; i<localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(historyPrefix+source+'.')) continue;
    try {
      const entry = JSON.parse(localStorage.getItem(key));
      const recipe = readLabRecipe(entry.recipe);
      if (recipe.source===source && Number.isFinite(entry.time)) result.push({key,recipe,time:entry.time});
    } catch { /* Preserve unrecognised versions in storage. */ }
  }
  return result.sort((a,b)=>b.time-a.time || a.key.localeCompare(b.key));
}
let versions = [];
function setBaseline() {
  stop();
  const selected = $('baseline').value;
  if (selected === 'initial') baselineRecipe = initialRecipe(edit.source);
  else baselineRecipe = versions.find(v=>v.key===selected)?.recipe;
  audioA = baselineRecipe ? render(baselineRecipe) : references.get(selected);
  $('restore').disabled = !baselineRecipe;
  $('baselineInfo').textContent = 'A　'+(baselineRecipe ? describe(baselineRecipe) : contacts[edit.source].history[selected]);
}
function listBaselines(selected) {
  const select = $('baseline');
  const synth = edit.source === 'instrument';
  select.replaceChildren(new Option(synth ? '初期設定　鋼の剣・一打・木・ド' : 'ADV採用版','initial'));
  for (const [id,name] of Object.entries(synth ? {} : contacts[edit.source].history)) select.add(new Option('ADV旧版　'+name,id));
  try { versions = savedVersions(edit.source); }
  catch { versions = []; report('このブラウザでは履歴を開けません。原稿JSONで保存できます。'); }
  for (const item of versions) {
    const stamp = new Date(item.time).toLocaleString('ja-JP');
    select.add(new Option(stamp+'　'+describe(item.recipe),item.key));
  }
  select.value = [...select.options].some(o=>o.value===selected) ? selected : 'initial';
  setBaseline();
}
function switchSource(source) {
  update(drafts.get(source) ?? initialRecipe(source));
  listBaselines('initial');
}
for (const key of ['weapon','stroke','material']) {
  const select = $(key);
  for (const [id,option] of Object.entries(choices[key])) select.add(new Option(option.name ?? option,id));
  select.onchange = ()=>{ importTicket++; update({...edit,[key]:select.value}); };
}
for (const [pitch,[name]] of Object.entries(pitches)) {
  const button = document.createElement('button');
  button.type = 'button'; button.value = pitch; button.textContent = name+' '+pitch;
  button.onclick = ()=>{
    importTicket++; update({...edit,pitch}); $('listenB').click();
  };
  $('keys').append(button);
}
for (const key of ['onsetMs','bodyDb','edgeDb']) {
  const input = $(key);
  input.oninput = ()=>{
    if (input.value && input.validity.valid) { importTicket++; update({...edit,[key]:input.valueAsNumber}); }
  };
  input.onchange = ()=>{ input.value=edit[key]; };
}
$('source').onchange = ()=>{ importTicket++; switchSource($('source').value); report('編集する素材を切り替えました。'); };
$('baseline').onchange = ()=>{ setBaseline(); report('比較元 A を切り替えました。'); };
$('restore').onclick = ()=>{
  if (baselineRecipe) { importTicket++; update(baselineRecipe); report('比較元 A の原稿を B に戻しました。'); }
};
$('keep').onclick = ()=>{
  try {
    const time = Date.now();
    const id = historyPrefix+edit.source+'.'+time+'.'+crypto.getRandomValues(new Uint32Array(2)).join('-');
    localStorage.setItem(id,JSON.stringify({time,recipe:edit}));
    listBaselines(id);
    report('編集版を履歴に保存し、比較元 A に設定しました。');
  } catch { report('履歴を保存できませんでした。原稿JSONを保存してください。'); }
};
$('saveJson').onclick = ()=>save(JSON.stringify(edit,null,2)+'\n',edit.source+'.se.json','application/json');
$('saveWav').onclick = ()=>save(encodeWAV(audioB,audioB.channels),edit.source+'.wav','audio/wav');
$('openB').onchange = async event=>{
  const file = event.target.files[0], ticket = ++importTicket;
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size>65536) throw Error('原稿が大きすぎます。');
    const next = readLabRecipe(JSON.parse(await file.text()));
    if (ticket!==importTicket) return;
    const switched = edit.source!==next.source;
    update(next);
    if (switched) listBaselines('initial');
    report('B に原稿を開きました。');
  } catch(error) { if(ticket===importTicket) report('読込失敗　'+error.message); }
};
window.addEventListener('storage',event=>{
  if (edit && (!event.key || event.key.startsWith(historyPrefix+edit.source+'.'))) listBaselines($('baseline').value);
});

async function asset(name) {
  const response = await fetch(new URL('../examples/se/contacts/'+name,import.meta.url));
  if (!response.ok) throw Error(name+' を読み込めません。');
  return response;
}
try {
  manifest = await (await asset('sources.json')).json();
  await Promise.all(Object.entries(manifest.recordings).map(async ([id,item])=>{
    const bytes = await (await asset(id+'.wav')).arrayBuffer();
    if (crypto.subtle) {
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
      if (digest!==item.wavSha256) throw Error(id+' の基準音が一致しません。');
    }
    references.set(id,decodeContact(bytes));
  }));
  switchSource('instrument');
  for (const id of ['source','instrumentControls','contactControls','listenControls','fileControls']) $(id).disabled=false;
  report('試聴できます。');
} catch(error) { report(error.message); }
