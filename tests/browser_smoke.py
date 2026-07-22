import asyncio
import base64
import os
import shutil
import json
import re
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]


def build_test_html(initial_save: str | None = None) -> str:
    html = (ROOT / 'index.html').read_text()
    css = (ROOT / 'styles.css').read_text()
    core = (ROOT / 'core.js').read_text()
    game = (ROOT / 'game.js').read_text()
    stub = (ROOT / 'tests' / 'three-stub.mjs').read_text()

    core = re.sub(r'\bexport\s+(const|function)\b', r'\1', core)
    game = re.sub(r"^import\s*\{.*?\}\s*from\s*'\./core\.js';\s*", '', game, count=1, flags=re.S)
    stub_url = 'data:text/javascript;base64,' + base64.b64encode(stub.encode()).decode()
    game = re.sub(
        r"const THREE_SOURCES = \[.*?\];",
        f"const THREE_SOURCES = ['{stub_url}'];",
        game,
        count=1,
        flags=re.S,
    )

    initial_save_json = json.dumps(initial_save)
    storage_mock = f"""
    <script>
      const __memoryStorage = Object.create(null);
      const __initialSave = {initial_save_json};
      if (__initialSave !== null) __memoryStorage['the-glass-hour-save-v1'] = __initialSave;
      Object.defineProperty(window, 'localStorage', {{
        configurable: true,
        value: {{
          getItem(key) {{ return Object.prototype.hasOwnProperty.call(__memoryStorage, key) ? __memoryStorage[key] : null; }},
          setItem(key, value) {{ __memoryStorage[key] = String(value); }},
          removeItem(key) {{ delete __memoryStorage[key]; }},
          clear() {{ Object.keys(__memoryStorage).forEach((key) => delete __memoryStorage[key]); }}
        }}
      }});
    </script>
    """
    module = f"<script type=\"module\">\n{core}\n{game}\n</script>"
    html = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', html)
    html = html.replace('<link rel="stylesheet" href="./styles.css" />', f'<style>{css}</style>')
    html = html.replace('<script type="module" src="./game.js"></script>', storage_mock + module)
    return html


async def main():
    html = build_test_html()
    errors = []
    console_errors = []
    async with async_playwright() as p:
        chromium_path = os.environ.get('CHROMIUM_EXECUTABLE') or shutil.which('chromium') or shutil.which('chromium-browser')
        launch_options = {'executable_path': chromium_path} if chromium_path else {}
        browser = await p.chromium.launch(
            **launch_options,
            headless=True,
            args=['--no-sandbox', '--disable-gpu-sandbox']
        )
        context = await browser.new_context(viewport={'width': 1440, 'height': 900})
        page = await context.new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.on('console', lambda msg: console_errors.append(msg.text) if msg.type == 'error' else None)

        await page.set_content(html, wait_until='networkidle')
        await page.locator('#title-screen:not(.hidden)').wait_for()
        assert await page.locator('#fatal-screen').evaluate("el => el.classList.contains('hidden')")
        assert await page.locator('#continue-btn').evaluate("el => el.classList.contains('hidden')")

        # Cold-start and primary menu flow.
        await page.click('#new-case-btn')
        await page.locator('#modal-title').wait_for()
        assert 'Meridian' in await page.locator('#modal-title').inner_text()
        await page.click('#enter-scene')
        await page.evaluate("document.exitPointerLock?.()")
        await page.click('#notebook-btn', force=True)
        assert 'Vale House' in await page.locator('#modal-title').inner_text()
        connections_tab = page.locator('[data-tab="connections"]')
        await connections_tab.press('Enter')
        await page.locator('#notebook-panel').get_by_text('Select two collected case items', exact=False).wait_for()
        await page.click('#modal-close')

        # Settings are keyboard-operable and persist to the in-page storage implementation.
        await page.click('#settings-btn', force=True)
        await page.select_option('#quality-select', 'low')
        await page.check('#large-text')
        await page.check('#reduce-motion')
        await page.click('#settings-done')
        assert await page.locator('body').evaluate("el => el.classList.contains('large-text')")
        assert await page.locator('body').evaluate("el => el.classList.contains('reduce-motion')")
        assert await page.evaluate("localStorage.getItem('the-glass-hour-save-v1') !== null")

        # Simulated browser reload: feed the exact persisted payload into a fresh document.
        saved_payload = await page.evaluate("localStorage.getItem('the-glass-hour-save-v1')")
        reload_page = await context.new_page()
        reload_page.on('pageerror', lambda exc: errors.append(str(exc)))
        reload_page.on('console', lambda msg: console_errors.append(msg.text) if msg.type == 'error' else None)
        await reload_page.set_content(build_test_html(saved_payload), wait_until='networkidle')
        await reload_page.locator('#title-screen:not(.hidden)').wait_for()
        assert not await reload_page.locator('#continue-btn').evaluate("el => el.classList.contains('hidden')")
        assert await reload_page.locator('body').evaluate("el => el.classList.contains('large-text')")
        assert await reload_page.locator('body').evaluate("el => el.classList.contains('reduce-motion')")
        await reload_page.focus('#continue-btn')
        await reload_page.keyboard.press('Enter')
        await reload_page.locator('#hud:not(.hidden)').wait_for()
        assert (await reload_page.evaluate('window.__GLASS_HOUR_TEST__.getState()'))['started'] is True
        await reload_page.close()

        # Toxicology branch: accusation UI and fully proved ending.
        state = await page.evaluate("window.__GLASS_HOUR_TEST__.seedReadyForAccusation('toxicology')")
        assert state['variant'] == 'sloane' and state['act'] == 4
        await page.evaluate('window.__GLASS_HOUR_TEST__.openAccusation()')
        await page.locator('#accusation-root').wait_for()
        assert await page.locator('[data-accuse-suspect]').count() == 3
        assert await page.locator('[data-citation-id]').count() >= 12
        await page.focus('[data-accuse-suspect="sloane"]')
        await page.keyboard.press('Enter')
        assert await page.locator('[data-accuse-suspect="sloane"]').get_attribute('aria-pressed') == 'true'
        for evidence_id in ['trial_memo', 'lab_toxicology', 'sloane_contradiction']:
            await page.focus(f'[data-citation-id="{evidence_id}"]')
            await page.keyboard.press('Space')
        assert await page.locator('#submit-accusation').is_enabled()
        await page.focus('#submit-accusation')
        await page.keyboard.press('Enter')
        assert 'closes the case' in (await page.locator('#modal-body').inner_text()).lower()
        await page.focus('#return-to-accusation')
        await page.keyboard.press('Enter')
        result = await page.evaluate("window.__GLASS_HOUR_TEST__.forceEnding('sloane', ['trial_memo','lab_toxicology','sloane_contradiction'])")
        assert result['type'] == 'correct-sufficient'
        assert await page.locator('#modal-title').inner_text() == 'CASE PROVED'
        await page.screenshot(path=str(ROOT / 'tests' / 'smoke_case_proved.png'), full_page=True)

        # Dialogue tree keyboard path: native tabs/options receive focus and activate with Enter.
        await page.click('#modal-close')
        await page.evaluate("window.__GLASS_HOUR_TEST__.seedReadyForAccusation('toxicology')")
        await page.evaluate("window.__GLASS_HOUR_TEST__.openDialogue('mara')")
        motive_option = page.locator('[data-ask-topic="motive"]')
        await motive_option.wait_for(state='visible')
        await motive_option.press('Enter')
        response = page.locator('.dialogue-response')
        await response.wait_for(state='visible')
        assert 'trust' in (await response.inner_text()).lower()
        await page.locator('#dialogue-present-tab').press('Enter')
        print_option = page.locator('[data-present-evidence="muddy_print"]')
        await print_option.wait_for(state='visible')
        await print_option.press('Enter')
        response = page.locator('.dialogue-response')
        await response.wait_for(state='visible')
        assert 'dust' in (await response.inner_text()).lower()
        await page.keyboard.press('Escape')

        # Mechanism branch: correct name, insufficient chain.
        await page.evaluate("window.__GLASS_HOUR_TEST__.seedReadyForAccusation('mechanism')")
        result = await page.evaluate("window.__GLASS_HOUR_TEST__.forceEnding('cross', ['trust_scrap','muddy_print','pocket_watch'])")
        assert result['type'] == 'correct-insufficient'
        assert await page.locator('#modal-title').inner_text() == 'RIGHT NAME, WEAK CASE'

        # Wrong accusation ending.
        await page.evaluate("window.__GLASS_HOUR_TEST__.seedReadyForAccusation('toxicology')")
        result = await page.evaluate("window.__GLASS_HOUR_TEST__.forceEnding('cross', ['forged_ledger','brass_key','switchboard_log'])")
        assert result['type'] == 'incorrect'
        assert await page.locator('#modal-title').inner_text() == 'THE WRONG DOOR CLOSES'

        # Keyboard UI path: close ending, open notebook via N, then close via Escape.
        await page.click('#modal-close')
        await page.keyboard.press('n')
        await page.locator('#notebook-root').wait_for()
        await page.keyboard.press('Escape')
        assert await page.locator('#modal-backdrop').evaluate("el => el.classList.contains('hidden')")

        await browser.close()

    if errors:
        raise AssertionError(f'Page errors: {errors}')
    app_errors = [e for e in console_errors if 'WebGL' not in e and 'GPU' not in e]
    if app_errors:
        raise AssertionError(f'Console errors: {app_errors}')
    print('Browser smoke test passed: cold start, persisted-state reload, settings, notebook, dialogue, keyboard-built accusation, both branches, all ending classes, and save writes.')


if __name__ == '__main__':
    asyncio.run(main())
