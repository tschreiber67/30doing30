import { expect, test, type Page } from '@playwright/test';
import { getFounder } from '../../src/sim/founders';

/**
 * The opening flow, end to end, in a real browser with software WebGL:
 * title -> new session -> pick a founder -> flyover -> seated at the
 * laptop -> write a deck -> pitch -> end month -> stand up and walk.
 *
 * Set SCREENSHOTS=1 to save screenshots into test-results/screens.
 */
const shots = !!process.env.SCREENSHOTS;
async function snap(page: Page, name: string) {
  if (shots) await page.screenshot({ path: `test-results/screens/${name}.png` });
}

async function state(page: Page) {
  return page.evaluate(() => window.__dv.state());
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('title, setup and character select', async ({ page }) => {
  await expect(page.locator('.title-main')).toContainText('DOING');
  await snap(page, '01-title');
  await page.click('#btn-new');
  await expect(page.locator('.setup-screen')).toBeVisible();
  await page.click('[data-group="era"] [data-value="zirp"]');
  await expect(page.locator('[data-group="era"] [data-value="zirp"]')).toHaveAttribute('aria-checked', 'true');
  await snap(page, '02-setup');
  await page.click('#btn-to-founders');
  await expect(page.locator('.founder-card')).toHaveCount(30);
  await page.click('[data-founder="amara"]');
  await expect(page.locator('.founder-detail h2')).toHaveText(getFounder('amara').name);
  await snap(page, '03-select');
});

test('flyover plays and lands the founder at the laptop', async ({ page }) => {
  await page.click('#btn-new');
  await page.click('#btn-to-founders');
  await page.click('[data-founder="diego"]');
  await page.click('#btn-start');
  await expect(page.locator('#world-canvas')).toBeVisible();
  await expect.poll(async () => (await state(page)).mode).toBe('flyover');
  await page.waitForTimeout(2500);
  await snap(page, '04-flyover-start');
  await page.waitForTimeout(6000);
  await snap(page, '05-flyover-mid');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).mode).toBe('seated');
  await expect(page.locator('#hud-prompt')).toContainText('Open laptop');
  await page.waitForTimeout(500);
  await snap(page, '06-seated');
  const s = await state(page);
  expect(s.founder).toBe(getFounder('diego').name);
  expect(s.npcs).toBe(29);
});

test('write a deck, pitch, end the month, then walk outside', async ({ page }) => {
  await page.click('#btn-new');
  await page.click('#intro-toggle'); // skip the flyover
  await page.click('#btn-to-founders');
  await page.click('[data-founder="priya"]');
  await page.click('#btn-start');
  await expect.poll(async () => (await state(page)).mode).toBe('seated');

  await page.keyboard.press('KeyE');
  await expect(page.locator('#laptop')).toBeVisible();
  const before = Number(await page.locator('#deck-total').textContent());
  await page.click('[data-slide="problem"]');
  await page.fill('#slide-text', 'Product teams lose two days every sprint rewriting roadmaps that went stale the moment they were shared.');
  await page.click('[data-slide="solution"]');
  await page.fill('#slide-text', 'Roadmapr reads your tracker and rewrites the roadmap automatically when scope, staffing or dates change.');
  const after = Number(await page.locator('#deck-total').textContent());
  expect(after).toBeGreaterThan(before);

  // Fudge the traction slide and see the devil notice.
  await page.click('[data-slide="traction"]');
  await page.fill('#deck-mrr', '25000');
  await expect(page.locator('#inflation-warning')).toBeVisible();
  await snap(page, '07-deck-editor');
  await page.click('#btn-use-real');
  await expect(page.locator('#inflation-warning')).toHaveCount(0);

  await page.click('[data-app="investors"]');
  await page.click('[data-investor="rays-syndicate"] button');
  await expect(page.locator('.toast').first()).toBeVisible();
  await snap(page, '08-investors');

  await page.click('[data-app="dashboard"]');
  await page.click('#act-build');
  await snap(page, '09-dashboard');
  await page.click('#btn-end-month');
  await expect.poll(async () => (await state(page)).month).toBe(1);

  await page.click('[data-app="list"]');
  await expect(page.locator('.list-row')).toHaveCount(30);
  await snap(page, '10-the-list');

  await page.keyboard.press('Escape');
  await expect(page.locator('#laptop')).toHaveCount(0);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).mode).toBe('explore');
  await page.waitForTimeout(400);
  await snap(page, '11-standing');
  // Walk out through the open garage door.
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyW');
  await snap(page, '12-driveway');
  const fps = (await state(page)).fps;
  expect(fps).toBeGreaterThan(0);

  // Jump to Main Street and visit the courthouse.
  await page.evaluate(() => window.__dv.game.debugTeleport('courthouse'));
  await page.waitForTimeout(800);
  await expect(page.locator('#hud-prompt')).toContainText(/Visit|Chat/);
  await snap(page, '13-courthouse');
});

test('performance overlay reports the render tier', async ({ page }) => {
  await page.click('#btn-new');
  await page.click('#intro-toggle');
  await page.click('#btn-to-founders');
  await page.click('#btn-start');
  await expect.poll(async () => (await state(page)).mode).toBe('seated');
  await page.keyboard.press('F3');
  await page.waitForTimeout(1500);
  await expect(page.locator('#hud-perf')).toContainText('fps');
  await page.evaluate(() => window.__dv.game.debugTeleport('accelerant'));
  await page.waitForTimeout(3000);
  const s = await state(page);
  console.log(`perf: ${s.fps.toFixed(1)} fps at tier ${s.quality}`);
  await snap(page, '14-main-street-perf');
});

test('continue restores a saved session', async ({ page }) => {
  await page.click('#btn-new');
  await page.click('#intro-toggle');
  await page.click('#btn-to-founders');
  await page.click('[data-founder="omar"]');
  await page.click('#btn-start');
  await expect.poll(async () => (await state(page)).mode).toBe('seated');
  await page.evaluate(() => {
    const g = window.__dv.game;
    g.sim!.endMonth();
    g.sim!.endMonth();
    g.autosave();
  });
  await page.reload();
  await expect(page.locator('#btn-continue')).toContainText(getFounder('omar').name);
  await page.click('#btn-continue');
  await expect.poll(async () => (await state(page)).month).toBe(2);
});
