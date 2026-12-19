// Records the labeled complete-interaction video segments for the refined Artifact 2.
// Usage: node record-refined.js <outDir> [baseUrl]
// Output: <outDir>/desktop.webm, <outDir>/phone.webm and <outDir>/segments.json (sound-event logs + sync flash times).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const out = process.argv[2];
const base = process.argv[3] || 'http://127.0.0.1:8123/';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

// Recording-only overlay: a label banner and a white sync flash. Not part of the app.
const OVERLAY_CSS = `
#recLabel{position:fixed;z-index:9999;left:50%;top:10px;translate:-50% 0;max-width:92%;background:rgba(5,14,20,.92);
 color:#fff;border:2px solid #d8f05a;padding:.45rem .9rem;font:600 17px/1.3 "Segoe UI",sans-serif;border-radius:4px;
 box-shadow:0 6px 24px rgba(0,0,0,.5);transition:opacity .2s;text-align:center}
#recLabel b{color:#d8f05a;margin-right:.4rem}
#recFlash{position:fixed;inset:0;z-index:10000;background:#fff;display:none}`;

async function setup(page) {
  await page.addStyleTag({ content: OVERLAY_CSS });
  await page.evaluate(() => {
    const l = document.createElement('div'); l.id = 'recLabel'; l.style.opacity = '0'; document.body.append(l);
    const f = document.createElement('div'); f.id = 'recFlash'; document.body.append(f);
  });
}
const label = (page, step, text) => page.evaluate(([s, t]) => {
  const l = document.getElementById('recLabel'); l.innerHTML = (s ? '<b>' + s + '</b>' : '') + t; l.style.opacity = t ? '1' : '0';
}, [step, text]);
async function flash(page) {
  const t = await page.evaluate(() => { document.getElementById('recFlash').style.display = 'block'; return performance.now(); });
  await page.waitForTimeout(250);
  await page.evaluate(() => { document.getElementById('recFlash').style.display = 'none'; });
  return t;
}
const waitFrame = (page, f, timeout = 20000) => page.waitForFunction(f => refinement.getState().frame === f, f, { timeout });
const smoothScroll = (page, sel) => page.evaluate(sel => document.querySelector(sel).scrollIntoView({ behavior: 'smooth', block: 'start' }), sel);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: EDGE });
  const segments = {};

  // ---------------- Desktop segment (1280x720) ----------------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: 1280, height: 720 } } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + 'index.html', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.refinement && refinement.getState().ready);
    await setup(page);
    const tFlash = await flash(page);
    await page.waitForTimeout(150);

    await label(page, '1', 'Portfolio landing page: title, project brief, and how-to-play steps');
    await page.waitForTimeout(2600);
    await label(page, '2', 'About & credits: tools, sources, and licensing note');
    await page.locator('#creditsToggle').click();
    await page.waitForTimeout(2300);
    await page.keyboard.press('Escape');
    await label(page, '3', 'Scroll to the embedded animation with sound and caption controls');
    await smoothScroll(page, '#experience');
    await page.waitForTimeout(1300);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());

    await label(page, '4', 'Keyboard: Enter starts the story · captions describe the action and sounds');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(4600);
    await label(page, '4', 'Original Animate timeline plays unchanged inside the new interface');
    await waitFrame(page, 224);
    await label(page, '5', 'New pause step: Continue button (or Enter) replaces the canvas-only button');
    await page.waitForTimeout(1900);
    await page.keyboard.press('Enter');
    await waitFrame(page, 256);
    await label(page, '6', 'Choice panel: hovering an option marks that apple on the canvas');
    await page.locator('.choice[data-branch="2"]').hover();
    await page.waitForTimeout(1000);
    await page.locator('.choice[data-branch="3"]').hover();
    await page.waitForTimeout(900);
    await page.mouse.move(640, 200);

    await label(page, '7', 'Key 1: anticipation ring, selected and disabled states');
    await page.keyboard.press('1');
    await page.waitForTimeout(700);
    await label(page, '7', 'Ending 1: impact flash and ending summary');
    await waitFrame(page, 287);
    await page.waitForTimeout(1500);

    await label(page, '8', 'Key R: smoother return, fading back to the apples');
    await page.keyboard.press('r');
    await waitFrame(page, 256);
    await page.waitForTimeout(500);
    await label(page, '9', 'Key 2: tower apple, the dragon branch');
    await page.keyboard.press('2');
    await waitFrame(page, 337);
    await page.waitForTimeout(1500);

    await label(page, '10', 'Clicking an apple on the canvas still works (original interaction kept)');
    await page.keyboard.press('Enter');
    await waitFrame(page, 256);
    await page.waitForTimeout(600);
    const box = await page.locator('#canvas').boundingBox();
    await page.mouse.move(box.x + box.width * 116 / 1280, box.y + box.height * 636 / 720, { steps: 12 });
    await page.mouse.down(); await page.mouse.up();
    await waitFrame(page, 378);
    await label(page, '10', 'All three endings tracked');
    await page.waitForTimeout(1600);

    await label(page, '11', 'Key M mutes sound · Key C hides captions');
    await page.keyboard.press('m');
    await page.waitForTimeout(900);
    await page.keyboard.press('c');
    await page.waitForTimeout(1300);
    await page.keyboard.press('c');
    await page.keyboard.press('m');
    await page.waitForTimeout(500);

    const log = await page.evaluate(() => refinement.getLog());
    const state = await page.evaluate(() => refinement.getState());
    const video = page.video();
    await ctx.close();
    const file = path.join(out, 'desktop.webm');
    await video.saveAs(file); await video.delete();
    segments.desktop = { file, tFlash, log, state, errors };
  }

  // ---------------- Phone segment (390x844) ----------------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, recordVideo: { dir: out, size: { width: 390, height: 844 } } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + 'index.html', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.refinement && refinement.getState().ready);
    await setup(page);
    await page.addStyleTag({ content: '#recLabel{font-size:14px;top:6px}' });
    const tFlash = await flash(page);
    await page.waitForTimeout(150);
    await label(page, '12', 'Responsive layout at phone width (390 px)');
    await page.waitForTimeout(1400);
    await page.locator('#startButton').tap();
    // Recording shortcut: skip the 9-second intro already shown in the desktop segment.
    await page.evaluate(() => exportRoot.gotoAndPlay(226));
    await waitFrame(page, 256);
    await smoothScroll(page, '#experience');
    await page.waitForTimeout(1200);
    await label(page, '12', 'Touch: tap the left apple');
    await page.locator('.choice[data-branch="3"]').tap();
    await waitFrame(page, 378);
    await page.waitForTimeout(1500);
    const log = await page.evaluate(() => refinement.getLog());
    const video = page.video();
    await ctx.close();
    const file = path.join(out, 'phone.webm');
    await video.saveAs(file); await video.delete();
    segments.phone = { file, tFlash, log, errors };
  }

  await browser.close();
  fs.writeFileSync(path.join(out, 'segments.json'), JSON.stringify(segments, null, 1));
  console.log(JSON.stringify({ desktopErrors: segments.desktop.errors, phoneErrors: segments.phone.errors, desktopSeen: segments.desktop.state.seen, sounds: segments.desktop.log.filter(x => x.sound).length + segments.phone.log.filter(x => x.sound).length }));
})().catch(e => { console.error(e); process.exit(2); });
