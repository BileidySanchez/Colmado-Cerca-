import { TestBed } from '@angular/core/testing';
import type { AccelListenerEvent } from '@capacitor/motion';

import { MOTION_SENSOR, MotionPage } from './motion.page';

describe('MotionPage', () => {
  let page: MotionPage;
  const sensor = { addListener: vi.fn() };
  let emit: (event: AccelListenerEvent) => void;
  const remove = vi.fn().mockResolvedValue(undefined);
  const event = (x: number, y = 0, z = 9.81) => ({ accelerationIncludingGravity: { x, y, z } }) as AccelListenerEvent;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('DeviceMotionEvent', class {});
    sensor.addListener
      .mockReset()
      .mockImplementation(async (_name: string, callback: (event: AccelListenerEvent) => void) => {
        emit = callback as unknown as (event: AccelListenerEvent) => void;
        return { remove };
      });
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_SENSOR, useValue: sensor }] });
    page = TestBed.runInInjectionContext(() => new MotionPage());
  });
  afterEach(async () => {
    await page.detener();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    remove.mockClear();
  });
  it('muestra los tres ejes y no cuenta la gravedad como sacudida', async () => {
    await page.iniciar();
    emit(event(1, 2, 9.81));
    expect(page.lectura()).toEqual({ x: 1, y: 2, z: 9.81 });
    expect(page.sacudidas()).toBe(0);
  });
  it('limita las sacudidas a una por segundo', async () => {
    await page.iniciar();
    emit(event(30));
    emit(event(30));
    expect(page.sacudidas()).toBe(1);
    vi.advanceTimersByTime(1000);
    emit(event(30));
    expect(page.sacudidas()).toBe(2);
  });
  it('ignora datos nulos y avisa cuando no llegan lecturas', async () => {
    await page.iniciar();
    emit(event(null as unknown as number));
    vi.advanceTimersByTime(5000);
    expect(page.lectura()).toBeNull();
    expect(page.estado()).toContain('Sin datos');
  });
  it('no registra el listener si se deniega el permiso', async () => {
    vi.stubGlobal('DeviceMotionEvent', { requestPermission: vi.fn().mockResolvedValue('denied') });
    await page.iniciar();
    expect(sensor.addListener).not.toHaveBeenCalled();
    expect(page.estado()).toContain('denegado');
  });
  it('elimina el listener y descarta eventos al salir', async () => {
    await page.iniciar();
    page.ionViewWillLeave();
    emit(event(30));
    expect(remove).toHaveBeenCalledOnce();
    expect(page.lectura()).toBeNull();
    expect(page.sacudidas()).toBe(0);
  });
  it('cancela el inicio si se sale mientras se pide permiso', async () => {
    let grant!: (value: string) => void;
    vi.stubGlobal('DeviceMotionEvent', {
      requestPermission: () =>
        new Promise<string>((resolve) => {
          grant = resolve;
        }),
    });
    const start = page.iniciar();
    await page.detener();
    grant('granted');
    await start;
    expect(sensor.addListener).not.toHaveBeenCalled();
    expect(page.activo()).toBe(false);
  });
  it('evita listeners duplicados y maneja errores de inicio', async () => {
    vi.mocked(sensor.addListener).mockRejectedValueOnce(new Error('Sensor no disponible'));
    await page.iniciar();
    expect(page.estado()).toBe('Sensor no disponible');
    await page.iniciar();
    await page.iniciar();
    expect(sensor.addListener).toHaveBeenCalledTimes(2);
  });
});
