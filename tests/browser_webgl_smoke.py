#!/usr/bin/env python3
"""Headless Chromium smoke test using the bundled, real Three.js renderer."""
from __future__ import annotations

import asyncio
import base64
import os
import shutil
import re
import time
from pathlib import Path

from PIL import Image, ImageStat
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT_DIR = Path(os.environ.get('GLASS_HOUR_ARTIFACT_DIR', ROOT / 'tests'))


def build_test_html() -> str:
    html = (ROOT / 'index.html').read_text()
    css = (ROOT / 'styles.css').read_text()
    core = (ROOT / 'core.js').read_text()
    game = (ROOT / 'game.js').read_text()
    three = (ROOT / 'vendor' / 'three.module.min.js').read_text()

    core = re.sub(r'\bexport\s+(const|function)\b', r'\1', core)
    game = re.sub(r"^import\s*\{.*?\}\s*from\s*'\./core\.js';\s*", '', game, count=1, flags=re.S)
    three_url = 'data:text/javascript;base64,' + base64.b64encode(three.encode()).decode()
    game = re.sub(
        r"const THREE_SOURCES = \[.*?\];",
        f"const THREE_SOURCES = ['{three_url}'];",
        game,
        count=1,
        flags=re.S,
    )

    storage_mock = """
    <script>
      window.__GLASS_HOUR_QA__ = true;
      const __memoryStorage = Object.create(null);
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
          getItem(key) { return Object.prototype.hasOwnProperty.call(__memoryStorage, key) ? __memoryStorage[key] : null; },
          setItem(key, value) { __memoryStorage[key] = String(value); },
          removeItem(key) { delete __memoryStorage[key]; },
          clear() { Object.keys(__memoryStorage).forEach((key) => delete __memoryStorage[key]); }
        }
      });
    </script>
    """
    module = f'<script type="module">\n{core}\n{game}\n</script>'
    html = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', html)
    html = html.replace('<link rel="stylesheet" href="./styles.css" />', f'<style>{css}</style>')
    html = html.replace('<script type="module" src="./game.js"></script>', storage_mock + module)
    return html


def assert_scene_has_visual_variance(path: Path) -> None:
    image = Image.open(path).convert('RGB')
    # Ignore the HUD edges and inspect the central 3D viewport.
    w, h = image.size
    crop = image.crop((int(w * 0.18), int(h * 0.12), int(w * 0.82), int(h * 0.88)))
    stat = ImageStat.Stat(crop)
    mean_stddev = sum(stat.stddev) / len(stat.stddev)
    extrema_span = sum(high - low for low, high in stat.extrema) / len(stat.extrema)
    if mean_stddev < 12 or extrema_span < 90:
        raise AssertionError(
            f'Central rendered scene appears visually flat: mean channel stddev={mean_stddev:.1f}, span={extrema_span:.1f}'
        )


async def main() -> None:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    html = build_test_html()
    errors: list[str] = []
    console_errors: list[str] = []
    screenshots = {
        1: ARTIFACT_DIR / 'webgl_act1_glasshouse.png',
        2: ARTIFACT_DIR / 'webgl_act2_investigation.png',
        3: ARTIFACT_DIR / 'webgl_act3_interrogation.png',
        4: ARTIFACT_DIR / 'webgl_act4_accusation.png',
    }

    async with async_playwright() as p:
        chromium_path = os.environ.get('CHROMIUM_EXECUTABLE') or shutil.which('chromium') or shutil.which('chromium-browser')
        launch_options = {'executable_path': chromium_path} if chromium_path else {}
        browser = await p.chromium.launch(
            **launch_options,
            headless=False,
            args=[
                '--no-sandbox',
                '--disable-gpu-sandbox',
                '--disable-dev-shm-usage',
                '--enable-webgl',
                '--ignore-gpu-blocklist',
            ],
        )
        context = await browser.new_context(viewport={'width': 1440, 'height': 900})
        page = await context.new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.on('console', lambda msg: console_errors.append(msg.text) if msg.type == 'error' else None)

        boot_started = time.perf_counter()
        await page.set_content(html, wait_until='networkidle', timeout=60000)
        await page.locator('#title-screen:not(.hidden)').wait_for(timeout=30000)
        boot_seconds = time.perf_counter() - boot_started
        if boot_seconds > 5.0:
            raise AssertionError(f'Cold-start exceeded 5 seconds: {boot_seconds:.2f}s')
        assert await page.locator('#fatal-screen').evaluate("el => el.classList.contains('hidden')")

        webgl = await page.evaluate(
            """() => {
              const canvas = document.querySelector('#game-canvas');
              const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
              if (!gl) return null;
              return {
                version: gl.getParameter(gl.VERSION),
                renderer: gl.getParameter(gl.RENDERER),
                width: gl.drawingBufferWidth,
                height: gl.drawingBufferHeight
              };
            }"""
        )
        if not webgl:
            raise AssertionError('Chromium did not create a WebGL context with the real bundled renderer.')

        await page.click('#new-case-btn')
        await page.click('#enter-scene')
        await page.evaluate("document.exitPointerLock?.()")
        await page.wait_for_timeout(1800)

        # Exercise and capture every procedural world with the real Three.js API.
        act_metrics = {}
        for act, screenshot in screenshots.items():
            rendered = await page.evaluate("act => window.__GLASS_HOUR_TEST__.renderAct(act)", act)
            assert rendered['act'] == act
            await page.wait_for_timeout(700)
            await page.screenshot(path=str(screenshot), full_page=True)
            fps_text = await page.locator('#fps-label').inner_text()
            match = re.search(r'(\d+)\s*FPS', fps_text)
            stats = await page.evaluate('window.__GLASS_HOUR_TEST__.renderStats()')
            act_metrics[act] = {**stats, 'fps': int(match.group(1)) if match else 0}

        # The suspect layer is a real articulated performance system, not a static hotspot prop.
        await page.evaluate("window.__GLASS_HOUR_TEST__.renderAct(3)")
        await page.wait_for_timeout(700)
        actor_baseline = await page.evaluate('window.__GLASS_HOUR_TEST__.npcSnapshot()')
        assert set(actor_baseline) == {'mara', 'sloane', 'cross'}
        assert all(actor['articulatedMeshes'] >= 30 for actor in actor_baseline.values())

        await page.evaluate("window.__GLASS_HOUR_TEST__.openDialogue('sloane')")
        await page.wait_for_timeout(1250)
        dialogue_camera = await page.evaluate('window.__GLASS_HOUR_TEST__.cameraSnapshot()')
        assert dialogue_camera['director'] == {'mode': 'dialogue', 'focusId': 'sloane'}
        dialogue_actor = (await page.evaluate('window.__GLASS_HOUR_TEST__.npcSnapshot()'))['sloane']
        assert -0.75 < dialogue_actor['screen'][0] < -0.18, dialogue_actor
        await page.screenshot(path=str(ARTIFACT_DIR / 'webgl_dialogue_cinematic.png'), full_page=True)

        await page.evaluate("window.__GLASS_HOUR_TEST__.triggerReaction('sloane', 'contradiction')")
        mouth_samples = []
        head_samples = []
        for _ in range(7):
            await page.wait_for_timeout(85)
            sample = (await page.evaluate('window.__GLASS_HOUR_TEST__.npcSnapshot()'))['sloane']
            mouth_samples.append(sample['mouthScaleY'])
            head_samples.append(sample['headRotation'])
        reacted_actor = (await page.evaluate('window.__GLASS_HOUR_TEST__.npcSnapshot()'))['sloane']
        assert reacted_actor['reaction'] == 'contradiction'
        assert max(mouth_samples) > 1.2, mouth_samples
        assert max(abs(sample[1] - dialogue_actor['headRotation'][1]) for sample in head_samples) > 0.01
        await page.click('#modal-close')

        # A live quality change must dispose the allocated map synchronously; merely
        # changing mapSize leaves Three.js rendering the old resolution.
        shadow_probe = await page.evaluate('window.__GLASS_HOUR_TEST__.qualityResizeProbe()')
        assert shadow_probe['before'] and all(item['hasMap'] for item in shadow_probe['before'])
        assert all(item['size'] == [1024, 1024] for item in shadow_probe['afterHigh'])
        assert all(not item['hasMap'] and item['allocatedSize'] == [0, 0] for item in shadow_probe['afterHigh']), shadow_probe
        assert all(item['size'] == [512, 512] for item in shadow_probe['afterBalanced'])
        await page.wait_for_timeout(500)
        balanced_shadows = await page.evaluate('window.__GLASS_HOUR_TEST__.shadowSnapshot()')
        assert balanced_shadows and all(item['allocatedSize'] == [512, 512] for item in balanced_shadows), balanced_shadows

        # Accusation and resolution panels preserve an actor portrait in the open left third.
        await page.evaluate("window.__GLASS_HOUR_TEST__.seedReadyForAccusation('toxicology')")
        await page.evaluate('window.__GLASS_HOUR_TEST__.openAccusation()')
        await page.locator('[data-accuse-suspect="sloane"]').click()
        await page.wait_for_timeout(1200)
        accusation_actor = (await page.evaluate('window.__GLASS_HOUR_TEST__.npcSnapshot()'))['sloane']
        assert -0.78 < accusation_actor['screen'][0] < -0.24, accusation_actor
        await page.screenshot(path=str(ARTIFACT_DIR / 'webgl_accusation_cinematic.png'), full_page=True)
        await page.click('#modal-close')

        ending_cases = [
            ('proved', 'toxicology', 'sloane', ['trial_memo', 'lab_toxicology', 'sloane_contradiction'], 'sloane', 'correct-sufficient'),
            ('weak', 'mechanism', 'cross', ['trust_scrap', 'muddy_print', 'pocket_watch'], 'cross', 'correct-insufficient'),
            # At the completed failure tableau the camera follows the actual culprit escaping,
            # not the innocent person the detective has just accused.
            ('wrong', 'toxicology', 'cross', ['forged_ledger', 'brass_key', 'switchboard_log'], 'sloane', 'incorrect'),
        ]
        for label, priority, accused, citations, focus_id, expected_type in ending_cases:
            await page.evaluate("priority => window.__GLASS_HOUR_TEST__.seedReadyForAccusation(priority)", priority)
            result = await page.evaluate(
                "payload => window.__GLASS_HOUR_TEST__.forceEnding(payload.accused, payload.citations)",
                {'accused': accused, 'citations': citations},
            )
            assert result['type'] == expected_type
            await page.evaluate("window.__GLASS_HOUR_TEST__.setEndingProgress(1)")
            await page.wait_for_timeout(120)
            focused_actor = (await page.evaluate('window.__GLASS_HOUR_TEST__.npcSnapshot()'))[focus_id]
            assert -0.78 < focused_actor['screen'][0] < -0.18, (label, focused_actor)
            if label == 'wrong':
                assert focused_actor['position'][0] > 6
            await page.screenshot(path=str(ARTIFACT_DIR / f'webgl_ending_{label}.png'), full_page=True)
            if label == 'wrong':
                await page.screenshot(path=str(ARTIFACT_DIR / 'webgl_ending_wrong_escape.png'), full_page=True)
            await page.click('#modal-close')

        fps_text = await page.locator('#fps-label').inner_text()
        match = re.search(r'(\d+)\s*FPS', fps_text)
        if not match:
            raise AssertionError(f'Could not parse in-game FPS telemetry: {fps_text!r}')
        fps = int(match.group(1))
        # Headless SwiftShader is CPU-rendered and is not the target hardware benchmark;
        # this threshold only catches catastrophic render-loop regressions.
        if fps < 20:
            raise AssertionError(f'Catastrophic headless render-loop rate: {fps} FPS')
        if min(metric['fps'] for metric in act_metrics.values()) < 60:
            raise AssertionError(f'One or more procedural scenes fell below 60 FPS in the Xvfb WebGL pass: {act_metrics}')

        # Manual low-quality mode must reduce pixel ratio and disable shadows rather than only changing a label.
        await page.click('#settings-btn', force=True)
        await page.select_option('#quality-select', 'low')
        await page.click('#settings-done')
        low_stats = await page.evaluate('window.__GLASS_HOUR_TEST__.renderStats()')
        assert low_stats['quality'] == 'low'
        assert low_stats['pixelRatio'] <= 1.0
        assert low_stats['shadows'] is False

        # Both case variants still build the accusation world and preserve branch identity.
        for priority, expected_variant in [('toxicology', 'sloane'), ('mechanism', 'cross')]:
            result = await page.evaluate(
                "priority => window.__GLASS_HOUR_TEST__.seedReadyForAccusation(priority)",
                priority,
            )
            assert result['variant'] == expected_variant
            await page.wait_for_timeout(250)
            assert await page.locator('#fatal-screen').evaluate("el => el.classList.contains('hidden')")

        await browser.close()

    if errors:
        raise AssertionError(f'Page errors: {errors}')
    relevant_errors = [
        message
        for message in console_errors
        if 'GPU stall due to ReadPixels' not in message
        and 'Automatic fallback to software WebGL' not in message
    ]
    if relevant_errors:
        raise AssertionError(f'Console errors: {relevant_errors}')

    for screenshot in screenshots.values():
        assert_scene_has_visual_variance(screenshot)
    print(
        'Real WebGL smoke test passed: bundled Three.js loaded, all procedural acts rendered, articulated NPC reactions '
        'and cinematic framing executed, live shadow maps resized, and all ending tableaux rendered; '
        f'cold start was {boot_seconds:.2f}s, and the minimum scene telemetry was '
        f'{min(metric["fps"] for metric in act_metrics.values())} FPS. '
        f'Max scene budget: {max(metric["calls"] for metric in act_metrics.values())} draw calls / '
        f'{max(metric["triangles"] for metric in act_metrics.values()):,} triangles. '
        f'Context: {webgl["version"]}; {webgl["renderer"]}; {webgl["width"]}×{webgl["height"]}.'
    )


if __name__ == '__main__':
    asyncio.run(main())
