
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { BleDevice } from '@capgo/capacitor-bluetooth-low-energy';
import {
  IonContent,
  IonList,
  IonItemSliding,
  IonItem,
  IonItemOptions,
  IonItemOption,
  IonLabel,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
} from '@ionic/angular';

import { CabeceraComponent } from '../cabecera.component';
import { BluetoothService } from '../services/bluetooth.service';
import type { ProductoCarrito } from '../services/carrito';
import { CarritoService } from '../services/carrito';
import { NetworkService } from '../services/network.service';
import { OfflineService } from '../services/offline.service';
import type { PedidoBluetooth } from '../services/pedido-bluetooth';
import { crearPedidoBluetooth } from '../services/pedido-bluetooth';
import { SyncService } from '../services/sync.service';

@Component({
  selector: 'app-carrito',
  templateUrl: './carrito.page.html',
  styleUrls: ['./carrito.page.scss'],
  standalone: true,
  imports: [
    CabeceraComponent,
    RouterLink,
    IonContent,
    IonList,
    IonItemSliding,
    IonItem,
    IonItemOptions,
    IonItemOption,
    IonLabel,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
  ],
})
export class CarritoPage {
  readonly aviso = signal('');
  readonly avisoBluetooth = signal('');
  readonly ocupandoBluetooth = signal(false);
  readonly receptoresBluetooth = signal<BleDevice[]>([]);

  readonly carritoService = inject(CarritoService);
  private readonly bluetooth = inject(BluetoothService);
  private readonly offlineService = inject(OfflineService);
  private readonly networkService = inject(NetworkService);
  private readonly syncService = inject(SyncService);
  private reintentoBluetooth?: { items: ProductoCarrito[]; pedido: PedidoBluetooth };

  async buscarReceptoresBluetooth(): Promise<void> {
    if (this.ocupandoBluetooth() || !this.carritoService.carrito.length) return;
    this.ocupandoBluetooth.set(true);
    this.receptoresBluetooth.set([]);
    this.avisoBluetooth.set('Buscando receptores cercanos…');
    try {
      const receptores = await this.bluetooth.buscarReceptores();
      this.receptoresBluetooth.set(receptores);
      this.avisoBluetooth.set(
        receptores.length
          ? 'Selecciona el dispositivo que recibirá el pedido.'
          : 'No se encontraron receptores. Activa la recepción en el otro dispositivo.',
      );
    } catch (error) {
      this.avisoBluetooth.set(error instanceof Error ? error.message : String(error));
    } finally {
      this.ocupandoBluetooth.set(false);
    }
  }

  async enviarPedidoBluetooth(receptor: BleDevice): Promise<void> {
    if (this.ocupandoBluetooth() || !this.carritoService.carrito.length) return;
    this.ocupandoBluetooth.set(true);
    this.avisoBluetooth.set('Enviando el pedido y esperando confirmación…');
    try {
      const items = this.carritoService.carrito;
      if (this.reintentoBluetooth?.items !== items) {
        this.reintentoBluetooth = { items, pedido: crearPedidoBluetooth(items, this.envio, this.total) };
      }
      await this.bluetooth.enviarPedido(receptor.deviceId, this.reintentoBluetooth.pedido);
      this.reintentoBluetooth = undefined;
      this.avisoBluetooth.set('El receptor confirmó que recibió la lista completa del pedido.');
      this.receptoresBluetooth.set([]);
    } catch (error) {
      this.avisoBluetooth.set(error instanceof Error ? error.message : String(error));
    } finally {
      this.ocupandoBluetooth.set(false);
    }
  }

  nombreReceptor(receptor: BleDevice): string {
    const sufijo = receptor.deviceId.slice(-5);
    return `${receptor.name || 'Receptor Colmado Cerca'} (${sufijo})`;
  }

  async guardarPedido(): Promise<void> {
    const productos = this.carritoService.carrito.map((item) => ({
      id: item.producto.id,
      cantidad: item.cantidad,
    }));

    if (productos.length === 0) {
      this.aviso.set('Tu carrito está vacío.');
      return;
    }

    try {
      // El pedido se guarda primero en el dispositivo.
      await this.offlineService.guardarPendiente(productos, this.total);

      // Consultar el estado actual de la conexión.
      const conectado = await this.obtenerEstadoConexion();

      if (!conectado) {
        this.aviso.set(
          'Estás sin conexión, tus datos se guardarán localmente.'
        );
        return;
      }

      // Si hay conexión, intentar sincronizar inmediatamente.
      await this.syncService.sincronizarPedidos();

      const pendientes = await this.offlineService.obtenerPendientes();

      if (pendientes.length === 0) {
        this.aviso.set('Pedido sincronizado correctamente.');
      } else {
        this.aviso.set(
          'Pedido guardado localmente. Pendiente de sincronización.'
        );
      }

    } catch (error) {
      console.error('Error al guardar el pedido:', error);
      this.aviso.set('No se pudo guardar el pedido. Intenta de nuevo.');
    }
  }

  private async obtenerEstadoConexion(): Promise<boolean> {
    return new Promise((resolve) => {
      const suscripcion = this.networkService.isOnline$.subscribe((estado) => {
        resolve(estado);
        suscripcion.unsubscribe();
      });
    });
  }

  ionViewWillEnter(): void {
    this.aviso.set('');
  }

  cambiarCantidad(id: number, cambio: number): void {
    this.carritoService.cambiarCantidad(id, cambio);
  }

  eliminarProducto(id: number, nombre: string): void {
    this.carritoService.quitar(id);
    this.aviso.set(`Se eliminó «${nombre}» del carrito.`);
  }

  get subtotal(): number {
    return this.carritoService.totalCarrito;
  }

  get envio(): number {
    return this.carritoService.totalProductos > 0 ? 100 : 0;
  }

  get total(): number {
    return this.subtotal + this.envio;
  }
}
