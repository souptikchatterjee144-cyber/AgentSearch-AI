import os
import subprocess
from playwright.sync_api import sync_playwright

server = subprocess.Popen(["node", "server.ts"], env={**os.environ, "PORT":"8896"})
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page()
        page.set_default_timeout(6000)
        page.goto("http://127.0.0.1:8896")
        page.fill("#q", "Flame benchmark guide")
        page.fill("#age", "30")
        page.fill("#role", "developer")
        page.click("form button")
        page.locator("#sources button").first.click()
        page.locator("#outline button").first.click()
        assert page.locator("#evidence pre").inner_text()
        assert "Slice " in page.inner_text("#evidence")
        for width in [390, 1280]:
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        print(page.inner_text("#status"))
        browser.close()
finally:
    server.terminate()
    server.wait()
