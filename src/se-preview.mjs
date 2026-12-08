export function bindPreview(getClip, report, labelA = '旧版 A') {
  const $ = id => document.getElementById(id);
  let context, master, musicPromise, serial = 0;
  const active = new Set(), messages = new Set();
  function stop() {
    serial++;
    for (const id of messages) clearTimeout(id);
    messages.clear();
    for (const node of active) {
      node.stop();
      node.disconnect();
    }
    active.clear();
  }
  function bufferFor(pcm) {
    const buf=context.createBuffer(2,pcm.left.length,pcm.sampleRate);
    buf.copyToChannel(pcm.left,0); buf.copyToChannel(pcm.right,1);
    return buf;
  }
  function schedule(buf, at, gain, duration, fadeOut=false) {
    const node=context.createBufferSource(), level=context.createGain();
    node.buffer=buf; level.gain.value=gain;
    if(fadeOut){
      level.gain.setValueAtTime(0,at);
      level.gain.linearRampToValueAtTime(gain,at+.025);
      level.gain.setValueAtTime(gain,at+duration-.04);
      level.gain.linearRampToValueAtTime(0,at+duration);
    }
    node.connect(level).connect(master);
    active.add(node);
    node.onended=()=>{active.delete(node);node.disconnect();level.disconnect();};
    node.start(at,0,duration);
  }
  function announce(text, at) {
    const ticket=serial;
    const id=setTimeout(()=>{messages.delete(id);if(ticket===serial)report(text);},Math.max(0,(at-context.currentTime)*1000));
    messages.add(id);
  }
  async function play(which) {
    stop();
    const ticket=serial;
    try {
      if(!context) {
        context=new AudioContext();
        master=context.createGain();
        master.connect(context.destination);
      }
      master.gain.value=$('level').valueAsNumber/100;
      await context.resume();
      if(ticket!==serial)return;
      let bgm;
      if($('withBgm').checked) {
        musicPromise ??= fetch(new URL('../examples/se/battle-v2.ogg', import.meta.url)).then(r=>{if(!r.ok)throw Error('BGMを読み込めません。');return r.arrayBuffer();}).then(b=>context.decodeAudioData(b))
          .catch(error=>{musicPromise=undefined;throw error;});
        bgm=await musicPromise;
      }
      if(ticket!==serial)return;
      const clips=which.map(letter=>bufferFor(getClip(letter)));
      const lead = bgm ? 0.25 : 0, tail = bgm ? 0.18 : 0;
      const windowLength=lead+Math.max(...clips.map(b=>b.duration))+tail;
      const first=context.currentTime+.035;
      clips.forEach((clip,i)=>{
        const when=first+i*(windowLength+.32);
        if(bgm)schedule(bgm,when,.32,windowLength,true);
        schedule(clip,when+lead,.64,clip.duration);
        announce((which[i]==='A'?labelA:'編集版 B')+' を試聴中',when);
      });
      announce('試聴が終わりました。',first+(clips.length-1)*(windowLength+.32)+windowLength);
    } catch(error) {if(ticket===serial){stop();report('試聴できませんでした。'+error.message);}}
  }
  $('listenA').onclick=()=>play(['A']);
  $('listenB').onclick=()=>play(['B']);
  $('compare').onclick=()=>play(['A','B']);
  $('stop').onclick=()=>{stop();report('停止しました。');};
  $('withBgm').onchange=()=>{stop();report('試聴条件を変更しました。');};
  $('level').oninput=()=>{if(master)master.gain.setTargetAtTime($('level').valueAsNumber/100,context.currentTime,.012);};
  window.addEventListener('pagehide',stop);
  return stop;
}
