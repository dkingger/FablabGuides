const assert = require('node:assert/strict');
const fs = require('node:fs');
const puppeteer = require('puppeteer');
(async () => {
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
  const browser = await puppeteer.launch({headless:true, executablePath, args:['--no-sandbox']});
  try {
    const page = await browser.newPage();
    await page.setViewport({width:1400,height:1000});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto((process.argv[2] || 'http://127.0.0.1:8765') + '/vektor-viktor.html', {waitUntil:'domcontentloaded'});
    await page.evaluate(() => {
      setPageSize('A4'); clearAll();
      document.querySelector('[data-tool="rect"]').click();
      const canvas = document.createElement('canvas');canvas.width=12;canvas.height=8;
      canvas.getContext('2d').fillRect(0,0,12,8);
      window.contextTestBlob = new Promise(resolve => canvas.toBlob(resolve));
      Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{read:async()=>[{types:['image/png'], getType:()=>window.contextTestBlob}]}});
    });
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const open = async () => {
      const bounds = await page.$eval('.canvas-wrap', el => {const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
      await page.mouse.click(bounds.x,bounds.y,{button:'right'});
      await page.waitForSelector('#canvasContextMenu:not([hidden])');
    };
    await open();
    assert.equal(await page.evaluate(() => isDrawing || currentPath !== null), false, 'Right click must not start a rectangle');
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('#canvasContextMenu', el=>el.hidden), true);
    await open();await page.click('#contextPasteImage');
    await page.waitForFunction(()=>objects.length===1 && objects[0].type==='image');
    assert.equal(await page.evaluate(()=>objects[0].data.sourcePixelWidth),12);
    await page.evaluate(()=>undo());
    assert.equal(await page.evaluate(()=>objects.length),0,'Undo removes pasted image');
    await open();
    const chooserPromise=page.waitForFileChooser();
    await page.click('#contextImportImage');
    const chooser=await chooserPromise;
    const file='/tmp/vektor-context-menu-test.png';
    const png=await page.evaluate(async()=>Array.from(new Uint8Array(await (await window.contextTestBlob).arrayBuffer())));
    fs.writeFileSync(file,Buffer.from(png));await chooser.accept([file]);
    await page.waitForFunction(()=>objects.length===1 && objects[0].type==='image');
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{read:async()=>{throw new Error('Denied')}}}));
    await open();
    const dialogPromise=new Promise(resolve=>page.once('dialog',async dialog=>{const message=dialog.message();await dialog.accept();resolve(message);}));
    await page.click('#contextPasteImage');
    assert.match(await dialogPromise,/Ctrl\+V/);
    assert.equal(await page.evaluate(()=>objects.length),1,'Denied clipboard does not change drawing');
    await open();await page.mouse.click(10,10);
    assert.equal(await page.$eval('#canvasContextMenu',el=>el.hidden),true);
    assert.deepEqual(errors,[]);
    console.log('PASS: image context menu, clipboard import, file import, undo, dismissal and denied access');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
