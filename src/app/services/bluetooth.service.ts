
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import {
  BluetoothLowEnergy
} from '@capgo/capacitor-bluetooth-low-energy';

export const BLE_SERVICE_UUID =
  '8f3a0001-7b2c-4d5e-9f10-123456789abc';

export const BLE_ORDER_UUID =
  '8f3a0002-7b2c-4d5e-9f10-123456789abc';

@Injectable({
  providedIn: 'root'
})
export class BluetoothService {

  private initialized = false;
  private role: 'central' | 'peripheral' | null = null;

  private devicesSubject = new Subject<any>();
  private ordersSubject = new Subject<any>();
  private statusSubject = new Subject<string>();

  devices$ = this.devicesSubject.asObservable();
  orders$ = this.ordersSubject.asObservable();
  status$ = this.statusSubject.asObservable();

  private receivedBytes: number[] = [];

  async initialize(
    mode: 'central' | 'peripheral'
  ): Promise<void> {

    if (this.initialized) {
      if (this.role !== mode) {
        throw new Error(
          'Bluetooth ya fue inicializado con otro modo.'
        );
      }
      return;
    }

    await BluetoothLowEnergy.requestPermissions();

    await BluetoothLowEnergy.initialize({ mode });

    this.initialized = true;
    this.role = mode;

    this.statusSubject.next(
      `Bluetooth inicializado en modo ${mode}`
    );

    if (mode === 'peripheral') {
      await this.listenForOrders();
    } else {
      await this.listenForDevices();
    }
  }

  private async listenForDevices(): Promise<void> {
    await BluetoothLowEnergy.addListener(
      'deviceScanned',
      (event: any) => {
        this.devicesSubject.next(event);
      }
    );
  }

  private async listenForOrders(): Promise<void> {
    await BluetoothLowEnergy.addListener(
      'gattCharacteristicWriteRequest',
      (event: any) => {

        if (
          event.service !== BLE_SERVICE_UUID ||
          event.characteristic !== BLE_ORDER_UUID
        ) {
          return;
        }

        try {
          this.receivedBytes.push(...event.value);

          const data = new TextDecoder().decode(
            new Uint8Array(this.receivedBytes)
          );

          const order = JSON.parse(data);

          this.ordersSubject.next(order);
          this.receivedBytes = [];

          this.statusSubject.next(
            'Pedido recibido correctamente'
          );

        } catch {
          // El mensaje puede llegar en varios fragmentos.
          // Se espera a recibir el resto de los bytes.
        }
      }
    );
  }

  async startServer(): Promise<void> {

    await this.initialize('peripheral');

    await BluetoothLowEnergy.addGattService({
      service: BLE_SERVICE_UUID,
      characteristics: [
        {
          uuid: BLE_ORDER_UUID,
          properties: {
            broadcast: false,
            read: false,
            writeWithoutResponse: false,
            write: true,
            notify: false,
            indicate: false,
            authenticatedSignedWrites: false,
            extendedProperties: false
          },
          value: []
        }
      ]
    });

    await BluetoothLowEnergy.startAdvertising({
      name: 'Colmado Cerca',
      services: [BLE_SERVICE_UUID],
      includeName: true
    });

    this.statusSubject.next(
      'Colmado Cerca está disponible para recibir pedidos'
    );
  }

  async stopServer(): Promise<void> {
    await BluetoothLowEnergy.stopAdvertising();
    this.statusSubject.next('Servidor BLE detenido');
  }

  async startScan(): Promise<void> {

    await this.initialize('central');

    await BluetoothLowEnergy.startScan({
      services: [BLE_SERVICE_UUID],
      timeout: 15000,
      allowDuplicates: false
    });

    this.statusSubject.next(
      'Buscando dispositivos Colmado Cerca...'
    );
  }

  async stopScan(): Promise<void> {
    await BluetoothLowEnergy.stopScan();
  }

  async sendOrder(
    deviceId: string,
    order: unknown
  ): Promise<void> {

    await BluetoothLowEnergy.connect({ deviceId });

    await BluetoothLowEnergy.discoverServices({
      deviceId
    });

    const data = new TextEncoder().encode(
      JSON.stringify(order)
    );

    // Fragmentación para respetar el tamaño
    // habitual de 20 bytes por escritura BLE.
    const bytes = Array.from(data);

    for (let i = 0; i < bytes.length; i += 20) {
      await BluetoothLowEnergy.writeCharacteristic({
        deviceId,
        service: BLE_SERVICE_UUID,
        characteristic: BLE_ORDER_UUID,
        value: bytes.slice(i, i + 20),
        type: 'withResponse'
      });
    }

    this.statusSubject.next(
      'Pedido enviado por Bluetooth'
    );
  }

  async disconnect(deviceId: string): Promise<void> {
    await BluetoothLowEnergy.disconnect({ deviceId });
    this.statusSubject.next('Dispositivo desconectado');
  }
}
