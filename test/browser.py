"""Real HTTP + Chromium integration tests. No mocked audio, Worker or storage."""
import functools
import http.server
import hashlib
import io
import json
import os
from pathlib import Path
import threading
import time
import unittest
import wave
import mido
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts' / 'browser'

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/AIMusic'))
    def log_message(self, *args):
        pass

def wait(page, expression, timeout=15):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = page.evaluate(expression)
        if value:
            return value
        page.wait_for_timeout(60)
    raise AssertionError(f'Timed out: {expression}')

class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        OUT.mkdir(parents=True, exist_ok=True)
        cls.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.pw = sync_playwright().start()
        options = {'headless': True}
        if os.environ.get('AIMUSIC_CHROMIUM'):
            options['executable_path'] = os.environ['AIMUSIC_CHROMIUM']
        cls.browser = cls.pw.chromium.launch(**options)
        cls.url = f'http://127.0.0.1:{cls.server.server_port}/AIMusic/'
    @classmethod
    def tearDownClass(cls):
        cls.browser.close(); cls.pw.stop(); cls.server.shutdown()
    def setUp(self):
        self.ctx = self.browser.new_context(viewport={'width': 1500, 'height': 1050}, accept_downloads=True)
        self.page = self.ctx.new_page(); self.errors = []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('dialog', lambda d: d.accept())
        self.page.goto(self.url)
        wait(self.page, '() => !!window.musicAgent')
    def tearDown(self):
        self.ctx.close()
    def state(self):
        return self.page.evaluate('() => musicAgent.getState()')
    def new(self):
        self.page.locator('#newSong').click()
        wait(self.page, '() => musicAgent.getState().notes === 0')
    def click_note(self):
        self.page.locator('#pianoRoll').click(position={'x': 85, 'y': 310})
    def test_string_studio_editing_and_downloads(self):
        p = self.page
        p.locator('a[href="./strings.html"]').click()
        wait(p, '() => document.querySelectorAll("audio").length===161')
        p.set_viewport_size({'width':375,'height':800})
        self.assertTrue(p.evaluate('() => document.documentElement.scrollWidth<=innerWidth+1'))
        for mode, example in [('strum','nylon-strum-medium-down'),('slide','violin-slide-up')]:
            p.locator('#mode').select_option(mode)
            p.locator('#preview').click()
            wait(p, '() => !document.querySelector("#takeWav").hidden')
            with p.expect_download() as got:
                p.locator('#takeWav').click()
            expected = ROOT / 'assets/strings' / (example+'.wav')
            self.assertEqual(Path(got.value.path()).read_bytes(), expected.read_bytes())
            with p.expect_download() as got:
                p.locator('#takeJson').click()
            config = json.loads(Path(got.value.path()).read_text())
            self.assertEqual(config['presets'][0]['kind'], mode)
            p.locator('#stop').click()
        p.locator('#voice').select_option('cello')
        self.assertTrue(p.locator('#takeWav').is_hidden())
        p.locator('#interval').press('Home')
        p.locator('#travel').press('End')
        p.locator('#preview').click()
        wait(p,'() => !document.querySelector("#takeJson").hidden')
        with p.expect_download() as got:
            p.locator('#takeJson').click()
        edit = json.loads(Path(got.value.path()).read_text())['presets'][0]
        self.assertEqual((edit['source'],edit['semitones'],edit['travelMs']), ('bow-cello',-12,1400))
        p.locator('#group').select_option('骨')
        self.assertEqual(p.locator('article:visible').count(),2)
        p.locator('#sequence').click()
        wait(p,'() => document.querySelector("#now").textContent.includes("骨同士")')
        p.locator('#sequence').click()
        p.locator('#group').select_option('')
        for name in ('steel-64-soft', 'bass-ghost-e2', 'board-rip', 'torch-bed'):
            p.locator('#search').fill(name)
            row = p.locator('article:visible')
            self.assertEqual(row.count(),1)
            self.assertEqual(row.locator('audio').get_attribute('loop') is not None,name=='torch-bed')
            row.locator('audio').evaluate('a=>a.play()')
            rel = row.locator('audio').get_attribute('src')
            self.assertEqual(p.locator('audio').evaluate_all('a=>a.filter(x=>!x.paused).length'),1)
            with p.expect_download() as got:
                row.locator('a').click()
            self.assertEqual(Path(got.value.path()).read_bytes(),(ROOT/rel).read_bytes())
        self.assertEqual(self.errors,[])

    def test_string_voices_render_in_worker(self):
        self.new()
        self.click_note()
        outputs = set()
        for key in ('nylonFinger','steelGuitar','bassPick','celloSlideUp','luteCourse'):
            self.page.locator('#instrument').select_option(key)
            self.page.locator('#applyTrack').click()
            with self.page.expect_download() as got:
                self.page.locator('#saveWav').click()
            with wave.open(str(got.value.path()), 'rb') as wav:
                data = wav.readframes(wav.getnframes())
            self.assertTrue(any(data))
            outputs.add(hashlib.sha256(data).digest())
        self.assertEqual(len(outputs),5)
        self.assertEqual(self.errors,[])

    def test_01_boot_subpath_and_screenshot(self):
        self.assertGreater(self.state()['notes'], 100)
        self.assertEqual(self.page.locator('.track').count(), 6)
        self.assertEqual(self.errors, [])
        self.page.screenshot(path=str(OUT/'desktop.png'), full_page=True)
    def test_02_pointer_draw_undo_redo(self):
        self.new(); self.click_note(); wait(self.page, '() => musicAgent.getState().notes === 1')
        self.page.locator('#undo').click(); wait(self.page, '() => musicAgent.getState().notes === 0')
        self.page.locator('#redo').click(); wait(self.page, '() => musicAgent.getState().notes === 1')
    def test_03_move_and_resize(self):
        self.new(); self.click_note()
        box = self.page.locator('#pianoRoll').bounding_box()
        x, y = box['x'], box['y']
        self.page.mouse.move(x+70, y+310); self.page.mouse.down(); self.page.mouse.move(x+135,y+298); self.page.mouse.up()
        n = self.page.evaluate('() => musicAgent.getProject().tracks[0].notes[0]')
        self.assertGreater(n['start'], 0)
        self.page.locator('#duration').fill('1'); self.page.locator('#applyNote').click()
        wait(self.page, '() => musicAgent.getProject().tracks[0].notes[0].duration === 480')
    def test_04_delete(self):
        self.new(); self.click_note(); self.page.locator('#deleteNote').click()
        wait(self.page, '() => musicAgent.getState().notes === 0')
    def test_05_invalid_batch_preserves_score(self):
        result = self.page.evaluate('''() => { const s=musicAgent.getState(),before=JSON.stringify(musicAgent.getProject());let code;
        try {musicAgent.applyBatch({projectId:s.projectId,expectedRevision:s.revision,operationId:'bad',commands:[{type:'project.update',changes:{title:'bad'}},{type:'track.remove',trackId:'missing'}]});}catch(e){code=e.code;}
        return {code,same:before===JSON.stringify(musicAgent.getProject())};}''')
        self.assertEqual(result, {'code': 'TRACK_NOT_FOUND', 'same': True})
    def test_06_json_console_transaction(self):
        self.page.locator('#showBatch').click(); self.page.locator('#runJson').click()
        wait(self.page, '() => musicAgent.getState().revision === 1')
        self.assertIn('replayed', self.page.locator('#agentResult').inner_text())
    def test_07_project_download(self):
        with self.page.expect_download() as got:
            self.page.locator('#saveProject').click()
        data=json.loads(Path(got.value.path()).read_text())
        self.assertEqual(data['format'],'aimusic-project'); self.assertEqual(len(data['tracks']),6)
    def test_exploration_scenes_and_sources(self):
        p = self.page
        p.goto(self.url+'props.html')
        p.locator('a[href="./gear.html"]').click()
        p.locator('#listen:enabled').wait_for()
        self.assertEqual(p.locator('#scene option').count(),21)
        self.assertEqual(p.locator('audio').count(),60)
        p.set_viewport_size({'width':375,'height':810})
        self.assertTrue(p.evaluate('() => document.documentElement.scrollWidth<=innerWidth+1'))

        def save(selector):
            with p.expect_download() as got:
                p.locator(selector).click()
            return Path(got.value.path()).read_bytes()

        p.locator('#listen').click()
        p.locator('#wav').wait_for(state='visible')
        original = save('#wav')
        self.assertEqual(len(original),44+4700*64)
        p.locator('.enable input').nth(2).uncheck()
        self.assertTrue(p.locator('#wav').is_hidden())
        p.locator('input[type=number]').nth(1).fill('123')
        p.locator('input[type=range]').first.press('End')
        p.locator('#listen').click()
        p.locator('#recipe').wait_for(state='visible')
        new = save('#wav')
        self.assertNotEqual(original,new)
        layers = json.loads(save('#recipe'))['scenes'][0]['layers']
        self.assertEqual(len(layers),3)
        self.assertEqual(layers[1]['delayMs'],123)
        self.assertEqual(layers[0]['gain'],1)
        self.assertNotIn('single-splash',[x['source'] for x in layers])
        p.locator('#reset').click()
        p.locator('#listen').click()
        p.locator('#wav').wait_for(state='visible')
        self.assertEqual(save('#wav'),original)
        p.locator('#scene').select_option('lever-jam')
        self.assertTrue(p.locator('#wav').is_hidden())
        p.locator('#group').select_option('扉と鍵')
        self.assertEqual(p.locator('article:visible').count(),17)
        for key in ['door-lock','door-unlock','handle-rattle']:
            p.locator('audio[src$="/'+key+'.wav"]').evaluate('a=>a.play()')
            self.assertEqual(save('a[download="'+key+'.wav"]'),(ROOT/'assets/gear'/(key+'.wav')).read_bytes())
        self.assertEqual(self.errors,[])

    def test_08_worker_wav_download(self):
        self.page.locator('#genBars').select_option('4'); self.page.locator('#generate').click()
        with self.page.expect_download(timeout=30000) as got:
            self.page.locator('#saveWav').click()
        with wave.open(str(got.value.path()),'rb') as f:
            self.assertEqual(f.getnchannels(),2);self.assertEqual(f.getsampwidth(),2);self.assertEqual(f.getframerate(),44100)
            self.assertGreater(f.getnframes(),300000)
        self.assertIn('peak',self.page.locator('#audioReport').inner_text())
    def test_09_midi_download_independent_decoder(self):
        with self.page.expect_download() as got:
            self.page.locator('#saveMidi').click()
        midi=mido.MidiFile(got.value.path(),charset='utf8')
        self.assertEqual(midi.type,1);self.assertEqual(midi.ticks_per_beat,480)
        notes=sum(m.type=='note_on' and m.velocity>0 for t in midi.tracks for m in t)
        self.assertEqual(notes,self.state()['notes'])
    def test_10_audio_context_play_and_stop(self):
        self.page.locator('#play').click()
        wait(self.page, "() => document.querySelector('#play').textContent.includes('再生中')",30)
        self.assertNotIn('SUSPENDED',self.page.locator('#status').inner_text())
        self.page.locator('#stop').click()
        self.assertEqual(self.page.locator('#play').inner_text(),'▶ 再生')
    def test_11_storage_reload(self):
        self.page.locator('#title').fill('保存確認');self.page.locator('#applyScore').click();self.page.reload()
        wait(self.page,"() => window.musicAgent?.getProject().title === '保存確認'")
    def test_12_invalid_import_preserves_score(self):
        before=self.state()['projectId']
        self.page.locator('#openProject').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"version":999}'})
        wait(self.page,"() => document.querySelector('#status').classList.contains('error')")
        self.assertEqual(self.state()['projectId'],before)
    def test_13_mute_zero_audio(self):
        result=self.page.evaluate('''async () => {const s=musicAgent.getState();musicAgent.applyBatch({projectId:s.projectId,expectedRevision:s.revision,operationId:'silence',commands:[{type:'project.update',changes:{master:0}}]});return await musicAgent.analyze({mode:'loop'});}''')
        self.assertTrue(result['silent'])
    def test_14_mobile_no_page_overflow(self):
        self.page.set_viewport_size({'width':430,'height':900})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth + 1'))
        self.page.screenshot(path=str(OUT/'mobile.png'),full_page=True)
    def test_15_corrupt_storage_is_not_overwritten(self):
        self.page.evaluate("() => localStorage.setItem('aimusic.project.v1','broken-json')")
        self.page.reload();wait(self.page,'() => !!window.musicAgent')
        self.assertFalse(self.page.locator('#autosave').is_checked())
        self.assertEqual(self.page.evaluate("() => localStorage.getItem('aimusic.project.v1')"),'broken-json')
    def test_16_all_themes_generate(self):
        for theme in ['town','battle','field']:
            self.page.locator('#theme').select_option(theme); self.page.locator('#generate').click()
            self.assertIn(theme,self.state()['projectId'])
        self.assertEqual(self.errors,[])

    def test_17_se_editor_compare_and_roundtrip(self):
        self.page.get_by_role('link', name='戦闘効果音室').click()
        self.page.locator('#saveJson:enabled').wait_for()
        self.assertIn('63 ms', self.page.locator('#metrics').inner_text())
        def download(button):
            with self.page.expect_download() as result:
                self.page.locator(button).click()
            return Path(result.value.path()).read_bytes()
        self.assertEqual(hashlib.sha256(download('#saveWav')).hexdigest(),
                         '3e2e9cfa20c01a6fd077db7955efe50f95ecb0100274ddb78d0e969b25444d03')
        self.page.locator('#fourthDurationMs').fill('28')
        self.page.locator('#impactAtMs').fill('310')
        self.page.locator('#bodyDb').fill('2')
        self.assertIn('110 ms', self.page.locator('#metrics').inner_text())
        recipe=download('#saveJson')
        wav=download('#saveWav')
        self.assertEqual(json.loads(recipe)['impactAtMs'],310)
        self.page.locator('#withBgm').check()
        self.page.locator('#compare').click()
        wait(self.page, "() => document.querySelector('#message').textContent.includes('旧版 A を試聴中')")
        wait(self.page, "() => document.querySelector('#message').textContent.includes('編集版 B を試聴中')")
        self.page.locator('#stop').click()
        self.assertEqual(self.page.locator('#message').inner_text(),'停止しました。')
        self.assertEqual(wav, download('#saveWav'))
        self.page.reload()
        self.page.locator('#saveJson:enabled').wait_for()
        for target in ['B','A']:
            self.page.locator('#open'+target).set_input_files(
                {'name':'v5.se.json','mimeType':'application/json','buffer':recipe})
            wait(self.page, f"() => document.querySelector('#message').textContent.includes('{target} に原稿を開きました')")
        self.assertEqual(wav,download('#saveWav'))
        self.assertIn('v5.se.json',self.page.locator('#baseline').inner_text())
        self.page.locator('#resetA').click()
        self.assertIn('第4版',self.page.locator('#baseline').inner_text())
        self.page.set_viewport_size({'width':390,'height':800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        self.assertEqual(self.errors,[])

    def test_18_instrument_and_contact_editor(self):
        self.page.get_by_role('link',name='戦闘効果音室').click()
        self.page.get_by_role('link',name='武器楽器・接触音工房').click()
        self.page.locator('#source:enabled').wait_for()
        def download(button):
            with self.page.expect_download() as got:
                self.page.locator(button).click()
            return Path(got.value.path()).read_bytes()
        def restore(recipe):
            self.page.locator('#openB').set_input_files(
                {'name':'edit.json','mimeType':'application/json','buffer':recipe})
            wait(self.page,"() => document.querySelector('#message').textContent.includes('B に原稿を開きました')")
        self.page.locator('#weapon').select_option('hammer')
        self.page.locator('#stroke').select_option('triple')
        self.page.locator('#material').select_option('iron')
        self.page.get_by_role('button',name='ラ A4').click()
        wait(self.page,"() => document.querySelector('#message').textContent.includes('編集版 B を試聴中')")
        wav=download('#saveWav')
        recipe=download('#saveJson')
        self.assertEqual(json.loads(recipe)['pitch'],'A4')
        self.page.locator('#keep').click()
        self.assertIn('戦槌',self.page.locator('#baselineInfo').inner_text())
        self.page.locator('#material').select_option('stone')
        self.assertNotEqual(wav,download('#saveWav'))
        self.page.locator('#restore').click()
        self.assertEqual(wav,download('#saveWav'))
        saved_key=self.page.locator('#baseline').input_value()
        self.page.reload()
        self.page.locator('#source:enabled').wait_for()
        self.page.locator('#baseline').select_option(saved_key)
        self.page.locator('#restore').click()
        self.assertEqual(wav,download('#saveWav'))
        for source,old in [('wall','old-wall'),('shield','old-smash'),('ice','old-glacier'),('ice','old-ice')]:
            self.page.locator('#source').select_option(source)
            self.page.locator('#baseline').select_option(old)
            self.assertTrue(self.page.locator('#restore').is_disabled())
            self.assertTrue(self.page.locator('#catalogLinks a').first.is_visible())
            self.page.locator('#listenA').click()
            wait(self.page,"() => document.querySelector('#message').textContent.includes('比較元 A を試聴中')")
        self.page.locator('#onsetMs').fill('320')
        self.page.locator('#bodyDb').fill('3')
        ice_recipe=download('#saveJson')
        ice_wav=download('#saveWav')
        self.page.locator('#withBgm').check()
        self.page.locator('#compare').click()
        wait(self.page,"() => document.querySelector('#message').textContent.includes('比較元 A を試聴中')")
        wait(self.page,"() => document.querySelector('#message').textContent.includes('編集版 B を試聴中')")
        restore(recipe)
        self.assertEqual(wav,download('#saveWav'))
        restore(ice_recipe)
        self.assertEqual(ice_wav,download('#saveWav'))
        self.page.set_viewport_size({'width':390,'height':800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        self.assertEqual(self.errors,[])

    def test_19_recorded_bell_audition_and_downloads(self):
        self.page.locator('a[href="./bells.html"],a[href="bells.html"]').first.click()
        self.page.wait_for_url('**/bells.html', wait_until='load')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), 4)
        for i, name in enumerate(['three-bells', 'handbell', 'temple-bell', 'tubular-bell']):
            player = players.nth(i)
            player.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(self.page.locator('audio').evaluate_all(
                '(list) => list.filter(audio => !audio.paused).length'), 1)
            with self.page.expect_download() as got:
                self.page.locator(f'a[download][href$="{name}.wav"]').click()
            self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / 'assets/bells' / (name+'.wav')).read_bytes())
        players.first.evaluate('(audio) => audio.volume = 0.375')
        wait(self.page, '() => [...document.querySelectorAll("audio")].every(a => a.volume === 0.375)')
        self.page.set_viewport_size({'width':390,'height':800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        self.assertEqual(self.errors, [])

    def test_20_recorded_bells_render_in_score_worker(self):
        self.new()
        self.click_note()
        fingerprints = set()
        for instrument in ['handbell', 'templeBell', 'tubularBell']:
            self.page.locator('#instrument').select_option(instrument)
            self.page.locator('#applyTrack').click()
            self.assertEqual(self.page.evaluate('() => musicAgent.getProject().tracks[0].instrument'), instrument)
            with self.page.expect_download(timeout=30000) as got:
                self.page.locator('#saveWav').click()
            with wave.open(str(got.value.path()), 'rb') as wav:
                data = wav.readframes(wav.getnframes())
            self.assertTrue(any(data))
            fingerprints.add(hashlib.sha256(data).hexdigest())
        self.assertEqual(len(fingerprints), 3)
        self.assertEqual(self.errors, [])

    def test_21_rising_sources_play_and_download(self):
        self.page.locator('a[href="./rise.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        self.assertEqual(self.page.locator('audio').count(), 20)
        entries = [('rise', n) for n in ('sine-rise', 'bright-rise', 'metal-fm-rise')]
        entries += [('gestures', n) for n in ('soft-two-notes', 'top-short', 'tail-fixed', 'tail-rising')]
        entries += [('friction', n) for n in ('bowed-cylinder', 'bowed-cymbal', 'wine-glass-rim')]
        entries += [('percussion', n) for n in ('triangle-open', 'triangle-muted', 'finger-cymbal', 'glockenspiel-c7', 'glockenspiel-reverse', 'wood-block-tap', 'stone-on-stone',
                                                'metal-bar-hit', 'leather-jacket-pat', 'bone-rattle-short')]
        for i, (group, name) in enumerate(entries):
            player = self.page.locator('audio').nth(i)
            player.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(self.page.locator('audio').evaluate_all(
                '(list) => list.filter(audio => !audio.paused).length'), 1)
        # Chromium rate-limits repeated downloads by a single document.
        # Use fresh pages by group, while still clicking and byte-checking each download.
        download_entries = [(g, n + ext) for g, n in entries
                            for ext in (('.wav', '.json') if g == 'rise' else ('.wav',))]
        download_entries.extend([('gestures', 'recipes.json'), ('percussion', 'sources.json')])
        for start in range(0, len(download_entries), 5):
            tab = self.ctx.new_page()
            try:
                tab.goto(self.url + 'rise.html')
                for folder, name in download_entries[start:start+5]:
                    rel = f'assets/{folder}/{name}'
                    with self.subTest(file=rel):
                        with tab.expect_download(timeout=7000) as got:
                            tab.locator(f'a[download][href="./{rel}"]').click()
                        self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
            finally:
                tab.close()
        self.assertEqual(self.errors, [])

    def test_22_ambience_loops_once_and_downloads(self):
        self.page.goto(self.url + 'se-lab.html')
        self.page.locator('a[href="./ambience.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        players = self.page.locator('audio')
        sources = json.loads((ROOT / 'assets/ambience/sources.json').read_text())['sounds']
        self.assertEqual(players.count(), 18)
        self.assertEqual(players.count(), len(sources))
        for i, source in enumerate(sources):
            name = source['id']
            loop = source['mode'] == 'loop'
            if i and i % 5 == 0:
                self.page.reload()  # Open a fresh document before more automatic downloads.
            player = players.nth(i)
            self.assertEqual(player.get_attribute('src'), f'./assets/ambience/{name}.wav')
            self.assertEqual(player.get_attribute('loop') is not None, loop)
            player.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(list) => list.filter(x => !x.paused).length'), 1)
            if loop:
                player.evaluate('(audio) => { audio.currentTime = audio.duration - 0.12 }')
                wait(self.page, f'() => {{const a=document.querySelectorAll("audio")[{i}];return !a.seeking && a.currentTime > 0 && a.currentTime < .8 && !a.paused}}')
            else:
                player.evaluate('(audio) => { audio.currentTime = audio.duration - 0.12 }')
                wait(self.page, f'() => document.querySelectorAll("audio")[{i}].ended')
            rel = f'assets/ambience/{name}.wav'
            with self.page.expect_download(timeout=7000) as got:
                self.page.locator(f'a[download][href="./{rel}"]').click()
            self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
        rel = 'assets/ambience/sources.json'
        with self.page.expect_download(timeout=7000) as got:
            self.page.locator(f'a[download][href="./{rel}"]').click()
        self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
        self.assertEqual(self.errors, [])

    def test_birds_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./birds.html"]').click()
        names = ('raven-call', 'house-sparrows-loop', 'pigeon-flock-takeoff')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/birds/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), i == 1)
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('birds.html', [f'assets/birds/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_boats_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./boats.html"]').click()
        names = ('rowboat-oar-stroke', 'wooden-hull-water-slap', 'sailboat-interior-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/boats/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('boats.html', [f'assets/boats/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_kitchen_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./kitchen.html"]').click()
        names = ('potato-board-chop', 'pot-water-boil-loop', 'frying-pan-sizzle-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/kitchen/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('kitchen.html', [f'assets/kitchen/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_wheels_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./wheels.html"]').click()
        names = ('wooden-wagon-roll-loop', 'ox-cart-rattle-once', 'shopping-cart-concrete-once')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/wheels/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('wheels.html', [f'assets/wheels/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_fauna_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./fauna.html"]').click()
        names = ('labrador-low-growl', 'dog-bark-single', 'solitary-wolf-howl')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/fauna/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('fauna.html', [f'assets/fauna/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_foley_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./foley.html"]').click()
        names = ('skin-gel-hand-squeeze', 'slime-wet-surface-impact', 'suction-cup-glass-release',
                 'gel-release-early', 'gel-release-late')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/foley/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('foley.html', [f'assets/foley/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_insects_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./insects.html"]').click()
        names = ('housefly-window-buzz', 'single-bee-flight', 'mosquito-bathroom-buzz')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/insects/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('insects.html', [f'assets/insects/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_vehicles_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./vehicles.html"]').click()
        names = ('car-interior-engine-start', 'car-interior-idle-loop', 'car-interior-engine-off', 'car-slowing-to-stop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/vehicles/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('vehicles.html', [f'assets/vehicles/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_creatures_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./creatures.html"]').click()
        names = ('crab-pincer-clack', 'seashell-pieces-contacts', 'bat-style-wing-foley', 'insect-leg-taps-foley')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/creatures/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('creatures.html', [f'assets/creatures/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_mechanisms_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./mechanisms.html"]').click()
        names = ('heavy-chain-through-machine', 'small-chain-over-stone-loop', 'ratchet-spaced-clicks', 'ratchet-rapid-run', 'hinged-metal-gate-open', 'hinged-metal-gate-shut')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/mechanisms/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('mechanisms.html', [f'assets/mechanisms/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_lifts_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./lifts.html"]').click()
        names = ('lift-doors-shut', 'lift-cabin-moving-loop', 'lift-doors-open', 'lift-button-beep', 'automatic-glass-door-opens', 'rope-pulley-travel')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/lifts/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('lifts.html', [f'assets/lifts/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_fire_care_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./fire-care.html"]').click()
        names = ('flame-transfer-to-match', 'firestarter-first-crackle', 'fire-extinguished-by-water-hiss')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/fire-care/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('fire-care.html', [f'assets/fire-care/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_kit_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./kit.html"]').click()
        names = ('bag-zipper-open', 'bag-zipper-close', 'tablets-rattle-inside-container', 'hard-tablets-spill-tail')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/kit/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('kit.html', [f'assets/kit/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_submerged_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./submerged.html"]').click()
        names = ('hydrophone-enters-water', 'hydrophone-leaves-water', 'sea-waves-underwater-loop', 'droplet-heard-from-underwater')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/submerged/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('submerged.html', [f'assets/submerged/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_handperc_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./handperc.html"]').click()
        names = ('castanet-single', 'castanet-cluster', 'egg-shaker-short', 'egg-shaker-rhythm-phrase', 'frame-drum-round-hit', 'bodhran-dry-hit')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/handperc/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('handperc.html', [f'assets/handperc/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_breathing_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./breathing.html"]').click()
        names = ('single-deep-breath', 'running-breath-performed', 'rapid-heavy-breathing', 'push-up-effort-breath')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/breathing/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('breathing.html', [f'assets/breathing/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_roomtones_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./roomtones.html"]').click()
        names = ('small-apartment-room-tone-loop', 'basement-stairs-room-tone-loop', 'large-cave-hall-drips-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/roomtones/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('roomtones.html', [f'assets/roomtones/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_wetland_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./wetland.html"]').click()
        names = ('isolated-small-frog-call', 'boana-creek-night-calls', 'night-wetland-frogs-and-birds-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/wetland/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('wetland.html', [f'assets/wetland/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_handtouch_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./handtouch.html"]').click()
        names = ('soft-palm-contact', 'hand-gliding-on-table', 'dry-palm-friction', 'arm-and-cloth-fall-foley')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/handtouch/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('handtouch.html', [f'assets/handtouch/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_buckets_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./buckets.html"]').click()
        names = ('metal-pail-lift-handle', 'metal-pail-handle-swing', 'metal-pail-set-down', 'wooden-pail-inner-splash')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/buckets/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('buckets.html', [f'assets/buckets/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_citybeds_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./citybeds.html"]').click()
        names = ('market-fair-distant-hubbub-loop', 'balcony-distant-intersection-loop', 'quiet-station-platform-floor-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/citybeds/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('citybeds.html', [f'assets/citybeds/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_masonry_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./masonry.html"]').click()
        names = ('stone-on-stone-granular', 'stone-on-stone-low-resonance', 'heavy-stone-sliding-on-concrete')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/masonry/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('masonry.html', [f'assets/masonry/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_industrial_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./industrial.html"]').click()
        names = ('sheet-metal-flex-pop', 'sheet-metal-flex-ring', 'plastic-container-lid-opens', 'plastic-container-lid-closes', 'concrete-piece-contacts-asphalt')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/industrial/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('industrial.html', [f'assets/industrial/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_elastic_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./elastic.html"]').click()
        names = ('elastic-band-short-pluck', 'elastic-pluck-bottle-resonance', 'rubber-ball-single-bounce', 'rubber-ball-floor-roll')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/elastic/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('elastic.html', [f'assets/elastic/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_bubbles_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./bubbles.html"]').click()
        names = ('mouth-foley-bubble-pop', 'water-short-bubble-gurgle', 'small-bubbles-fizz-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/bubbles/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('bubbles.html', [f'assets/bubbles/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_modulation_recordings_play_and_download(self):
        self.page.goto(self.url + 'primitives.html')
        self.page.locator('a[href="./modulation.html"]').click()
        names = ('carrier-sine', 'fm-shallow', 'fm-deep', 'ring-bipolar', 'am-with-carrier')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/modulation/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('modulation.html', [f'assets/modulation/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_contours_recordings_play_and_download(self):
        self.page.goto(self.url + 'rise.html')
        self.page.locator('a[href="./contours.html"]').click()
        names = ('fixed-reference', 'falling', 'fall-and-bounce', 'two-stage-rise', 'accelerating-wobble')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/contours/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('contours.html', [f'assets/contours/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_musicbox_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./musicbox.html"]').click()
        names = ('music-box-e5', 'music-box-d5', 'celesta-e4-soft', 'music-box-comb-sweep')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/musicbox/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('musicbox.html', [f'assets/musicbox/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_parklands_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./parklands.html"]').click()
        names = ('bryce-dawn-chorus', 'mojave-crickets-loop', 'yosemite-spotted-owl')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/parklands/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('parklands.html', [f'assets/parklands/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_geology_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./geology.html"]').click()
        names = ('yellowstone-rockfall', 'rain-and-rolling-thunder')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/geology/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('geology.html', [f'assets/geology/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_thermal_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./thermal.html"]').click()
        names = ('paint-pots-mud-plops', 'norris-fumarole-steam-loop', 'dragons-mouth-steam-and-water')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/thermal/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('thermal.html', [f'assets/thermal/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_whales_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./whales.html"]').click()
        names = ('glacier-bay-orcas', 'glacier-bay-humpback', 'spotted-bat-call')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/whales/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('whales.html', [f'assets/whales/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_brushes_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./brushes.html"]').click()
        names = ('brush-top-soft-tap', 'brush-top-firm-tap', 'brush-top-edge-tap', 'brush-skin-swirl', 'brush-skin-flutter')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/brushes/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('brushes.html', [f'assets/brushes/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_hihats_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./hihats.html"]').click()
        names = ('brush-hat-tight', 'brush-hat-closed', 'brush-hat-sizzling', 'brush-hat-quarter-open', 'brush-hat-half-open', 'brush-hat-open', 'hat-pedal-close', 'hat-pedal-splash')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/hihats/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('hihats.html', [f'assets/hihats/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_brushcymbals_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./brushcymbals.html"]').click()
        names = ('brush-cymbal-ride', 'brush-cymbal-crash', 'brush-cymbal-china', 'brush-cymbal-splash')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/brushcymbals/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('brushcymbals.html', [f'assets/brushcymbals/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_upright_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./upright.html"]').click()
        names = ('upright-f4-quiet', 'upright-f4-firm', 'upright-f4-key-release', 'upright-pedal-depress', 'upright-pedal-release')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/upright/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('upright.html', [f'assets/upright/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_harpsistops_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./harpsistops.html"]').click()
        names = ('harpsichord-normal-key-down', 'harpsichord-lute-key-down', 'harpsichord-normal-key-up', 'harpsichord-lute-key-up')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/harpsistops/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('harpsistops.html', [f'assets/harpsistops/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_vibraphone_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./vibraphone.html"]').click()
        names = ('vibraphone-soft-mallet', 'vibraphone-hard-mallet', 'vibraphone-bowed-bar')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/vibraphone/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('vibraphone.html', [f'assets/vibraphone/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_kalimba_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./kalimba.html"]').click()
        names = ('kalimba-kenya-csharp', 'kalimba-tanzania-csharp', 'kalimba-kenya-dsharp', 'kalimba-tanzania-dsharp')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/kalimba/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('kalimba.html', [f'assets/kalimba/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_framedrum_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./framedrum.html"]').click()
        names = ('framedrum-large-open', 'framedrum-large-muted', 'framedrum-large-contact', 'framedrum-small-open', 'framedrum-small-muted', 'framedrum-small-contact')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/framedrum/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('framedrum.html', [f'assets/framedrum/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_tambroll_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./tambroll.html"]').click()
        names = ('tambroll-one-v1', 'tambroll-one-v2', 'tambroll-one-v3', 'tambroll-two-hit', 'tambroll-two-shake', 'tambroll-two-v2')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/tambroll/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('tambroll.html', [f'assets/tambroll/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_ocarina_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./ocarina.html"]').click()
        names = ('ocarina-typical-steady', 'ocarina-typical-vibrato', 'ocarina-typical-release', 'ocarina-typical-vibrato-release', 'ocarina-small-staccato', 'ocarina-small-sustain')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/ocarina/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('ocarina.html', [f'assets/ocarina/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_recorderfamily_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./recorderfamily.html"]').click()
        names = ('recorderfamily-soprano-short', 'recorderfamily-soprano-steady', 'recorderfamily-tenor-short', 'recorderfamily-tenor-steady', 'recorderfamily-bass-short', 'recorderfamily-bass-steady', 'recorderfamily-bass-low-short', 'recorderfamily-bass-low-steady')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/recorderfamily/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('recorderfamily.html', [f'assets/recorderfamily/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_whistlecalls_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./whistlecalls.html"]').click()
        names = ('whistlecalls-toy-short', 'whistlecalls-toy-double', 'whistlecalls-toy-fall', 'whistlecalls-toy-sustain', 'whistlecalls-ball-short', 'whistlecalls-ball-long', 'whistlecalls-siren-short', 'whistlecalls-siren-sweep')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/whistlecalls/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('whistlecalls.html', [f'assets/whistlecalls/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_dantranh_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./dantranh.html"]').click()
        names = ('dantranh-single', 'dantranh-vibrato', 'dantranh-tremolo', 'dantranh-up-medium', 'dantranh-up-slow', 'dantranh-down-medium', 'dantranh-down-slow')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/dantranh/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('dantranh.html', [f'assets/dantranh/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_wintergrounds_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./wintergrounds.html"]').click()
        names = ('wintergrounds-rotary-snowplow', 'wintergrounds-snowmobile-growing')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/wintergrounds/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('wintergrounds.html', [f'assets/wintergrounds/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_amphibians_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./amphibians.html"]').click()
        names = ('amphibians-couch-spadefoot', 'amphibians-green-treefrog', 'amphibians-pig-frog')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/amphibians/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('amphibians.html', [f'assets/amphibians/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_parkmammals_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./parkmammals.html"]').click()
        names = ('parkmammals-bighorn-contact', 'parkmammals-bison-snort', 'parkmammals-elk-bugle', 'parkmammals-otter-water', 'parkmammals-coyote-calls')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/parkmammals/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('parkmammals.html', [f'assets/parkmammals/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_surfacewaters_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./surfacewaters.html"]').click()
        names = ('surfacewaters-olympic-surf-gulls', 'surfacewaters-muir-woods-stream-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/surfacewaters/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('surfacewaters.html', [f'assets/surfacewaters/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_fieldmotors_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./fieldmotors.html"]').click()
        names = ('fieldmotors-motorboat', 'fieldmotors-chainsaw', 'fieldmotors-motorcycle', 'fieldmotors-propeller-plane')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/fieldmotors/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('fieldmotors.html', [f'assets/fieldmotors/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_harmonicareed_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./harmonicareed.html"]').click()
        names = ('harmonicareed-normal', 'harmonicareed-accent', 'harmonicareed-hand-vibrato', 'harmonicareed-vibrato', 'harmonicareed-staccato-one', 'harmonicareed-staccato-two', 'harmonicareed-normal-release', 'harmonicareed-hand-release')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/harmonicareed/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('harmonicareed.html', [f'assets/harmonicareed/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_psaltery_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./psaltery.html"]').click()
        names = ('psaltery-lower-pluck', 'psaltery-lower-bow', 'psaltery-lower-spiccato', 'psaltery-higher-pluck', 'psaltery-higher-bow', 'psaltery-higher-spiccato')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/psaltery/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('psaltery.html', [f'assets/psaltery/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_parkbirds_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./parkbirds.html"]').click()
        names = ('parkbirds-poorwill', 'parkbirds-hermit-thrush', 'parkbirds-osprey', 'parkbirds-ptarmigan', 'parkbirds-sandhill-crane', 'parkbirds-western-gull')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/parkbirds/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('parkbirds.html', [f'assets/parkbirds/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_scrapedperc_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./scrapedperc.html"]').click()
        names = ('scrapedperc-cabasa-hit', 'scrapedperc-cabasa-rub-a', 'scrapedperc-cabasa-rub-b', 'scrapedperc-guiro-hit', 'scrapedperc-guiro-fast', 'scrapedperc-guiro-medium', 'scrapedperc-guiro-slow')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/scrapedperc/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('scrapedperc.html', [f'assets/scrapedperc/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_tenorsax_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./tenorsax.html"]').click()
        names = ('tenorsax-lower-sustain', 'tenorsax-lower-vibrato', 'tenorsax-lower-staccato', 'tenorsax-higher-sustain', 'tenorsax-higher-vibrato', 'tenorsax-higher-staccato')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/tenorsax/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('tenorsax.html', [f'assets/tenorsax/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_didgeridoo_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./didgeridoo.html"]').click()
        names = ('didgeridoo-drone', 'didgeridoo-phrase', 'didgeridoo-short', 'didgeridoo-bark', 'didgeridoo-bark-down', 'didgeridoo-tap')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/didgeridoo/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('didgeridoo.html', [f'assets/didgeridoo/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_lakeice_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./lakeice.html"]').click()
        names = ('icequakes-mic-on-ice', 'icequakes-mic-above-ice', 'icequake-shore-mic')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/lakeice/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('lakeice.html', [f'assets/lakeice/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_harpcolor_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./harpcolor.html"]').click()
        names = ('concert-d4-mid', 'concert-d4-strong', 'folk-d4-mid', 'folk-d4-strong', 'concert-e5-mid', 'concert-e5-strong', 'folk-e5-mid', 'folk-e5-strong')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/harpcolor/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('harpcolor.html', [f'assets/harpcolor/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_nylonguitar_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./nylonguitar.html"]').click()
        names = ('nylon-e2', 'nylon-a2', 'nylon-d3', 'nylon-g3', 'nylon-b3', 'nylon-e4')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/nylonguitar/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('nylonguitar.html', [f'assets/nylonguitar/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_basspick_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./basspick.html"]').click()
        names = ('bass-e-finger', 'bass-e-pick', 'bass-b-finger', 'bass-b-pick', 'bass-c-finger', 'bass-c-pick')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/basspick/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('basspick.html', [f'assets/basspick/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_steelfolk_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./steelfolk.html"]').click()
        names = ('steel-e2', 'steel-g2', 'steel-e3', 'steel-g3', 'steel-e4', 'steel-d5')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/steelfolk/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('steelfolk.html', [f'assets/steelfolk/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_feltupright_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./feltupright.html"]').click()
        names = ('felt-c3-vel01', 'felt-c3-vel04', 'felt-c4-vel01', 'felt-c4-vel04', 'felt-c6-vel01', 'felt-c6-vel04')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/feltupright/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('feltupright.html', [f'assets/feltupright/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_mustel_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./mustel.html"]').click()
        names = ('mustel-e4', 'mustel-e5', 'mustel-e6')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names) + 1)
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/mustel/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        comparison = players.nth(3)
        self.assertEqual(comparison.get_attribute('src'), './assets/musicbox/music-box-e5.wav')
        comparison.evaluate('(audio) => audio.play()')
        wait(self.page, '() => document.querySelectorAll("audio")[3].currentTime > 0')
        self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('mustel.html', [f'assets/mustel/{n}.wav' for n in names] + ['assets/musicbox/music-box-e5.wav'])
        self.assertEqual(self.errors, [])

    def test_steelstrings_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./steelstrings.html"]').click()
        names = ('e3-lowe', 'e3-a', 'e3-d', 'g3-lowe', 'g3-a', 'g3-d', 'g3-g')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/steelstrings/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('steelstrings.html', [f'assets/steelstrings/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_electriccomparisons_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./electriccomparisons.html"]').click()
        names = ('direct-a2', 'clean-a2', 'jazz-a2', 'direct-b4', 'clean-b4', 'jazz-b4')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/electriccomparisons/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('electriccomparisons.html', [f'assets/electriccomparisons/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_vegetation_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./vegetation.html"]').click()
        names = ('leaf-short', 'leaf-soft', 'leaf-busy', 'autumn-floor', 'forest-wet-stones')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/vegetation/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('vegetation.html', [f'assets/vegetation/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_pastabass_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./pastabass.html"]').click()
        names = ('e1-soft', 'e1-hard', 'g1-soft', 'g1-hard', 'e2-soft', 'e2-hard')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/pastabass/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('pastabass.html', [f'assets/pastabass/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_groundhandling_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./groundhandling.html"]').click()
        names = ('grass-hand-brush', 'soil-spade-dig-drop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/groundhandling/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('groundhandling.html', [f'assets/groundhandling/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_organstops_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./organstops.html"]').click()
        names = ('c2-8foot', 'c2-4foot', 'c2-full', 'c4-8foot', 'c4-4foot', 'c4-full')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/organstops/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('organstops.html', [f'assets/organstops/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_epianoreeds_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./epianoreeds.html"]').click()
        names = ('wurlitzer-a1-soft', 'wurlitzer-a1-hard', 'pianet-a1-soft', 'pianet-a1-hard', 'pianet-a1-release', 'wurlitzer-cs4-soft', 'wurlitzer-cs4-hard', 'pianet-cs4-soft', 'pianet-cs4-hard', 'pianet-cs4-release')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/epianoreeds/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('epianoreeds.html', [f'assets/epianoreeds/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_caveentrance_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./caveentrance.html"]').click()
        names = ('bowers-cave-outside-wind', 'small-cave-water-drips')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/caveentrance/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('caveentrance.html', [f'assets/caveentrance/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_citharalyre_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./citharalyre.html"]').click()
        names = ('e4-finger', 'e4-nail', 'e4-finger-muted', 'e5-finger', 'e5-nail', 'e5-finger-muted')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/citharalyre/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('citharalyre.html', [f'assets/citharalyre/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_pipepedal_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./pipepedal.html"]').click()
        names = ('c1-quiet', 'c1-loud', 'c2-quiet', 'c2-loud', 'c3-quiet', 'c3-loud')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/pipepedal/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('pipepedal.html', [f'assets/pipepedal/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_rattlewaves_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./rattlewaves.html"]').click()
        names = ('ocean-drum-wave-1', 'ocean-drum-wave-2', 'ocean-drum-wave-3', 'vibraslap-hit-1', 'vibraslap-hit-2')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/rattlewaves/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('rattlewaves.html', [f'assets/rattlewaves/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_balafon_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./balafon.html"]').click()
        names = ('c5-soft', 'c5-traditional', 'c5-hard', 'c6-soft', 'c6-traditional', 'c6-hard')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/balafon/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('balafon.html', [f'assets/balafon/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_claves_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./claves.html"]').click()
        names = ('claves-1-soft', 'claves-1-medium', 'claves-1-hard', 'claves-2-soft', 'claves-2-medium', 'claves-2-hard')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/claves/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('claves.html', [f'assets/claves/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_woodpercussion_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./woodpercussion.html"]').click()
        names = ('woodblock-soft', 'woodblock-hard', 'slit-lo-soft', 'slit-lo-hard', 'slit-hi-soft', 'slit-hi-hard')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/woodpercussion/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('woodpercussion.html', [f'assets/woodpercussion/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_bandage_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./bandage.html"]').click()
        names = ('box-and-wrapper-short', 'box-and-wrapper-long', 'dressing-tape-rip')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/bandage/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('bandage.html', [f'assets/bandage/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_tubularlayers_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./tubularlayers.html"]').click()
        names = ('d4-soft', 'd4-hard', 'f4-soft', 'f4-hard')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/tubularlayers/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('tubularlayers.html', [f'assets/tubularlayers/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_tibetanchime_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./tibetanchime.html"]').click()
        names = ('normal', 'muted', 'vibrato')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/tibetanchime/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('tibetanchime.html', [f'assets/tibetanchime/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_underwaterstones_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./underwaterstones.html"]').click()
        names = ('single-pebble', 'several-pebbles', 'pour-into-tank')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/underwaterstones/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('underwaterstones.html', [f'assets/underwaterstones/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_taikoperformance_recordings_play_and_download(self):
        self.page.goto(self.url + 'sound-room.html')
        self.page.locator('a[href="./taikoperformance.html"]').click()
        names = ('festival-early', 'festival-late')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/taikoperformance/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('taikoperformance.html', [f'assets/taikoperformance/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_tavern_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./tavern.html"]').click()
        names = ('pub-crowd-loop',)
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/tavern/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('tavern.html', [f'assets/tavern/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_cabinweather_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./cabinweather.html"]').click()
        names = ('log-cabin-stove-loop', 'roof-wind-loop')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/cabinweather/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
            p.evaluate('(audio) => { audio.currentTime = audio.duration - .15; }')
            wait(self.page, f'() => {{ const a = document.querySelectorAll("audio")[{i}]; return a.currentTime < .9 && !a.paused && !a.error; }}')
        self.check_audio_downloads('cabinweather.html', [f'assets/cabinweather/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_stormdrain_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./stormdrain.html"]').click()
        names = ('street-drain-loop',)
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/stormdrain/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
            p.evaluate('(audio) => { audio.currentTime = audio.duration - .15; }')
            wait(self.page, f'() => {{ const a = document.querySelectorAll("audio")[{i}]; return a.currentTime < .9 && !a.paused && !a.error; }}')
        self.check_audio_downloads('stormdrain.html', [f'assets/stormdrain/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_steelhall_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./steelhall.html"]').click()
        names = ('steel-door-stairwell-loop',)
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/steelhall/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
            p.evaluate('(audio) => { audio.currentTime = audio.duration - .15; }')
            wait(self.page, f'() => {{ const a = document.querySelectorAll("audio")[{i}]; return a.currentTime < .9 && !a.paused && !a.error; }}')
        self.check_audio_downloads('steelhall.html', [f'assets/steelhall/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_workshop_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./workshop.html"]').click()
        names = ('hand-saw-wood-pass', 'hammer-nail-wood', 'knife-grindstone-pass', 'hand-bellows-air-once')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/workshop/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), name.endswith('-loop'))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        self.check_audio_downloads('workshop.html', [f'assets/workshop/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_equipment_recordings_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./equipment.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        names = ('heater-start','heater-steady-loop','heating-room-pipes-loop',
                 'shower-valve-handle','equipment-air-release','drain-pump-click-off','air-compressor-stop',
                 'equipment-scene-early','equipment-scene-late')
        players = self.page.locator('audio')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            p = players.nth(i)
            self.assertEqual(p.get_attribute('src'), f'./assets/equipment/{name}.wav')
            self.assertEqual(p.evaluate('(audio) => audio.loop'), i in (1,2))
            p.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(all) => all.filter(a=>!a.paused).length'),1)
        self.check_audio_downloads('equipment.html', [f'assets/equipment/{n}.wav' for n in names])
        self.assertEqual(self.errors, [])

    def test_23_distinct_footsteps_play_and_download(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./footsteps.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        players = self.page.locator('audio')
        self.assertEqual(players.count(), 14)
        names = [f'step-{surface}-{take}' for surface in ('stone','wood','gravel','grass','dirt','metal','water') for take in (1,2)]
        for i, name in enumerate(names):
            player = players.nth(i)
            self.assertIsNone(player.get_attribute('loop'))
            self.assertTrue(player.get_attribute('src').endswith(f'{name}.wav'))
            player.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(list) => list.filter(x => !x.paused).length'), 1)
        names.append('sources')
        for offset in range(0, len(names), 4):
            tab = self.ctx.new_page()
            try:
                tab.goto(self.url + 'footsteps.html')
                for name in names[offset:offset+4]:
                    rel = f'assets/footsteps/{name}.' + ('json' if name == 'sources' else 'wav')
                    with tab.expect_download(timeout=7000) as got:
                        tab.locator(f'a[download][href="./{rel}"]').click()
                    self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
            finally:
                tab.close()
        self.assertEqual(self.errors, [])

    def test_24_props_are_separate_one_shots(self):
        self.page.goto(self.url + 'ambience.html')
        self.page.locator('a[href="./props.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        players = self.page.locator('audio')
        names = ('latch-click','single-splash','match-extinguish','creaking-door','bottle-cork','flint-strike','lock-turn','light-chain','keyring-jingle','coins-drop',
                 'rope-tight-long','rope-tight-short','straw-rustle','straw-crunch','dry-leaves-crunch','sand-pour-pile','sand-pour-wood',
                 'paper-page-flip','book-page-turn','paper-tear','pencil-write-short',
                 'paper-stack-drop','wooden-chest-open','wooden-chest-latch-down',
                 'old-floorboard-creak-1','old-floorboard-creak-2','cave-water-drop','basement-water-drop')
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            player = players.nth(i)
            self.assertIsNone(player.get_attribute('loop'))
            player.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(list) => list.filter(x => !x.paused).length'), 1)
            self.assertEqual(player.get_attribute('src'), f'./assets/props/{name}.wav')
        self.check_audio_downloads('props.html', [f'assets/props/{name}.wav' for name in names])
        self.assertEqual(self.errors, [])

    def test_25_primitive_sources_play_and_download(self):
        self.page.locator('a[href="./rise.html"]').click()
        self.page.locator('a[href="./primitives.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        players = self.page.locator('audio')
        names = ['noise-white','noise-low','noise-band','air-suction','air-gust',
                 'tone-sine','tone-triangle','tone-saw','tone-pulse-50','tone-pulse-18']
        self.assertEqual(players.count(), len(names))
        for i, name in enumerate(names):
            player = players.nth(i)
            self.assertTrue(player.get_attribute('src').endswith(f'{name}.wav'))
            player.evaluate('(audio) => audio.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            self.assertEqual(players.evaluate_all('(list) => list.filter(x => !x.paused).length'), 1)
        docs = [name + '.wav' for name in names] + ['recipes.json']
        for offset in range(0,len(docs),4):
            tab = self.ctx.new_page()
            try:
                tab.goto(self.url + 'primitives.html')
                for name in docs[offset:offset+4]:
                    rel = f'assets/primitives/{name}'
                    with tab.expect_download(timeout=7000) as got:
                        tab.locator(f'a[download][href="./{rel}"]').click()
                    self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
            finally:
                tab.close()
        self.assertEqual(self.errors, [])

    def check_audio_downloads(self, page_name, paths):
        # Exercise every visible download independently of Chromium's per-tab quota.
        for offset in range(0, len(paths), 4):
            tab = self.ctx.new_page()
            try:
                tab.set_viewport_size({'width': 390, 'height': 800})
                tab.goto(self.url + page_name)
                for rel in paths[offset:offset+4]:
                    with tab.expect_download(timeout=7000) as got:
                        tab.locator(f'a[download][href="./{rel}"]').click()
                    self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
            finally:
                tab.close()

    def test_26_impact_parts_are_independent(self):
        self.page.goto(self.url + 'primitives.html')
        self.page.locator('a[href="./impact.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        players = self.page.locator('audio')
        paths = ['impact/balloon-pop.wav','primitives/thump-low.wav','impact/small-stones-fall.wav',
                 'impact/glass-bottle-break.wav','impact/ceramic-pot-break.wav','impact/ice-tray-crack.wav',
                 'impact/glass-pieces-contact.wav','impact/wood-sticks-snap.wav','impact/wood-sticks-crunch.wav',
                 'impact/glass-break-then-pieces.wav','impact/wine-glass-finger-tap.wav',
                 'impact/glass-jar-set-wood.wav',
                 'impact/ceramic-cup-nail-tap.wav',
                 'impact/ceramic-lid-scrape.wav',
                 'impact/porcelain-shards-contact.wav',
                 'impact/pottery-fragments-drop.wav',
                 'impact/ice-cube-into-glass.wav',
                 'impact/ice-surface-scrape.wav']
        self.assertEqual(players.count(),len(paths))
        for i, name in enumerate(paths):
            player = players.nth(i)
            self.assertEqual(player.get_attribute('src'), './assets/'+name)
            player.evaluate('(a) => a.play()')
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
        self.check_audio_downloads('impact.html', ['assets/'+name for name in paths])
        self.assertEqual(self.errors,[])


    def test_27_new_sources_play_and_save_from_the_workstation(self):
        self.page.locator('a[href="./sound-room.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        players = self.page.locator('audio')
        self.assertEqual(players.count(), 37)
        # Listen events work even for the very short text tick.
        for player in players.all():
            player.evaluate("""async audio => {
                const ended = new Promise(resolve => audio.addEventListener('ended', resolve, {once:true}));
                await audio.play();
                if (!audio.duration || audio.error) throw Error('Could not play ' + audio.src);
                if (audio.duration < .1) await ended;
            }""")
        for group in ['instruments','impacts','mixes','interface']:
            link = self.page.locator(f'#{group} article a[download]').first
            source = link.get_attribute('href')
            with self.page.expect_download() as got:
                link.click()
            self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / source).read_bytes())
        for id in ('acoustic-kick', 'acoustic-snare'):
            rel = f'assets/instruments/{id}.wav'
            with self.page.expect_download() as got:
                self.page.locator(f'a[download][href="./{rel}"]').click()
            self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
        self.assertEqual(self.errors, [])

    def test_28_recorded_piano_exports_from_worker(self):
        self.new()
        self.click_note()
        self.page.locator('#instrument').select_option('grandPiano')
        self.page.locator('#applyTrack').click()
        fingerprints = set()
        for velocity in (79, 80):
            self.page.locator('#velocity').fill(str(velocity))
            self.page.locator('#applyNote').click()
            with self.page.expect_download() as got:
                self.page.locator('#saveWav').click()
            with wave.open(str(got.value.path()), 'rb') as wav:
                pcm = wav.readframes(wav.getnframes())
            self.assertTrue(any(pcm))
            fingerprints.add(hashlib.sha256(pcm).digest())
        self.assertEqual(len(fingerprints), 2)
        self.assertEqual(self.errors, [])

    def test_29_movement_variants_audition(self):
        self.page.goto(self.url + 'footsteps.html')
        self.page.locator('a[href="./movement.html"]').click()
        self.page.set_viewport_size({'width': 390, 'height': 800})
        self.assertTrue(self.page.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        players = self.page.locator('audio')
        self.assertEqual(players.count(),27)
        names = ('step-mud-1','step-mud-2','cloth-rustle-1','cloth-rustle-2',
                 'step-bare-wood-1','step-bare-wood-2','step-boots-wood-1','step-boots-wood-2',
                 'horse-grass-1','horse-grass-2','armor-move-1','armor-move-2',
                 'step-dry-leaves','step-leafy-path','step-fresh-snow','step-hard-snow','step-beach-sand',
                 'cloth-clothesline-flap','leather-jacket-creak','leather-jacket-buckle',
                 'heels-up-concrete-stairs','heels-down-concrete-stairs','landing-asphalt','landing-hard-surface',
                 'shoe-scuff-concrete','sneaker-sole-screech','running-wood-floor')
        for i, name in enumerate(names):
            rel = f'assets/movement/{name}.wav'
            player = players.nth(i)
            self.assertEqual(player.get_attribute('src'), './'+rel)
            self.assertIsNone(player.get_attribute('loop'))
            playing = player.evaluate('''async a => {
                await a.play();
                return a.duration > 0 && !a.error &&
                    [...document.querySelectorAll("audio")].every(b => b === a || b.paused);
            }''')
            self.assertTrue(playing, name)
            wait(self.page, f'() => document.querySelectorAll("audio")[{i}].currentTime > 0')
            if name == 'landing-asphalt':
                # This one-shot finishes in under 100 ms; verify it reaches the end.
                wait(self.page, f'() => document.querySelectorAll("audio")[{i}].ended')
        self.check_audio_downloads('movement.html', [f'assets/movement/{name}.wav' for name in names])
        self.assertEqual(self.errors,[])

    def test_30_small_screen_range_preview_and_follow(self):
        p = self.page
        p.set_viewport_size({'width': 375, 'height': 750})
        wait(p, "() => document.querySelector('#pageSize').value === '1'")
        box = p.locator('#pianoRoll').bounding_box()
        self.assertLess(box['y']+box['height'], 720)
        self.assertLessEqual(p.evaluate('document.documentElement.scrollWidth'), 375)
        before = self.state()
        p.locator('#pianoRoll').click(position={'x': 15, 'y': 120})
        wait(p, "() => document.querySelector('#status').textContent.includes('強さ')")
        self.assertEqual(self.state(), before)
        p.locator('#timeline button').last.click()
        p.click('#listen')
        wait(p, "() => document.querySelector('#listen').textContent.includes('再生中')")
        self.assertEqual(p.locator('#timeline .current').inner_text(), '8')
        p.click('#stop')
        p.click('#play')
        wait(p, "() => document.querySelector('#viewBar').value === '2'")
        p.click('#stop')
        self.assertEqual(self.state(), before)
        self.assertEqual(self.errors, [])

    def test_31_demo_edits_leave_local_score_intact(self):
        p = self.page
        p.fill('#title', '復帰する曲')
        p.click('#applyScore')
        p.goto(self.url+'?demo=piano&velocity=80')
        wait(p, "() => !!window.musicAgent")
        self.assertFalse(p.locator('#autosave').is_checked())
        self.assertEqual(p.evaluate("musicAgent.getProject().tracks[0].notes[0].velocity"), 80)
        p.fill('#tempo', '130')
        p.click('#applyScore')
        self.assertEqual(p.evaluate("musicAgent.getProject().tempo"), 130)
        p.goto(self.url)
        wait(p, "() => window.musicAgent?.getProject().title === '復帰する曲'")
        self.assertEqual(self.errors, [])

    def test_32_new_sound_catalog(self):
        p = self.page
        p.locator('a[href="./catalog.html"]').click()
        wait(p, '() => document.querySelectorAll("audio").length === 161')
        p.set_viewport_size({'width': 375, 'height': 790})
        self.assertTrue(p.evaluate('() => document.documentElement.scrollWidth <= innerWidth+1'))
        p.locator('#family').select_option('木管楽器')
        p.locator('#search').fill('フルート 持続')
        self.assertEqual(p.locator('article:visible').count(), 2)
        p.locator('#listen').click()
        wait(p, '() => document.querySelector("#playing").textContent.includes("低音")')
        wait(p, '() => document.querySelector("#playing").textContent.includes("高音")')
        self.assertEqual(p.locator('audio').evaluate_all('(all) => all.filter(a=>!a.paused).length'), 1)
        p.locator('#listen').click()
        self.assertTrue(p.locator('audio').evaluate_all('(all) => all.every(a=>a.paused)'))
        p.locator('#search').fill('123456')
        self.assertTrue(p.locator('#listen').is_disabled())
        p.locator('#family').select_option('')
        for folder, name in [('orchestra','claves'),('effects','rise-hold'),
                             ('effects','ward-break'),('effects','skill-registered')]:
            p.locator('#search').fill(name)
            rel = f'assets/{folder}/{name}.wav'
            audio = p.locator(f'audio[src="./{rel}"]')
            self.assertTrue(audio.is_visible())
            audio.evaluate('a => a.play()')
            with p.expect_download() as got:
                p.locator(f'a[download][href="./{rel}"]').click()
            self.assertEqual(Path(got.value.path()).read_bytes(), (ROOT / rel).read_bytes())
        self.assertEqual(self.errors, [])

    def test_33_orchestra_in_worker_and_fixed_percussion_row(self):
        self.new()
        p = self.page
        p.locator('#range').select_option('24')
        p.locator('#instrument').select_option('claves')
        p.locator('#applyTrack').click()
        self.assertIn('75', p.locator('#instrumentHint').inner_text())
        self.assertEqual(p.locator('#range').input_value(), '63')
        p.locator('#pianoRoll').click(position={'x':85, 'y':26 + (87-75)*16 + 8})
        self.assertEqual(p.evaluate('() => musicAgent.getProject().tracks[0].notes[0].pitch'), 75)
        hashes = set()
        for key in ('claves', 'violinSustain', 'violinPizzicato', 'fluteShort'):
            p.locator('#instrument').select_option(key)
            p.locator('#applyTrack').click()
            self.assertEqual(p.evaluate('() => musicAgent.getProject().tracks[0].instrument'), key)
            with p.expect_download() as got:
                p.locator('#saveWav').click()
            with wave.open(str(got.value.path()), 'rb') as wav:
                samples = wav.readframes(wav.getnframes())
            self.assertTrue(any(samples))
            hashes.add(hashlib.sha256(samples).digest())
        self.assertEqual(len(hashes), 4)
        self.assertEqual(self.errors, [])

if __name__=='__main__':
    result=unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(BrowserTests))
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/'result.json').write_text(json.dumps({'tests':result.testsRun,'failures':len(result.failures),'errors':len(result.errors),'success':result.wasSuccessful()},indent=2))
    raise SystemExit(0 if result.wasSuccessful() else 1)
