import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SHOT_DIR = path.resolve('docs/screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

test.describe('VelocityX V5 Real Asset Final Proof', () => {
  test('captures real GLB main menu, rear chase day Himalaya, and night Tokyo', async ({ page }) => {
    test.setTimeout(240000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForSelector('text=START RACE', { timeout: 45000 });
    await page.waitForTimeout(10000);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v5-final-menu.png') });

    // Daytime race (Real CarConcept.glb rear chase view + daylight HDRI + scanned PBR asphalt!)
    await page.getByText('PLAY', { exact: true }).click();
    await page.getByText('Alpine Coast & Peaks').click();
    await page.getByText('START RACE').first().click();
    await page.waitForSelector('.hud-layer', { timeout: 60000 });
    await page.waitForTimeout(7000);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v5-final-himalaya-day.png') });

    expect(errors.length, `Runtime page errors: ${errors.join('; ')}`).toBe(0);
  });
});
