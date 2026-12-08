import {weapons,strokes,materials,pitches} from './se-instruments.mjs';

export const contacts = {
  wall: {name:'壁への接触', phrase:'壁に当たった瞬間の打音', use:'ダンジョン移動時の壁への接触',
    historyPages:{se_bump:'壁への接触'}, event:'接触', onset:0, range:[0,180], history:{'old-wall':'変更前の壁への接触'}},
  shield: {name:'盾割り', phrase:'ミシッ、メキメキ、バキィン！', use:'怒角の盾割り、片鋏の盾割り',
    historyPages:{shield_crack:'盾割り'}, event:'折れる音', onset:278, range:[210,560], history:{'old-smash':'重打・二段の落とし'}},
  ice: {name:'氷の崩壊', phrase:'ピシ……ピシピシ、パリィン！', use:'氷縛、冬至の封輪、蒼骨の冷気',
    historyPages:{ice_fracture_se_skill_glacier:'氷縛',ice_fracture_se_skill_ice:'冬至の封輪・蒼骨の冷気'},
    event:'砕ける音', onset:282, range:[205,560], history:{'old-glacier':'氷縛・氷柱崩し（氷縛）','old-ice':'氷術・晶片（冬至の封輪、蒼骨の冷気）'}}
};
export const choices = {weapon:weapons,stroke:strokes,material:materials,pitch:pitches};
const header = {format:'aimusic-se-lab',version:1};
export function initialRecipe(source) {
  if (source === 'instrument') return {...header,source,weapon:'sword',stroke:'hit',material:'wood',pitch:'C4'};
  if (!Object.hasOwn(contacts,source)) throw Error('未対応の素材です。');
  return {...header,source,onsetMs:contacts[source].onset,bodyDb:0,edgeDb:0};
}
export function readLabRecipe(value) {
  if (value?.format !== header.format || value.version !== header.version) throw Error('この効果音工房の第1版原稿を指定してください。');
  const result = initialRecipe(value.source);
  if (Object.keys(value).some(key=>!Object.hasOwn(result,key))) throw Error('未対応の原稿項目があります。');
  if (value.source === 'instrument') {
    for (const [key,options] of Object.entries(choices)) {
      if (typeof value[key] !== 'string' || !Object.hasOwn(options,value[key])) throw Error('武器・奏法・材質・音高を確認してください。');
      result[key] = value[key];
    }
  } else {
    const ranges = {onsetMs:contacts[value.source].range,bodyDb:[-18,9],edgeDb:[-18,9]};
    for (const [key,[min,max]] of Object.entries(ranges)) {
      if (!Number.isInteger(value[key]) || value[key]<min || value[key]>max) throw Error(key+' が設定範囲外です。');
      result[key] = value[key];
    }
  }
  return result;
}
export function describe(recipe) {
  if (recipe.source === 'instrument') return [weapons[recipe.weapon].name,strokes[recipe.stroke],materials[recipe.material].name,pitches[recipe.pitch][0]].join(' ／ ');
  return contacts[recipe.source].name+' ／ '+recipe.onsetMs+' ms ／ 低域 '+recipe.bodyDb+' dB ／ 高域 '+recipe.edgeDb+' dB';
}

// All seven bundled files have a canonical PCM16 RIFF header. Keep their native clock.
export function decodeContact(bytes) {
  const v = new DataView(bytes);
  if (bytes.byteLength<44 || v.getUint32(0)!==0x52494646 || v.getUint32(8)!==0x57415645 ||
      v.getUint32(12)!==0x666d7420 || v.getUint32(16,true)!==16 || v.getUint16(20,true)!==1 ||
      v.getUint16(34,true)!==16 || v.getUint32(36)!==0x64617461 ||
      v.getUint32(40,true)!==bytes.byteLength-44) throw Error('基準WAVを読み込めません。');
  const channels = v.getUint16(22,true), sampleRate = v.getUint32(24,true);
  const frames = (bytes.byteLength-44)/(2*channels);
  if (![1,2].includes(channels) || !Number.isInteger(frames) || frames<=0 || ![22050,32000].includes(sampleRate)) throw Error('非対応の基準WAVです。');
  function channel(index) {
    const samples = new Float32Array(frames);
    for (let i=0; i<frames; i++) {
      const x = v.getInt16(44+2*(i*channels+index),true);
      samples[i] = x/(x<0 ? 32768 : 32767);
    }
    return samples;
  }
  const left = channel(0);
  return {sampleRate,channels,left,right:channels === 1 ? left : channel(1)};
}

// Move the whole final gesture. Its fracture edge and low body retain their internal timing.
export function renderContact(reference, recipe) {
  const edit = readLabRecipe(recipe);
  const {sampleRate,channels} = reference;
  const frame = ms=>Math.round(ms*sampleRate/1000);
  const split = frame(contacts[edit.source].onset), start = frame(edit.onsetMs);
  const body = 10**(edit.bodyDb/20), edge = 10**(edit.edgeDb/20);
  const coefficient = 1-Math.exp(-2*Math.PI*420/sampleRate);
  let peak = 0;
  function channel(samples) {
    const out = new Float32Array(Math.max(split,start+samples.length-split));
    out.set(samples.subarray(0,split));
    let low = 0;
    for (let i=split; i<samples.length; i++) {
      const x = samples[i];
      low += coefficient*(x-low);
      out[start+i-split] += x+(body-1)*low+(edge-1)*(x-low);
    }
    for (let i=0; i<out.length; i++) {
      peak = Math.max(peak,Math.abs(out[i]));
      out[i] = Math.max(-1,Math.min(1,out[i]));
    }
    return out;
  }
  const left = channel(reference.left), right = channels === 1 ? left : channel(reference.right);
  return {sampleRate,channels,left,right,peak};
}
