const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
 try{
 const p=await b.newPage();p.setDefaultTimeout(3000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(require('node:url').pathToFileURL(require.resolve('../wave.html')).href+'#sync');
 const input=async list=>p.setInputFiles('#events',{name:'events.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(list))});
 await input([{type:'命中',ms:50,frame:1},{type:'命中',ms:360,frame:9},{type:'画面振動',ms:355}]);
 await p.waitForSelector('#hits option:nth-child(2)',{state:'attached'});
 assert.match(await p.textContent('#offset'),/-30 ms/);
 await p.selectOption('#hits','1');
 await p.click('#preview');await p.waitForFunction(()=>document.querySelector('#preview').textContent.includes('先頭'));
 await p.locator('#timeline').click({position:{x:400,y:90}});
 assert.notEqual(await p.inputValue('#strike'),'80');
 await p.click('#halt');await p.fill('#strike','140');await p.locator('#strike').blur();
 const out=p.waitForEvent('download');await p.click('#saveSync');
 const json=JSON.parse(require('fs').readFileSync(await (await out).path()));
 assert.equal(json.startMs,220);assert.equal(json.events.length,2);await input(json);
 await p.waitForFunction(()=>document.querySelector('#syncMsg').textContent.includes('対応音源'));
 assert.equal(await p.inputValue('#hits'),'1');assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();
