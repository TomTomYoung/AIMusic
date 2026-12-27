"""Run with python test/sound_browser.py after installing Playwright and Chromium."""
import functools
import http.server
import math
import os
import time
import threading
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def wait(page, expression):
    deadline = time.monotonic() + 12
    while time.monotonic() < deadline:
        if page.evaluate(expression):
            return
        page.wait_for_timeout(40)
    raise AssertionError(expression)


def run():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = os.getenv('AIMUSIC_PAGE', f'http://127.0.0.1:{server.server_port}/nodes.html')
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
        browser = pw.chromium.launch(executable_path=os.getenv('AIMUSIC_CHROMIUM'))
        p = browser.new_page(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(25000)
        p.goto(url)
        p.wait_for_selector('#wav:enabled')
        assert p.locator('.item').count() == 60
        p.mouse.move(720, 450)
        p.evaluate('''() => { window.pathPoints=[[720,450]]
          document.addEventListener('pointermove',e=>pathPoints.push([e.clientX,e.clientY])) }''')
        assert p.locator('#title').input_value() == '水曜だけの改札'
        p.click('#play')
        wait(p, "document.querySelector('#clock').textContent !== '0.00 s'")
        print('P1',p.evaluate('pathPoints'))
        p.click('#stop')
        p.locator('.card[data-id=group3] .single').click()
        wait(p, "document.querySelector('#source').textContent.includes('ベース')")
        p.click('#stop')
        p.mouse.move(720, 450)
        p.evaluate('window.pathPoints=[[720,450]]')
        p.click('#filters button:text-is("戦闘 SE")')
        p.locator('.item[data-id="S1"] button').first.click()
        wait(p, "document.querySelector('#clock').textContent !== '0.00 s'")
        coords = p.evaluate('pathPoints')
        assert p.locator('#title').input_value() == '抜刀'
        print('S1', coords, sum(math.dist(a,b) for a,b in zip(coords,coords[1:])))
        p.click('#stop')
        p.click('#filters button:text-is("楽器化")')
        p.locator('.item[data-id="H1"] button').last.click()
        p.wait_for_selector('#midi:enabled')
        p.click('#audition')
        wait(p, "document.querySelector('#source').textContent.includes('単独')")
        p.click('#stop')
        p.select_option('select[data-key=material]', 'stone')
        p.wait_for_selector('#wav:enabled')
        p.click('#undo')
        assert p.locator('select[data-key=material]').input_value() == 'iron'
        p.click('#redo')
        assert p.locator('select[data-key=material]').input_value() == 'stone'
        p.wait_for_selector('#midi:enabled')
        for element, magic in [('wav',b'RIFF'),('midi',b'MThd'),('save',b'{')]:
            with p.expect_download() as download:
                p.click('#'+element)
            path = Path(folder)/element
            download.value.save_as(path)
            assert path.read_bytes().startswith(magic)
        if url.startswith('http'):
            with p.expect_popup() as new_tab:
                p.click('#roll')
            roll = new_tab.value
            wait(roll, "window.musicAgent?.getProject().title === '鉄の木琴'")
            assert not roll.is_checked('#autosave')
            roll.close()
        p.click('#new')
        p.click('#add')
        p.click('button[data-type=osc]')
        p.wait_for_selector('#wav:enabled')
        p.click('[data-port="out:sound"]', button='right')
        p.wait_for_selector('#status.error')
        p.locator('[data-port="n1:"]').drag_to(p.locator('[data-port="out:sound"]'))
        p.wait_for_selector('#wav:enabled')
        p.click('[data-port="out:sound"]')
        p.click('#add')
        p.click('button[data-type=room]')
        p.wait_for_selector('#wav:enabled')
        assert p.locator('#wires path').count() == 2
        p.set_input_files('#file', {'name':'sound.nodes.json','mimeType':'application/json','buffer':path.read_bytes()})
        p.wait_for_selector('#midi:enabled')
        assert p.locator('select[data-key=material]').input_value() == 'stone'
        p.reload()
        p.wait_for_selector('#midi:enabled')
        assert p.locator('select[data-key=material]').input_value() == 'stone'
        p.set_viewport_size({'width':390, 'height':844})
        assert p.evaluate('document.documentElement.scrollWidth') <= 390
        p.click('#samples')
        p.click('#filters button:text-is("操作音")')
        p.locator('.item[data-id="U1"] button').first.click()
        p.wait_for_selector('#wav:enabled',state='attached')
        p.click('#more')
        with p.expect_download() as mobile_wav:
            p.click('#mobileActions button:text-is("WAV ↓")')
        assert mobile_wav.value.suggested_filename.endswith('.wav')
        assert p.locator('#title').input_value() == '決定'
        assert not errors, errors
        print('Sound Nodes browser checks passed.')
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    run()
