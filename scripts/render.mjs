import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { renderProjectPCM,encodeWAV,encodeMIDI } from '../src/audio.mjs';
import { executeJob } from '../src/agent.mjs';
import { validateProject } from '../src/core.mjs';
const [input,output]=process.argv.slice(2);
try {
  if(!input||!output||process.argv.length!==4)throw Error('Usage: node scripts/render.mjs INPUT.music.json OUTPUT_DIRECTORY');
  const stat=await fs.stat(input);if(stat.size>2000000)throw Error('Input exceeds 2MB');
  const parsed=JSON.parse(await fs.readFile(input,'utf8'));
  const {project,options}=parsed.format==='aimusic-job'?executeJob(parsed):{project:validateProject(parsed),options:{sampleRate:44100,mode:'tail'}};
  // Finish all computation before creating a new, never-overwritten output directory.
  const pcm=await renderProjectPCM(project,options),wav=encodeWAV(pcm),midi=encodeMIDI(project),score=JSON.stringify(project,null,2)+'\n';
  const files={'song.wav':wav,'song.mid':midi,'project.music.json':new TextEncoder().encode(score)};
  const inventory=Object.entries(files).map(([file,bytes])=>({file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}));
  const report={format:'aimusic-render-report',version:1,projectId:project.id,...pcm.report,files:inventory,githubStored:false,reviewStatus:'candidate'};
  await fs.mkdir(output,{recursive:false});
  for(const [name,bytes]of Object.entries(files))await fs.writeFile(path.join(output,name),bytes,{flag:'wx'});
  await fs.writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(report,null,2));
} catch(e) { console.error(`${e.code||'ERROR'}: ${e.message}`);process.exitCode=1; }
