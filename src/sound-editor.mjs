import {
  blankGraph,
  nodeTypes,
  createNode,
  parseGraph,
  validateGraph,
  linkNodes,
  arrange,
  scaleNames,
  typeNames,
} from './sound-graph.mjs';
import { groupItems, ungroup, moveItems, indexGroups, groupView } from './sound-groups.mjs';
import { examples, arrangeGroups } from './sound-examples.mjs';
import { encodeWAV, encodeMIDI } from './audio.mjs';
import { save } from './download.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, text = '', cls = '') => {
  const v = document.createElement(tag);
  v.textContent = text;
  v.className = cls;
  return v;
};
const btn = (label, fn, cls = '') => {
  const b = el('button', label, cls);
  b.onclick = fn;
  return b;
};
const options = (s, map, value) => {
  for (const [k, v] of Object.entries(map)) s.add(new Option(v, k));
  s.value = value;
};
const status = (msg, err = false) => {
  const s = $('status');
  s.textContent = msg;
  s.title = msg;
  s.classList.toggle('error', err);
};
const guard = (fn) => {
  try {
    return fn();
  } catch (e) {
    status(e.message, true);
  }
};
const embedded = window.BATTLE_EMBED === true && window.parent !== window;
const host = embedded ? window.parent : window.opener;
const hostOrigin = embedded ? host.origin : location.origin;
const targetOrigin = hostOrigin === 'null' ? '*' : hostOrigin;
const battle = embedded || (new URLSearchParams(location.search).has('battle') && host && /^https?:$/.test(location.protocol));

const key = battle ? 'aimusic.graph.battle.v1' : 'aimusic.graph.v1',
  clone = structuredClone;
const name = (n) => n.title || nodeTypes[n.type].label;
const titleFor = (id) => name(indexGroups(graph).items.get(id));
let graph,
  exampleId,
  selection = [],
  flat = false,
  filter = '',
  historyBack = [],
  historyNext = [];
let x = 0,
  y = 0,
  zoom = 1,
  pending = null,
  drag = null,
  view,
  ports = new Map(),
  cards = new Map(),
  summaries = new Map();
let result = null,
  worker = null,
  timer = 0,
  audio = null,
  level = null,
  source = null,
  epoch = 0,
  frame = 0,
  previewId = null,
  intent = 0,
  mainPending = false,
  playWhenReady = false;
let saved = null,
  allResult = null,
  storageNotice = '';
try {
  saved = localStorage.getItem(key);
} catch {
  storageNotice = '本体に保存できません。JSON 保存を使ってください。';
}
const selected = () => selection.at(-1);
function storeGraph() {
  saved = JSON.stringify(graph);
  try {
    localStorage.setItem(key, saved);
    storageNotice = '';
  } catch {
    storageNotice = '自動保存できません。JSON 保存を使ってください。';
  }
  $('resume').disabled = false;
}
function mark() {
  historyBack.push({ graph: clone(graph), exampleId, selection: [...selection], flat });
  if (historyBack.length > 48) historyBack.shift();
  historyNext = [];
}
function buttons() {
  $('undo').disabled = !historyBack.length;
  $('redo').disabled = !historyNext.length;
  $('resume').disabled = !saved;
  $('group').disabled = !selection.length || selection.some((id) => view.items.get(id)?.type === 'output');
  $('flat').disabled = !graph.groups?.length;
  $('flat').textContent = flat ? '畳む' : '展開';
  $('flat').setAttribute('aria-pressed', flat);
  const item = view.items.get(selected());
  $('copy').disabled = !item || !item.type || item.type === 'output';
  $('delete').disabled = !item || item.type === 'output';
  $('delete').textContent = item && !item.type ? 'グループ解除' : '削除';
}
function picker(control) {
  const wrap = el('span', '', 'picker'),
    shown = el('span', '', 'shown');
  shown.setAttribute('aria-hidden', 'true');
  function update() {
    shown.textContent = control.selectedOptions[0]?.textContent || '';
  }
  control.after(wrap);
  wrap.append(control, shown);
  control.addEventListener('change', update);
  update();
  return update;
}
const updatePickers = [];
function sync() {
  for (const k of ['title', 'tempo', 'bars', 'beats', 'root', 'scale', 'seed']) $(k).value = graph[k];
  $('loop').checked = graph.loop;
  updatePickers.forEach((f) => f());
  document.title = graph.title + ' | AIMusic サウンドノード';
  for (const item of $('list').querySelectorAll('.item'))
    item.classList.toggle('active', item.dataset.id === exampleId);
}
function refresh(fit = false, render = true, persist = true, autoplay = false) {
  pending = null;
  if (!graph.groups?.length) flat = false;
  if (render) {
    summaries = new Map();
    queue(autoplay);
  }
  sync();
  draw();
  inspect();
  buttons();
  if (fit) fitAll();
  if (persist) storeGraph();
}
function edit(fn, fit = false, render = true) {
  guard(() => {
    const next = clone(graph);
    const g = fn(next) || next;
    validateGraph(g);
    mark();
    graph = g;
    selection = selection.filter((id) => indexGroups(g).items.has(id));
    refresh(fit, render, true, render && !!source && graph.loop && !previewId);
  });
}
function travel(from, to) {
  if (!from.length) return;
  to.push({ graph, selection, flat, exampleId });
  ({ graph, selection, flat, exampleId } = from.pop());
  refresh(true);
}
function openGraph(g, id = '', play = false, remember = false) {
  if (graph) mark();
  graph = clone(g);
  exampleId = id;
  flat = false;
  selection = [
    graph.nodes.find((n) => n.type === 'chart' || n.type === 'weapon' || n.type === 'sequence' || n.type === 'osc')
      ?.id || graph.nodes[0].id,
  ];
  refresh(true, true, remember, play);
  $('library').classList.remove('open');
}
function examplesList() {
  const list = $('list'),
    search = $('search').value.trim().toLowerCase();
  list.replaceChildren();
  const categories = [...new Set(examples.map((e) => e.category))];
  $('filters').replaceChildren(
    ...['', ...categories].map((c) =>
      btn(
        c || 'すべて',
        () => {
          filter = c;
          examplesList();
        },
        filter === c ? 'active' : '',
      ),
    ),
  );
  let count = 0;
  for (const c of categories) {
    const entries = examples.filter(
      (e) =>
        (!filter || c === filter) &&
        e.category === c &&
        [e.title, c, e.id, { 'J-POP': 'jpop ＪＰＯＰ 謎のjpop', レゲエ: 'reggae', ジャズ: 'jazz' }[c] || '']
          .join(' ')
          .toLowerCase()
          .includes(search),
    );
    if (!entries.length) continue;
    list.append(el('h3', c + '  /  ' + entries.length));
    for (const e of entries) {
      const row = el('div', '', 'item');
      row.dataset.id = e.id;
      const play = btn('▶', () => {
        unlock();
        openGraph(e.graph, e.id, true);
      });
      play.setAttribute('aria-label', e.title + 'を開いて再生');
      play.title = '開いて再生';
      const open = btn(e.title, () => openGraph(e.graph, e.id));
      open.append(el('span', e.id));
      open.title = e.hint;
      row.append(play, open);
      list.append(row);
      row.classList.toggle('active', exampleId === e.id);
      count++;
    }
  }
  list.scrollTop = 0;
  $('total').textContent = count + ' 件';
  if (!count) list.append(el('p', '一致する作例がありません。'));
}
function unlock() {
  if (!audio) {
    audio = new AudioContext();
    level = audio.createGain();
    level.gain.value = +$('monitor').value;
    level.connect(audio.destination);
  }
  audio.resume().catch((e) => status(e.message, true));
}
function stop() {
  intent++;
  playWhenReady = false;
  cancelAnimationFrame(frame);
  if (source) {
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }
  $('head').style.left = '0%';
  $('clock').textContent = '0.00 s';
  $('play').textContent = '▶ 再生';
}
function start(pcm, offset = 0) {
  stop();
  unlock();
  const buf = audio.createBuffer(2, pcm.left.length, pcm.sampleRate);
  buf.copyToChannel(pcm.left, 0);
  buf.copyToChannel(pcm.right, 1);
  source = audio.createBufferSource();
  source.buffer = buf;
  source.loop = graph.loop && !previewId;
  source.connect(level);
  source.onended = () => {
    source = null;
    stop();
  };
  epoch = audio.currentTime - offset;
  source.start(0, offset);
  $('play').textContent = '▶ 最初から';
  function animate() {
    if (!source) return;
    const t = Math.max(0, audio.currentTime - epoch) % buf.duration;
    $('head').style.left = (100 * t) / buf.duration + '%';
    $('clock').textContent = t.toFixed(2) + ' s';
    frame = requestAnimationFrame(animate);
  }
  animate();
}
function drawWave() {
  const cv = $('wave'),
    dpr = devicePixelRatio || 1;
  cv.width = Math.ceil(cv.clientWidth * dpr);
  cv.height = Math.ceil(cv.clientHeight * dpr);
  const ctx = cv.getContext('2d'),
    h = cv.height,
    w = cv.width;
  ctx.fillStyle = '#273344';
  for (let i = 0; i < 16; i++) ctx.fillRect(Math.round((i * w) / 16), 0, 1, h);
  ctx.fillRect(0, h / 2, w, 1);
  if (!result?.pcm) return;
  const { left, right, report } = result.pcm,
    scale = (h * 0.465) / Math.max(0.01, report.peak);
  ctx.fillStyle = previewId ? '#fbc178' : '#64dfbe';
  for (let i = 0; i < w; i++) {
    let lo = 0,
      hi = 0;
    for (let j = Math.floor((i * left.length) / w); j < ((i + 1) * left.length) / w; j++) {
      lo = Math.min(lo, left[j], right[j]);
      hi = Math.max(hi, left[j], right[j]);
    }
    ctx.fillRect(i, h * 0.5 - hi * scale, 1, Math.max(1, (hi - lo) * scale));
  }
}
function showResult(data, id) {
  result = data;
  previewId = id;
  $('source').textContent = id ? '単独 · ' + titleFor(view.owner.get(id) || id) : '最終出力';
  if (!id) {
    allResult = data;
    $('wav').disabled = !data.pcm;
    $('roll').disabled = $('midi').disabled = !data.project;
    $('midi').title = $('roll').title = data.project
      ? '演奏情報のみ。SE・エフェクトは WAV に含まれます。'
      : data.scoreError || '音符のある曲で使えます。';
  }
  for (const [k, v] of data.summaries) summaries.set(k, v);
  minis();
  drawWave();
  if (!data.pcm) {
    status('数値・数列を更新しました。');
    return;
  }
  const r = data.pcm.report;
  $('info').textContent =
    r.seconds.toFixed(2) + ' 秒　48 kHz　' + (r.peak ? (20 * Math.log10(r.peak)).toFixed(1) : '−∞') + ' dBFS';
  const hint = examples.find((v) => v.id === exampleId)?.hint;
  status(
    storageNotice ||
      data.scoreError ||
      (r.peak === 0
        ? '無音です。接続と音量を確認してください。'
        : id
          ? '単独試聴中です。保存対象は最終出力です。'
          : hint || '端子同士をドラッグ、または順に押して接続。右クリックで解除。'),
    !!data.scoreError,
  );
}
function queue(play = false, id = null) {
  stop();
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
  const token = intent;
  mainPending = !id;
  playWhenReady = play;
  if (!id) {
    allResult = null;
    $('wav').disabled = $('midi').disabled = $('roll').disabled = true;
  }
  result = null;
  drawWave();
  $('info').textContent = '';
  $('source').textContent = id ? '単独試聴' : '最終出力';
  status('音声を生成中…');
  timer = setTimeout(
    () => {
      const w = (worker = new Worker(new URL('./sound-worker.mjs', import.meta.url), { type: 'module' }));
      w.onerror = () => {
        if (w === worker) {
          mainPending = false;
          status('音声処理を起動できません。HTTP で開いてください。', true);
          w.terminate();
          worker = null;
        }
      };
      w.onmessage = ({ data }) => {
        if (w !== worker) return;
        w.terminate();
        worker = null;
        mainPending = false;
        if (data.error) {
          status(data.error, true);
          cards.get(view.owner.get(data.nodeId))?.classList.add('error');
          return;
        }
        showResult(data, id);
        if (playWhenReady && data.pcm && (token === intent || !id)) start(data.pcm);
      };
      w.postMessage({ graph, id });
    },
    play ? 0 : 85,
  );
}
function playOutput() {
  unlock();
  if (mainPending) {
    playWhenReady = true;
    status('音声を生成中です。完了後に再生します。');
    return;
  }
  if (!allResult) {
    queue(true);
    return;
  }
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
  showResult(allResult, null);
  start(allResult.pcm);
}
function transform() {
  $('world').style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')';
  $('fit').textContent = Math.round(zoom * 100) + '%';
}
const portrait = () => surface.clientWidth < 600 && surface.clientHeight > surface.clientWidth;
function position(n) {
  return portrait() ? { x: n.y * 1.29, y: n.x * 0.83 } : n;
}
function bounds(items) {
  const entries = items.map(position);
  const xs = entries.map((n) => n.x),
    ys = entries.map((n) => n.y);
  const l = Math.min(...xs),
    r = Math.max(...xs) + 180,
    t = Math.min(...ys),
    b = Math.max(...ys) + 142;
  return { l, t, w: r - l, h: b - t };
}
function fitAll() {
  const a = $('board'),
    b = bounds(view.entries);
  zoom = Math.max(0.04, Math.min(1.22, (a.clientWidth - 50) / b.w, (a.clientHeight - 100) / b.h));
  x = (a.clientWidth - b.w * zoom) / 2 - b.l * zoom;
  y = (a.clientHeight - b.h * zoom) / 2 - b.t * zoom - 5;
  transform();
}
function changeZoom(f, cx = $('board').clientWidth / 2, cy = $('board').clientHeight / 2) {
  const z = Math.max(0.04, Math.min(2.4, zoom * f));
  x = cx - ((cx - x) * z) / zoom;
  y = cy - ((cy - y) * z) / zoom;
  zoom = z;
  transform();
}
function center(item) {
  zoom = Math.max(zoom, 0.86);
  x = $('board').clientWidth / 2 - (position(item).x + 90) * zoom;
  y = $('board').clientHeight / 2 - (position(item).y + 71) * zoom;
  transform();
}
const socketId = (id, key) => id + ':' + (key || '');
function paintWires() {
  const svg = $('wires');
  svg.replaceChildren();
  const drawLine = (a, b, kind) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const vertical = portrait();
    const pt = (x, y) => (vertical ? [y, x] : [x, y]);
    const [u, v] = pt(a.x, a.y),
      [r, t] = pt(b.x, b.y);
    const d = Math.max(24, Math.abs(r - u) * 0.46);
    let route = 'M' + pt(u, v);
    if (r - u > 200) {
      const blocks = [...cards.values()]
        .map((c) => pt(parseFloat(c.style.left), parseFloat(c.style.top)))
        .filter(([left]) => left > u && left < r - 20);
      let lane = (v + t) / 2;
      const size = vertical ? 180 : 142;
      const candidates = blocks.flatMap(([, top]) => [top - 14, top + size + 14]);
      const free = (value) => blocks.every(([, top]) => value <= top - 8 || value >= top + size + 8);
      if (!free(lane))
        lane = candidates.filter(free).sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0] ?? lane;
      route +=
        ' C' +
        pt(u + 32, v) +
        ' ' +
        pt(u + 12, lane) +
        ' ' +
        pt(u + 43, lane) +
        ' L' +
        pt(r - 43, lane) +
        ' C' +
        pt(r - 12, lane) +
        ' ' +
        pt(r - 32, t) +
        ' ' +
        pt(r, t);
    } else route += ' C' + pt(u + d, v) + ' ' + pt(r - d, t) + ' ' + pt(r, t);
    path.setAttribute('d', route);
    path.dataset.k = kind;
    svg.append(path);
  };
  const pos = (s) => ({ x: parseFloat(s.card.style.left) + s.x, y: parseFloat(s.card.style.top) + s.y });
  for (const { target, key, source } of view.edges) {
    const a = ports.get(socketId(source)),
      b = ports.get(socketId(target, key));
    if (a && b) drawLine(pos(a), pos(b), a.kind);
  }
  if (drag?.port && drag.moved) {
    const a = ports.get(drag.port);
    if (a) {
      if (a.key) drawLine(drag.end, pos(a), a.kind);
      else drawLine(pos(a), drag.end, a.kind);
    }
  }
}
function arm(p) {
  pending = p;
  for (const [id, s] of ports) s.dot.classList.toggle('armed', !!p && id === socketId(p.id, p.key));
  $('connect').hidden = !p;
  if (!p) return;
  $('connect').firstChild.textContent =
    typeNames[p.kind] + 'の' + (p.key ? '出力' : '入力') + 'を選択、または「＋ ノード」';
  $('disconnect').hidden = !p.key || !view.items.get(p.id).inputs[p.key];
}
function wire(p) {
  if (!pending) {
    arm(p);
    return;
  }
  if (pending.id === p.id && pending.key === p.key) {
    arm(null);
    return;
  }
  if (!!pending.key === !!p.key) {
    arm(p);
    return;
  }
  const a = p.key ? pending : p,
    b = p.key ? p : pending;
  edit((g) => linkNodes(g, a.id, b.id, b.key));
}
function disconnect(p) {
  if (p.key) edit((g) => linkNodes(g, null, p.id, p.key));
}
function select(id, multi = false) {
  if (multi) selection = selection.includes(id) ? selection.filter((k) => k !== id) : [...selection, id];
  else selection = [id];
  for (const [k, c] of cards) c.classList.toggle('selected', selection.includes(k));
  inspect();
  buttons();
}
function minis() {
  for (const [id, c] of cards) {
    const n = view.items.get(id),
      s = summaries.get(id) || summaries.get(view.edges.find((e) => e.from === id)?.source);
    const cv = c.querySelector('canvas'),
      ctx = cv.getContext('2d'),
      a = s?.samples || [];
    ctx.clearRect(0, 0, 300, 80);
    const color = getComputedStyle(c).getPropertyValue('--accent');
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const lo = Math.min(...a),
      hi = Math.max(...a);
    if (!a.length) {
      ctx.fillStyle = '#344356';
      ctx.fillRect(0, 39, 300, 2);
    } else if (s.kind === 'audio') {
      a.forEach((v, i) => {
        const h = (v / Math.max(0.001, hi)) * 68;
        ctx.fillRect(i * 5, 40 - h / 2, 3, Math.max(h, 1));
      });
    } else {
      const dx = 300 / a.length;
      a.forEach((v, i) => {
        const h = hi === lo ? 0.48 : (v - lo) / (hi - lo);
        if (s.kind === 'notes') ctx.fillRect(dx * i, 64 - 54 * h, Math.max(2, dx - 2), 7);
        else ctx.fillRect(dx * i, 70 - h * 61, Math.max(2, dx - 3), 5 + h * 61);
      });
    }
    const caps = c.querySelectorAll('.caption');
    caps[1].textContent = s
      ? s.kind === 'audio'
        ? s.count.toFixed(2) + ' 秒'
        : s.kind === 'notes'
          ? s.count + ' 音'
          : s.kind === 'series'
            ? s.count + ' 個'
            : Number(a[0].toFixed(3))
      : '—';
    if (!n.type) caps[1].textContent = n.members.length + ' ノード';
  }
}

function summary(n, spec) {
  if (!spec) return '開いて編集';
  const v = n.values;
  if (n.type === 'chart') return v.chart;
  if (n.type === 'phrase' || n.type === 'part') return v.pattern;
  if (n.type === 'mix') return Object.keys(n.inputs).length + ' 入力';
  if (n.type === 'osc') return spec.fields.wave.options[v.wave] + '  ' + v.start + ' → ' + v.end;
  if (n.type === 'weapon')
    return spec.fields.weapon.options[v.weapon] + ' × ' + spec.fields.material.options[v.material];
  if (n.type === 'instrument') return spec.fields.instrument.options[v.instrument];
  if (n.type === 'sampler') return '原音の高さ  ' + v.root;
  if (n.type === 'output') return 'ステレオ  /  48 kHz';
  if (n.type === 'rhythm') return v.hits + ' 拍  /  ' + v.count + ' 分割';
  const f = Object.entries(spec.fields).find(([, f]) => f.value !== undefined);
  if (!f) return spec.category;
  const [key, k] = f;
  return k.options?.[v[key]] ?? (k.kind === 'list' ? v[key] : k.label + '  ' + v[key]);
}
function draw() {
  view = groupView(graph, null, flat);
  ports = new Map();
  cards = new Map();
  $('cards').replaceChildren();
  arm(null);
  for (const n of view.entries) {
    const spec = nodeTypes[n.type],
      c = el('article', '', 'card');
    c.style.left = position(n).x + 'px';
    c.style.top = position(n).y + 'px';
    c.dataset.id = n.id;
    c.dataset.k = spec ? spec.output || 'audio' : 'group';
    c.classList.toggle('selected', selection.includes(n.id));
    cards.set(n.id, c);
    const top = el('strong'),
      caption = el('span', name(n));
    top.append(caption);
    c.tabIndex = 0;
    const exits = spec
      ? []
      : [
          ...new Set(
            view.edges
              .filter((e) => e.from === n.id && nodeTypes[view.items.get(e.source).type].output === 'audio')
              .map((e) => e.source),
          ),
        ];
    const soloId = spec && ['audio', 'notes'].includes(spec.output) ? n.id : exits.length === 1 ? exits[0] : null;
    if (soloId) {
      const solo = btn(
        '▶',
        () => {
          unlock();
          queue(true, soloId);
        },
        'single',
      );
      solo.title = name(n) + 'だけ再生';
      solo.setAttribute('aria-label', solo.title);
      top.append(solo);
    }
    const inside = el('div', '', 'inside'),
      mini = el('canvas', '', 'mini');
    mini.width = 300;
    mini.height = 80;
    inside.append(mini, el('div', summary(n, spec), 'caption'), el('div', '—', 'caption'));
    c.append(top, inside);
    c.ondblclick = (e) => {
      if (!e.target.closest('button')) {
        if (!spec) expand(n);
        else center(n);
      }
    };
    c.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target === c) {
        select(n.id);
        $('inspector').classList.add('open');
      }
    };
    const ins = [],
      outs = [];
    if (spec) {
      for (const [key, f] of Object.entries(spec.fields))
        if (f.value === undefined || n.inputs[key]) ins.push({ id: n.id, key, kind: f.kind, label: f.label });
      if (spec.output) outs.push({ id: n.id, kind: spec.output, label: typeNames[spec.output] });
    } else {
      for (const e of view.edges) {
        const f = nodeTypes[view.items.get(e.target).type].fields[e.key];
        if (e.to === n.id) ins.push({ id: e.target, key: e.key, kind: f.kind, label: f.label });
        if (e.from === n.id && !outs.some((v) => v.id === e.source))
          outs.push({ id: e.source, kind: f.kind, label: titleFor(e.source) });
      }
    }
    for (const list of [ins, outs])
      list.forEach((p, i) => {
        const k = socketId(p.id, p.key),
          dot = el('button', '', 'socket');
        const left = portrait() ? (178 * (i + 1)) / (list.length + 1) : p.key ? 0 : 179;
        const top = portrait() ? (p.key ? 0 : 141) : 29 + (103 * (i + 1)) / (list.length + 1);
        dot.dataset.port = k;
        dot.dataset.k = p.kind;
        dot.style.left = left + 'px';
        dot.style.top = top + 'px';
        dot.title = (p.key ? '入力 · ' : '出力 · ') + p.label;
        dot.setAttribute('aria-label', name(n) + ' ' + dot.title);
        dot.classList.toggle(
          'full',
          p.key ? !!view.items.get(p.id).inputs[p.key] : view.edges.some((e) => e.source === p.id),
        );
        dot.oncontextmenu = (e) => {
          e.preventDefault();
          disconnect(p);
        };
        dot.onclick = (e) => {
          if (e.detail === 0) wire(p);
        };
        ports.set(k, { ...p, x: left, y: top, card: c, dot });
        c.append(dot);
      });
    $('cards').append(c);
  }
  paintWires();
  minis();
  transform();
}
function expand(n) {
  flat = true;
  selection = [n.members[0]];
  while (!view.items.get(selected()).type) selection = [view.items.get(selected()).members[0]];
  refresh(true, false, false);
  center(view.items.get(selected()));
}
function inspect() {
  const box = $('controls'),
    n = view.items.get(selected());
  box.replaceChildren();
  if (!n) {
    box.append(el('p', 'ノードを選ぶと、音や接続を編集できます。'));
    return;
  }
  const spec = nodeTypes[n.type],
    tag = el('div', spec ? spec.category + '  /  ' + spec.label : 'グループ', 'tag');
  tag.dataset.k = spec ? spec.output || 'audio' : 'group';
  const input = el('input', '', 'nodeName');
  input.value = name(n);
  input.maxLength = 40;
  input.setAttribute('aria-label', 'ノード名');
  const modify = (fn, render = true) =>
    edit(
      (g) => {
        fn(indexGroups(g).items.get(n.id));
      },
      false,
      render,
    );
  input.onchange = () => modify((m) => (m.title = input.value.trim() || name(n)), false);
  box.append(tag, input);
  if (!spec) {
    box.append(
      el('p', '中のノードを表示して、音色や配線を編集できます。'),
      btn('中を開く', () => expand(n)),
    );
    for (const id of n.members) box.append(el('p', '• ' + titleFor(id)));
    return;
  }
  box.append(el('p', spec.help));
  if (n.type === 'part') {
    box.append(
      el(
        'p',
        {
          melody: '0 が基準音。1～9 と a b c は音階の上の音です。上部の音階を使います。',
          comp: 'x で和音、X で強く、o で弱く弾きます。',
          drum: 'x は通常、X は強打、o は弱打です。音色は次の楽器ノードで選びます。',
          bass: '0 は根音、2 は第3音、4 は第5音、7 はオクターブ、u は次の根音の半音下です。',
          arp: '0 から順に、和音の低い音から番号を指定します。',
        }[n.values.part],
      ),
    );
  }
  const actions = el('div', '', 'actions');
  if (['notes', 'audio'].includes(spec.output)) {
    const solo = btn('▶ 単独試聴', () => {
      unlock();
      queue(true, n.id);
    });
    solo.id = 'audition';
    actions.append(solo);
  }
  if (spec.output === 'audio')
    actions.append(
      btn('出力へ接続', () =>
        edit((g) => linkNodes(g, n.id, g.nodes.find((m) => m.type === 'output').id, 'sound')),
      ),
    );
  if (spec.output === 'notes')
    actions.append(
      btn('楽器を追加', () => {
        arm({ id: n.id, kind: 'notes' });
        insert('instrument');
      }),
    );
  box.append(actions);
  for (const [key, f] of Object.entries(spec.fields)) {
    const section = el('div', '', 'field'),
      row = el('div', '', 'params'),
      v = n.values[key],
      linked = n.inputs[key];
    const update = (value) => {
      const scroll = box.scrollTop;
      modify((m) => (m.values[key] = value));
      box.scrollTop = scroll;
    };
    section.append(row);
    box.append(section);
    if (Object.hasOwn(typeNames, f.kind)) {
      const port = { id: n.id, key, kind: f.kind };
      const plug = btn(
        f.label,
        () => {
          wire(port);
          $('inspector').classList.remove('open');
        },
        'plug' + (linked ? ' full' : ''),
      );
      plug.title = typeNames[f.kind] + 'を接続';
      section.dataset.k = f.kind;
      row.append(plug);
      if (linked) {
        const link = btn(
          titleFor(linked),
          () => {
            const owner = view.owner.get(linked);
            select(owner);
            center(view.items.get(owner));
          },
          'link',
        );
        const r = el('div', '', 'row');
        r.append(
          link,
          btn('外す', () => disconnect(port)),
        );
        section.append(r);
        continue;
      }
      if (v === undefined) {
        row.append(
          btn('＋ 接続', () => {
            arm(port);
            showMenu();
          }),
        );
        if (f.optional) row.append(el('small', '任意'));
        continue;
      }
    } else row.append(el('span', f.label));
    const multi = f.kind === 'bars' || f.kind === 'chart';
    const control = el(multi ? 'textarea' : f.options ? 'select' : 'input');
    control.dataset.key = key;
    control.setAttribute('aria-label', f.label);
    if (f.kind === 'number') {
      const range = el('input');
      range.type = 'range';
      control.type = 'number';
      for (const a of [range, control]) Object.assign(a, { min: f.min, max: f.max, step: f.step, value: v });
      range.setAttribute('aria-label', f.label + ' スライダー');
      range.oninput = () => (control.value = range.value);
      range.onchange = () => update(+range.value);
      control.onchange = () => {
        if (control.value === '') control.value = v;
        else update(+control.value);
      };
      row.append(control);
      section.append(range);
    } else {
      if (multi) {
        control.value = v;
        control.maxLength = 544;
        control.rows = f.kind === 'bars' ? 5 : 4;
        control.spellcheck = false;
      } else if (f.options) options(control, f.options, v);
      else {
        control.type = 'text';
        control.maxLength = 512;
        control.value = v;
      }
      control.onchange = () => update(control.value);
      section.append(control);
      if (f.options) picker(control);
    }
  }
  if (n.type === 'output')
    box.append(el('p', 'WAV はすべての音を含みます。MIDI と作曲室に渡すのは演奏情報のみです。'));
}
const surface = $('board');
function coords(e) {
  const rect = surface.getBoundingClientRect();
  return { x: (e.clientX - rect.x - x) / zoom, y: (e.clientY - rect.y - y) / zoom };
}
surface.onpointerdown = (e) => {
  if (e.button !== 0 || drag) return;
  const dot = e.target.closest('.socket'),
    card = e.target.closest('.card');
  if (e.target.closest('button') && !dot) return;
  drag = {
    startX: e.clientX,
    startY: e.clientY,
    x,
    y,
    id: card?.dataset.id,
    port: dot?.dataset.port,
    pointer: e.pointerId,
  };
  if (card && !dot) {
    const item = view.items.get(drag.id);
    drag.left = position(item).x;
    drag.top = position(item).y;
    if (!selection.includes(drag.id) || e.shiftKey) select(drag.id, e.shiftKey);
  }
  surface.setPointerCapture(e.pointerId);
};
surface.onpointermove = (e) => {
  if (!drag || drag.pointer !== e.pointerId) return;
  const dx = e.clientX - drag.startX,
    dy = e.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  if (drag.port) {
    drag.end = coords(e);
    paintWires();
  } else if (drag.id) {
    const c = cards.get(drag.id);
    c.style.left = Math.round(drag.left + dx / zoom) + 'px';
    c.style.top = Math.round(drag.top + dy / zoom) + 'px';
    paintWires();
  } else {
    x = drag.x + dx;
    y = drag.y + dy;
    transform();
  }
};
let lastTap = null;
surface.onpointerup = (e) => {
  if (!drag || drag.pointer !== e.pointerId) return;
  const d = drag;
  drag = null;
  if (d.port) {
    const dest = document.elementFromPoint(e.clientX, e.clientY)?.closest('.socket');
    const p = ports.get(d.port);
    if (d.moved) {
      arm(p);
      if (dest && dest.dataset.port !== d.port) wire(ports.get(dest.dataset.port));
    } else wire(p);
    paintWires();
  } else if (d.id && d.moved) {
    const c = cards.get(d.id);
    edit(
      (g) => {
        const item = indexGroups(g).items.get(d.id);
        const left = parseFloat(c.style.left),
          top = parseFloat(c.style.top);
        item.x = portrait() ? top / 0.83 : left;
        item.y = portrait() ? left / 1.29 : top;
      },
      false,
      false,
    );
  } else if (d.id && !e.shiftKey) {
    if (d.id === lastTap?.id && performance.now() - lastTap.time < 400 && !view.items.get(d.id).type) {
      expand(view.items.get(d.id));
      lastTap = null;
      return;
    }
    lastTap = { id: d.id, time: performance.now() };
    select(d.id);
    if (zoom < 0.49) center(view.items.get(d.id));
    if (matchMedia('(max-width:890px)').matches) $('inspector').classList.add('open');
  } else if (!d.id && !d.moved) arm(null);
};
surface.onpointercancel = () => {
  drag = null;
  draw();
};
surface.onwheel = (e) => {
  e.preventDefault();
  const rect = surface.getBoundingClientRect();
  changeZoom(Math.exp(-e.deltaY * 0.0014), e.clientX - rect.x, e.clientY - rect.y);
};
function nextId(g) {
  const { items } = indexGroups(g);
  let i = 1;
  while (items.has('n' + i)) i++;
  return 'n' + i;
}
function insert(type) {
  const g = clone(graph),
    id = nextId(g),
    w = surface.clientWidth,
    h = surface.clientHeight;
  const n = createNode(type, id, Math.round((w / 2 - x) / zoom - 90), Math.round((h / 2 - y) / zoom - 71));
  if (portrait()) [n.x, n.y] = [n.y / 0.83, n.x / 1.29];
  const from = pending && view.items.get(pending.id);
  if (from) {
    n.x = from.x + (pending.key ? -230 : 230);
    n.y = from.y;
  }
  const collides = () => g.nodes.some((t) => Math.abs(t.x - n.x) < 198 && Math.abs(t.y - n.y) < 151);
  while (collides()) n.y += 166;
  g.nodes.push(n);
  if (from) {
    if (pending.key) {
      const target = g.nodes.find((v) => v.id === from.id);
      const prev = target.inputs[pending.key];
      const socket = Object.keys(nodeTypes[type].fields).find(
        (k) => nodeTypes[type].fields[k].kind === pending.kind,
      );
      if (prev && socket) n.inputs[socket] = prev;
      target.inputs[pending.key] = id;
    } else {
      const k = Object.keys(nodeTypes[type].fields).find((k) => nodeTypes[type].fields[k].kind === pending.kind);
      n.inputs[k] = from.id;
    }
  } else if (nodeTypes[type].output === 'audio') {
    const final = g.nodes.find((n) => n.type === 'output');
    if (!final.inputs.sound) final.inputs.sound = id;
  }
  if (g.nodes.length === 2 && g.nodes[0].inputs.sound === id) arrange(g);
  validateGraph(g);
  mark();
  graph = g;
  selection = [id];
  flat = !!g.groups?.length;
  $('menu').close();
  $('inspector').classList.remove('open');
  refresh(true);
  if (zoom < 0.52) center(n);
}
function choices() {
  const box = $('choices');
  box.replaceChildren();
  const q = $('find').value.trim().toLowerCase();
  let cat = '';
  for (const [type, s] of Object.entries(nodeTypes)) {
    if (!s.output || ![s.label, s.help, type, s.category].join(' ').toLowerCase().includes(q)) continue;
    if (
      pending &&
      (pending.key ? s.output !== pending.kind : !Object.values(s.fields).some((f) => f.kind === pending.kind))
    )
      continue;
    if (cat !== s.category) {
      cat = s.category;
      box.append(el('h3', cat));
    }
    const b = btn('', () => guard(() => insert(type)));
    b.dataset.k = s.output;
    b.dataset.type = type;
    b.append(el('i', '', 'dot'), document.createTextNode(s.label), el('small', s.help));
    box.append(b);
  }
  if (!box.children.length) box.append(el('p', '該当するノードがありません。'));
}
function showMenu() {
  $('find').value = '';
  choices();
  $('menu').showModal();
  $('find').focus();
}

function remove() {
  const ids = selection.filter((id) => view.items.get(id).type !== 'output');
  if (!ids.length) return;
  edit((g) => {
    for (const id of ids) {
      if (!view.items.get(id).type) {
        g = ungroup(g, id);
        continue;
      }
      if (g.groups) g = moveItems(g, [id], null);
      g.nodes = g.nodes.filter((n) => n.id !== id);
      for (const n of g.nodes) for (const [k, v] of Object.entries(n.inputs)) if (v === id) delete n.inputs[k];
    }
    return g;
  });
}
function saveFile(bytes, ext, mime) {
  const stem = graph.title.replace(/[^a-zA-Z0-9ぁ-んァ-ヶ一-龠ー_-]/g, '_');
  save(bytes, stem + ext, mime);
}
$('new').onclick = () => openGraph(blankGraph());
$('load').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    if (file.size > 2048000) throw Error('JSON が大きすぎます。');
    openGraph(parseGraph(await file.text()), '', false, true);
  } catch (e) {
    status('読込失敗　' + e.message, true);
  }
};
$('save').onclick = () => saveFile(JSON.stringify(graph, null, 2), '.nodes.json', 'application/json');
$('wav').onclick = () => guard(() => saveFile(encodeWAV(allResult.pcm), '.wav', 'audio/wav'));
$('midi').onclick = () => guard(() => saveFile(encodeMIDI(allResult.project), '.mid', 'audio/midi'));
$('roll').onclick = () =>
  guard(() => {
    sessionStorage.setItem('aimusic.fromNodes', JSON.stringify(allResult.project));
    window.open('./index.html?from=nodes', '_blank');
  });
$('monitor').oninput = () => {
  if (level) level.gain.value = +$('monitor').value;
};
$('play').onclick = playOutput;
$('stop').onclick = stop;
$('wave').onclick = (e) => {
  if (result?.pcm) start(result.pcm, (e.offsetX / $('wave').clientWidth) * result.pcm.report.seconds);
};
$('add').onclick = showMenu;
$('find').oninput = choices;
$('undo').onclick = () => travel(historyBack, historyNext);
$('redo').onclick = () => travel(historyNext, historyBack);
$('copy').onclick = () => {
  const id = nextId(graph);
  edit((g) => {
    const n = clone(view.items.get(selected()));
    n.id = id;
    n.x += 24;
    n.y += 158;
    g.nodes.push(n);
  }, true);
  if (view.items.has(id)) select(id);
};
$('delete').onclick = remove;
$('group').onclick = () =>
  guard(() => {
    const title = prompt('グループ名', 'パート');
    if (!title) return;
    const g = groupItems(graph, selection, title);
    mark();
    graph = g;
    selection = [g.groups.at(-1).id];
    flat = false;
    refresh(true, false);
  });
$('flat').onclick = () => {
  flat = !flat;
  refresh(true, false, false);
};
$('fit').onclick = fitAll;
$('plus').onclick = () => changeZoom(1.24);
$('minus').onclick = () => changeZoom(1 / 1.24);
$('layout').onclick = () =>
  edit(
    (g) => {
      arrange(g);
      arrangeGroups(g);
    },
    true,
    false,
  );
$('cancel').onclick = () => arm(null);
$('disconnect').onclick = () => disconnect(pending);
$('samples').onclick = () => $('library').classList.add('open');
$('showInspector').onclick = () => $('inspector').classList.add('open');
$('resume').onclick = () => guard(() => openGraph(parseGraph(saved)));
$('search').oninput = examplesList;
$('more').onclick = () => {
  const box = $('mobileActions');
  box.replaceChildren();
  for (const id of ['new', 'load', 'save', 'wav', 'midi', 'group', 'flat']) {
    const b = btn($(id).textContent, () => {
      $('files').close();
      $(id).click();
    });
    b.disabled = $(id).disabled;
    box.append(b);
  }
  $('files').showModal();
};
for (const b of document.querySelectorAll('.close'))
  b.onclick = () => {
    b.closest('aside')?.classList.remove('open');
    b.closest('dialog')?.close();
  };
for (const d of document.querySelectorAll('dialog'))
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
options($('scale'), scaleNames, 'major');
for (let i = 36; i <= 84; i++)
  $('root').add(
    new Option(
      ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][i % 12] + (Math.floor(i / 12) - 1),
      i,
    ),
  );
for (const s of document.querySelectorAll('.song select')) updatePickers.push(picker(s));
for (const k of ['title', 'scale', 'root', 'bars', 'tempo', 'seed', 'loop', 'beats'])
  $(k).onchange = () => {
    let val = k === 'loop' ? $(k).checked : $(k).value;
    if (!['title', 'scale', 'loop'].includes(k)) val = Number(val);
    edit((g) => {
      g[k] = val;
    });
    sync();
  };
$('dice').onclick = () =>
  edit((g) => {
    g.seed = Math.floor(Math.random() * 1000000);
  });
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') {
    arm(null);
    $('inspector').classList.remove('open');
    $('library').classList.remove('open');
    return;
  }
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) source ? stop() : playOutput();
  }
  if (e.key === 'Delete') remove();
  if (e.shiftKey && e.code === 'KeyA') showMenu();
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
    e.preventDefault();
    $(e.shiftKey ? 'redo' : 'undo').click();
  }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyG') {
    e.preventDefault();
    $('group').click();
  }
});
window.addEventListener('resize', () => {
  draw();
  fitAll();
  drawWave();
});
window.addEventListener('pagehide', stop);

examplesList();
const chosen = new URLSearchParams(location.search).get('sample');
const initial = examples.find((e) => e.id === chosen) || examples[0];
if (battle) {
  openGraph(examples.find(e => e.id === 'S1').graph, 'S1');
  const send = document.createElement('button');
  send.id = 'battleReturn';
  send.className = 'main';
  send.textContent = '演出へ戻す';
  send.disabled = true;
  $('play').before(send);
  send.onclick = () => guard(() => {
    if (!host || host.closed) throw Error('演出スタジオが閉じています。JSON 保存を使ってください。');
    const text = JSON.stringify(graph);
    parseGraph(text);
    host.postMessage({ type: 'battle-return', text }, targetOrigin);
  });
  window.addEventListener('message', e => {
    if (e.source !== host || e.origin !== hostOrigin) return;
    if (e.data?.type === 'battle-ok') status('演出スタジオへ反映しました。');
    if (e.data?.type !== 'battle-load' || !send.disabled) return;
    guard(() => {
      openGraph(parseGraph(e.data.text));
      send.disabled = false;
      status('編集したら「演出へ戻す」を押してください。');
    });
  });
  host.postMessage({ type: 'battle-ready' }, targetOrigin);
} else if (!chosen && saved) {
  try {
    openGraph(parseGraph(saved));
  } catch {
    openGraph(initial.graph, initial.id);
  }
} else openGraph(initial.graph, initial.id);
