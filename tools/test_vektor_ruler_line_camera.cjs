const assert=require('node:assert/strict');
const fs=require('node:fs');
const puppeteer=require('puppeteer');
(async()=>{
 const executablePath=process.env.PUPPETEER_EXECUTABLE_PATH||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
 const browser=await puppeteer.launch({headless:true,executablePath,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
  const page=await browser.newPage();await page.setViewport({width:1400,height:1000});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.argv[2]||'http://127.0.0.1:8765')+'/vektor-viktor.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{setPageSize('A4');zoomReset();});
  const point=async(x,y)=>page.evaluate(([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return {x:p.x,y:p.y};},[x,y]);
  const clickPoint=async(x,y)=>{const p=await point(x,y);await page.mouse.click(p.x,p.y);};
  await page.click('[data-tool="measure"]');await clickPoint(30,30);await clickPoint(60,70);
  const rulerLabel=await page.$eval('#vvRulerOverlay text',el=>el.textContent);assert.ok(Math.abs(parseFloat(rulerLabel)-50)<0.3);
  await page.evaluate(()=>zoomBy(1.25));assert.equal(await page.$eval('#vvRulerOverlay text',el=>el.textContent),rulerLabel);
  assert.equal(await page.evaluate(()=>objects.length),0);
  assert.equal(await page.evaluate(()=>!!prepareSvgExport().querySelector('#vvRulerOverlay')),false);
  assert.equal(await page.evaluate(()=>serializeEditableProject().objects.length),0);
  await page.click('[data-tool="select"]');assert.equal(await page.$('#vvRulerOverlay'),null);
  await page.click('#btnSnap');assert.equal(await page.$eval('#btnSnap',el=>el.getAttribute('aria-pressed')),'true');await page.click('#btnSnap');
  for(const [x,y,axis] of [[85,48,'y'],[48,85,'x']]){
   await page.click('[data-tool="line"]');const a=await point(40,40),b=await point(x,y);
   await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:4});
   await page.keyboard.down('Control');
   assert.equal(await page.evaluate(axis=>currentPath.getAttribute(axis+'2')===currentPath.getAttribute(axis+'1'),axis),true,'Ctrl updates without pointer motion');
   await page.keyboard.up('Control');
   assert.ok(Math.abs(await page.evaluate(axis=>+currentPath.getAttribute(axis+'2'),axis)-(axis==='x'?x:y))<0.3,'Ctrl release restores endpoint');
   await page.keyboard.down('Control');await page.mouse.up();await page.keyboard.up('Control');
   const line=await page.evaluate(()=>{const el=objects.at(-1).el;return ['x1','y1','x2','y2'].map(n=>+el.getAttribute(n));});
   assert.ok(axis==='x'?Math.abs(line[0]-line[2])<0.001:Math.abs(line[1]-line[3])<0.001,'Final line axis locked');
  }
  await page.click('[data-tool="camera"]');await page.waitForFunction(()=>cameraStream&&cameraVideoEl.readyState>=2);
  await page.evaluate(()=>window.testTracks=cameraStream.getTracks());
  await page.click('#cameraShoot');
  assert.equal(await page.evaluate(()=>testTracks.every(t=>t.readyState==='ended')),true,'Camera stops after capture');
  await page.click('#cameraRetake');await page.waitForFunction(()=>cameraStream&&cameraVideoEl.readyState>=2);
  await page.click('#cameraShoot');await page.click('#cameraInsert');
  await page.waitForFunction(()=>objects.some(o=>o.type==='image'));
  assert.equal(await page.evaluate(()=>cameraStream===null&&!cameraModalEl.classList.contains('show')),true);
  await page.click('[data-tool="camera"]');await page.waitForFunction(()=>cameraStream&&cameraVideoEl.readyState>=2);
  await page.click('#cameraShoot');await page.click('#cameraTrace');await page.waitForSelector('#traceModal.show');
  await page.evaluate(()=>document.getElementById('traceModal').classList.remove('show'));
  await page.click('[data-tool="camera"]');await page.waitForFunction(()=>cameraStream&&cameraVideoEl.readyState>=2);
  await page.evaluate(()=>window.testTracks=cameraStream.getTracks());await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>!cameraModalEl.classList.contains('show')&&testTracks.every(t=>t.readyState==='ended')),true,'Escape stops camera');
  await page.evaluate(()=>Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('Denied','NotAllowedError')}}));
  await page.click('[data-tool="camera"]');await page.waitForSelector('#cameraStatus.error');
  assert.equal(await page.$eval('#cameraShoot',el=>el.disabled),true);await page.click('#cameraClose');
  assert.deepEqual(errors,[]);console.log('PASS: ruler, Snap state, Ctrl line lock, camera capture/retake/insert/trace/close/denial');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
