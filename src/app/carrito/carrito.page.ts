
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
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
import { CarritoService } from '../services/carrito';
import { OfflineService } from '../services/offline.service';
import { NetworkService } from '../services/network.service';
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

  readonly carritoService = inject(CarritoService);
  private readonly offlineService = inject(OfflineService);
  private readonly networkService = inject(NetworkService);
  private readonly syncService = inject(SyncService);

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
