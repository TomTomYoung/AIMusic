import fs from 'node:fs/promises';
import path from 'node:path';
import { compose } from '../src/compose.mjs';
try {
  const output=process.argv[2];if(!output||process.argv.length!==3)throw Error('Usage: node scripts/make-demo.mjs NEW_OUTPUT_DIRECTORY');
  await fs.mkdir(path.dirname(path.resolve(output)),{recursive:true});await fs.mkdir(output);
  for(const theme of['field','town','battle']){
    const project=compose({theme});
    const job={format:'aimusic-job',version:1,project,batches:[],render:{sampleRate:44100,mode:'loop'}};
    await fs.writeFile(path.join(output,`${theme}.job.json`),JSON.stringify(job,null,2)+'\n',{flag:'wx'});
  }
  console.log(`Three editable example scores created: ${output}`);
} catch(e){console.error(e.message);process.exitCode=1;}
