const assert=require('node:assert/strict');
const fs=require('node:fs');
const puppeteer=require('puppeteer');
(async()=>{
 const executablePath=process.env.PUPPETEER_EXECUTABLE_PATH||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
 const browser=await puppeteer.launch({headless:true,executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();await page.setViewport({width:1400,height:1000});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.argv[2]||'http://127.0.0.1:8765')+'/vektor-viktor.html',{waitUntil:'domcontentloaded'});
  const point=async(x,y)=>page.evaluate(([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return {x:p.x,y:p.y};},[x,y]);
  const clickPoint=async(x,y)=>{const p=await point(x,y);await page.mouse.click(p.x,p.y);};
  for(const mode of ['cut','gray']){
   await page.evaluate(mode=>{clearAll();setPageSize('A4');zoomReset();snapEnabled=false;currentMode=mode;},mode);
   await page.click('[data-tool="bezier"]');
   const start=await point(60,60),handle=await point(75,45);
   await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(handle.x,handle.y,{steps:5});await page.mouse.up();
   await clickPoint(100,90);await clickPoint(65,65);
   await page.click('[data-tool="select"]');
   const state=await page.evaluate(()=>({count:objects.length,d:objects[0]?.el.getAttribute('d'),fill:objects[0]?.el.getAttribute('fill'),drawing:isDrawing,anchors:bezierAnchors.length,temp:tempG.children.length}));
   assert.equal(state.count,1,'Switching commits the curve');assert.ok(state.d.includes('C')&&!state.d.includes('Z'),'Curve remains open');assert.equal(state.fill,'none');assert.equal(state.drawing,false);assert.equal(state.anchors,0);assert.equal(state.temp,0);
   const before=await page.evaluate(()=>{const b=getWorldBBox(objects[0]);return {x:b.x,y:b.y};});
   const mid=await page.evaluate(()=>{const el=objects[0].el,p=el.getPointAtLength(el.getTotalLength()*0.4).matrixTransform(el.getScreenCTM());return {x:p.x,y:p.y};});
   await page.mouse.move(mid.x,mid.y);await page.mouse.down();await page.mouse.move(mid.x+45,mid.y+25,{steps:5});await page.mouse.up();
   const after=await page.evaluate(()=>{const b=getWorldBBox(objects[0]);return {x:b.x,y:b.y,selected:selectedIds.length};});
   assert.equal(after.selected,1,'Open curve can be selected');assert.ok(Math.hypot(after.x-before.x,after.y-before.y)>5,'Open curve can be dragged');
   await page.evaluate(()=>undo());assert.equal(await page.evaluate(()=>objects.length),1,'Undo movement keeps curve');
   await page.evaluate(()=>undo());assert.equal(await page.evaluate(()=>objects.length),0,'Undo removes completed curve');
  }
  await page.click('[data-tool="bezier"]');await clickPoint(60,60);await page.click('[data-tool="select"]');assert.equal(await page.evaluate(()=>objects.length),0,'Single anchor is discarded');
  await page.click('[data-tool="bezier"]');await clickPoint(60,60);await clickPoint(100,80);await page.keyboard.press('Escape');await page.click('[data-tool="select"]');assert.equal(await page.evaluate(()=>objects.length),0,'Escape still cancels');
  assert.deepEqual(errors,[]);console.log('PASS: open Bézier survives tool switch, selection, dragging, undo, single anchor and Escape');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
