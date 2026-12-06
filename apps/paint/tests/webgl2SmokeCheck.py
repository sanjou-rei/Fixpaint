"""Headless Chromium WebGL2 & PointerEvent smoke check for apps/paint."""

from __future__ import annotations

import argparse
import os
import re
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

CHROMIUM_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
]

WEBGL_HOOK_SCRIPT = """
(() => {
  const tracker = {
    webgl2Calls: 0,
    nonNullContexts: 0,
    contextLost: false,
    creationErrors: [],
    lastVersion: null,
  };
  window.__webgl2SmokeTracker = tracker;

  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = origGetContext.apply(this, arguments);
    if (type === 'webgl2') {
      tracker.webgl2Calls += 1;
      if (ctx) {
        tracker.nonNullContexts += 1;
        try {
          tracker.lastVersion = ctx.getParameter(ctx.VERSION);
          tracker.contextLost = ctx.isContextLost();
        } catch (_) {
          // Ignore parameter probe issues on mock contexts
        }
      }
      this.addEventListener('webglcontextcreationerror', (ev) => {
        tracker.creationErrors.push(ev.statusMessage || 'webglcontextcreationerror');
      });
      this.addEventListener('webglcontextlost', () => {
        tracker.contextLost = true;
      });
    }
    return ctx;
  };
})();
"""


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def wait_for_http_ready(url: str, proc: subprocess.Popen[bytes], timeout_s: float) -> None:
    deadline = time.monotonic() + timeout_s
    last_error = ""
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(
                f"Vite server exited prematurely with code {proc.returncode}"
            )
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = str(exc)
        time.sleep(0.1)
    raise TimeoutError(f"Timed out waiting for {url} after {timeout_s}s ({last_error})")


def terminate_process(proc: subprocess.Popen[bytes]) -> None:
    if proc.poll() is not None:
        return
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            if os.name == "nt":
                subprocess.run(
                    ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                    capture_output=True,
                    check=False,
                )


def run_smoke_check(mode: str, timeout_s: float) -> int:
    repo_root = Path(__file__).resolve().parents[3]
    paint_dir = repo_root / "apps" / "paint"
    vite_bin = repo_root / "node_modules" / "vite" / "bin" / "vite.js"

    if not vite_bin.exists():
        print(f"FAIL: Vite binary not found at {vite_bin}", file=sys.stderr)
        return 1

    port = find_free_port()
    base_url = f"http://127.0.0.1:{port}/"
    cmd = ["node", str(vite_bin)]
    if mode == "preview":
        cmd.append("preview")
    cmd.extend(["--host", "127.0.0.1", "--port", str(port), "--strictPort"])

    proc = subprocess.Popen(
        cmd,
        cwd=str(paint_dir),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    page_errors: list[str] = []
    console_errors: list[str] = []

    try:
        wait_for_http_ready(base_url, proc, timeout_s)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=CHROMIUM_ARGS)
            try:
                context = browser.new_context(viewport={"width": 1280, "height": 800})
                page = context.new_page()
                page.set_default_timeout(int(timeout_s * 1000))

                page.add_init_script(WEBGL_HOOK_SCRIPT)
                page.on("pageerror", lambda err: page_errors.append(str(err)))
                page.on(
                    "console",
                    lambda msg: console_errors.append(msg.text)
                    if msg.type == "error"
                    else None,
                )

                # 1. Open S01 Gallery and confirm secure context
                page.goto(base_url, wait_until="networkidle")
                if not page.evaluate("() => window.isSecureContext"):
                    raise AssertionError("Expected window.isSecureContext === true on 127.0.0.1")

                # 2. Navigate S01 -> S02 Paint Studio
                page.get_by_role("button", name="Open in Paint Studio").first.click()

                # 3. Verify <canvas> inside <main>, bounding box, touchAction, and WebGL2 context
                canvas = page.locator("main canvas").first
                canvas.wait_for(state="visible")
                box = canvas.bounding_box()
                if not box or box["width"] <= 100 or box["height"] <= 100:
                    raise AssertionError(f"Canvas bounding box too small or missing: {box}")

                touch_action = canvas.evaluate("el => getComputedStyle(el).touchAction")
                if touch_action != "none":
                    raise AssertionError(f"Expected canvas touch-action 'none', got {touch_action!r}")

                tracker = page.evaluate("() => window.__webgl2SmokeTracker")
                if not tracker or tracker["webgl2Calls"] < 1 or tracker["nonNullContexts"] < 1:
                    raise AssertionError(f"WebGL2 context not initialized on canvas: {tracker}")
                if tracker["contextLost"]:
                    raise AssertionError(f"WebGL2 context reported lost: {tracker}")
                if tracker["creationErrors"]:
                    raise AssertionError(f"webglcontextcreationerror observed: {tracker['creationErrors']}")

                # 4. Dispatch mouse drag stroke across canvas center
                cx = box["x"] + box["width"] * 0.5
                cy = box["y"] + box["height"] * 0.5
                page.mouse.move(cx - 60, cy - 20)
                page.mouse.down()
                for step in range(1, 6):
                    page.mouse.move(cx - 60 + step * 24, cy - 20 + step * 8)
                page.mouse.up()

                # 5. Dispatch native M-Pencil pen PointerEvent stroke via CDP (supports setPointerCapture)
                pen_start_x = cx - 30
                pen_start_y = cy + 20
                cdp = context.new_cdp_session(page)
                try:
                    cdp.send(
                        "Input.dispatchMouseEvent",
                        {
                            "type": "mousePressed",
                            "x": pen_start_x,
                            "y": pen_start_y,
                            "button": "left",
                            "buttons": 1,
                            "clickCount": 1,
                            "pointerType": "pen",
                            "force": 0.65,
                            "tiltX": 18,
                            "tiltY": -12,
                        },
                    )
                    for step in range(1, 4):
                        time.sleep(0.01)
                        cdp.send(
                            "Input.dispatchMouseEvent",
                            {
                                "type": "mouseMoved",
                                "x": pen_start_x + step * 14,
                                "y": pen_start_y + step * 6,
                                "button": "left",
                                "buttons": 1,
                                "pointerType": "pen",
                                "force": 0.65,
                                "tiltX": 18,
                                "tiltY": -12,
                            },
                        )
                    time.sleep(0.01)
                    cdp.send(
                        "Input.dispatchMouseEvent",
                        {
                            "type": "mouseReleased",
                            "x": pen_start_x + 4 * 14,
                            "y": pen_start_y + 4 * 6,
                            "button": "left",
                            "buttons": 0,
                            "clickCount": 1,
                            "pointerType": "pen",
                            "force": 0.0,
                            "tiltX": 18,
                            "tiltY": -12,
                        },
                    )
                finally:
                    try:
                        cdp.detach()
                    except Exception:
                        pass

                # 6. Open StylusDiagnosticPopover (S04), verify visible + pen telemetry activity, then close cleanly
                s04_trigger = page.get_by_role(
                    "button", name=re.compile(r"stylus|m-pencil|s04", re.I)
                ).first
                s04_trigger.click()

                dialog = page.get_by_role(
                    "dialog", name=re.compile(r"stylus|m-pencil|s04", re.I)
                )
                dialog.wait_for(state="visible")
                dialog_text = dialog.inner_text().strip()
                if not dialog_text:
                    raise AssertionError("StylusDiagnosticPopover (S04) dialog rendered empty")

                has_pen_activity = bool(
                    re.search(
                        r"(pen[- ]?active|touch[- ]?rejected|"
                        r"sample\s*rate[\s:]*[1-9]\d*(?:\.\d+)?\s*hz|"
                        r"pressure[\s:]*(?:0\.[1-9]\d*|[1-9]\d*%)|"
                        r"tilt[\s\S]{0,40}(?:18|-12)|"
                        r"coalesced[\s:]*[1-9]\d*)",
                        dialog_text,
                        re.I,
                    )
                )
                if not has_pen_activity:
                    raise AssertionError(
                        "StylusDiagnosticPopover (S04) telemetry does not reflect pen activity "
                        f"(expected non-waiting status or non-zero pressure/sample rate/tilt): {dialog_text!r}"
                    )

                close_btn = dialog.get_by_role("button", name=re.compile(r"^Close", re.I))
                close_btn.click()
                dialog.wait_for(state="hidden")
            finally:
                browser.close()

        if page_errors:
            raise AssertionError(f"Uncaught pageerror(s): {page_errors}")
        if console_errors:
            raise AssertionError(f"Console error(s): {console_errors}")

        print(
            f"PASS: WebGL2 smoke check succeeded ({mode} mode, {tracker['lastVersion']}, "
            f"canvas {int(box['width'])}x{int(box['height'])})"
        )
        return 0
    except Exception as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        return 1
    finally:
        terminate_process(proc)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Run headless Chromium WebGL2 and M-Pencil PointerEvent smoke check on apps/paint."
    )
    parser.add_argument(
        "--mode",
        choices=["preview", "dev"],
        default="preview",
        help="Vite server mode to launch (default: preview)",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=25.0,
        help="Startup and Playwright action timeout in seconds (default: 25)",
    )
    args = parser.parse_args()
    return run_smoke_check(mode=args.mode, timeout_s=args.timeout)


if __name__ == "__main__":
    raise SystemExit(main())
