// Verifies the original canvas buttons (Start at 224, Click to Restart at 287) and Escape still drive the refined panel.
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8123/index.html',{waitUntil:'load'});await p.waitForFunction(()=>window.refinement&&refinement.getState().ready);
const st=()=>p.evaluate(()=>refinement.getState()); const wf=f=>p.waitForFunction(f=>refinement.getState().frame===f,f,{timeout:20000});
const clickStage=async(x,y)=>{const bx=await p.locator('#canvas').boundingBox();await p.mouse.click(bx.x+bx.width*x/1280,bx.y+bx.height*y/720)};
const out={};
await p.locator('#startButton').click(); await wf(224); await p.waitForTimeout(200);
await clickStage(824,404); await wf(256); await p.waitForTimeout(200); out.canvasStartAt224=(await st()).region;
await p.keyboard.press('1'); await wf(287); await p.waitForTimeout(200);
await clickStage(985,423); await wf(224); await p.waitForTimeout(300); const s1=await st(); out.canvasRestart={region:s1.region,continueVisible:await p.locator('#continueButton').isVisible()};
await p.keyboard.press('Enter'); await wf(256); await p.keyboard.press('2'); await p.waitForTimeout(900);
await p.keyboard.press('Escape'); await wf(256); await p.waitForTimeout(300); out.escapeDuringBranch=(await st()).region;
out.errors=errs; console.log(JSON.stringify(out)); await b.close();})();
