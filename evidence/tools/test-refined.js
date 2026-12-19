// End-to-end verification of the refined Artifact 2 in system Edge.
// Usage: node test-refined.js <screenshot-dir> [baseUrl]
const { chromium, webkit, firefox } = require('playwright');
const fs = require('fs');
const path = require('path');
const out = process.argv[2];
const base = process.argv[3] || 'http://127.0.0.1:8123/';
const which = process.argv[4] || 'edge';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); };

async function open(browser, viewport, label) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [], warnings = [], requests = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console error: ' + m.text()); else if (m.type() === 'warning') warnings.push(m.text()); });
  page.on('request', r => requests.push(r.url()));
  page.on('requestfailed', r => {
    const why = r.failure() && r.failure().errorText;
    // Media elements abort their preload request once metadata is read; that is not a failure.
    if (/\/media\/.+\.mp4$/.test(r.url()) && /ABORT|cancel/i.test(why || '')) warnings.push('media preload aborted (expected): ' + why);
    else errors.push('requestfailed: ' + r.url() + ' ' + why);
  });
  page.on('response', r => { if (r.status() >= 400) errors.push('http ' + r.status() + ': ' + r.url()); });
  await page.goto(base + 'index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => window.refinement && refinement.getState().ready, null, { timeout: 20000 });
  return { ctx, page, errors, warnings, requests, label };
}
const st = page => page.evaluate(() => refinement.getState());
const waitFrame = (page, f, timeout = 15000) => page.waitForFunction(f => refinement.getState().frame === f, f, { timeout });
const shot = (page, name, full = false) => page.screenshot({ path: path.join(out, name), fullPage: full });
const shotStage = (page, name) => page.locator('.stage-shell').screenshot({ path: path.join(out, name) });

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = which === 'webkit' ? await webkit.launch() : which === 'firefox' ? await firefox.launch() : await chromium.launch({ headless: true, executablePath: which === 'chrome' ? CHROME : EDGE });
  check('browser ' + which + ' ' + browser.version(), true);
  const t0 = Date.now();

  // ---------- Desktop: keyboard-first full run ----------
  const d = await open(browser, { width: 1440, height: 900 }, 'desktop');
  const p = d.page;
  await shot(p, '01-landing-desktop.png');
  await shot(p, '01b-landing-desktop-full.png', true);
  check('start button enabled after load', await p.locator('#startButton').isEnabled());

  await p.locator('#experience').scrollIntoViewIfNeeded();
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Enter');
  check('Enter starts story', (await st(p)).started);
  await p.waitForTimeout(300);
  const audioState = await p.evaluate(() => ({ plugin: createjs.Sound.activePlugin && createjs.Sound.activePlugin.toString(), context: createjs.WebAudioPlugin.context && createjs.WebAudioPlugin.context.state }));
  check('audio ready after keyboard start (Web Audio running or HTML audio fallback)', audioState.context === 'running' || audioState.plugin === '[HTMLAudioPlugin]', audioState);
  await p.waitForTimeout(2500);
  await shotStage(p, '02-arrival.png');
  await waitFrame(p, 224, 20000);
  await p.waitForTimeout(300);
  let s = await st(p);
  check('pauses at landing frame 224 with continue panel', s.region === 'landed' && await p.locator('#continueButton').isVisible(), s);
  check('continue button receives focus', await p.evaluate(() => document.activeElement.id === 'continueButton'));
  await shotStage(p, '03-landed-continue.png');

  await p.keyboard.press('Enter'); // native activation of focused Continue
  await waitFrame(p, 256);
  await p.waitForTimeout(300);
  s = await st(p);
  check('choices shown at frame 256', s.region === 'choices' && await p.locator('#choicePanel').isVisible(), s);
  await p.locator('.choice[data-branch="2"]').hover();
  await p.waitForTimeout(300);
  check('hover marks tower apple on canvas', await p.locator('#appleFocus.visible').count() === 1);
  await shotStage(p, '04-choices-hover-tower.png');
  await p.mouse.move(5, 5);

  // Branch 1 by keyboard digit
  await p.keyboard.press('1');
  await p.waitForTimeout(200);
  check('selected/disabled states after choosing 1', await p.evaluate(() => {
    const b = [...document.querySelectorAll('.choice')];
    return b[0].classList.contains('selected') && b[0].getAttribute('aria-pressed') === 'true' && b[1].disabled && b[2].disabled;
  }));
  await shotStage(p, '05-branch1-anticipation.png');
  await waitFrame(p, 287);
  await p.waitForTimeout(250);
  s = await st(p);
  check('branch 1 reaches end frame 287', s.region === 'end1' && s.seen.includes(1), s);
  check('replay button focused at ending', await p.evaluate(() => document.activeElement.id === 'replayButton'));
  await shotStage(p, '06-end1-delicious.png');

  // Return with R, branch 2 with digit
  await p.keyboard.press('r');
  await waitFrame(p, 256);
  await p.waitForTimeout(250);
  check('R returns to choices', (await st(p)).region === 'choices');
  check('seen marker on branch 1', await p.locator('.choice[data-branch="1"].seen').count() === 1);
  await p.keyboard.press('2');
  await waitFrame(p, 337);
  await p.waitForTimeout(250);
  s = await st(p);
  check('branch 2 reaches end frame 337', s.region === 'end2' && s.seen.includes(2), s);
  await shotStage(p, '07-end2-too-late.png');

  // Return by Enter on focused replay button, then branch 3 by clicking the apple on the canvas
  await p.keyboard.press('Enter');
  await waitFrame(p, 256);
  await p.waitForTimeout(250);
  const box = await p.locator('#canvas').boundingBox();
  await p.mouse.click(box.x + box.width * 116 / 1280, box.y + box.height * 636 / 720);
  await waitFrame(p, 378);
  await p.waitForTimeout(250);
  s = await st(p);
  check('canvas click on left apple runs branch 3 and syncs panel', s.region === 'end3' && s.activeBranch === 3 && s.seen.length === 3, s);
  check('all-endings message', (await p.locator('#seenText').textContent()).includes('All three'));
  check('impact feedback applied at ending 3', await p.locator('#animation_container.impact.tone-bad').count() === 1);
  await shotStage(p, '08-end3-you-die.png');

  // Sound and captions
  await p.keyboard.press('m');
  s = await st(p);
  check('M mutes SoundJS', s.muted && await p.evaluate(() => createjs.Sound.muted) && (await p.locator('#soundToggle').textContent()) === 'Sound: off', s);
  await p.keyboard.press('c');
  s = await st(p);
  check('C turns captions off', !s.captions && s.caption === '' && await p.locator('.stage-shell.captions-off').count() === 1, s);
  await p.waitForTimeout(1000);
  await p.locator('#experience').screenshot({ path: path.join(out, '09-muted-captions-off.png') });
  const flash = await p.evaluate(() => getComputedStyle(document.getElementById('animation_container'), '::after').opacity);
  check('impact flash has cleared 1 s after the ending', flash === '0', flash);
  await p.keyboard.press('c');
  await p.keyboard.press('m');
  s = await st(p);
  check('captions and sound restored', s.captions && !s.muted && s.caption.length > 0, s);

  // Credits dialog
  await p.locator('#creditsToggle').click();
  check('credits dialog opens', await p.locator('#creditsPanel[open]').count() === 1);
  await shot(p, '10-credits.png');
  await p.keyboard.press('Escape');
  check('Escape closes credits and restores focus', await p.locator('#creditsPanel[open]').count() === 0 && await p.evaluate(() => document.activeElement.id === 'creditsToggle'));

  // Focus ring evidence
  await p.locator('#replayButton').focus();
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Tab');
  await shotStage(p, '11-focus-visible.png');

  const log = await p.evaluate(() => refinement.getLog());
  const sounds = [...new Set(log.filter(x => x.sound).map(x => x.sound))].sort();
  check('all seven manifest sounds were triggered', sounds.length === 7, sounds);
  check('desktop: no errors', d.errors.length === 0, d.errors);
  check('desktop: console warnings (info)', true, d.warnings);
  const foreign = d.requests.filter(u => !u.startsWith(base) && !u.startsWith('blob:' + base) && !u.startsWith('data:'));
  check('desktop: no external requests', foreign.length === 0, foreign);
  const vid = await p.evaluate(async () => {
    const v = document.getElementById('refinementVideo');
    v.scrollIntoView();
    if (v.readyState < 1) await new Promise(r => v.addEventListener('loadedmetadata', r, { once: true }));
    v.muted = true; await v.play().catch(() => {}); await new Promise(r => setTimeout(r, 800)); v.pause();
    return { readyState: v.readyState, duration: v.duration, w: v.videoWidth, h: v.videoHeight, currentTime: v.currentTime, error: v.error && v.error.code };
  });
  check('embedded video loads and plays beside the animation', vid.duration > 40 && vid.duration < 60 && Math.abs(vid.w / vid.h - 16 / 9) < 0.02 && vid.currentTime > 0.3 && !vid.error, vid);
  await shot(p, '15-video-section.png');
  fs.writeFileSync(path.join(out, 'desktop-log.json'), JSON.stringify(log, null, 1));
  await d.ctx.close();

  // ---------- Mobile and tablet layouts ----------
  for (const [w, h, tag] of [[390, 844, 'mobile'], [820, 1180, 'tablet']]) {
    const m = await open(browser, { width: w, height: h }, tag);
    const mp = m.page;
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(tag + ': no horizontal overflow', overflow <= 0, overflow);
    await mp.locator('#startButton').click();
    await waitFrame(mp, 224, 20000);
    await mp.locator('#continueButton').click();
    await waitFrame(mp, 256);
    await mp.waitForTimeout(300);
    await mp.locator('#experience').scrollIntoViewIfNeeded();
    await shot(mp, '12-' + tag + '-choices.png');
    await mp.locator('.choice[data-branch="3"]').click();
    await waitFrame(mp, 378);
    await mp.waitForTimeout(300);
    const ms = await st(mp);
    check(tag + ': tap choice reaches ending', ms.region === 'end3', ms);
    await shot(mp, '13-' + tag + '-ending.png');
    await shot(mp, '14-' + tag + '-full.png', true);
    const cw = await mp.evaluate(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
    check(tag + ': canvas keeps 16:9', Math.abs(cw.w / cw.h - 16 / 9) < 0.02, cw);
    check(tag + ': no errors', m.errors.length === 0, m.errors);
    check(tag + ': console warnings (info)', true, m.warnings);
    await m.ctx.close();
  }

  await browser.close();
  const failed = results.filter(r => !r.ok);
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ base, seconds: (Date.now() - t0) / 1000, passed: results.length - failed.length, failed: failed.length, results }, null, 1));
  for (const r of results) console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.ok ? '' : '  ' + JSON.stringify(r.detail)));
  console.log(`passed ${results.length - failed.length}/${results.length}`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
