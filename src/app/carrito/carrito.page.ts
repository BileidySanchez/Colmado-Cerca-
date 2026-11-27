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
