import os
import subprocess
from playwright.sync_api import sync_playwright

server = subprocess.Popen(["node","server.ts"],env={**os.environ,"PORT":"8897"})
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        size = {"width":1440,"height":940}
        context = browser.new_context(viewport=size, record_video_dir="recordings", record_video_size=size)
        page = context.new_page()
        page.goto("http://127.0.0.1:8897")
        page.wait_for_timeout(1200)
        page.locator("#q").press_sequentially("solar eclipse", delay=120)
        page.wait_for_timeout(800)
        page.click("form button")
        first = page.locator("#sources button").first
        first.wait_for()
        page.wait_for_timeout(3300)
        first.click()
        section = page.locator("#outline button").filter(has_text="Total eclipse").first
        section.wait_for()
        page.wait_for_timeout(3200)
        section.click()
        page.locator("#evidence pre").wait_for()
        print(page.inner_text("#evidence pre")[:250])
        page.wait_for_timeout(5000)
        page.mouse.move(1300,650)
        for i in range(20):
            page.mouse.wheel(0,20)
            page.wait_for_timeout(65)
        page.wait_for_timeout(3500)
        context.close()
        page.video.save_as("AgentSearch-demo.webm")
        browser.close()
finally:
    server.terminate()
    server.wait()

