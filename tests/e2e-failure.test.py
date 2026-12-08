"""End-to-end check that a failure mid-game hands the mouse and keyboard back, in real Chrome.

Usage: uv run --with playwright tests/e2e-failure.test.py <game-url>
The cursor is hidden while playing. When the graphics fail, the failure screen must show the cursor again (or the player cannot
find "Try again" and has to kill the browser), and "Try again" must have the keyboard focus, so Enter works too.
A failure is simulated with an error event, which reaches the same fail() a lost WebGPU device does.
"""
import sys

from playwright.sync_api import sync_playwright

BOOT_TIMEOUT_MS = 90_000
CHROME_ARGS = ["--enable-unsafe-webgpu", "--enable-features=WebGPU", "--use-angle=metal", "--ignore-gpu-blocklist"]
failures: list[str] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))
    if not ok:
        failures.append(name)


def cursor_at(page, selector: str) -> str:
    return page.evaluate(f"getComputedStyle(document.querySelector({selector!r})).cursor")


def main() -> int:
    url = sys.argv[1]
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=CHROME_ARGS)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.goto(url + ('&' if '?' in url else '?') + 'splash=0')
        page.wait_for_function("document.querySelector('#loading').classList.contains('hidden')", timeout=BOOT_TIMEOUT_MS)
        check("cursor hidden while playing", cursor_at(page, "body") == "none", cursor_at(page, "body"))
        page.evaluate("window.dispatchEvent(new ErrorEvent('error', { error: new Error('WebGPU device lost: simulated') }))")
        page.wait_for_function("!document.querySelector('#retry').hidden")
        check("cursor shown on the failure screen", cursor_at(page, "body") != "none", cursor_at(page, "body"))
        check("Try again has the pointer cursor", cursor_at(page, "#retry") == "pointer", cursor_at(page, "#retry"))
        focused = page.evaluate("document.activeElement && document.activeElement.id")
        check("Try again has the keyboard focus", focused == "retry", str(focused))
        browser.close()
    print(f"{len(failures)} failed" if failures else "all passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
