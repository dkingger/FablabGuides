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
   // Long straight edges beside short arc segments used to create loops.
   const contour=[{x:0,y:0},{x:80,y:0}];
   for(let i=1;i<=16;i++){const a=-Math.PI/2+i*Math.PI/32;contour.push({x:80+20*Math.cos(a),y:20+20*Math.sin(a)});}
   contour.push({x:100,y:80},{x:0,y:80});
   const path=document.createElementNS(SVG_NS,'path');
   path.setAttribute('d',booleanContourPathD(contour,1,0,0));objectsG.appendChild(path);
   const length=path.getTotalLength();
   for(let i=0;i<5000;i++){
    const p=path.getPointAtLength(length*i/5000);
    check(p.x>=-0.04&&p.x<=100.04&&p.y>=-0.04&&p.y<=80.04,'Rounded corner must not overshoot its bounds');
    if(p.x>80&&p.y<20)check(Math.abs(Math.hypot(p.x-80,p.y-20)-20)<0.08,'Rounded corner must follow its arc without spikes');
   }
   path.remove();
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
   return results;
  });
  assert.deepEqual(errors,[]);console.log('PASS: rounded rectangle unions and corner overshoot');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
