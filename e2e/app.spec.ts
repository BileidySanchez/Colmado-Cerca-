import { expect, test } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';

type Punto = { x: number; y: number; id: number };

async function catalogo(page: Page) {
  await page.goto('/');
  await page.getByText('Continuar como invitado', { exact: true }).click();
  await expect(page.locator('app-catalogo article')).toHaveCount(6);
  await expect(page.locator('app-home')).toBeHidden();
}

async function caja(elemento: Locator) {
  await elemento.scrollIntoViewIfNeeded();
  const rect = await elemento.boundingBox();
  if (!rect) throw new Error('El elemento táctil no está visible');
  return rect;
}

async function tocar(sesion: CDPSession, tipo: 'touchStart' | 'touchMove' | 'touchEnd', puntos: Punto[]) {
  await sesion.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: puntos });
}

async function cuadro(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
}

async function arrastrar(page: Page, sesion: CDPSession, inicio: Punto, fin: Punto) {
  await tocar(sesion, 'touchStart', [inicio]);
  for (let i = 1; i <= 12; i++) {
    await tocar(sesion, 'touchMove', [
      {
        x: inicio.x + ((fin.x - inicio.x) * i) / 12,
        y: inicio.y + ((fin.y - inicio.y) * i) / 12,
        id: inicio.id,
      },
    ]);
    await cuadro(page);
  }
}

async function captura(page: Page, nombre: string) {
  await page.evaluate(async () => {
    const transiciones = document.getAnimations().filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime));
    await Promise.allSettled(transiciones.map((a) => a.finished));
    await document.fonts.ready;
  });
  await cuadro(page);
  await test.info().attach(nombre, { body: await page.screenshot(), contentType: 'image/png' });
}

test('deslizar elimina solo el producto elegido y recalcula el total', async ({ page }) => {
  await catalogo(page);
  await page
    .locator('article')
    .filter({ hasText: 'Arroz selecto' })
    .getByRole('button', { name: 'Agregar al carrito' })
    .click();
  await page
    .locator('article')
    .filter({ hasText: 'Leche entera' })
    .getByRole('button', { name: 'Agregar al carrito' })
    .click();
  await page.getByRole('link', { name: 'Abrir mi carrito' }).click();
  const filas = page.locator('app-carrito ion-item-sliding');
  await expect(filas).toHaveCount(2);
  await expect(page.locator('.total-row')).toContainText('225.00');
  const rect = await caja(filas.first());
  const inicio = { x: rect.x + rect.width * 0.83, y: rect.y + 22, id: 1 };
  const sesion = await page.context().newCDPSession(page);
  await arrastrar(page, sesion, inicio, { ...inicio, x: rect.x + 7 });
  await expect(filas.first()).toHaveClass(/active-swipe-end/);
  await captura(page, 'swipe');
  await tocar(sesion, 'touchEnd', []);
  await expect(filas).toHaveCount(1);
  await expect(filas.first()).toContainText('Leche entera');
  await expect(page.locator('.total-row')).toContainText('180.00');
  await expect(page.getByRole('status').filter({ hasText: 'Arroz selecto' })).toBeVisible();
  await captura(page, 'swipe-resultado');
});

test('tirar del catálogo vuelve a leer sus datos y mantiene el filtro', async ({ page }) => {
  await catalogo(page);
  await page.getByRole('button', { name: 'Bebidas', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(2);
  const sesion = await page.context().newCDPSession(page);
  const rect = await caja(page.locator('app-catalogo h1'));
  const inicio = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 1 };
  const respuesta = page.waitForResponse((r) => r.url().endsWith('/assets/catalogo.json') && r.ok());
  await arrastrar(page, sesion, inicio, { ...inicio, y: inicio.y + 98 });
  await expect(page.locator('ion-refresher')).toHaveClass(/refresher-ready/);
  await captura(page, 'refresco');
  await tocar(sesion, 'touchEnd', []);
  await respuesta;
  await expect(page.getByRole('status')).toHaveText('Catálogo actualizado.');
  await expect(page.getByRole('button', { name: 'Bebidas' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('article')).toHaveCount(2);
});

test('dos dedos amplían y reducen la foto del producto', async ({ page }) => {
  await catalogo(page);
  await page.getByRole('button', { name: 'Ver imagen de Arroz selecto' }).click();
  const visor = page.locator('app-visor-foto');
  await expect(visor).toBeVisible();
  const foto = visor.locator('.marco-foto');
  const rect = await caja(foto);
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  const sesion = await page.context().newCDPSession(page);
  const dedos = (radio: number) => [
    { id: 1, x: x - radio, y },
    { id: 2, x: x + radio, y },
  ];
  await tocar(sesion, 'touchStart', dedos(35));
  for (let radio = 40; radio <= 85; radio += 5) {
    await tocar(sesion, 'touchMove', dedos(radio));
    await cuadro(page);
  }
  await expect(visor.locator('.porcentaje')).toHaveText('243 %');
  await captura(page, 'zoom');
  await tocar(sesion, 'touchMove', dedos(125));
  await expect(visor.locator('.porcentaje')).toHaveText('300 %');
  await tocar(sesion, 'touchMove', dedos(20));
  await expect(visor.locator('.porcentaje')).toHaveText('100 %');
  await tocar(sesion, 'touchEnd', []);
  await visor.getByRole('button', { name: 'Cerrar imagen' }).click();
  await expect(visor).toHaveCount(0);
});

test('una pulsación larga abre las acciones del producto elegido', async ({ page }) => {
  await catalogo(page);
  const producto = page.locator('article').filter({ hasText: 'Leche entera' });
  const objetivo = producto.locator('.foto-producto');
  const rect = await caja(objetivo);
  const sesion = await page.context().newCDPSession(page);
  await tocar(sesion, 'touchStart', [{ id: 1, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }]);
  const menu = page.locator('ion-action-sheet');
  await expect(menu.getByRole('button', { name: 'Agregar una unidad al carrito' })).toBeVisible();
  await tocar(sesion, 'touchEnd', []);
  await expect(menu).toContainText('Leche entera');
  await expect(page.locator('app-visor-foto')).toHaveCount(0);
  await captura(page, 'pulsacion');
  await menu.getByRole('button', { name: 'Agregar una unidad al carrito' }).click();
  await expect(producto.locator('.cart-info')).toContainText('1 litro');
});

test('desplazar la lista cancela la pulsación larga', async ({ page }) => {
  await catalogo(page);
  const sesion = await page.context().newCDPSession(page);
  const rect = await caja(page.locator('article h2').first());
  const inicio = { id: 1, x: rect.x + 8, y: rect.y + 8 };
  await arrastrar(page, sesion, inicio, { ...inicio, y: inicio.y - 70 });
  await page.waitForTimeout(650);
  await tocar(sesion, 'touchEnd', []);
  await expect(page.locator('ion-action-sheet')).toHaveCount(0);
});

test('el menú móvil abre y navega al carrito', async ({ page }) => {
  await catalogo(page);
  const menu = page.locator('ion-menu');
  await page.locator('app-catalogo ion-menu-button').click();
  await expect
    .poll(() => menu.evaluate((el) => (el as HTMLElement & { isOpen(): Promise<boolean> }).isOpen()))
    .toBe(true);
  await expect(menu).toHaveClass(/show-menu/);
  await expect(menu.locator('ion-item.activo')).toContainText('Catálogo');
  await captura(page, 'menu-movil');
  await menu.getByText('Mi carrito', { exact: true }).click();
  await expect(page).toHaveURL(/\/carrito$/);
  await expect(menu).not.toHaveClass(/show-menu/);
  await expect(page.locator('app-carrito h1')).toHaveText('Mi carrito');
});

test('el panel permanece visible al navegar en tableta', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await catalogo(page);
  const panel = page.locator('ion-split-pane');
  await expect(panel).toHaveClass(/split-pane-visible/);
  await expect(page.locator('app-catalogo ion-menu-button')).toBeHidden();
  await captura(page, 'menu-tableta');
  await page.locator('ion-menu').getByText('Mi carrito', { exact: true }).click();
  await expect(page).toHaveURL(/\/carrito$/);
  await expect(page.locator('ion-menu ion-item.activo')).toContainText('Mi carrito');
});
