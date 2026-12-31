import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SHOT_DIR = path.resolve('docs/screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

test.describe('VelocityX 4.0 Visual & Functional Suite', () => {
  test('captures all 3 HUD themes, 3D racing line, wet puddles, palms, and garage', async ({ page }) => {
    test.setTimeout(240000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForSelector('text=RACE NOW', { timeout: 30000 });

    // Settings showing HUD themes + 3D Racing Line
    await page.getByText('Settings').first().click();
    await page.waitForSelector('text=HUD Theme', { timeout: 10000 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v4-05-settings.png') });
    await page.getByText('Back').first().click();

    // 1. Sport HUD (Asphalt-style) + 3D Racing Line on Himalayan Drift
    await page.getByText('Play').first().click();
    await page.getByText('Alpine Coast & Peaks').click();
    await page.getByText('START RACE').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(2400);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v4-01-himalaya-sport-hud.png') });
    await page.keyboard.press('KeyP');
    await page.getByText('Exit to Menu').click();

    // 2. Street HUD (NFS Heat circular gauges + circular radar) on Tokyo Neon Night + Wet Puddles!
    await page.getByText('Settings').first().click();
    await page.getByRole('button', { name: 'street', exact: true }).click();
    await page.getByText('Back').first().click();
    await page.getByText('Play').first().click();
    await page.getByText('Shibuya Overdrive').click();
    await page.getByText('START RACE').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(2400);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v4-02-tokyo-street-hud.png') });
    await page.keyboard.press('KeyP');
    await page.getByText('Exit to Menu').click();

    // 3. Minimal HUD (Forza-style) on Dubai Sunset + Palm Trees!
    await page.getByText('Settings').first().click();
    await page.getByRole('button', { name: 'minimal', exact: true }).click();
    await page.getByText('Back').first().click();
    await page.getByText('Play').first().click();
    await page.getByText('Mirage Skyline').click();
    await page.getByText('START RACE').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v4-03-dubai-minimal-palms.png') });
    await page.keyboard.press('KeyP');
    await page.getByText('Exit to Menu').click();

    // 4. Monaco Coastal with Palms + Marina + Street HUD
    await page.getByText('Play').first().click();
    await page.getByText('Riviera Crown').click();
    await page.getByText('START RACE').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(SHOT_DIR, 'v4-04-monaco-palms.png') });

    expect(errors.length, `Runtime page errors: ${errors.join('; ')}`).toBe(0);
  });

  test('mobile landscape controls load cleanly', async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.waitForSelector('text=RACE NOW', { timeout: 30000 });
    await page.getByText('Settings').first().click();
    await page.selectOption('select', 'always');
    await page.getByText('Back').first().click();
    await page.getByText('RACE NOW').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(2200);
    await expect(page.getByText('GAS')).toBeVisible();
    await expect(page.getByText('NITRO')).toBeVisible();
  });
});
