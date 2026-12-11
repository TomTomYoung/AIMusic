import { ORCHESTRA } from './orchestra.mjs';

async function readBank(name) {
  const response = await fetch('./assets/effects/' + name + '.json');
  if (!response.ok) throw Error(name);
  return response.json();
}

const asset = path => './assets/' + path;
const $ = id => document.getElementById(id);
const normalize = s => s.normalize('NFKC').toLowerCase();
const sections = new Map();
const entries = [];
let current = null, sequence = false;

function stop() {
  sequence = false;
  $('listen').textContent = '連続試聴';
  $('playing').textContent = '';
  if (current) {
    current.audio.pause();
    if (current.audio.readyState) current.audio.currentTime = 0;
    current.row.classList.remove('active');
    current = null;
  }
}

async function playNext(entry) {
  if (!entry) return stop();
  current = entry;
  entry.audio.currentTime = 0;
  try {
    await entry.audio.play();
  } catch {
    if (current !== entry) return;
    stop();
    $('playing').textContent = '再生できませんでした。個別の再生ボタンをお試しください。';
  }
}

function addEntry(family, name, description, path, label) {
  if (!sections.has(family)) {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    title.textContent = family;
    section.append(title);
    $('results').append(section);
    sections.set(family, section);
    $('family').add(new Option(family, family));
  }
  const row = $('entry').content.firstElementChild.cloneNode(true);
  const audio = row.querySelector('audio'), download = row.querySelector('a');
  const file = path.split('/').at(-1);
  row.querySelector('h3').textContent = name;
  row.querySelector('p').textContent = description;
  row.querySelector('small').textContent = label;
  const entry = {row, audio, name, family, text:normalize([family,name,description,label,file].join(' '))};
  audio.src = download.href = asset(path);
  download.download = file;
  download.setAttribute('aria-label', name + 'のWAVを保存');
  audio.setAttribute('aria-label', name);
  audio.addEventListener('play', () => {
    if (current !== entry) stop();
    current = entry;
    row.classList.add('active');
    $('playing').textContent = '再生中　' + name;
  });
  audio.addEventListener('pause', () => {
    if (current !== entry || audio.ended) return;
    row.classList.remove('active');
    sequence = false;
    $('listen').textContent = '連続試聴';
    $('playing').textContent = '';
  });
  audio.addEventListener('ended', () => {
    if (current !== entry) return;
    row.classList.remove('active');
    if (!sequence) return stop();
    playNext(entries.slice(entries.indexOf(entry) + 1).find(e => !e.row.hidden));
  });
  audio.addEventListener('volumechange', () => {
    for (const other of entries) {
      if (other.audio.volume !== audio.volume) other.audio.volume = audio.volume;
      if (other.audio.muted !== audio.muted) other.audio.muted = audio.muted;
    }
  });
  entries.push(entry);
  sections.get(family).append(row);
}

function filter() {
  stop();
  const query = normalize($('search').value.trim()).split(/\s+/);
  const family = $('family').value;
  let count = 0;
  for (const entry of entries) {
    entry.row.hidden = !!(family && family !== entry.family) || !query.every(word => entry.text.includes(word));
    if (!entry.row.hidden) count++;
  }
  for (const section of sections.values()) section.hidden = !section.querySelector('article:not([hidden])');
  $('count').textContent = count ? count + ' / ' + entries.length + ' 素材' : '該当する素材がありません';
  $('listen').disabled = !count;
}

function addRecordings() {
  for (const [key, preset] of Object.entries(ORCHESTRA)) {
    for (const [i, take] of preset.takes.entries()) {
      const n = take.root;
      const pitch = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12] + (Math.floor(n/12)-1);
      const range = preset.takes.length > 1 ? ['・低音','・高音'][i] : '';
      const description = (preset.drum ? '固定の打楽器　' : '原速の鍵盤　') + pitch + '（MIDI ' + n + '）';
      addEntry(preset.family, preset.name.replace('（実録）','') + range, description,
        take.path, '実録　' + key + '　／　' + take.id);
    }
  }
}

addRecordings();
$('family').addEventListener('change', filter);
$('search').addEventListener('input', filter);
$('listen').addEventListener('click', () => {
  const wasPlaying = sequence;
  stop();
  if (wasPlaying) return;
  sequence = true;
  $('listen').textContent = '停止';
  playNext(entries.find(e => !e.row.hidden));
});
const groups = {motion:'音の動き', elements:'魔法・自然現象', signals:'ゲーム進行'};
const banks = await Promise.allSettled(Object.keys(groups).map(readBank));
banks.forEach((bank, i) => {
  const group = Object.values(groups)[i];
  if (bank.status === 'rejected') {
    const notice = document.createElement('p');
    notice.textContent = group + 'を読み込めませんでした。再読み込みしてください。';
    $('results').prepend(notice);
    return;
  }
  for (const {id, name, family, description} of bank.value.presets) {
    addEntry(family ?? group, name, description, 'effects/' + id + '.wav', '合成　' + id);
  }
});
filter();
