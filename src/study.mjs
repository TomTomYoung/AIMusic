import {blankProject, newTrack, PPQ, validateProject} from './core.mjs';

// The listening page and the editable score always play the same two bars.
export function pianoStudy(velocity = 79) {
  const project = blankProject('piano-study');
  const piano = newTrack('piano', 'ピアノ', 'grandPiano');
  Object.assign(project, {title: '雨あがり', tempo: 112, bars: 2, tracks: [piano]});
  piano.volume = 0.92;
  const phrase = [[60,2],[64,1],[67,1],[71,3],[69,1], [67,2],[62,2],[64,1],[60,3]];
  let start = 0;
  for (const [pitch, steps] of phrase) {
    const duration = steps * PPQ / 2;
    piano.notes.push({id: 'n' + start, pitch, start, duration, velocity});
    start += duration;
  }
  return validateProject(project);
}

export function studyFromURL(search) {
  const params = new URLSearchParams(search);
  if (params.get('demo') !== 'piano') return null;
  const v = Number(params.get('velocity'));
  return pianoStudy(Number.isInteger(v) && v >= 1 && v <= 127 ? v : 79);
}
