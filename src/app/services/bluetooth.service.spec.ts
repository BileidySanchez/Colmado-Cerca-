import { TestBed } from '@angular/core/testing';
import { Capacitor } from '@capacitor/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BLE_ACK_UUID, BLE_ORDER_UUID, BLE_SERVICE_UUID, BluetoothService } from './bluetooth.service';
import { CarritoService } from './carrito';
import { COLMADO_BLE } from './colmado-ble';
import type { PedidoBluetooth } from './pedido-bluetooth';
import { codificarPedido, EnsambladorPedidosBluetooth } from './pedido-bluetooth';

const nativo = vi.hoisted(() => ({
  consultarCompatibilidad: vi.fn(async () => ({
    apiAndroid: 36,
    soportaBle: true,
    permisoAnunciar: true,
  })),
  isAvailable: vi.fn(async () => ({ available: true })),
  requestPermissions: vi.fn(async () => ({ bluetooth: 'granted', location: 'granted' })),
  isLocationEnabled: vi.fn(async () => ({ enabled: true })),
  isEnabled: vi.fn(async () => ({ enabled: true })),
  initialize: vi.fn(async () => undefined),
  addListener: vi.fn(),
  startScan: vi.fn(async () => undefined),
  stopScan: vi.fn(async () => undefined),
  connect: vi.fn(async () => undefined),
  disconnect: vi.fn(async () => undefined),
  discoverServices: vi.fn(async () => undefined),
  startCharacteristicNotifications: vi.fn(async () => undefined),
  writeCharacteristic: vi.fn(),
  addGattService: vi.fn(async () => undefined),
  removeGattService: vi.fn(async () => undefined),
  startAdvertising: vi.fn(async () => undefined),
  stopAdvertising: vi.fn(async () => undefined),
  notifyGattCharacteristicChanged: vi.fn(),
}));
vi.mock('@capgo/capacitor-bluetooth-low-energy', () => ({ BluetoothLowEnergy: nativo }));

const CAJA = '10:00:00:00:00:01';
const CLIENTE = '10:00:00:00:00:02';
const pedido: PedidoBluetooth = {
  id: '79dd5f31-908d-4002-8c76-50a11ac86da2',
  fechaCreacion: '2026-12-09T20:00:00.000Z',
  productos: [
    { id: 1, nombre: 'Arroz selecto', unidad: 'lb', precio: 45, cantidad: 1.5 },
    { id: 2, nombre: 'Leche entera', unidad: 'litro', precio: 80, cantidad: 2 },
  ],
  envio: 100,
  total: 327.5,
};

type Evento = { deviceId: string; service?: string; characteristic?: string; value?: number[] };
type Escucha = (evento: Evento) => void;
let eventos: Map<string, Set<Escucha>>;
function emitir(nombre: string, evento: Evento): void {
  eventos.get(nombre)?.forEach((escucha) => escucha(evento));
}

function crearServicio(): BluetoothService {
  return TestBed.runInInjectionContext(() => new BluetoothService());
}

beforeEach(() => {
  TestBed.configureTestingModule({ providers: [{ provide: COLMADO_BLE, useValue: nativo }] });
  vi.clearAllMocks();
  vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
  eventos = new Map();
  nativo.addListener.mockImplementation(async (nombre: string, escucha: Escucha) => {
    const activas = eventos.get(nombre) ?? new Set<Escucha>();
    eventos.set(nombre, activas);
    activas.add(escucha);
    return { remove: async () => activas.delete(escucha) };
  });
  nativo.writeCharacteristic.mockImplementation(async ({ deviceId, ...datos }: Evento) => {
    expect(deviceId).toBe(CAJA);
    emitir('gattCharacteristicWriteRequest', { ...datos, deviceId: CLIENTE });
  });
  nativo.notifyGattCharacteristicChanged.mockImplementation(async ({ deviceId, ...datos }: Evento) => {
    expect(deviceId).toBe(CLIENTE);
    emitir('characteristicChanged', { ...datos, deviceId: CAJA });
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('transferencia de pedidos por Bluetooth', () => {
  it('agrega la lista al carrito del receptor y evita duplicar productos al reintentar el mismo envío', async () => {
    const caja = crearServicio();
    const cliente = crearServicio();
    const carrito = TestBed.inject(CarritoService);
    carrito.agregarPedidoBluetooth([
      { id: 1, unidad: 'lb', cantidad: 1 },
      { id: 3, unidad: 'lb', cantidad: 2 },
    ]);
    await caja.activarReceptor();
    expect(nativo.startAdvertising).toHaveBeenCalledWith({ services: [BLE_SERVICE_UUID], includeName: false });

    await cliente.enviarPedido(CAJA, pedido);
    await cliente.enviarPedido(CAJA, pedido);

    expect(caja.pedidosRecibidos()).toEqual([pedido]);
    expect(carrito.carrito.map(({ producto, cantidad }) => [producto.nombre, cantidad, producto.precio])).toEqual([
      ['Arroz selecto', 2.5, 45],
      ['Habichuelas rojas', 2, 65],
      ['Leche entera', 2, 80],
    ]);
    expect(nativo.writeCharacteristic.mock.calls.length).toBeGreaterThan(2);
    expect(nativo.startCharacteristicNotifications).toHaveBeenCalledWith({
      deviceId: CAJA,
      service: BLE_SERVICE_UUID,
      characteristic: BLE_ACK_UUID,
    });
    expect(nativo.disconnect).toHaveBeenCalledTimes(2);
    expect(eventos.get('characteristicChanged')?.size).toBe(0);

    await caja.detenerReceptor();
    expect(caja.receptorActivo()).toBe(false);
    expect(nativo.stopAdvertising).toHaveBeenCalledOnce();
    expect(eventos.get('gattCharacteristicWriteRequest')?.size).toBe(0);
  });

  it('rechaza una lista con productos ajenos al catálogo y conserva el carrito completo', async () => {
    const caja = crearServicio();
    const cliente = crearServicio();
    const carrito = TestBed.inject(CarritoService);
    carrito.agregarPedidoBluetooth([{ id: 3, unidad: 'lb', cantidad: 1 }]);
    const antes = carrito.carrito;
    await caja.activarReceptor();

    await expect(
      cliente.enviarPedido(CAJA, {
        ...pedido,
        productos: [pedido.productos[0], { ...pedido.productos[1], id: 99 }],
      }),
    ).rejects.toThrow('El receptor rechazó el pedido');

    expect(carrito.carrito).toBe(antes);
    expect(caja.pedidosRecibidos()).toEqual([]);
    expect(caja.avisoCarrito()).toContain('catálogo local');
  });

  it('informa la desconexión y permite volver a enviar', async () => {
    const cliente = crearServicio();
    nativo.writeCharacteristic.mockImplementationOnce(async () => {
      emitir('deviceDisconnected', { deviceId: CAJA });
    });
    await expect(cliente.enviarPedido(CAJA, pedido)).rejects.toThrow('se desconectó');

    const caja = crearServicio();
    await caja.activarReceptor();
    await cliente.enviarPedido(CAJA, pedido);
    expect(caja.pedidosRecibidos()).toEqual([pedido]);
  });

  it('requiere confirmación del pedido completo, aunque Android acepte cada escritura', async () => {
    vi.useFakeTimers();
    const cliente = crearServicio();
    const comprobacion = expect(cliente.enviarPedido(CAJA, pedido)).rejects.toThrow('no confirmó');
    await vi.advanceTimersByTimeAsync(10010);
    await comprobacion;
    expect(nativo.disconnect).toHaveBeenCalled();
  });

  it('rechaza una trama fuera de secuencia y acepta un intento completo posterior', async () => {
    const caja = crearServicio();
    await caja.activarReceptor();

    const tramas = codificarPedido(pedido);
    emitir('gattCharacteristicWriteRequest', {
      deviceId: CLIENTE,
      service: BLE_SERVICE_UUID,
      characteristic: BLE_ORDER_UUID,
      value: tramas[1],
    });
    expect(caja.pedidosRecibidos()).toEqual([]);
    expect(nativo.notifyGattCharacteristicChanged).toHaveBeenCalledWith(expect.objectContaining({ value: [0] }));

    const ensamblador = new EnsambladorPedidosBluetooth();
    const resultados = tramas.map((trama) => ensamblador.agregar(CLIENTE, trama));
    expect(resultados.at(-1)).toEqual({ estado: 'recibido', pedido });
    expect(() => codificarPedido({ ...pedido, total: 1 })).toThrow('total del carrito');
  });
});

describe('compatibilidad de Android', () => {
  it('informa cuando Android no expone BLE y evita solicitar permisos', async () => {
    nativo.consultarCompatibilidad.mockResolvedValueOnce({
      apiAndroid: 37,
      soportaBle: false,
      permisoAnunciar: false,
    });
    await expect(crearServicio().buscarReceptores()).rejects.toThrow('no admite Bluetooth de bajo consumo');
    expect(nativo.requestPermissions).not.toHaveBeenCalled();
    expect(nativo.startScan).not.toHaveBeenCalled();
  });

  it('rechaza la recepción si Android 12 no concedió permiso para anunciar', async () => {
    const sinPermiso = { apiAndroid: 31, soportaBle: true, permisoAnunciar: false };
    nativo.consultarCompatibilidad.mockResolvedValueOnce(sinPermiso).mockResolvedValueOnce(sinPermiso);
    const caja = crearServicio();
    await expect(caja.activarReceptor()).rejects.toThrow('se anuncie a dispositivos cercanos');
    expect(nativo.startAdvertising).not.toHaveBeenCalled();
    await caja.activarReceptor();
    expect(caja.receptorActivo()).toBe(true);
  });

  it('muestra cómo recuperar el permiso de escaneo en Android 11', async () => {
    nativo.consultarCompatibilidad.mockResolvedValueOnce({
      apiAndroid: 30,
      soportaBle: true,
      permisoAnunciar: true,
    });
    nativo.requestPermissions.mockResolvedValueOnce({ bluetooth: 'granted', location: 'denied' });
    await expect(crearServicio().buscarReceptores()).rejects.toThrow('concede el permiso de ubicación');
    expect(nativo.startScan).not.toHaveBeenCalled();
  });

  it('indica que debe activarse la ubicación si Android 11 ya tiene el permiso', async () => {
    nativo.consultarCompatibilidad.mockResolvedValueOnce({
      apiAndroid: 30,
      soportaBle: true,
      permisoAnunciar: true,
    });
    nativo.isLocationEnabled.mockResolvedValueOnce({ enabled: false });
    await expect(crearServicio().buscarReceptores()).rejects.toThrow('Activa la ubicación');
    expect(nativo.startScan).not.toHaveBeenCalled();
  });

  it('permite recibir en Android 11 sin solicitar ubicación', async () => {
    nativo.consultarCompatibilidad.mockResolvedValueOnce({
      apiAndroid: 30,
      soportaBle: true,
      permisoAnunciar: true,
    });
    const caja = crearServicio();
    await caja.activarReceptor();
    expect(caja.receptorActivo()).toBe(true);
    expect(nativo.requestPermissions).not.toHaveBeenCalled();
  });

  it('traduce el fallo de anuncio BLE y permite intentar activar la recepción otra vez', async () => {
    nativo.startAdvertising.mockRejectedValueOnce(new Error('Bluetooth advertiser not available'));
    const caja = crearServicio();
    await expect(caja.activarReceptor()).rejects.toThrow('no puede anunciarse como receptor BLE');
    expect(caja.receptorActivo()).toBe(false);
    expect(nativo.removeGattService).toHaveBeenCalled();
    await caja.activarReceptor();
    expect(caja.receptorActivo()).toBe(true);
  });
});
