import { expect, test, type Page } from '@playwright/test';

/**
 * Performance tests (tagged @perf, excluded from the default e2e run).
 * Run with: npm run test:perf
 *
 * F1 is the frame-rate target from the README ("Targets as tests"): in
 * explore mode the game must reach 80% of the frame rate this browser
 * achieves on an empty WebGL canvas, so the target holds on any machine.
 * The probe below it prints where frame time goes.
 */

const TARGET_SHARE = 0.8;

/** Frames per second this browser presents for an empty WebGL canvas. */
async function emptyCanvasCeiling(page: Page): Promise<number> {
  await page.setContent(`<canvas id="c" style="position:fixed;inset:0;width:100%;height:100%"></canvas>`);
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const c = document.getElementById('c') as HTMLCanvasElement;
        c.width = innerWidth;
        c.height = innerHeight;
        const gl = c.getContext('webgl2')!;
        let frames = 0;
        const start = performance.now();
        const loop = () => {
          gl.clearColor(Math.random(), 0.3, 0.5, 1);
          gl.clear(gl.COLOR_BUFFER_BIT);
          frames++;
          if (performance.now() - start < 3000) requestAnimationFrame(loop);
          else resolve(frames / ((performance.now() - start) / 1000));
        };
        requestAnimationFrame(loop);
      }),
  );
}

async function enterExplore(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.click('#btn-new');
  await page.click('#intro-toggle');
  await page.click('#btn-to-founders');
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__dv.state().mode === 'seated');
  await page.evaluate(() => window.__dv.game.debugTeleport('accelerant'));
}

test('F1: explore mode reaches 80% of the empty-canvas frame rate @perf', async ({ page }) => {
  test.setTimeout(120_000);
  const ceiling = await emptyCanvasCeiling(page);
  await enterExplore(page);
  await page.waitForTimeout(3000);
  const fps = await page.evaluate(() => window.__dv.state().fps);
  console.log(`ceiling ${ceiling.toFixed(1)} fps, game ${fps.toFixed(1)} fps (${((100 * fps) / ceiling).toFixed(0)}%)`);
  expect(fps).toBeGreaterThanOrEqual(TARGET_SHARE * ceiling);
});

test('probe: where do the frames go @perf', async ({ page }) => {
  test.setTimeout(180_000);
  await enterExplore(page);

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
  await measure('no npcs', `document.getElementById('ui').style.display = ''; ${w}.npcs.group.visible = false`);
  await measure('no npcs, no garage lights', `${w}.garage.group.traverse(o => { if (o.isPointLight) o.visible = false })`);
  await measure('+ no city', `${w}.city.group.visible = false`);
  await measure('+ pixel ratio 0.35', `${w}.renderer.setPixelRatio(0.35)`);
});
