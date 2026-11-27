
import { Injectable } from '@angular/core';

export interface Producto {
  id: number;
  nombre: string;
  precio: number;
  categoria: string;
  unidad: string;
  cantidadSeleccionada: number;
  paso: number;
}

export interface ProductoCarrito {
  producto: Producto;
  cantidad: number;
}

@Injectable({
  providedIn: 'root'
})
export class CarritoService {

  carrito: ProductoCarrito[] = [];

  agregar(producto: Producto, cantidad: number): void {
    if (cantidad <= 0) return;

    const existente = this.carrito.find(
      item => item.producto.id === producto.id
    );

    if (existente) {
      existente.cantidad += cantidad;
    } else {
      this.carrito.push({ producto, cantidad });
    }
  }

  quitar(id: number): void {
    this.carrito = this.carrito.filter(
      item => item.producto.id !== id
    );
  }

  cambiarCantidad(id: number, cambio: number): void {
    const item = this.carrito.find(
      item => item.producto.id === id
    );

    if (!item) return;

    item.cantidad += cambio;

    if (item.cantidad <= 0) {
      this.quitar(id);
    }
  }

  cantidadDe(id: number): number {
    return this.carrito.find(
      item => item.producto.id === id
    )?.cantidad ?? 0;
  }

  get totalProductos(): number {
    return this.carrito.reduce(
      (total, item) => total + item.cantidad, 0
    );
  }

  get totalCarrito(): number {
    return this.carrito.reduce(
      (total, item) =>
        total + item.producto.precio * item.cantidad, 0
    );
  }

  vaciar(): void {
    this.carrito = [];
  }
}
