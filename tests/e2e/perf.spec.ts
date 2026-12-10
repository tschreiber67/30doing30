import { test } from '@playwright/test';

/**
 * Performance probe, not a pass/fail test: measures frames per second at
 * Main Street under software WebGL with parts of the scene toggled off,
 * to see what actually costs time. Run with: PERF=1 npx playwright test perf
 */
test.skip(!process.env.PERF, 'set PERF=1 to run the performance probe');

test('where do the frames go', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.click('#btn-new');
  await page.click('#intro-toggle');
  await page.click('#btn-to-founders');
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__dv.state().mode === 'seated');
  await page.evaluate(() => window.__dv.game.debugTeleport('accelerant'));

  const measure = async (label: string, setup: string) => {
    await page.evaluate(setup);
    await page.waitForTimeout(2500);
    const fps = await page.evaluate(() => window.__dv.state().fps);
    const info = await page.evaluate(() => {
      const w = window.__dv.game.world!;
      const r = w.renderer.info.render;
      return `${r.calls} draws, ${r.triangles} tris, update ${w.timings.update.toFixed(1)}ms, render ${w.timings.render.toFixed(1)}ms, gl ${w.gpu.renderer.slice(0, 40)}`;
    });
    console.log(`${label.padEnd(28)} ${fps.toFixed(1).padStart(5)} fps  (${info})`);
  };

  const w = 'window.__dv.game.world';
  await measure('baseline', '0');
  await measure('no UI overlay', `document.getElementById('ui').style.display = 'none'`);
  await measure('UI back, no blur', `document.getElementById('ui').style.display = ''; document.querySelectorAll('.hud *').forEach(e => e.style.backdropFilter = 'none')`);
  await measure('no npcs', `${w}.npcs.group.visible = false`);
  await measure('no npcs, no garage lights', `${w}.garage.group.traverse(o => { if (o.isPointLight) o.visible = false })`);
  await measure('+ no city', `${w}.city.group.visible = false`);
  await measure('+ pixel ratio 0.35', `${w}.renderer.setPixelRatio(0.35)`);
});
