const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
 try{
 const p=await browser.newPage();p.setDefaultTimeout(3000);
 await p.goto(require('node:url').pathToFileURL(require.resolve('../wave.html')).href);
 await p.fill('#a','40');await p.fill('#b','400');await p.click('#trim');
 assert.equal(await p.evaluate(()=>clip.length),17280);
 await p.click('#fade');
 assert.equal(await p.evaluate(()=>Math.abs(clip.getChannelData(0).at(-1))),0);
 await p.check('#loop');await p.click('#play');await p.waitForFunction(()=>playback?.loop);
 await p.click('#stop');await p.click('#undo');await p.click('#undo');
 assert.equal(await p.evaluate(()=>clip.length),48000);
 await p.click('#redo');
 const save=p.waitForEvent('download');await p.click('#export');
 const path=await (await save).path();
 assert.equal(require('node:fs').statSync(path).size,44+2*17280);
 await p.setInputFiles('#file',path);await p.waitForFunction(()=>original.length===17280);
 await p.setInputFiles('#file',{name:'bad.wav',mimeType:'audio/wav',buffer:Buffer.from('bad')});
 await p.waitForSelector('#msg.error');assert.equal(await p.evaluate(()=>original.length),17280);
 }finally{await browser.close()}
})();
