import { expect, test } from '@playwright/test';

const centro = { latitude: 18.47343, longitude: -69.88422 };

test.beforeEach(async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (ruta) => ruta.abort());
});

test('abre la ubicación desde el menú y muestra el marcador y las coordenadas', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...centro, accuracy: 5 });
  await page.goto('/');
  await page.locator('app-home ion-menu-button').click();
  await page.locator('ion-menu').getByText('Mi ubicación', { exact: true }).click();

  await expect(page).toHaveURL(/\/ubicacion$/);
  await expect(page.getByRole('region', { name: 'Mapa de ubicación y zona de proximidad' })).toBeVisible();
  await page.getByRole('button', { name: 'Obtener mi ubicación' }).click();
  await expect(page.getByText('18.473430', { exact: true })).toBeVisible();
  await expect(page.getByText('-69.884220', { exact: true })).toBeVisible();
  await expect(page.getByText('5.0 m', { exact: true })).toBeVisible();
  await expect(page.getByText('Dentro de la zona', { exact: true })).toBeVisible();
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(2);
});

test('detecta salida y entrada al mover la ubicación y detiene el rastreo al salir de la pantalla', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...centro, accuracy: 5 });
  await page.goto('/ubicacion');
  await page.getByRole('button', { name: 'Iniciar rastreo' }).click();
  await expect(page.getByText('Rastreo activo', { exact: true })).toBeVisible();
  await expect(page.getByText('Dentro de la zona', { exact: true })).toBeVisible();

  await context.setGeolocation({ latitude: centro.latitude + 0.0023, longitude: centro.longitude, accuracy: 60 });
  await expect(page.getByText('Precisión insuficiente para confirmar el límite')).toBeVisible();
  await expect(page.getByText('Saliste de la zona.')).toHaveCount(0);

  const fuera = { latitude: centro.latitude + 0.0032, longitude: centro.longitude, accuracy: 5 };
  await context.setGeolocation(fuera);
  await expect(page.getByText('Fuera de la zona', { exact: true })).toBeVisible();
  await expect(page.getByText('Saliste de la zona.')).toBeVisible();
  await expect(page.getByText('18.476630', { exact: true })).toBeVisible();

  await context.setGeolocation({ ...centro, accuracy: 5 });
  await expect(page.getByText('Entraste en la zona.')).toBeVisible();
  await expect(page.getByText('Dentro de la zona', { exact: true })).toBeVisible();
  await page.locator('app-ubicacion ion-menu-button').click();
  await page.locator('ion-menu').getByText('Inicio', { exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.locator('app-home ion-menu-button').click();
  await page.locator('ion-menu').getByText('Mi ubicación', { exact: true }).click();
  await expect(page.getByText('Rastreo detenido', { exact: true })).toBeVisible();
});

test('muestra un aviso si el permiso de ubicación se deniega', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Browser.setPermission', { permission: { name: 'geolocation' }, setting: 'denied' });
  await page.goto('/ubicacion');
  await page.getByRole('button', { name: 'Obtener mi ubicación' }).click();

  await expect(page.getByRole('alert')).toHaveText(/Permiso de ubicación denegado/);
  await expect(page.getByText('Esperando ubicación', { exact: true })).toBeVisible();
});
