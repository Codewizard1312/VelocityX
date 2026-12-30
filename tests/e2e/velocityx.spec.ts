import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SHOT_DIR = path.resolve('docs/screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

test.describe('VelocityX V2.0 E2E & Screenshot Suite', () => {
  test('navigates menus, garage, settings, credits, and runs real 3D races', async ({ page }) => {
    test.setTimeout(180000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForSelector('text=RACE NOW', { timeout: 30000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(SHOT_DIR, '01-main-menu.png') });

    await page.getByText('Garage').first().click();
    await page.waitForSelector('text=SHOWROOM GARAGE', { timeout: 15000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(SHOT_DIR, '02-garage.png') });

    await page.getByText('Visual').click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '03-garage-customize.png') });

    await page.getByText('Back').first().click();
    await page.waitForSelector('text=RACE NOW', { timeout: 10000 });
    await page.getByText('Developer').first().click();
    await expect(page.getByText('Ayush Bhushan').first()).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '04-credits-developer.png') });

    await page.getByText('Back').first().click();
    await page.getByText('Settings').first().click();
    await page.waitForSelector('text=GRAPHICS PRESET', { timeout: 10000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '05-settings.png') });

    await page.getByText('Back').first().click();
    await page.getByText('Rankings').first().click();
    await page.waitForSelector('text=LOCAL LEADERBOARDS', { timeout: 10000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, '06-leaderboard.png') });

    await page.getByText('Back').first().click();
    await page.getByText('Play').first().click();
    await page.waitForSelector('text=RACE CONFIGURATION', { timeout: 10000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOT_DIR, '07-race-setup.png') });

    await page.getByText('START RACE').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(4500);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(SHOT_DIR, '08-race-himalaya.png') });

    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOT_DIR, '09-race-nitro.png') });
    await page.keyboard.up('ShiftLeft');

    await page.keyboard.down('Space');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOT_DIR, '10-race-drift.png') });
    await page.keyboard.up('Space');
    await page.keyboard.up('KeyD');
    await page.keyboard.up('KeyW');

    const metrics = await page.evaluate(() => (window as any).__VELOCITYX_METRICS__ ?? null);
    console.log('SWIFT_SHADER_METRICS:', JSON.stringify(metrics));

    await page.keyboard.press('KeyP');
    await page.waitForSelector('text=PAUSED', { timeout: 8000 });
    await page.getByText('Exit to Menu').click();
    await page.waitForSelector('text=RACE NOW', { timeout: 10000 });

    await page.getByText('Play').first().click();
    await page.getByText('Shibuya Overdrive').click();
    await page.getByText('START RACE').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(4500);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(SHOT_DIR, '11-race-tokyo-night.png') });
    await page.keyboard.up('KeyW');

    expect(errors.length, `Runtime page errors: ${errors.join('; ')}`).toBe(0);
  });

  test('renders mobile landscape touch controls cleanly', async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.waitForSelector('text=RACE NOW', { timeout: 30000 });
    await page.getByText('Settings').first().click();
    await page.selectOption('select', 'always');
    await page.getByText('Back').first().click();
    await page.getByText('RACE NOW').click();
    await page.waitForSelector('.hud-layer', { timeout: 30000 });
    await page.waitForTimeout(4200);
    await expect(page.getByText('GAS')).toBeVisible();
    await expect(page.getByText('NITRO')).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, '12-mobile-controls.png') });
  });
});