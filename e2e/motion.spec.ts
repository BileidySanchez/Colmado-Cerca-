import { expect, test } from '@playwright/test';

test('Motion muestra ejes, detecta shake y detiene la lectura', async ({ page }) => {
  await page.addInitScript(() => {
    // Fuente sintética para Chromium de escritorio sin hardware de movimiento.
    Object.defineProperty(window, 'DeviceMotionEvent', {
      configurable: true,
      value: class extends Event {
        accelerationIncludingGravity: DeviceMotionEventAcceleration | null;
        constructor(type: string, init: DeviceMotionEventInit = {}) {
          super(type);
          this.accelerationIncludingGravity =
            (init.accelerationIncludingGravity as DeviceMotionEventAcceleration) ?? null;
        }
      },
    });
  });
  await page.goto('/motion');
  await expect(page.getByRole('heading', { name: 'Acelerómetro', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Activar sensor' }).click();
  await expect(page.getByRole('button', { name: 'Detener', exact: true })).toBeEnabled();
  // Esperar a que el plugin web registre su listener; no simula hardware real.
  await expect(async () => {
    await page.evaluate(() =>
      window.dispatchEvent(
        new DeviceMotionEvent('devicemotion', {
          accelerationIncludingGravity: { x: 1, y: 2, z: 9.81 },
        }),
      ),
    );
    await expect(page.locator('.ejes article').first().locator('strong')).toHaveText('1.00');
  }).toPass();
  await expect(page.locator('.ejes article').nth(1).locator('strong')).toHaveText('2.00');
  await expect(page.locator('.ejes article').nth(2).locator('strong')).toHaveText('9.81');
  await page.evaluate(() =>
    window.dispatchEvent(
      new DeviceMotionEvent('devicemotion', {
        accelerationIncludingGravity: { x: 30, y: 0, z: 0 },
      }),
    ),
  );
  await expect(page.locator('.shake [role="status"]')).toContainText('1');
  await page.screenshot({ path: 'test-results/motion-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Detener', exact: true }).click();
  await expect(page.locator('.ejes article').first().locator('strong')).toHaveText('—');
  await page.getByRole('button', { name: 'Reiniciar contador' }).click();
  await expect(page.locator('.shake [role="status"]')).toContainText('0');
});
