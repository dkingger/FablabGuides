const assert=require('node:assert/strict');
const fs=require('node:fs');
const puppeteer=require('puppeteer');
(async()=>{
 const executablePath=process.env.PUPPETEER_EXECUTABLE_PATH||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
 const browser=await puppeteer.launch({headless:true,executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.argv[2]||'http://127.0.0.1:8765')+'/vektor-viktor.html',{waitUntil:'domcontentloaded'});
  console.log(await page.evaluate(()=>{
   const check=(v,m)=>{if(!v)throw Error(m)};
   const add=(tag,attrs)=>{const el=document.createElementNS(SVG_NS,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));applyMode(el,'cut');return addObject(tag,el,{mode:'cut'});};
   const k=30*0.5522847498307936;
   const circle=`M 20 50 C 20 ${50-k} ${50-k} 20 50 20 C ${50+k} 20 80 ${50-k} 80 50 C 80 ${50+k} ${50+k} 80 50 80 C ${50-k} 80 20 ${50+k} 20 50 Z`;
   const hole='M 40 40 L 60 40 L 60 60 L 40 60 Z';
   let cases=0;
   for(const transform of ['', 'translate(15 8) scale(1.2 0.8)','translate(100 0) scale(-1 1)']){
    for(const rect of [{x:65,y:35,width:35,height:30},{x:43,y:65,width:14,height:35},{x:39,y:39,width:22,height:22},{x:44,y:23,width:12,height:8}]){
     clearAll();setPageSize('A4');
     const a=add('path',{d:circle+' '+hole,'fill-rule':'evenodd',...(transform?{transform}:{})}),b=add('rect',rect);
     const source=objects.find(o=>o.id===a);
     const matrix=matrixRelativeToObjects(source.el),inverse=matrix.inverse();
     const inside=(x,y)=>{
      const p=new DOMPoint(x,y).matrixTransform(inverse);
      return (Math.hypot(p.x-50,p.y-50)<30&&!(p.x>40&&p.x<60&&p.y>40&&p.y<60))||(x>rect.x&&x<rect.x+rect.width&&y>rect.y&&y<rect.y+rect.height);
     };
     const expected=[];
     for(let y=10.4;y<110;y+=1.3)for(let x=10.3;x<125;x+=1.3){
      const local=new DOMPoint(x,y).matrixTransform(inverse);if(Math.abs(Math.hypot(local.x-50,local.y-50)-30)<.08)continue;
      const fill=inside(x,y);
      if([[.15,0],[-.15,0],[0,.15],[0,-.15]].some(([dx,dy])=>inside(x+dx,y+dy)!==fill))continue;
      expected.push({x,y,fill});
     }
     selectedIds=[a,b];let alerts=[];const previousAlert=window.alert;window.alert=message=>alerts.push(message);
     try{doBoolean('union');}finally{window.alert=previousAlert;}
     check(alerts.length===0,'Overlapping inputs must merge: '+alerts.join('; '));
     check(objects.length===1&&objects[0].data.vectorBoolean,'One vector compound object');
     const result=objects[0].el;
     check(result.getAttribute('d').includes('C'),'Bézier curves remain C segments');
     check(fcmCollectPaths(prepareSvgExport()).paths.some(path=>path.segments.some(segment=>segment.type==='C')),'FCM export retains Bézier segments');
     for(const p of expected)check(result.isPointInFill(new DOMPoint(p.x,p.y))===p.fill,'Union geometry '+JSON.stringify({rect,transform,...p}));
     // Every retained curve must lie on an original curve, including split ends.
     for(const sub of fcmShapeSubpaths(result)){
      let start=sub.start;
      for(const segment of sub.segments){
       if(segment.type==='C'){
        for(const t of [.1,.3,.5,.7,.9]){
         const u=1-t,p={x:u*u*u*start.x+3*u*u*t*segment.c1.x+3*u*t*t*segment.c2.x+t*t*t*segment.end.x,y:u*u*u*start.y+3*u*u*t*segment.c1.y+3*u*t*t*segment.c2.y+t*t*t*segment.end.y};
         const local=new DOMPoint(p.x,p.y).matrixTransform(inverse);
         check(Math.abs(Math.hypot(local.x-50,local.y-50)-30)<.012,'Retained Bézier boundary is accurate');
        }
       }
       start=segment.end;
      }
     }
     const d=result.getAttribute('d');const project=serializeEditableProject();
     undo();check(objects.length===2,'Undo restores original paths');loadEditableProject(project);check(objects[0].el.getAttribute('d')===d,'Save/load preserves curves and holes');cases++;
    }
   }
   // Refuse ambiguous shared edges and disjoint inputs without changing originals.
   for(const rect of [{x:110,y:30,width:20,height:30},{x:40,y:40,width:20,height:10}]){
    clearAll();const a=add('path',{d:circle+' '+hole,'fill-rule':'evenodd'}),b=add('rect',rect);
    const d=objects[0].el.getAttribute('d');selectedIds=[a,b];let messages=[];const previousAlert=window.alert;
    window.alert=message=>messages.push(message);try{doBoolean('union');}finally{window.alert=previousAlert;}
    check(messages.length===1&&objects.length===2&&objects[0].el.getAttribute('d')===d,'Refusal preserves original curves');
   }
   // A raster boolean hole must stay a hole in the next vector union.
   clearAll();const outer=add('ellipse',{cx:50,cy:50,rx:30,ry:30}),inner=add('ellipse',{cx:50,cy:50,rx:12,ry:12});
   selectedIds=[outer,inner];doBoolean('subtract');
   check(objects.length===1&&objects[0].data.booleanCompound,'Raster result is one compound path');
   check(!objects[0].el.isPointInFill(new DOMPoint(50,50)),'Subtracted hole remains empty');
   const ringId=objects[0].id,stemId=add('rect',{x:45,y:74,width:10,height:20});selectedIds=[ringId,stemId];doBoolean('union');
   check(objects.length===1&&objects[0].data.vectorBoolean,'Repeated operation uses vector union');
   check(!objects[0].el.isPointInFill(new DOMPoint(50,50))&&objects[0].el.isPointInFill(new DOMPoint(50,90)),'Repeated union preserves hole and adds stem');
   // The exact rectangle union must also retain a frame's hole as one object.
   clearAll();selectedIds=[add('rect',{x:20,y:20,width:60,height:10}),add('rect',{x:20,y:70,width:60,height:10}),add('rect',{x:20,y:30,width:10,height:40}),add('rect',{x:70,y:30,width:10,height:40})];
   doBoolean('union');check(objects.length===1&&objects[0].data.exactBoolean,'Rectangle frame is one exact object');
   check(!objects[0].el.isPointInFill(new DOMPoint(50,50))&&objects[0].el.isPointInFill(new DOMPoint(25,50)),'Rectangle frame hole remains empty');
   return 'PASS: '+cases+' curve-preserving vector unions, even-odd holes, transforms, undo, save/load and repeated booleans';
  }));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
