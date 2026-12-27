import {PPQ, INSTRUMENTS} from './core.mjs';

export const pitchName = p => ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12] + (Math.floor(p/12)-1);
const drumNames = {36:'KICK',38:'SNARE',42:'HAT',46:'OPEN'};

export function visibleBars(project, first, count) {
  const bar = Math.min(project.bars, Math.max(1, Math.trunc(first) || 1));
  const ticks = PPQ * project.beatsPerBar;
  const bars = Math.min(count, project.bars - bar + 1);
  return {bar, bars, start:(bar-1)*ticks, span:bars*ticks};
}

export function playbackFrames(project, region, sampleRate) {
  const frame = tick => Math.round(tick / PPQ * 60 / project.tempo * sampleRate);
  return [frame(region.start), frame(region.start + region.span)];
}

export function fitPitch(track, rows) {
  const pitches = track?.notes.map(n => n.pitch) ?? [];
  const center = INSTRUMENTS[track?.instrument]?.drum ||
    (pitches.length ? (Math.min(...pitches)+Math.max(...pitches))/2 : 65);
  return Math.min(109-rows, Math.max(21, Math.round(center - (rows-1)/2)));
}

export function paintRoll(canvas, g, track, noteId, drag, seconds) {
  const {p, low, rows, start, span, snap, width, height, left, top, row} = g;
  const drum = INSTRUMENTS[track?.instrument]?.drum;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width/width, 0, 0, canvas.height/height, 0, 0);
  ctx.fillStyle = '#111b29';
  ctx.fillRect(0,0,width,height);
  ctx.textBaseline = 'middle';
  const x = tick => left + (tick-start)/span*(width-left);
  const y = pitch => top + (low+rows-1-pitch)*row;
  const playhead = seconds === null ? -1 : seconds * p.tempo / 60 * PPQ;
  const active = new Set();
  for (const n of track?.notes ?? []) {
    if (n.start <= playhead && n.start+n.duration > playhead) active.add(n.pitch);
  }

  for (let pitch=low; pitch<low+rows; pitch++) {
    const black = [1,3,6,8,10].includes(pitch%12);
    const base = pitch%12 === 0;
    const at = y(pitch);
    ctx.fillStyle = drum && pitch !== drum ? '#101923' :
      pitch === drum || base ? '#254052' : black ? '#172534' : '#1e2d3f';
    ctx.fillRect(left,at,width-left,row-1);
    ctx.fillStyle = active.has(pitch) ? '#ffca86' :
      drum ? (pitch === drum ? '#69e6c4' : '#27394c') : black ? '#0a131f' : base ? '#8adaff' : '#d3dfed';
    ctx.fillRect(0,at,left-2,row-1);
    ctx.fillStyle = (black && !active.has(pitch) && !drum) ? '#95abc1' : '#122132';
    ctx.font = (base ? 'bold ' : '')+'11px monospace';
    ctx.fillText(drum ? (pitch===drum ? (drumNames[drum] ?? pitchName(drum)) : '') : pitchName(pitch),5,at+row/2);
  }
  const beats = p.beatsPerBar;
  for (let tick=start; tick<start+span; tick+=snap) {
    const at = Math.round(x(tick));
    const bar = tick%(beats*PPQ) === 0;
    ctx.fillStyle = bar ? '#7791a9' : tick%PPQ === 0 ? '#4d637e' : '#2e4056';
    ctx.fillRect(at,top,1,height-top);
    if (tick%PPQ===0) {
      ctx.fillStyle = bar ? '#8ce9d1' : '#9bb2c9';
      ctx.font = bar ? 'bold 13px monospace' : '11px monospace';
      const number = tick/PPQ%beats+1;
      ctx.fillText(bar ? (tick/(beats*PPQ)+1)+'.1' : number,at+4,top/2);
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(left,top,width-left,height-top);
  ctx.clip();
  function draw(n) {
    if (n.pitch<low || n.pitch>=low+rows || n.start+n.duration<=start || n.start>=start+span) return;
    const at = x(n.start), w = x(n.start+n.duration)-at, b = y(n.pitch);
    const selected = n.id === noteId;
    const sounding = playhead>=n.start && playhead<n.start+n.duration;
    ctx.fillStyle = selected ? '#ffca86' : sounding ? '#f7ffff' : '#69e6c4';
    ctx.globalAlpha = selected || sounding ? 1 : 0.56+n.velocity/290;
    ctx.beginPath();
    ctx.roundRect(at+1,b+1,Math.max(2,w-2),row-3,3);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0f393a';
    if (w>36 && !drum) ctx.fillText(pitchName(n.pitch),at+4,b+row/2);
    if (w>20) ctx.fillRect(at+w-6,b+4,2,row-9);
  }
  for (const n of track?.notes ?? []) if (n.id!==drag?.note.id) draw(n);
  if (drag) draw(drag.note);
  ctx.restore();
  if (playhead>=start && playhead<start+span) {
    ctx.fillStyle = '#ffca86';
    ctx.fillRect(x(playhead),0,2,height);
  }
}
