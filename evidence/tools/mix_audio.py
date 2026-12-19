"""Rebuild the soundtrack of the recorded refined Artifact 2 session.

Headless Chromium video capture records no audio, so every playSound() call logged by the page
(refinement.getLog()) is placed at its recorded time using the same MP3 files the page played.
Muted events are skipped and a sound still playing when mute is pressed is cut at that moment.
Times come from performance.now() relative to the white sync flash recorded in each segment.

The flash's frame time is measured in each recording (signalstats YAVG); <shift> = flash video time
minus the trim start, so audio lines up with the trimmed video to within one 40 ms frame.

Usage: python -I mix_audio.py <segments.json> <sounds dir> <desktop length s> <desktop shift s> <phone shift s> <out.wav>
"""
import json
import subprocess
import sys

segments_path, sounds_dir, desktop_len, desktop_shift, phone_shift, out = sys.argv[1:7]
desktop_len = float(desktop_len)
phone_offset = desktop_len
shifts = {"desktop": float(desktop_shift), "phone": float(phone_shift)}
seg = json.load(open(segments_path, encoding="utf-8"))

events = []  # (start seconds in final video, sound id, cut seconds or None)
for name, base in (("desktop", 0.0), ("phone", phone_offset)):
    s = seg[name]
    limit = desktop_len if name == "desktop" else 1e9
    mutes = [(e["t"], e["mute"]) for e in s["log"] if "mute" in e]
    for e in s["log"]:
        if "sound" not in e or e["muted"]:
            continue
        t = (e["t"] - s["tFlash"]) / 1000.0 + shifts[name]
        if t < 0 or t >= limit:
            continue
        cut = None
        for mt, on in mutes:
            if on and mt > e["t"]:
                cut = (mt - e["t"]) / 1000.0
                break
        events.append((round(base + t, 3), e["sound"], cut))

# Music started in the desktop segment keeps playing only until the desktop segment ends.
inputs, filters = [], []
for i, (t, sid, cut) in enumerate(events):
    inputs += ["-i", f"{sounds_dir}/{sid}.mp3"]
    chain = f"[{i}:a]aformat=sample_rates=44100:channel_layouts=stereo"
    if cut is not None:
        chain += f",atrim=0:{cut:.3f}"
    if t < phone_offset:
        chain += f",atrim=0:{max(0.0, phone_offset - t):.3f}"
    ms = int(round(t * 1000))
    chain += f",adelay={ms}|{ms}[a{i}]"
    filters.append(chain)
mix = "".join(f"[a{i}]" for i in range(len(events)))
filters.append(f"{mix}amix=inputs={len(events)}:normalize=0:dropout_transition=0,alimiter=limit=0.9[out]")
cmd = ["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[out]", "-ar", "44100", out]
subprocess.run(cmd, check=True)
json.dump([{"t": t, "sound": s, "cut": c} for t, s, c in events], open(out + ".events.json", "w"), indent=1)
print(f"mixed {len(events)} events into {out}")
