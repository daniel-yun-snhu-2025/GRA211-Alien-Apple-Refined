// GAM 495 refinement layer for the GRA 211 Adobe Animate export (ani_ac3.js).
// The authored artwork, tweens and frame scripts are not modified. This file adds semantic
// controls, captions, sound control, keyboard input, branch tracking and transition feedback.

// The Animate export calls a global playSound(); the original HTML defined it. It is restored
// here with the same signature and a hook so every sound event can be captioned.
window.playSound = function (id, loop, offset) {
  // The cue hook returns false before the visitor presses Start: nothing may play without a user gesture.
  if (window.refinementSoundCue && window.refinementSoundCue(id) === false) return null;
  return createjs.Sound.play(id, { interrupt: createjs.Sound.INTERRUPT_EARLY, loop: loop, offset: offset });
};

(() => {
  'use strict';

  // Root-timeline frames read from the published frame scripts.
  const F = { intro: 2, landed: 224, approach: 226, choices: 256,
    start: { 1: 259, 2: 309, 3: 345 }, end: { 1: 287, 2: 337, 3: 378 } };
  // Registration points of button_3/4/5 (the three apples) at frame 256, in 1280x720 stage pixels.
  const APPLE = { 1: { x: 1194, y: 638 }, 2: { x: 430, y: 429 }, 3: { x: 116, y: 636 } };
  const STORY = {
    1: { title: 'Delicious', name: 'Right apple', play: 'The visitor walks to the apple on the right.', end: 'Delicious! The visitor eats the apple.', tone: 'good' },
    2: { title: 'Too late', name: 'Tower apple', play: 'The visitor heads for the apple on the tower as a dragon swoops in.', end: 'Too late. The dragon reaches the tower first.', tone: 'warn' },
    3: { title: 'You die', name: 'Left apple', play: 'The visitor turns toward the apple on the left. Something stirs in the ground.', end: 'You die. A bandaged creature rises beside the left apple.', tone: 'bad' }
  };
  // Caption text for each sound the animation plays (spectrogram-checked; wording describes the sound).
  const SOUND = {
    noevidenceofdisease144022: '[Dramatic music swells]',
    mixkitclassicclick1117wav: '[Click]',
    mixkitoldcamerashutterclick1137wav: '[Soft clicking]',
    randombeep76811: '[Electronic beeping]',
    yummy829391: '[Voice: "Yummy!"]',
    creaturesadcrying: '[Creature crying]',
    mixkitcreepydemonheavybreathing2240wav: '[Heavy, creepy breathing]'
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const $ = id => document.getElementById(id);
  const e = {
    shell: document.querySelector('.stage-shell'), frame: $('animation_container'),
    start: $('startButton'), overlay: $('startOverlay'), curtain: $('transitionCurtain'), focus: $('appleFocus'),
    cont: $('continuePanel'), contButton: $('continueButton'), choices: $('choicePanel'),
    end: $('endPanel'), replay: $('replayButton'), outcome: $('branchOutcome'), seenText: $('seenText'),
    caption: $('caption'), sfx: $('soundCaption'), progress: $('progressText'), fill: $('progressFill'),
    sound: $('soundToggle'), captions: $('captionsToggle'),
    credits: $('creditsPanel'), creditsToggle: $('creditsToggle'), creditsClose: $('creditsClose')
  };
  const buttons = [...document.querySelectorAll('.choice')];

  let ready = false, started = false, muted = false, captionsOn = true;
  let branch = 0, region = '', busy = false, poll = 0, sfxTimer = 0, lastClick = 0;
  let lastCaption = '';
  const seen = new Set();
  const log = [];

  const frame = () => (ready && window.exportRoot ? exportRoot.currentFrame : 0);
  const show = (el, on) => { el.hidden = !on; };
  const wait = ms => new Promise(r => setTimeout(r, reduceMotion.matches ? Math.min(ms, 60) : ms));

  function caption(text) {
    lastCaption = text;
    e.caption.textContent = captionsOn ? text : '';
  }
  function soundCaption(text) {
    clearTimeout(sfxTimer);
    e.sfx.textContent = captionsOn ? text : '';
    sfxTimer = setTimeout(() => { e.sfx.textContent = ''; }, 2600);
  }
  function setStage(stateName, label, pct) {
    e.shell.dataset.state = stateName;
    e.progress.textContent = label;
    e.fill.style.width = pct + '%';
  }
  function panels(which) {
    show(e.cont, which === 'continue');
    show(e.choices, which === 'choices');
    show(e.end, which === 'end');
  }
  function placeFocus(n) {
    if (!n) { e.focus.classList.remove('visible', 'committed'); return; }
    e.focus.style.left = (APPLE[n].x / 1280 * 100) + '%';
    e.focus.style.top = (APPLE[n].y / 720 * 100) + '%';
    e.focus.classList.add('visible');
  }
  async function fade(fn) {
    e.curtain.classList.add('active');
    await wait(260);
    fn();
    await wait(60);
    e.curtain.classList.remove('active');
  }
  function impact(tone) {
    e.frame.classList.remove('impact', 'tone-good', 'tone-warn', 'tone-bad');
    void e.frame.offsetWidth; // restart the CSS animation
    e.frame.classList.add('impact', 'tone-' + tone);
  }
  function markChoice(n) {
    branch = n;
    buttons.forEach(b => {
      const on = +b.dataset.branch === n;
      b.disabled = !on;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
    setStage('branch', 'Choice: ' + STORY[n].name, 76);
    caption(STORY[n].play);
  }

  function begin() {
    if (!ready || started) return;
    started = true;
    // Resume Web Audio inside this user gesture; keyboard starts do not trigger SoundJS's own unlock.
    const ctx = createjs.WebAudioPlugin && createjs.WebAudioPlugin.context;
    if (ctx && ctx.state === 'suspended') ctx.resume();
    createjs.Sound.muted = muted; // silent until the visitor starts (see boot)
    show(e.overlay, false);
    setStage('playing', 'Arrival', 12);
    caption('A flying saucer crosses the stars toward Earth.');
    // The original canvas Start button (STart2) played this sound in its pressed state.
    playSound('noevidenceofdisease144022');
    exportRoot.gotoAndPlay(F.intro);
    e.frame.focus({ preventScroll: true });
  }
  function continueToChoices() {
    if (!ready || frame() !== F.landed || busy) return;
    panels('none');
    exportRoot.gotoAndPlay(F.approach);
  }
  function showChoices() {
    branch = 0; busy = false; placeFocus(0);
    setStage('choices', 'Choose an apple', 64);
    caption(seen.size ? 'Choose another apple to compare endings.' : 'Three apples wait. Which one should the visitor choose?');
    panels('choices');
    buttons.forEach(b => {
      b.disabled = false;
      b.classList.remove('selected');
      b.classList.toggle('seen', seen.has(+b.dataset.branch));
      b.setAttribute('aria-pressed', 'false');
    });
  }
  // Anticipation: mark the apple on the canvas, hold briefly, then play the authored branch.
  async function choose(n) {
    if (!ready || busy || frame() !== F.choices || !STORY[n]) return;
    busy = true;
    markChoice(n);
    placeFocus(n);
    e.focus.classList.add('committed');
    playSound('mixkitclassicclick1117wav');
    await wait(480);
    placeFocus(0);
    exportRoot.gotoAndPlay(F.start[n]);
    busy = false;
  }
  function showEnd(n) {
    seen.add(n);
    impact(STORY[n].tone);
    setStage('complete', 'Ending ' + seen.size + ' of 3 seen', 100);
    caption(STORY[n].end);
    e.outcome.textContent = STORY[n].title + ' · ' + STORY[n].name;
    e.seenText.textContent = seen.size === 3 ? 'All three endings seen.' : (3 - seen.size) + ' ending' + (seen.size === 2 ? '' : 's') + ' left to discover.';
    panels('end');
    e.replay.focus({ preventScroll: true });
  }
  // Smoother return: fade, then resume at the authored approach so the apples drop in again
  // (the original Click to Restart returned to the landing stop at frame 224).
  async function replay() {
    if (!ready || busy || !started || frame() <= F.choices) return;
    busy = true;
    panels('none');
    setStage('returning', 'Returning to the apples', 58);
    caption('The story returns to the apples.');
    await fade(() => exportRoot.gotoAndPlay(F.approach));
    busy = false;
  }

  function regionFor(f) {
    if (!started) return 'landing';
    if (f < F.landed) return 'arrival';
    if (f === F.landed) return 'landed';
    if (f < F.choices) return 'approach';
    if (f === F.choices) return 'choices';
    for (const n of [1, 2, 3]) {
      if (f >= F.start[n] && f < F.end[n]) return 'branch' + n;
      if (f === F.end[n]) return 'end' + n;
    }
    return 'other';
  }
  // Mirrors the authored timeline into the DOM, including choices made by clicking the canvas.
  function sync() {
    if (!ready) return;
    const r = regionFor(frame());
    if (r === region) return;
    region = r;
    log.push({ t: Math.round(performance.now()), frame: frame(), region: r });
    if (r === 'landed') {
      setStage('paused', 'Landed', 46);
      caption('The saucer has landed in the city. Continue to send the visitor toward the apples.');
      panels('continue');
      e.contButton.focus({ preventScroll: true });
    } else if (r === 'approach') {
      setStage('playing', 'Three apples', 56);
      caption('Apples tumble into the city around the visitor.');
      panels('none');
    } else if (r === 'choices') {
      showChoices();
    } else if (r.startsWith('branch')) {
      const n = +r.slice(-1);
      if (branch !== n) markChoice(n); // chosen on the canvas instead of the panel
      panels('choices'); // keep the chosen/disabled states visible while the branch plays
    } else if (r.startsWith('end')) {
      showEnd(+r.slice(-1));
    }
  }

  function toggleSound() {
    muted = !muted;
    createjs.Sound.muted = muted || !started;
    log.push({ t: Math.round(performance.now()), frame: frame(), mute: muted });
    e.sound.dataset.on = String(!muted);
    e.sound.textContent = muted ? 'Sound: off' : 'Sound: on';
    e.sound.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    soundCaption(muted ? 'Sound muted. Captions stay available.' : 'Sound on.');
  }
  function toggleCaptions() {
    captionsOn = !captionsOn;
    e.captions.dataset.on = String(captionsOn);
    e.captions.textContent = captionsOn ? 'Captions: on' : 'Captions: off';
    e.captions.setAttribute('aria-label', captionsOn ? 'Turn captions off' : 'Turn captions on');
    e.shell.classList.toggle('captions-off', !captionsOn);
    caption(lastCaption);
    if (!captionsOn) e.sfx.textContent = '';
  }
  function openCredits() { e.credits.showModal(); e.creditsToggle.setAttribute('aria-expanded', 'true'); }
  function closeCredits() { e.credits.close(); e.creditsToggle.setAttribute('aria-expanded', 'false'); e.creditsToggle.focus(); }

  window.refinementSoundCue = id => {
    log.push({ t: Math.round(performance.now()), frame: frame(), sound: id, muted: createjs.Sound.muted });
    if (!started) return false; // silent before Start, so no caption either
    if (id === 'mixkitoldcamerashutterclick1137wav') { // repeats with the walk cycle; caption at most every 4 s
      const now = performance.now();
      if (now - lastClick < 4000) return;
      lastClick = now;
    }
    if (SOUND[id]) soundCaption(SOUND[id]);
  };

  function boot() {
    window.canvas = $('canvas');
    window.anim_container = e.frame;
    window.dom_overlay_container = $('dom_overlay_container');
    const comp = AdobeAn.getComposition('4B838EEE9C1A4E4DAA052980A643396B');
    const lib = comp.getLibrary();
    // Opened straight from disk (file://), Web Audio cannot fetch the MP3s; use HTML audio directly
    // instead of letting SoundJS probe Web Audio with a request the browser blocks.
    if (location.protocol === 'file:') createjs.Sound.registerPlugins([createjs.HTMLAudioPlugin]);
    const loader = new createjs.LoadQueue(false);
    loader.installPlugin(createjs.Sound);
    loader.on('fileload', x => { if (x.item.type === 'image') comp.getImages()[x.item.id] = x.result; });
    loader.on('complete', x => {
      const q = x.target;
      lib.ssMetadata.forEach(m => { comp.getSpriteSheet()[m.name] = new createjs.SpriteSheet({ images: [q.getResult(m.name)], frames: m.frames }); });
      window.exportRoot = new lib.ani_ac3();
      exportRoot.addEventListener('tick', AdobeAn.handleFilterCache);
      window.stage = new lib.Stage(canvas);
      stage.enableMouseOver(20);
      stage.addChild(exportRoot);
      createjs.Ticker.framerate = lib.properties.fps;
      createjs.Ticker.addEventListener('tick', stage);
      AdobeAn.compositionLoaded(lib.properties.id);
      // Nested clips start playing sounds immediately; keep them silent until Start so no audio
      // plays without a user gesture (HTML audio fallback on file:// would otherwise reject play()).
      createjs.Sound.muted = true;
      ready = true;
      e.start.disabled = false;
      e.start.textContent = 'Start the story';
      setStage('landing', 'Ready', 0);
      caption('A visitor waits beyond the stars. Start the story when you are ready.');
      poll = setInterval(sync, 60);
    });
    loader.loadManifest(lib.properties.manifest);
  }

  e.start.addEventListener('click', begin);
  e.contButton.addEventListener('click', continueToChoices);
  buttons.forEach(b => {
    const n = +b.dataset.branch;
    b.addEventListener('click', () => choose(n));
    b.addEventListener('mouseenter', () => { if (!busy && frame() === F.choices) placeFocus(n); });
    b.addEventListener('focus', () => { if (!busy && frame() === F.choices) placeFocus(n); });
    b.addEventListener('mouseleave', () => { if (!busy) placeFocus(0); });
    b.addEventListener('blur', () => { if (!busy) placeFocus(0); });
  });
  e.replay.addEventListener('click', replay);
  e.sound.addEventListener('click', toggleSound);
  e.captions.addEventListener('click', toggleCaptions);
  e.creditsToggle.addEventListener('click', openCredits);
  e.creditsClose.addEventListener('click', closeCredits);
  e.credits.addEventListener('cancel', x => { x.preventDefault(); closeCredits(); });

  // Shortcuts work anywhere on the page except while typing or when a dialog is open.
  // Enter/Space on a focused button keep their native behaviour.
  document.addEventListener('keydown', x => {
    if (e.credits.open || x.altKey || x.ctrlKey || x.metaKey) return;
    const onButton = x.target instanceof HTMLElement && x.target.matches('button, a, video, summary');
    const k = x.key.length === 1 ? x.key.toLowerCase() : x.key;
    if (k === '1' || k === '2' || k === '3') { x.preventDefault(); choose(+k); }
    else if (k === 'r') { x.preventDefault(); replay(); }
    else if (k === 'm') { x.preventDefault(); toggleSound(); }
    else if (k === 'c') { x.preventDefault(); toggleCaptions(); }
    else if (k === 'Escape' && frame() > F.choices) { x.preventDefault(); replay(); }
    else if ((k === 'Enter' || k === ' ') && !onButton) {
      if (!started) { x.preventDefault(); begin(); }
      else if (frame() === F.landed) { x.preventDefault(); continueToChoices(); }
    }
  });

  window.addEventListener('pagehide', () => clearInterval(poll));
  window.refinement = {
    begin, continueToChoices, choose, replay, toggleSound, toggleCaptions,
    getState: () => ({ ready, started, frame: frame(), region, activeBranch: branch, busy, muted,
      captions: captionsOn, seen: [...seen], caption: e.caption.textContent, soundCaption: e.sfx.textContent }),
    getLog: () => log.slice()
  };
  boot();
})();
