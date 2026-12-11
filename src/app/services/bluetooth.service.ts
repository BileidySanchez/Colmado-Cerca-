import { inject, Injectable, signal } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { Capacitor } from '@capacitor/core';
import type { BleDevice, GattCharacteristicWriteRequestEvent } from '@capgo/capacitor-bluetooth-low-energy';
import { BluetoothLowEnergy } from '@capgo/capacitor-bluetooth-low-energy';
import { firstValueFrom, ReplaySubject, timeout } from 'rxjs';

import { CarritoService } from './carrito';
import { COLMADO_BLE } from './colmado-ble';
import type { PedidoBluetooth } from './pedido-bluetooth';
import { bytesConfirmacion, codificarPedido, EnsambladorPedidosBluetooth } from './pedido-bluetooth';

export const BLE_SERVICE_UUID = '8f3a0001-7b2c-4d5e-9f10-123456789abc';
export const BLE_ORDER_UUID = '8f3a0002-7b2c-4d5e-9f10-123456789abc';
export const BLE_ACK_UUID = '8f3a0003-7b2c-4d5e-9f10-123456789abc';

const PROPIEDADES = {
  broadcast: false,
  read: false,
  writeWithoutResponse: false,
  write: false,
  notify: false,
  indicate: false,
  authenticatedSignedWrites: false,
  extendedProperties: false,
};
const TIEMPO_BUSQUEDA_MS = 5000;
const TIEMPO_OPERACION_MS = 10000;

function conTiempo<T>(operacion: Promise<T>, mensaje: string): Promise<T> {
  let reloj: ReturnType<typeof setTimeout>;
  const limite = new Promise<never>((_, reject) => {
    reloj = setTimeout(() => reject(new Error(mensaje)), TIEMPO_OPERACION_MS);
  });
  return Promise.race([operacion, limite]).finally(() => clearTimeout(reloj));
}

@Injectable({ providedIn: 'root' })
export class BluetoothService {
  private readonly colmadoBle = inject(COLMADO_BLE);
  private readonly carrito = inject(CarritoService);
  private readonly ensamblador = new EnsambladorPedidosBluetooth();
  private readonly pedidosImportados = new Set<string>();
  private readonly pedidos = signal<PedidoBluetooth[]>([]);
  private readonly recibiendo = signal(false);
  private readonly avisoImportacion = signal('');
  readonly pedidosRecibidos = this.pedidos.asReadonly();
  readonly receptorActivo = this.recibiendo.asReadonly();
  readonly avisoCarrito = this.avisoImportacion.asReadonly();

  private operacion: 'busqueda' | 'envio' | 'recepcion' | null = null;
  private escuchasReceptor: PluginListenerHandle[] = [];
  private servicioRegistrado = false;

  private async preparar(modo: 'central' | 'peripheral'): Promise<void> {
    if (Capacitor.getPlatform() !== 'android') {
      throw new Error('Abre Colmado Cerca en Android para usar Bluetooth.');
    }
    const compatibilidad = await this.colmadoBle.consultarCompatibilidad();
    const { available } = await BluetoothLowEnergy.isAvailable();
    if (!compatibilidad.soportaBle || !available) {
      throw new Error('Este dispositivo no admite Bluetooth de bajo consumo (BLE).');
    }

    if (compatibilidad.apiAndroid >= 31) {
      const permisos = await BluetoothLowEnergy.requestPermissions();
      if (permisos.bluetooth !== 'granted') {
        throw new Error('Permite el acceso a dispositivos cercanos en los ajustes de Android.');
      }
      if (modo === 'peripheral' && !compatibilidad.permisoAnunciar) {
        const { permisoAnunciar } = await this.colmadoBle.consultarCompatibilidad();
        if (!permisoAnunciar) {
          throw new Error('Permite que Colmado Cerca se anuncie a dispositivos cercanos en los ajustes de Android.');
        }
      }
    } else if (modo === 'central') {
      const { location } = await BluetoothLowEnergy.requestPermissions();
      if (location !== 'granted') {
        throw new Error(
          'En esta versión de Android, concede el permiso de ubicación para buscar receptores Bluetooth.',
        );
      }
      const { enabled } = await BluetoothLowEnergy.isLocationEnabled();
      if (!enabled) throw new Error('Activa la ubicación de Android para buscar receptores Bluetooth.');
    }

    const { enabled } = await BluetoothLowEnergy.isEnabled();
    if (!enabled) throw new Error('Activa Bluetooth en Android e inténtalo de nuevo.');

    await BluetoothLowEnergy.initialize({ mode: modo });
  }

  async buscarReceptores(): Promise<BleDevice[]> {
    if (this.operacion) throw new Error('Espera a que termine la operación Bluetooth actual.');
    this.operacion = 'busqueda';

    const encontrados = new Map<string, BleDevice>();
    let escucha: PluginListenerHandle | undefined;
    try {
      await this.preparar('central');
      escucha = await BluetoothLowEnergy.addListener('deviceScanned', ({ device }) => {
        encontrados.set(device.deviceId, device);
      });
      // Deduplicamos por ID para usar la detección estándar de Android.
      await conTiempo(
        BluetoothLowEnergy.startScan({ services: [BLE_SERVICE_UUID], allowDuplicates: true }),
        'La búsqueda no pudo iniciarse.',
      );
      await new Promise<void>((resolve) => setTimeout(resolve, TIEMPO_BUSQUEDA_MS));
      return [...encontrados.values()];
    } finally {
      if (escucha) await BluetoothLowEnergy.stopScan().catch(() => undefined);
      await escucha?.remove().catch(() => undefined);
      this.operacion = null;
    }
  }

  async enviarPedido(deviceId: string, pedido: PedidoBluetooth): Promise<void> {
    if (this.operacion) throw new Error('Espera a que termine la operación Bluetooth actual.');
    const tramas = codificarPedido(pedido);
    const esperado = bytesConfirmacion(pedido.id);
    type Respuesta = 'recibido' | 'rechazado' | 'desconectado';
    const confirmacion = new ReplaySubject<Respuesta>(1);
    const confirmar = (respuesta: Respuesta): void => {
      confirmacion.next(respuesta);
      confirmacion.complete();
    };
    const caracteristicaAck = { deviceId, service: BLE_SERVICE_UUID, characteristic: BLE_ACK_UUID };
    const escuchas: PluginListenerHandle[] = [];
    let conectando = false;
    this.operacion = 'envio';

    try {
      await this.preparar('central');
      escuchas.push(
        await BluetoothLowEnergy.addListener('characteristicChanged', (evento) => {
          if (
            evento.deviceId !== deviceId ||
            evento.service.toLowerCase() !== BLE_SERVICE_UUID ||
            evento.characteristic.toLowerCase() !== BLE_ACK_UUID
          ) {
            return;
          }
          if (evento.value.length === 1 && evento.value[0] === 0) {
            confirmar('rechazado');
          } else if (evento.value.length === esperado.length && esperado.every((byte, i) => evento.value[i] === byte)) {
            confirmar('recibido');
          }
        }),
      );
      escuchas.push(
        await BluetoothLowEnergy.addListener('deviceDisconnected', (evento) => {
          if (evento.deviceId === deviceId) confirmar('desconectado');
        }),
      );
      conectando = true;
      await conTiempo(BluetoothLowEnergy.connect({ deviceId }), 'El receptor no respondió a la conexión.');
      await conTiempo(BluetoothLowEnergy.discoverServices({ deviceId }), 'No se encontró el servicio de pedidos.');
      await conTiempo(
        BluetoothLowEnergy.startCharacteristicNotifications(caracteristicaAck),
        'El receptor no habilitó las confirmaciones.',
      );
      for (const value of tramas) {
        await conTiempo(
          BluetoothLowEnergy.writeCharacteristic({
            ...caracteristicaAck,
            characteristic: BLE_ORDER_UUID,
            value,
            type: 'withResponse',
          }),
          'La transferencia se interrumpió.',
        );
      }
      const respuesta = await firstValueFrom(confirmacion.pipe(timeout({ first: TIEMPO_OPERACION_MS }))).catch(() => {
        throw new Error('El receptor no confirmó el pedido. Revisa ambos equipos e inténtalo de nuevo.');
      });
      if (respuesta === 'rechazado') throw new Error('El receptor rechazó el pedido. Revisa la lista.');
      if (respuesta === 'desconectado') throw new Error('El receptor se desconectó antes de confirmar.');
    } finally {
      await Promise.allSettled(escuchas.map((escucha) => escucha.remove()));
      if (conectando) await BluetoothLowEnergy.disconnect({ deviceId }).catch(() => undefined);
      confirmacion.complete();
      this.operacion = null;
    }
  }

  async activarReceptor(): Promise<void> {
    if (this.operacion) throw new Error('Espera a que termine la operación Bluetooth actual.');
    this.operacion = 'recepcion';
    this.avisoImportacion.set('');
    try {
      await this.preparar('peripheral');
      this.escuchasReceptor.push(
        await BluetoothLowEnergy.addListener('gattCharacteristicWriteRequest', (evento) => {
          void this.recibirTrama(evento);
        }),
      );
      this.escuchasReceptor.push(
        await BluetoothLowEnergy.addListener('centralDisconnected', ({ deviceId }) =>
          this.ensamblador.borrar(deviceId),
        ),
      );
      await BluetoothLowEnergy.addGattService({
        service: BLE_SERVICE_UUID,
        characteristics: [
          { uuid: BLE_ORDER_UUID, properties: { ...PROPIEDADES, write: true } },
          { uuid: BLE_ACK_UUID, properties: { ...PROPIEDADES, notify: true } },
        ],
      });
      this.servicioRegistrado = true;
      // El UUID de 128 bits comparte el espacio del anuncio con los campos de radio.
      await conTiempo(
        BluetoothLowEnergy.startAdvertising({ services: [BLE_SERVICE_UUID], includeName: false }).catch(
          (error: unknown) => {
            const mensaje = error instanceof Error ? error.message : String(error);
            if (/advertiser not available|feature unsupported/i.test(mensaje)) {
              throw new Error(
                'Este dispositivo no puede anunciarse como receptor BLE. Prueba la recepción en el otro Android.',
              );
            }
            throw error;
          },
        ),
        'Android no pudo iniciar la recepción Bluetooth.',
      );
      this.recibiendo.set(true);
    } catch (error) {
      await this.limpiarReceptor();
      throw error;
    }
  }

  async detenerReceptor(): Promise<void> {
    if (this.recibiendo()) await this.limpiarReceptor();
  }

  private async limpiarReceptor(): Promise<void> {
    this.recibiendo.set(false);
    this.ensamblador.limpiar();
    const escuchas = this.escuchasReceptor.splice(0);
    await Promise.allSettled(escuchas.map((escucha) => escucha.remove()));
    if (this.servicioRegistrado) {
      await BluetoothLowEnergy.stopAdvertising().catch(() => undefined);
      await BluetoothLowEnergy.removeGattService({ service: BLE_SERVICE_UUID }).catch(() => undefined);
      this.servicioRegistrado = false;
    }
    this.operacion = null;
  }

  private async recibirTrama(evento: GattCharacteristicWriteRequestEvent): Promise<void> {
    if (
      !this.recibiendo() ||
      evento.service.toLowerCase() !== BLE_SERVICE_UUID ||
      evento.characteristic.toLowerCase() !== BLE_ORDER_UUID
    ) {
      return;
    }
    const resultado = this.ensamblador.agregar(evento.deviceId, evento.value);
    if (resultado.estado === 'parcial') return;

    let value = [0];
    if (resultado.estado === 'recibido') {
      const pedido = resultado.pedido;
      if (this.pedidosImportados.has(pedido.id)) {
        value = bytesConfirmacion(pedido.id);
      } else if (this.carrito.agregarPedidoBluetooth(pedido.productos)) {
        this.pedidosImportados.add(pedido.id);
        this.pedidos.update((anteriores) => [pedido, ...anteriores].slice(0, 20));
        this.avisoImportacion.set('');
        value = bytesConfirmacion(pedido.id);
      } else {
        this.avisoImportacion.set('El pedido contiene productos o unidades que no coinciden con el catálogo local.');
      }
    }
    // Confirmamos a la app emisora solo cuando hemos procesado la trama final.
    await BluetoothLowEnergy.notifyGattCharacteristicChanged({
      deviceId: evento.deviceId,
      service: BLE_SERVICE_UUID,
      characteristic: BLE_ACK_UUID,
      value,
    }).catch(() => undefined);
  }
}
