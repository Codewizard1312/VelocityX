import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SHOT_DIR = path.resolve('docs/screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

test.describe('VelocityX 3.0 E2E & Full Screenshot Suite', () => {
  test('captures all screens, sculpted cars, all 6 tracks, and perf metrics', async ({ page }) => {
    test.setTimeout(240000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForSelector('text=RACE NOW', { timeout: 30000 });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v3-01-main-menu.png') });

    await page.getByText('Garage').first().click();
    await page.waitForSelector('text=SHOWROOM GARAGE', { timeout: 15000 });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v3-02-garage.png') });

    await page.getByText('Back').first().click();
    await page.getByText('Settings').first().click();
    await page.waitForSelector('text=POTATO', { timeout: 10000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v3-03-settings.png') });

    // Switch to POTATO for snappy SwiftShader multi-track verification, capture HIGH on Himalaya first!
    await page.getByText('Back').first().click();

    const tracks = [
      { label: 'Alpine Coast & Peaks', shot: 'v3-04-himalaya.png', wait: 2200 },
      { label: 'Shibuya Overdrive', shot: 'v3-05-tokyo-night.png', wait: 2200 },
      { label: 'Mirage Skyline', shot: 'v3-06-dubai-sunset.png', wait: 1800 },
      { label: 'Riviera Crown', shot: 'v3-07-monaco-coast.png', wait: 1800 },
      { label: 'Marina Voltage', shot: 'v3-08-singapore-night.png', wait: 1800 },
      { label: 'Velocity GP Circuit', shot: 'v3-09-grand-prix.png', wait: 1800 },
    ];

    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      await page.getByText('Play').first().click();
      await page.getByText(tr.label).click();
      await page.getByText('START RACE').click();
      await page.waitForSelector('.hud-layer', { timeout: 30000 });
      await page.waitForTimeout(tr.wait);
      await page.screenshot({ path: path.join(SHOT_DIR, tr.shot) });
      if (i === 0) {
        const metrics = await page.evaluate(() => (window as any).__VELOCITYX_METRICS__ ?? null);
        console.log('V3_HIMALAYA_METRICS:', JSON.stringify(metrics));
      }
      await page.keyboard.press('KeyP');
      await page.waitForSelector('text=PAUSED', { timeout: 10000 });
      await page.getByText('Exit to Menu').click();
      await page.waitForSelector('text=RACE NOW', { timeout: 10000 });
    }

    expect(errors.length, `Runtime page errors: ${errors.join('; ')}`).toBe(0);
  });

  test('verifies mobile landscape touch controls cleanly', async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.waitForSelector('text=RACE NOW', { timeout: 30000 });
    await page.getByText('Settings').first().click();
    await page.selectOption('select', 'always');
    await page.getByText('Back').first().click();
    await page.getByText('RACE NOW').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(2600);
    await expect(page.getByText('GAS')).toBeVisible();
    await expect(page.getByText('NITRO')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, 'v3-10-mobile-controls.png') });
  });
});
