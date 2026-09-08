import { renderPCM } from './audio.mjs';
self.onmessage = ({data}) => {
  try { const pcm=renderPCM(data.project,data.options); self.postMessage({id:data.id,...pcm},[pcm.left.buffer,pcm.right.buffer]); }
  catch(error) { self.postMessage({id:data.id,error:{code:error.code||'RENDER_FAILED',message:error.message}}); }
};
