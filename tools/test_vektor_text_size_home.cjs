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
  await page.evaluate(()=>{
   const check=(v,m)=>{if(!v)throw Error(m);};
   clearAll();setPageSize('A4');
   const input=document.getElementById('propFontSize');
   input.value='0.5';
   startInlineText({x:40,y:40},300,300);
   document.getElementById('inlineTextInput').value='Lille tekst';commitInlineText();
   const obj=objects[0];selectedIds=[obj.id];refreshUI();
   check(+obj.el.getAttribute('font-size')===0.5,'Small text creation');
   for(const size of [4,0.25,0.01]){
    input.value=String(size);input.dispatchEvent(new Event('input',{bubbles:true}));
    check(+obj.el.getAttribute('font-size')===size,'Positive decimal size preserved');
    check(input.validity.valid,'Positive decimal input valid');
   }
   for(const size of [0,-1,'']){
    input.value=String(size);input.dispatchEvent(new Event('input',{bubbles:true}));
    check(+obj.el.getAttribute('font-size')===0.01,'Invalid size leaves text unchanged');
    check(!input.validity.valid,'Zero, negative and empty input rejected');
   }
   input.value='0.5';input.dispatchEvent(new Event('input',{bubbles:true}));
   document.getElementById('propTextCurve').value='30';applyTextProps(false);
   check(obj.el.querySelector('tspan'),'Small curved text');
   const exportRoot=prepareSvgExport();
   check(+exportRoot.querySelector('text').getAttribute('font-size')===0.5,'SVG preserves small text size');
   document.getElementById('propTextCurve').value='0';applyTextProps(false);
   const project=serializeEditableProject();loadEditableProject(project);
   check(+objects[0].el.getAttribute('font-size')===0.5,'Project preserves small text size');
   check(document.getElementById('btnSnap').nextElementSibling.id==='btnHome','Home immediately follows Snap');
  });
  for(const size of ['A4','ScanNCut']){
   await page.evaluate(size=>{setPageSize(size);zoomBy(2);canvasWrap.scrollLeft=0;canvasWrap.scrollTop=0;},size);
   await page.click('#btnHome');
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const state=await page.evaluate(()=>{
    const paper=svg.getBoundingClientRect(),wrap=canvasWrap.getBoundingClientRect();
    return {zoom:zoomLevel,label:document.getElementById('zoomLabel').textContent,dx:Math.abs(paper.x+paper.width/2-(wrap.x+canvasWrap.clientWidth/2)),dy:Math.abs(paper.y+paper.height/2-(wrap.y+canvasWrap.clientHeight/2)),nudgeX:canvasNudgeX,nudgeY:canvasNudgeY};
   });
   assert.equal(state.zoom,1);assert.equal(state.label,'100%');assert.equal(state.nudgeX,0);assert.equal(state.nudgeY,0);assert.ok(state.dx<2&&state.dy<2,JSON.stringify(state));
  }
  assert.deepEqual(errors,[]);console.log('PASS: small positive text, invalid sizes, curved text, export, save/load and home zoom/centering');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
