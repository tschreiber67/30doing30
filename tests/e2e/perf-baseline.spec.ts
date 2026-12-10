import { test } from '@playwright/test';

/**
 * Environment ceiling: how fast can this browser present an empty WebGL
 * canvas at all? Compare with the game's numbers from perf.spec.ts to
 * tell "our scene is slow" from "this machine presents slowly".
 * Run with: PERF=1 npx playwright test perf-baseline
 */
test.skip(!process.env.PERF, 'set PERF=1 to run the performance probe');

test('empty WebGL canvas ceiling', async ({ page }) => {
  await page.setContent(`<canvas id="c" style="position:fixed;inset:0;width:100%;height:100%"></canvas>`);
  const fps = await page.evaluate(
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
  console.log(`empty canvas ceiling: ${fps.toFixed(1)} fps`);
});
