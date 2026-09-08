import { MusicCore,VERSION,PPQ,LIMITS,COMMANDS,INSTRUMENTS,MusicError,record,check } from './core.mjs';
import { renderPCM,encodeWAV,encodeMIDI,RENDER_VERSION } from './audio.mjs';
import { compose } from './compose.mjs';
export function executeJob(job) {
  record(job,['format','version','project','batches'],['render']);
  check(job.format==='aimusic-job'&&job.version===1,'UNSUPPORTED_VERSION','aimusic-job version 1が必要です');
  check(Array.isArray(job.batches)&&job.batches.length<=32,'RESOURCE_LIMIT','batchesは32件までです');
  const core=new MusicCore(job.project);
  for(const batch of job.batches)core.applyBatch(batch);
  if(job.render)record(job.render,[],['sampleRate','mode']);
  return {project:core.getProject(),options:job.render??{}};
}
/** Adapter boundary: renderer may be a Worker, Node or an injected test double. */
export function createAgent({project=compose(),onChange=()=>{},renderer=async(p,o)=>renderPCM(p,o)}={}) {
  const core=new MusicCore(project);
  const changed=f=>{const s=f();if(!s.replayed)onChange(s);return s;};
  async function render(options={}) {
    record(options,[],['sampleRate','mode']);const state=core.getState(),p=core.getProject();
    const pcm=await renderer(p,options);
    check(core.getState().revision===state.revision,'STALE_RENDER','生成中に原稿が変わったため、この音声は採用しません');
    return {...pcm,projectId:state.projectId,revision:state.revision};
  }
  return Object.freeze({
    getCapabilities:()=>({version:VERSION,apiVersion:'music-agent/1',projectVersion:'aimusic-project/1',jobVersion:'aimusic-job/1',renderer:RENDER_VERSION,
      ppq:PPQ,commands:COMMANDS,instruments:INSTRUMENTS,limits:LIMITS,webMCPRegistered:false,githubPublishing:false,midiImport:false,audioRecording:false}),
    getState:()=>core.getState(),getProject:()=>core.getProject(),
    applyBatch:input=>changed(()=>core.applyBatch(input)),
    replaceProject:input=>changed(()=>core.replaceProject(input)),
    undo:input=>changed(()=>core.undo(input)),redo:input=>changed(()=>core.redo(input)),
    compose(input){record(input,['projectId','expectedRevision','replace','settings']);return changed(()=>core.replaceProject({projectId:input.projectId,expectedRevision:input.expectedRevision,replace:input.replace,project:compose(input.settings)}));},
    runJob(input){record(input,['projectId','expectedRevision','replace','job']);core.assertContext(input);const result=executeJob(input.job);return changed(()=>core.replaceProject({projectId:input.projectId,expectedRevision:input.expectedRevision,replace:input.replace,project:result.project}));},
    render,analyze:async options=>(await render(options)).report,
    async exportWAV(options={}){const pcm=await render(options);return {bytes:encodeWAV(pcm),mimeType:'audio/wav',report:pcm.report,projectId:pcm.projectId,revision:pcm.revision};},
    exportMIDI:()=>({bytes:encodeMIDI(core.getProject()),mimeType:'audio/midi',...core.getState()}),
    preparePublish(){throw new MusicError('PUBLISH_UNAVAILABLE','GitHub保存は未接続です。書き出しファイルをGitHub連携から格納してください');}
  });
}
