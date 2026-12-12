import {STRING_VOICES} from './string-bank.mjs';
import {CHORDS,readStringPCM,playTechnique} from './string-techniques.mjs';
import {encodeWAV} from './audio.mjs';

const asset = path => './assets/' + path;
async function readFile(path) {
  const response = await fetch(asset(path));
  if (!response.ok) throw Error('読み込み失敗　' + path);
  return path.endsWith('.json') ? response.json() : response.arrayBuffer();
}

const $ = id => document.getElementById(id);
const pitch = n => ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][n%12] + (Math.floor(n/12)-1);
const groups = {
  nylon:'ナイロン弦', steel:'スチール弦', electric:'エレキギター',
  finger:'ベース・指弾き', picked:'ベース・ピック', staccato:'ベース・短音',
  ghost:'ベース・ゴーストノート', noise:'消音・指の移動・弦を放す音',
  bow:'擦弦の原音', strum:'ストローク', slide:'滑音', lute:'リュート', harmonic:'自然倍音'
};
const voices = new Map();
for (const [instrument,preset] of Object.entries(STRING_VOICES)) {
  for (const take of preset.takes) {
    if (!voices.has(take.id)) voices.set(take.id,[]);
    voices.get(take.id).push(instrument);
  }
}
const normalize = s => s.normalize('NFKC').toLowerCase();
const sections = new Map(), entries = [];
let playing = null, sequence = false, revision = 0, volume = .55, muted = false;
const preview = new Audio();

function stopAll() {
  revision++;
  sequence = false;
  $('sequence').textContent = '連続試聴';
  $('now').textContent = '';
  if (playing) {
    const {audio,row} = playing;
    playing = null;
    audio.pause();
    if (audio.readyState) audio.currentTime = 0;
    row?.classList.remove('active');
  }
  preview.pause();
}

function playEntry(entry) {
  if (!entry) return stopAll();
  playing = entry;
  const {audio} = entry;
  audio.currentTime = 0;
  audio.play().catch(() => {
    if (playing !== entry) return;
    stopAll();
    $('now').textContent = '再生できません。個別の再生ボタンをお試しください。';
  });
}

function listEntry(item, folder, label) {
  const {id,group,kind,name,root,mode} = item;
  const family = groups[group ?? kind] ?? group;
  if (!sections.has(family)) {
    const section = document.createElement('section');
    section.className = 'bank';
    const heading = document.createElement('h2');
    heading.textContent = family;
    section.append(heading);
    $('list').append(section);
    sections.set(family,section);
    $('group').add(new Option(family,family));
  }
  const row = $('entry').content.firstElementChild.cloneNode(true);
  const audio = row.querySelector('audio'), link = row.querySelector('a');
  const position = root ?? item.pitch;
  const title = name + (position ? '　' + pitch(position) : '');
  const info = [label];
  if (kind==='slide') info.push(pitch(root)+' → '+pitch(root+item.semitones),item.travelMs+' ms');
  else if (kind==='strum') info.push(item.chord, '弦の間隔 '+item.stepMs+' ms');
  else if (position) info.push('MIDI '+position);
  if (id==='torch-bed') info.push('薪の炎から作成・7.5秒のループ');
  if (group==='骨') info.push('録音名に基づく分類。骨の材質は未確認');
  if (voices.has(id)) info.push(voices.get(id).join(' / '));
  row.querySelector('h3').textContent = title;
  row.querySelector('p').textContent = info.join('　');
  row.querySelector('small').textContent = id;
  const entry = {row,audio,title,family,text:normalize([title,family,id,...info].join(' '))};
  audio.src = link.href = asset(folder+'/'+id+'.wav');
  link.download = id+'.wav';
  link.setAttribute('aria-label',title+'のWAVを保存');
  audio.setAttribute('aria-label',title);
  audio.loop = mode==='loop';
  audio.volume = volume;
  audio.addEventListener('volumechange', () => {
    if (volume===audio.volume && muted===audio.muted) return;
    volume = audio.volume;
    muted = audio.muted;
    for (const other of entries) {
      if (other.audio.volume!==volume) other.audio.volume=volume;
      if (other.audio.muted!==muted) other.audio.muted=muted;
    }
    preview.volume=volume;
    preview.muted=muted;
  });
  audio.addEventListener('play', () => {
    if (playing!==entry) stopAll();
    playing=entry;
    row.classList.add('active');
    $('now').textContent = '再生中　'+title;
    audio.loop = !sequence && mode==='loop';
  });
  audio.addEventListener('pause', () => {
    if (playing!==entry || audio.ended) return;
    row.classList.remove('active');
    sequence=false;
    $('sequence').textContent='連続試聴';
    $('now').textContent='';
  });
  audio.addEventListener('ended', () => {
    if (playing!==entry) return;
    row.classList.remove('active');
    if (!sequence) return stopAll();
    playEntry(entries.slice(entries.indexOf(entry)+1).find(e=>!e.row.hidden));
  });
  entries.push(entry);
  sections.get(family).append(row);
}

function filter() {
  stopAll();
  const terms = normalize($('search').value.trim()).split(/\s+/);
  let count = 0;
  for (const entry of entries) {
    entry.row.hidden = !!($('group').value && $('group').value!==entry.family) ||
      !terms.every(t=>entry.text.includes(t));
    if (!entry.row.hidden) count++;
  }
  for (const section of sections.values()) section.hidden = !section.querySelector('article:not([hidden])');
  $('count').textContent = count ? count+' / '+entries.length+' 素材' : '該当する素材がありません';
  $('sequence').disabled = count===0;
}

const instruments = {
  strum:{'nylon-soft':'ナイロン・指','nylon-medium':'ナイロン・中','nylon-strong':'ナイロン・強',
    'steel-soft':'スチール・弱','steel-medium':'スチール・中','steel-strong':'スチール・強'},
  slide:{violin:'ヴァイオリン',viola:'ヴィオラ',cello:'チェロ',contrabass:'コントラバス'}
};
const samples = Object.create(null);
const notes = new Map();
function clearTake() {
  stopAll();
  for (const name of ['takeWav','takeJson']) {
    const a = $(name);
    if (a.hasAttribute('href')) URL.revokeObjectURL(a.href);
    a.removeAttribute('href');
    a.hidden = true;
  }
  $('stepValue').textContent = $('step').value+' ms';
  $('intervalValue').textContent = $('interval').value+' 半音';
  $('travelValue').textContent = $('travel').value+' ms';
  $('message').textContent = $('mode').value==='strum' ?
    '弦ごとの実録を、コードに合わせて順に鳴らします。' :
    '弓を返さずに移動する音を、持続音の速度を変えて作ります。';
}
function selectMode() {
  const mode = $('mode').value;
  for (const el of document.querySelectorAll('[data-mode]')) el.hidden = el.dataset.mode!==mode;
  $('voice').replaceChildren(...Object.entries(instruments[mode]).map(([key,name])=>new Option(name,key)));
  if (mode==='strum') $('voice').value='nylon-medium';
  clearTake();
}
function recipe() {
  const key=$('voice').value;
  if ($('mode').value==='slide') {
    const source='bow-'+key;
    return {id:key+'-slide-custom',kind:'slide',name:instruments.slide[key],source,
      root:notes.get(source).root,semitones:Number($('interval').value),startMs:235,
      travelMs:Number($('travel').value),holdMs:410};
  }
  const [guitar,level]=key.split('-');
  const sources=CHORDS.Em.map(n=>guitar+'-'+n+'-'+level);
  return {id:guitar+'-strum-custom',kind:'strum',name:instruments.strum[key],
    sources,chord:$('chord').value,direction:$('direction').value,stepMs:Number($('step').value)};
}
function download(id, blob, filename) {
  const a=$(id);
  a.download=filename;
  a.href=URL.createObjectURL(blob);
  a.hidden=false;
}
async function createTake() {
  clearTake();
  const ticket=revision;
  const r=recipe();
  $('message').textContent='音源を読み込んでいます…';
  try {
    await Promise.all((r.sources ?? [r.source]).map(async id=>{
      if (!samples[id]) samples[id]=readStringPCM(await readFile('strings/'+id+'.wav'));
    }));
    if (revision!==ticket) return;
    const wav=encodeWAV(playTechnique(r,samples),1);
    const bank={model:'aimusic-techniques/1',sampleRate:32000,presets:[r]};
    download('takeJson',new Blob([JSON.stringify(bank,null,2)],{type:'application/json'}),r.id+'.json');
    download('takeWav',new Blob([wav],{type:'audio/wav'}),r.id+'.wav');
    preview.src=$('takeWav').href;
    preview.volume=volume;
    preview.muted=muted;
    await preview.play();
    if (revision===ticket) $('message').textContent='作成しました。WAVと再生成用の設定を保存できます。';
  } catch (error) {
    if (revision===ticket) $('message').textContent='作成または再生に失敗しました。'+error.message;
  }
}

async function init() {
  const [recordings,techniques,materials]=await Promise.all(
    ['strings/sources.json','strings/techniques.json','materials/sources.json'].map(readFile));
  for (const r of recordings.sounds) notes.set(r.id,r);
  const ordered=[...techniques.presets,...recordings.sounds,...materials.sounds];
  // Keep sequential playback in the same order as the visible groups.
  const grouped=new Map();
  for (const item of ordered) {
    const group=item.kind ?? item.group;
    if (!grouped.has(group)) grouped.set(group,[]);
    grouped.get(group).push(item);
  }
  for (const rows of grouped.values()) {
    for (const item of rows) {
      const folder=item.kind || notes.has(item.id) ? 'strings' : 'materials';
      const label=!item.kind ? '実録' : ['lute','harmonic'].includes(item.kind) ? '合成' : '実録加工';
      listEntry(item,folder,label);
    }
  }
  for (const chord of Object.keys(CHORDS)) $('chord').add(new Option(chord,chord));
  $('search').oninput=filter;
  $('group').onchange=filter;
  $('sequence').onclick=()=>{
    const alreadyPlaying=sequence;
    stopAll();
    if (alreadyPlaying) return;
    sequence=true;
    $('sequence').textContent='停止';
    playEntry(entries.find(e=>!e.row.hidden));
  };
  $('preview').disabled=false;
  $('preview').onclick=createTake;
  $('stop').onclick=stopAll;
  $('mode').onchange=selectMode;
  for (const id of ['voice','chord','direction','step','interval','travel']) $(id).oninput=clearTake;
  selectMode();
  filter();
}
init().catch(error=>{ $('message').textContent='素材を開けませんでした。'+error.message; });
