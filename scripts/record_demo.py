#!/usr/bin/env python3
"""Record docs/demo.gif: the web app in a phone layout, used the way a person would.

1. Start the API + web app with the demo profile (fake phone +593990000000):
       docker run --rm -p 8000:8000 -e SEED_DEMO=true ghcr.io/iceorsantiago/uv-traffic-light:0.1.0
2. pip install playwright && python -m playwright install chromium   (or pass --channel msedge / chrome)
3. python scripts/record_demo.py

The flow runs twice. The first run talks to the real API and saves every /api response in a HAR file; the second
run replays exactly those responses while recording video, so the GIF shows real data and nothing changes
between takes. ffmpeg then turns the video into a GIF under --max-mb. The readings are whatever the API returns at
recording time (at night the live UV is 0); record between 10:00 and 15:00 Ecuador time to show a red reading.
Flow (about 25 s): today's traffic light -> best hours -> drag the "what if the UV were..." slider ->
SMS simulator with the typo "UB" and "HORA" -> back to the top.
"""
from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

PHONE = {
    "viewport": {"width": 390, "height": 844},
    "device_scale_factor": 2,
    "is_mobile": True,
    "has_touch": True,
    "user_agent": (
        "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Mobile Safari/537.36"
    ),
    "locale": "es-EC",
    "timezone_id": "America/Guayaquil",
    "service_workers": "block",  # every request goes through Playwright, so the replay is complete
}
API = re.compile(r"/api/")
NAV_OFFSET = 70  # sticky top bar
BUBBLES = "#sms .device-log .bubble:not(.typing)"

# A translucent dot that follows taps and drags, so viewers can see what is being touched.
FINGER_JS = """
addEventListener('DOMContentLoaded', () => {
  // Keep the page still while the explorer's text changes length during the drag.
  document.documentElement.style.overflowAnchor = 'none';
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:0;top:0;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;' +
    'background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.45);pointer-events:none;z-index:2147483647;' +
    'opacity:0;transition:opacity .25s';
  document.body.appendChild(d);
  let down = false;
  const at = (e) => { d.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; };
  addEventListener('pointerdown', (e) => { down = true; at(e); d.style.opacity = '1'; }, true);
  addEventListener('pointermove', (e) => { if (down) at(e); }, true);
  const up = () => { down = false; setTimeout(() => { if (!down) d.style.opacity = '0'; }, 250); };
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
});
"""

SCROLL_JS = """
([sel, ms, offset]) => new Promise((done) => {
  const el = sel ? document.querySelector(sel) : null;
  const from = scrollY, to = el ? el.getBoundingClientRect().top + scrollY - offset : 0, t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    scrollTo({ top: from + (to - from) * e, behavior: 'instant' });  // the site sets scroll-behavior: smooth
    k < 1 ? requestAnimationFrame(step) : done();
  };
  requestAnimationFrame(step);
})
"""


def scroll_to(page: Page, selector: str | None, ms: int = 900, offset: int = NAV_OFFSET) -> None:
    """Smooth-scroll so `selector` sits just under the top bar (None = back to the top)."""
    page.evaluate(SCROLL_JS, [selector, ms, offset])


def tap(page: Page, locator) -> None:
    box = locator.bounding_box()
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)


def drag_slider(page: Page, start: float, end: float, ms: int) -> None:
    """Drag the range input #uvr (0-14) from one value to another, like a thumb would."""
    slider = page.locator("#uvr")

    def point(v: float) -> tuple[float, float]:
        # Re-measured every step: on a phone the readout moves beside the sun for some values, which moves the slider.
        box = slider.bounding_box()
        return box["x"] + 10 + (box["width"] - 20) * v / 14, box["y"] + box["height"] / 2  # thumb inset ~10 px

    page.mouse.move(*point(start))
    page.mouse.down()
    steps = max(2, ms // 40)
    for i in range(1, steps + 1):
        page.mouse.move(*point(start + (end - start) * i / steps))
        page.wait_for_timeout(ms / steps)
    page.mouse.up()


def send_sms(page: Page, text: str) -> None:
    before = page.locator(BUBBLES).count()
    tap(page, page.locator("#sms .chips button", has_text=re.compile(rf"^{re.escape(text)}$")))
    # Wait for the user's message and the server's reply.
    page.wait_for_function(
        "([sel, n]) => document.querySelectorAll(sel).length >= n + 2",
        arg=[BUBBLES, before],
        timeout=15_000,
    )


def flow(page: Page, url: str) -> float:
    """Run the demo. Returns the monotonic time when the page was ready (start of the GIF)."""
    page.goto(url, wait_until="domcontentloaded")
    page.locator("#hoy .chip").first.wait_for(state="attached", timeout=30_000)  # the live UV reading arrived
    page.wait_for_timeout(600)
    start = time.monotonic()

    page.wait_for_timeout(2000)  # hero: sun, number, traffic-light word, action line
    scroll_to(page, "#hoy")
    page.wait_for_timeout(1800)  # today's light with the WHO bar and advice
    scroll_to(page, "#horas")
    page.wait_for_timeout(2000)  # best hours

    scroll_to(page, "#explora .ex-stage", ms=1100, offset=72)  # sun, readout and the slider below them
    page.wait_for_timeout(700)
    drag_slider(page, 1.0, 12.0, 3200)  # green -> yellow -> red -> violet, burn minutes drop
    page.wait_for_timeout(1000)

    scroll_to(page, "#sms .device", ms=1100, offset=80)
    page.wait_for_timeout(800)
    send_sms(page, "UB")  # typo, still understood as UV
    page.wait_for_timeout(1800)
    send_sms(page, "HORA")
    page.wait_for_timeout(1800)

    scroll_to(page, None, ms=1200)
    page.wait_for_timeout(1000)
    return start


def to_gif(video: Path, out: Path, start: float, max_mb: float) -> None:
    attempts = [(10, 390, 128), (8, 390, 96), (8, 360, 80), (8, 300, 64)]
    for fps, width, colors in attempts:
        vf = (
            f"fps={fps},scale={width}:-1:flags=lanczos,split[a][b];"
            f"[a]palettegen=max_colors={colors}:stats_mode=diff[p];"
            "[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle"
        )
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{start:.2f}", "-i", str(video), "-vf", vf, "-loop", "0",
             str(out)],
            check=True,
        )
        mb = out.stat().st_size / 1e6
        print(f"{out}: {fps} fps, {width} px, {colors} colours -> {mb:.1f} MB")
        if mb < max_mb:
            return
    sys.exit(f"could not get {out} under {max_mb} MB")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default="http://localhost:8000")
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "docs" / "demo.gif")
    ap.add_argument("--channel", help="browser channel, e.g. msedge or chrome (default: Playwright's Chromium)")
    ap.add_argument("--har", type=Path, help="keep the recorded API responses here (default: temporary)")
    ap.add_argument("--keep-video", type=Path, help="also keep the raw .webm video here")
    ap.add_argument("--max-mb", type=float, default=10.0)
    args = ap.parse_args()
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg is required")

    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        har = args.har or Path(tmp) / "api.har"
        browser = p.chromium.launch(channel=args.channel)

        # 1. Real API, responses saved.
        ctx = browser.new_context(**PHONE, record_har_path=str(har), record_har_url_filter=API,
                                  record_har_content="embed")
        page = ctx.new_page()
        page.add_init_script(FINGER_JS)
        flow(page, args.url)
        ctx.close()

        # 2. Same flow on the saved responses, recorded. Requests not in the HAR fail instead of going live.
        # The video must be exactly the viewport size: a bigger one puts the page in the top-left corner
        # and fills the rest with grey (the v0.1.0 GIF had the app in a quarter of the frame).
        size = dict(PHONE["viewport"])
        ctx = browser.new_context(**PHONE, record_video_dir=tmp, record_video_size=size)
        ctx.route_from_har(str(har), url=API, not_found="abort")
        page = ctx.new_page()
        page.add_init_script(FINGER_JS)
        t0 = time.monotonic()
        start = flow(page, args.url) - t0
        video = Path(page.video.path())
        ctx.close()
        browser.close()

        if args.keep_video:
            shutil.copy(video, args.keep_video)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        to_gif(video, args.out, start, args.max_mb)


if __name__ == "__main__":
    main()
