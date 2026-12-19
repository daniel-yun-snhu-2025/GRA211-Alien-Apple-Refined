# Alien & Apple: Refined Artifact Two (GAM 495)

An interactive 2D animation by Daniel Yun, originally built in Adobe Animate (HTML5 Canvas, CreateJS) for GRA 211 and refined for the GAM 495 ePortfolio. A flying saucer crosses space and lands in a city. The visitor then chooses one of three apples, and each apple plays a different ending:

| Key | Apple | Ending (authored frames) |
|---|---|---|
| 1 | Right apple (ground, far right) | "Delicious": the visitor eats the apple (259–287) |
| 2 | Tower apple (top of the tall tower) | "Too late": a dragon reaches the tower first (309–337) |
| 3 | Left apple (ground, far left) | "You die": a bandaged creature rises (345–378) |

The original artwork, tweens, and frame scripts are unchanged. The refinement adds the portfolio page and accessible controls around the original Canvas animation.

## Run it

- **Quickest:** double-click `app/index.html` in a current browser (Edge, Chrome, Firefox). From `file://`, SoundJS uses HTML audio.
- **Best (Web Audio):** serve `app/` over HTTP and open `http://localhost:8000/`:
  ```text
  python -m http.server 8000 --directory app
  ```

Nothing is loaded from the internet. CreateJS 1.0.0 is bundled in `app/vendor/`.

## Controls

| Action | Mouse / touch | Keyboard |
|---|---|---|
| Start the story | Start the story button | Enter or Space |
| Continue after landing | Continue button, or the green Start button on the canvas | Enter |
| Choose an apple | Choice buttons, or click the apple on the canvas | 1, 2, 3 |
| Choose another apple | Choose another apple button, or Click to Restart on the canvas | R, or Escape |
| Sound on/off | Sound button | M |
| Captions on/off | Captions button | C |

## What changed (approved refinement plan)

1. **Clean package and portfolio page.** Landing section with title, project brief, four how-to-play steps, an About & credits dialog, and the original `.fla` in `original/`.
2. **Consistent interface states.** Every control is a real button with hover, keyboard focus ring, selected ("chosen"), disabled, and "seen" states. The original canvas buttons still work, and the side panel follows them.
3. **Branches: anticipation, impact, smoother return.** Hovering or focusing a choice circles that apple on the canvas. Choosing it pulses the ring for 0.48 s before the branch plays. Each ending adds a short shake and a colored flash. "Choose another apple" fades and resumes at the authored apple-drop (frame 226), skipping the extra stop at frame 224 that the original restart required. An "Ending n of 3 seen" tracker records progress.
4. **Captions, sound control, keyboard, responsive scaling.** Narrative captions follow the timeline. Sound-effect captions (for example "[Electronic beeping]") appear whenever the animation plays a sound. Sound and captions toggles. Full keyboard path (table above). The 16:9 stage scales from phone to desktop. Reduced-motion preference is respected.
5. **Optimization and browser compatibility.**
   - Audio: 27 files (6,047,396 bytes) in the original package became the 7 files the animation uses (451,420 bytes). Four MP3s that failed to decode cleanly were re-encoded at 128 kbps with identical decoded length.
   - `Earth.png`: lossless palette PNG, 224,698 → 75,058 bytes with pixel-identical output.
   - `compat.js` removes Chromium's `willReadFrequently` warnings.
   - The missing global `playSound()` from the original HTML is restored.
   - Web Audio resumes on keyboard start, no sound plays before the user starts, and `file://` falls back to HTML audio.
   - Tested in Edge 157, Chrome 157, Firefox 159 and WebKit 27.2.
6. **Video beside the animation.** `app/media/yun_daniel_artifact2_screencast.mp4` (47.5 s, 1280×720, H.264/AAC) is embedded in the "Watch all three endings" section below the animation.

## Files

```text
app/index.html          portfolio page and controls
app/styles.css          layout, states, responsive rules
app/refinement.js       timeline controller, captions, keyboard, sound, transitions
app/compat.js           canvas read-back hint for current browsers
app/ani_ac3.js          original Animate export (only asset paths changed)
app/vendor/             CreateJS 1.0.0 (MIT)
app/assets/             Earth image and the 7 sounds the animation uses
app/media/              complete-interaction video and poster
original/ani_ac3.fla    Adobe Animate source
evidence/               screenshots, cross-browser test results, test and video tools
EVIDENCE_MATRIX.md      each approved enhancement mapped to code and proof
```

## Credits and licensing

Animation, timing, interaction, and the GAM 495 refinement: Daniel Yun. CreateJS 1.0.0 © gskinner.com, inc., MIT License, with its notice kept in `app/vendor/createjs.min.js`.

The Earth bitmap and the sound files came with the original course package. File names identify Mixkit as the source of three sound effects. The original package did not record source URLs or licenses for any of these assets. They are not claimed as original work and must be replaced or re-licensed before any commercial use.

## Evidence notes

- The headless browser recordings have no audio. The video's soundtrack was rebuilt from the page's own sound-event log, using the same MP3 files at their logged times, synchronized to a white flash frame to within one 40 ms video frame. See `evidence/tools/mix_audio.py`.
- The phone segment of the video skips the 9-second intro, which the desktop segment already shows, with a recording-only `gotoAndPlay(226)`.
- Sound captions describe each sound from its asset title and spectrogram. They are not speech transcriptions.

## Repository note

This repository was published on 2026-12-19 for the GAM 495 final ePortfolio. Local file paths were removed from three evidence files (`evidence/tests/file-protocol-edge.json`, `evidence/tests/video-recording-segments.json`, `evidence/tools/make_artifact2_video.sh`); the test results themselves are unchanged. Raw recordings in `work/` are not included.
