"""Record the short game clips the "under the hood" page shows: one demo scene each, in real Chrome, one exact frame at a time.

Usage: uv run --with playwright python scripts/hood-clips.py <game-url> [clip-id ...]
   eg. uv run --with playwright python scripts/hood-clips.py http://localhost:5173/

Writes public/under-the-hood/clips/<id>.mp4 (served with the page). Each clip is a demo scene (src/app/demo.ts, by number) played on
the virtual clock from showcase.py, so no frame is dropped; the demo's caption and logo are hidden, and the fades in and out are cut off.

Sound: the game's own sound code is run against an OfflineAudioContext in place of the live one, and the recording renders it
exactly as far as the pictures have got (suspend at each frame's time, resume, wait), so every sound lands on its frame. The
rendered audio is muxed into the clip.
Full HD (1920×1080, no sound) and with a keyframe every half second, so the page can seek in them as it scrubs.
"""
import base64
import subprocess
import wave
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
from showcase import BOOT_TIMEOUT_MS, CHROME_ARGS, FADE_SECONDS, FPS, JPEG_QUALITY, VIRTUAL_CLOCK  # noqa: E402

OUT = Path(__file__).parent.parent / "public" / "under-the-hood" / "clips"
# The frames are worked from outside public/, so the build never copies them.
FRAMES = Path(__file__).parent.parent / "shots" / "hood-clip-frames"
WIDTH, HEIGHT = 1920, 1080
# Kept at full size and high quality: the intro clips fill most of a 1080p frame in the recorded explainer.
OUT_WIDTH, OUT_HEIGHT = WIDTH, HEIGHT
CRF = 24
# Busy textures (scree, the marble's rocks) would otherwise take 25 to 40 MB a clip: this caps them, at no loss to the eye.
MAX_RATE, BUFFER = "8M", "16M"
# Each clip: the demo scene it comes from (its number in SCENES), and how many seconds of it to keep.
CLIPS = {
    "pond": (3, 8),
    "merge": (0, 8),
    "scree": (10, 7),
    "ice": (5, 7),
    "dunes": (11, 7),
    "cave": (12, 7),
    "lava": (7, 7),
    "marble": (2, 8),
    "seeds": (4, 8),
    "freeze": (8, 9),
    "bees": (1, 8),
}
AUDIO_RATE = 48_000
AUDIO_BITRATE = "192k"
# Put in place before the game loads: the game's "new AudioContext()" gets an OfflineAudioContext, rendered only when told to.
OFFLINE_AUDIO = """
(seconds) => {
  const Offline = window.OfflineAudioContext;
  window.__audio = null;
  window.AudioContext = function () {
    const ctx = new Offline({ numberOfChannels: 2, length: Math.ceil(seconds * %d), sampleRate: %d });
    const realResume = ctx.resume.bind(ctx);
    // The game resumes its context on every key press; this one moves only when the recording says.
    ctx.resume = () => Promise.resolve();
    window.__audio = { ctx, realResume, rendering: null, next: 0, quantum: 128 / ctx.sampleRate };
    return ctx;
  };
}
""" % (AUDIO_RATE, AUDIO_RATE)
# Start rendering, held at the first quantum.
AUDIO_BEGIN = """
async () => {
  const a = window.__audio;
  a.next = a.quantum;
  const held = a.ctx.suspend(a.next);
  a.rendering = a.ctx.startRendering();
  await held;
}
"""
# Render on to `time` (seconds), then hold again.
AUDIO_ADVANCE = """
async (time) => {
  const a = window.__audio;
  const to = Math.max(a.next + a.quantum, Math.ceil(time / a.quantum) * a.quantum);
  const held = a.ctx.suspend(to);
  a.next = to;
  await a.realResume();
  await held;
}
"""
# Finish, and hand the samples back as 16-bit stereo, base64.
AUDIO_FINISH = """
async () => {
  const a = window.__audio;
  await a.realResume();
  const buffer = await a.rendering;
  const left = buffer.getChannelData(0), right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const pcm = new Int16Array(buffer.length * 2);
  for (let i = 0; i < buffer.length; i++) {
    pcm[2 * i] = Math.max(-1, Math.min(1, left[i])) * 32767;
    pcm[2 * i + 1] = Math.max(-1, Math.min(1, right[i])) * 32767;
  }
  let binary = '';
  const bytes = new Uint8Array(pcm.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
"""
# Real seconds to let the sounds and the drone load once the game's sound has been started.
SOUND_LOAD_MS = 5000
WARMUP_STEPS = 6
HIDE_DEMO_TEXT = "#demo-caption, #demo-mark, #demo-note { display: none !important; }"
# A little more than the fade is cut from each end, so not a single darkened frame is left.
TRIM_SECONDS = FADE_SECONDS + 0.1
KEYFRAME_EVERY = FPS // 2
RUNAWAY = 3


def record(p, clip: str, url: str) -> Path:
    scene, seconds = CLIPS[clip]
    work = FRAMES / clip
    work.mkdir(parents=True, exist_ok=True)
    for old in work.glob("*.jpg"):
        old.unlink()
    browser = p.chromium.launch(channel="chrome", headless=True, args=CHROME_ARGS)
    page = browser.new_page(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
    skip, keep = round(TRIM_SECONDS * FPS), round(seconds * FPS)
    audio_seconds = (WARMUP_STEPS + skip + keep) / FPS + 2
    page.add_init_script(f"({OFFLINE_AUDIO})({audio_seconds})")
    # The scene runs its kept seconds plus the trimmed ends.
    page.goto(f"{url}?demo=true&wait=1&scenes={scene}&seconds={seconds + 2 * TRIM_SECONDS}&intensity=100")
    page.wait_for_function("document.querySelector('#loading').classList.contains('hidden')", timeout=BOOT_TIMEOUT_MS)
    page.add_style_tag(content=HIDE_DEMO_TEXT)
    # A click starts the game's sound (the demo waits for one); then the recordings and the drone load, in real time.
    page.mouse.click(4, 4)
    page.wait_for_timeout(SOUND_LOAD_MS)
    if not page.evaluate("Boolean(window.__audio)"):
        raise RuntimeError(f"{clip}: the game's sound did not start")
    page.evaluate(VIRTUAL_CLOCK)
    page.evaluate(AUDIO_BEGIN)
    cdp = page.context.new_cdp_session(page)
    steps = 0

    def step():
        nonlocal steps
        page.evaluate(f"window.__step({1000 / FPS})")
        steps += 1
        page.evaluate(AUDIO_ADVANCE, steps / FPS)

    for _ in range(WARMUP_STEPS):
        step()
    page.evaluate("window.dispatchEvent(new Event('demo-go'))")
    limit = (skip + keep) * RUNAWAY
    count = kept = 0
    while kept < keep and count < limit and not page.evaluate("window.__done"):
        step()
        count += 1
        if count <= skip:
            continue
        shot = cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": JPEG_QUALITY, "fromSurface": True})
        (work / f"{kept:06d}.jpg").write_bytes(base64.b64decode(shot["data"]))
        kept += 1
    pcm = base64.b64decode(page.evaluate(AUDIO_FINISH))
    browser.close()
    if kept < keep:
        raise RuntimeError(f"{clip}: only {kept} of {keep} frames before the scene ended")
    # The sound of the kept frames: from the first kept frame's time, for as long as they last.
    bytes_per_frame = 4
    first = round((WARMUP_STEPS + skip) / FPS * AUDIO_RATE) * bytes_per_frame
    length = round(keep / FPS * AUDIO_RATE) * bytes_per_frame
    sound = work / "sound.wav"
    with wave.open(str(sound), "wb") as out:
        out.setnchannels(2); out.setsampwidth(2); out.setframerate(AUDIO_RATE)
        out.writeframes(pcm[first:first + length])
    peak = max((abs(int.from_bytes(pcm[i:i + 2], "little", signed=True)) for i in range(first, first + length, 2)), default=0)
    video = OUT / f"{clip}.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(work / "%06d.jpg"), "-i", str(sound),
        "-vf", f"scale={OUT_WIDTH}:{OUT_HEIGHT},format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", str(CRF), "-maxrate", MAX_RATE, "-bufsize", BUFFER, "-g", str(KEYFRAME_EVERY),
        "-c:a", "aac", "-b:a", AUDIO_BITRATE, "-shortest", "-movflags", "+faststart", str(video),
    ], check=True)
    print(f"{clip}: scene {scene}, {kept} frames, {kept / FPS:.1f} s, sound peak {peak / 32767:.2f}, {video.stat().st_size // 1024} KB -> {video}", flush=True)
    return video


def main() -> int:
    url = sys.argv[1]
    clips = sys.argv[2:] or list(CLIPS)
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        for clip in clips:
            record(p, clip, url)
    return 0


if __name__ == "__main__":
    sys.exit(main())
