"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                import os
                browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator(".event-button").first.wait_for()
                assert page.locator(".provider-card").count() == 2
                assert "provider updates" in page.locator("#detail").inner_text().lower()
                bars = page.locator('#weeks button')
                assert bars.count() == 10
                total = int(bars.last.inner_text())
                bars.last.click()
                assert page.locator('#kind').input_value() == 'incident'
                assert page.locator('#result-count').inner_text().startswith(f"{total} matching ")
                page.locator('#reset').click()
                first = page.locator(".component-bars button").first
                count = int(first.locator("strong").inner_text())
                first.click()
                assert page.locator("#result-count").inner_text().startswith(f"{count} matching ")
                page.locator(".provider-card").last.locator("button.example").first.click()
                title = page.locator("#detail h3").inner_text()
                page.get_by_text("Link to this saved report").click()
                assert page.locator("#detail h3").inner_text() == title
                page.locator("#reset").click()
                page.locator("#provider").select_option("github")
                assert "github" in page.locator("#detail").inner_text().lower()
                page.locator("#search").fill("<img src=x onerror=alert(1)>")
                assert "No records match" in page.locator("#event-list").inner_text()
                assert page.locator("img").count() == 0
                page.locator("#reset").click()
                page.locator("#kind").select_option("maintenance")
                assert "MAINTENANCE" in page.locator("#detail").inner_text()
                page.locator("#reset").click()
                with page.expect_download() as download:
                    page.locator("#export-csv").click()
                assert download.value.suggested_filename.endswith(".csv")
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, provider/type/search filters, safe text, CSV export and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
