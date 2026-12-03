const assert=require('node:assert/strict');
const fs=require('node:fs');
const puppeteer=require('puppeteer');
(async()=>{
 const executablePath=process.env.PUPPETEER_EXECUTABLE_PATH||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
 const browser=await puppeteer.launch({headless:true,executablePath,args:['--no-sandbox']});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.argv[2]||'http://127.0.0.1:8765')+'/vektor-viktor.html');
  const results=await page.evaluate(()=>{
   const check=(v,msg)=>{if(!v)throw Error(msg);};
   const results=[];
   const shape=(tag,attrs)=>{const el=document.createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);applyMode(el,'cut');return addObject(tag,el,{mode:'cut'});};
   for(const factor of [0.2,1,3]){
    clearAll();setPageSize('A4');
    const ids=[shape('ellipse',{cx:50*factor,cy:50*factor,rx:30*factor,ry:30*factor}),shape('rect',{x:50*factor,y:35*factor,width:45*factor,height:30*factor})];
    selectedIds=ids;
    const contour=booleanContourPathD;let oldSegments=0;
    booleanContourPathD=(pts,...args)=>{oldSegments+=pts.length;return contour(pts,...args);};
    try{doBoolean('union');}finally{booleanContourPathD=contour;}
    check(objects.length===1,'One connected union');
    const path=objects[0].el,d=path.getAttribute('d');
    const segments=(d.match(/[LC]/g)||[]).length;
    check(segments<oldSegments*0.35,'Expected at least 65% fewer nodes: '+segments+' vs '+oldSegments);
    check(d.includes('C'),'Circle must retain curves');
    const signed=(x,y)=>{
     const circle=Math.hypot(x-50*factor,y-50*factor)-30*factor;
     const dx=Math.abs(x-72.5*factor)-22.5*factor,dy=Math.abs(y-50*factor)-15*factor;
     const rect=Math.hypot(Math.max(dx,0),Math.max(dy,0))+Math.min(Math.max(dx,dy),0);
     return Math.min(circle,rect);
    };
    let maxError=0;const length=path.getTotalLength();
    for(let i=0;i<2000;i++){const p=path.getPointAtLength(length*i/2000);maxError=Math.max(maxError,Math.abs(signed(p.x,p.y)));}
    check(maxError<0.09,'Boundary changed too much: '+maxError);
    for(let y=18*factor;y<83*factor;y+=factor*1.3)for(let x=18*factor;x<98*factor;x+=factor*1.3){
     const distance=signed(x,y);if(Math.abs(distance)<0.1)continue;
     check(path.isPointInFill(new DOMPoint(x,y))===(distance<0),'Union fill differs from original shapes');
    }
    const exported=fcmCollectPaths(prepareSvgExport()).paths;
    check(exported.some(p=>p.segments.some(s=>s.type==='C')),'FCM retains fitted curves');
    const project=serializeEditableProject();loadEditableProject(project);check(objects[0].el.getAttribute('d')===d,'Save/load retains reduced path');
    // Undo is tested separately before a project load resets its history.
    clearAll();const a=shape('ellipse',{cx:50,cy:50,rx:30,ry:30}),b=shape('rect',{x:50,y:35,width:45,height:30});selectedIds=[a,b];doBoolean('union');undo();
    check(objects.length===2&&objects.some(o=>o.type==='ellipse'),'Undo restores original shapes');
    results.push({scale:factor,before:oldSegments,after:segments,maxErrorMm:+maxError.toFixed(4)});
   }
   // Boolean operations must use the visible rounded rectangle boundary.
   for(const radii of [{rx:10},{ry:10},{rx:14,ry:7},{rx:100,ry:100},{rx:0,ry:10}]){
    for(const partner of ['ellipse','rect'])for(const op of ['union']){
     clearAll();
     const a=shape('rect',{x:20,y:20,width:60,height:40,...radii});
     const b=partner==='ellipse'?shape('ellipse',{cx:73,cy:40,rx:14,ry:16}):shape('rect',{x:65,y:25,width:20,height:30});
     const sources=[a,b].map(id=>objects.find(o=>o.id===id).el);
     const expected=[];
     for(let y=19.5;y<61;y+=1)for(let x=19.5;x<90;x+=1){
      const p=new DOMPoint(x,y),[insideA,insideB]=sources.map(el=>el.isPointInFill(p));
      // Rasterization and curve fitting allow a small boundary tolerance.
      if(sources.some((el,i)=>[[0.12,0],[-0.12,0],[0,0.12],[0,-0.12]].some(([dx,dy])=>el.isPointInFill(new DOMPoint(x+dx,y+dy))!==[insideA,insideB][i])))continue;
      expected.push({p,inside:op==='union'?insideA||insideB:op==='subtract'?insideA&&!insideB:op==='intersect'?insideA&&insideB:insideA!==insideB});
     }
     selectedIds=[a,b];doBoolean(op);
     for(const {p,inside} of expected)check(objects.some(o=>o.el.isPointInFill(p))===inside,'Rounded rectangle fill: '+JSON.stringify({radii,partner,op,x:p.x,y:p.y}));
    }
   }
   // A smooth closed circle and a compound contour keep their closure and winding.
   const points=Array.from({length:360},(_,i)=>({x:50+30*Math.cos(i*Math.PI/180),y:50+30*Math.sin(i*Math.PI/180)}));
   for(const pts of [points,points.slice().reverse()]){
    const d=booleanContourPathD(pts,1,0,0),el=document.createElementNS(SVG_NS,'path');el.setAttribute('d',d);objectsG.appendChild(el);
    check((d.match(/C/g)||[]).length<=16,'Closed circle has few curves');
    check(el.isPointInFill(new DOMPoint(50,50))&&!el.isPointInFill(new DOMPoint(81,50)),'Circle fill');el.remove();
   }
   const ring=document.createElementNS(SVG_NS,'path');
   const inner=points.map(p=>({x:50+(p.x-50)/2,y:50+(p.y-50)/2})).reverse();
   ring.setAttribute('d',booleanContourPathD(points,1,0,0)+' '+booleanContourPathD(inner,1,0,0));
   ring.setAttribute('fill-rule','evenodd');objectsG.appendChild(ring);
   check(!ring.isPointInFill(new DOMPoint(50,50))&&ring.isPointInFill(new DOMPoint(72,50)),'Compound hole stays open');ring.remove();
   const star=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,r=i%2?12:30;return {x:50+r*Math.cos(a),y:50+r*Math.sin(a)};});
   const starD=booleanContourPathD(star,1,0,0);check(!starD.includes('C'),'Sharp star corners stay sharp');
   return results;
  });
  assert.deepEqual(errors,[]);console.log('PASS: union node reduction, shape accuracy, sharp corners, FCM, save/load and undo',JSON.stringify(results));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
