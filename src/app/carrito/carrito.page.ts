
import { Component } from '@angular/core';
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
  IonCardTitle
} from '@ionic/angular';

import { CarritoService } from '../services/carrito';

@Component({
  selector: 'app-carrito',
  templateUrl: './carrito.page.html',
  styleUrls: ['./carrito.page.scss'],
  standalone: true,
  imports: [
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
    IonCardTitle
  ]
})
export class CarritoPage {

  constructor(public carritoService: CarritoService) {}

  cambiarCantidad(id: number, cambio: number): void {
    this.carritoService.cambiarCantidad(id, cambio);
  }

  eliminarProducto(id: number): void {
    this.carritoService.quitar(id);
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
